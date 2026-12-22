// C.936 (GDD 16-4 v6.654): 문서 한도를 넘는 세이브를 조각으로 나눠 올리기 + 점검 S6·S8~S14. 가짜 서버만 쓴다
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOUD_PARTS_KEY, joinParts, parsePointer, partIds, pointerText, splitText } from '../src/cloudParts';
import { CLOUD_TEXT_MAX_BYTES, decideSameAccount, textHash, utf8Bytes } from '../src/cloudSave';
import { loadSave, migrateSave, newSaveData, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { measureClockSkew } from '../src/netClock';
import { applyImport } from '../src/saveBackup';
import { deleteSlot, readBackupMeta, readRescues, slotBackupKey, slotKey, slotSummary, stashSlot, touchSlot, writeSlotSave } from '../src/saveSlots';
import { acquirePlayLock } from '../src/tabLock';
import { openLocalStore } from '../src/ui/localStore';
import { device, deviceBackend, FakeServer, flushAsync, GOOGLE_A, GOOGLE_B, memStore, quotaStore, type Store } from './helpers/cloudTest';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000_000);
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  vi.useRealTimers();
});
const settle = async (ms = 4000) => {
  await flushAsync(120);
  await vi.advanceTimersByTimeAsync(ms);
  await flushAsync(120);
};
function noise(n: number, seed: number): string {
  let x = seed, out = '';
  while (out.length < n) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    out += String.fromCharCode(0xac00 + ((x >>> 8) % 11172));
  }
  return out;
}
const BIG = 700_000; // 글자 = 약 2.1MB
function put(store: Store, n: number, tier: number, pad = 0, at = Date.now()): void {
  const s = newSaveData('hollow', 1000);
  s.evolution.tierIndex = tier;
  if (pad) (s as unknown as { pad: string }).pad = noise(pad, 100 + tier);
  writeSlotSave(store, s, n);
  touchSlot(store, n, at);
}
const padOf = (store: Store, n: number) => (loadSave(store, slotKey(n)) as unknown as { pad?: string } | null)?.pad;
const tierOf = (store: Store, n: number) => {
  const s = slotSummary(store, n);
  return s.state === 'ok' ? s.tierIndex : null;
};
const listed = (server: FakeServer, n: number) => server.accounts.get('acct-a')?.meta.slots.find((s) => s.slot === n)?.summary.tierIndex ?? null;
const pointerOf = (server: FakeServer, n = 1) => parsePointer(server.accounts.get('acct-a')!.slots.get(n)!.text);
const alive = (server: FakeServer, n = 1) => partIds(pointerOf(server, n)!).every((id) => server.parts.has(`acct-a/${id}`));
async function login(server: FakeServer, store: Store, o: { user?: typeof GOOGLE_A; name?: string; skew?: number; now?: () => number } = {}) {
  const fb = deviceBackend(server, { google: o.user ?? GOOGLE_A });
  const d = device(store, fb, { name: o.name, skew: o.skew, now: o.now });
  await d.sync.signIn({ quiet: true });
  await settle();
  return { fb, d };
}

describe('조각 글', () => {
  it('나눴다 붙이면 같고, 조각마다 한도 아래 · 짝 글자를 가르지 않는다', () => {
    const text = `${'가'.repeat(1000)}${'😀'.repeat(500)}${'a'.repeat(999)}`;
    const cs = splitText(text, 100);
    expect(cs.join('')).toBe(text);
    expect(Math.max(...cs.map(utf8Bytes))).toBeLessThanOrEqual(100);
    expect(cs.some((c) => /^[\udc00-\udfff]|[\ud800-\udbff]$/.test(c))).toBe(false);
  });
  it('조각이 빠지거나 뒤바뀌거나 내용이 다르면 null', () => {
    const cs = splitText('abcdefghij', 4);
    const p = { id: 'x', n: cs.length, len: 10, hash: textHash('abcdefghij') };
    const parts = cs.map((text, n) => ({ slot: 1, n, savedAt: 1, text }));
    expect(joinParts(p, parts, textHash)).toBe('abcdefghij');
    expect(joinParts(p, [parts[0]!, null, parts[2]!], textHash)).toBeNull();
    expect(joinParts(p, [parts[1]!, parts[0]!, parts[2]!], textHash)).toBeNull();
    expect(joinParts(p, [parts[0]!, { ...parts[1]!, text: 'efgX' }, parts[2]!], textHash)).toBeNull();
    expect(parsePointer(pointerText(p))).toEqual(p);
    expect(parsePointer('bhp1:{"id":"../x","n":1,"len":1,"hash":"h"}')).toBeNull();
  });
});

describe('조각으로 올리기', () => {
  it('한도를 넘는 세이브가 올라가고, 로그아웃·다른 기기에서도 그대로 받는다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 3, BIG);
    const pad = padOf(store, 1);
    const { d } = await login(server, store);
    expect(d.sync.state().status).toBe('synced');
    expect(pointerOf(server)!.n).toBeGreaterThan(2);
    for (const p of server.parts.values()) expect(utf8Bytes(p.text)).toBeLessThan(CLOUD_TEXT_MAX_BYTES);
    expect(await d.sync.signOut()).toBeNull();
    expect(tierOf(store, 1)).toBeNull();
    const other = memStore();
    await login(server, other, { name: 'other' });
    expect(padOf(other, 1)).toBe(pad);
  });

  it('새 판이 자리 잡은 뒤에 옛 조각을 치운다 — 안 쓰는 조각이 남지 않는다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 1, BIG);
    const { d } = await login(server, store);
    const first = pointerOf(server)!.id;
    put(store, 1, 2, BIG);
    d.sync.schedule();
    await settle();
    expect(pointerOf(server)!.id).not.toBe(first);
    expect(server.parts.size).toBe(pointerOf(server)!.n);
    expect(store.getItem(CLOUD_PARTS_KEY)).toBeNull();
    put(store, 1, 3); // 작아지면 한 문서로 돌아오고 조각은 사라진다
    d.sync.schedule();
    await settle();
    expect(server.parts.size).toBe(0);
    expect(listed(server, 1)).toBe(3);
  });

  it('조각을 올리다 끊기면 앞 판이 그대로 살아 있고, 로그아웃은 막히고, 이어지면 새 판으로 바뀌며 끊긴 조각도 치운다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 1, BIG);
    const { d } = await login(server, store);
    const before = pointerOf(server)!;
    server.partsLeft = 1;
    put(store, 1, 2, BIG);
    d.sync.schedule();
    await settle(3500);
    expect(pointerOf(server)).toEqual(before);
    expect(alive(server)).toBe(true);
    expect(listed(server, 1)).toBe(1);
    expect(await d.sync.signOut()).not.toBeNull();
    expect(tierOf(store, 1)).toBe(2);
    const late = memStore();
    await login(server, late, { name: 'late' }); // 이때 다른 기기는 앞 판을 온전히 받는다
    expect(tierOf(late, 1)).toBe(1);
    server.partsLeft = Infinity;
    await d.sync.reclaim();
    await settle(120_000);
    await d.sync.retryNow();
    await settle();
    expect(listed(server, 1)).toBe(2);
    expect(alive(server)).toBe(true);
    expect(server.parts.size).toBe(pointerOf(server)!.n);
  });

  it('목록 쓰기가 끊겨도 앞 판이 살아 있다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 1, BIG);
    const { d, fb } = await login(server, store);
    const write = fb.backend.writeAccount;
    fb.backend.writeAccount = async () => { throw Object.assign(new Error('x'), { code: 'unavailable' }); };
    put(store, 1, 2, BIG);
    d.sync.schedule();
    await settle();
    expect(listed(server, 1)).toBe(1);
    expect(alive(server)).toBe(true);
    fb.backend.writeAccount = write;
    await settle(120_000);
    expect(listed(server, 1)).toBe(2);
    expect(server.parts.size).toBe(pointerOf(server)!.n);
  });

  for (const how of ['빠짐', '내용이 다름'] as const) {
    it(`서버 조각이 ${how}: 다른 기기의 진행을 덮지 않고, 원래 기기도 비우지 않는다 — 원래 기기가 저장하면 낫는다`, async () => {
      const server = new FakeServer();
      const store = memStore();
      put(store, 1, 3, BIG);
      const { d } = await login(server, store);
      const key = `acct-a/${partIds(pointerOf(server)!)[1]!}`;
      if (how === '빠짐') server.parts.delete(key);
      else server.parts.get(key)!.text = server.parts.get(key)!.text.replace(/^./, 'X');
      const other = memStore();
      put(other, 1, 1);
      const o = await login(server, other, { name: 'other' });
      expect(o.d.sync.state().status).toBe('signed-out');
      expect(tierOf(other, 1)).toBe(1);
      expect(o.d.toasts.some((t) => t.includes('다 읽지 못해'))).toBe(true);
      expect(listed(server, 1)).toBe(3);
      await d.sync.reclaim();
      await settle();
      expect(tierOf(store, 1)).toBe(3);
      put(store, 1, 4 - 1, BIG + 10);
      d.sync.schedule();
      await settle();
      expect(alive(server)).toBe(true);
    });
  }

  it('같은 계정 맞추기에서 못 읽은 슬롯은 맞춘 것으로 적지 않는다 — 로그아웃이 기기 판을 올린 뒤에만 지운다', async () => {
    const server = new FakeServer();
    const a = memStore();
    put(a, 1, 1);
    const A = await login(server, a);
    await vi.advanceTimersByTimeAsync(60_000);
    const b = memStore();
    const B = await login(server, b, { name: 'b' });
    put(b, 1, 3, BIG);
    B.d.sync.schedule();
    await settle();
    server.parts.delete(`acct-a/${partIds(pointerOf(server)!)[0]!}`);
    await A.d.sync.reclaim();
    await settle();
    expect(tierOf(a, 1)).toBe(1); // 비우지 않는다
    expect(await A.d.sync.signOut()).toBeNull();
    expect(listed(server, 1)).toBe(1); // 지우기 전에 올라갔다
  });

  it('새 규칙을 게시하기 전: 그 슬롯만 못 올리고 나머지·앞 판은 그대로, 로그아웃은 막힌다 · 게시 뒤 [다시 올리기]로 올라간다', async () => {
    const server = new FakeServer();
    server.partsRule = false;
    const store = memStore();
    put(store, 1, 1);
    const { d } = await login(server, store);
    put(store, 1, 3, BIG);
    put(store, 2, 2);
    d.sync.schedule();
    await settle();
    expect(d.sync.state().status).toBe('too-big');
    expect([listed(server, 1), listed(server, 2)]).toEqual([1, 2]);
    expect(await d.sync.signOut()).toContain('내보내');
    expect(tierOf(store, 1)).toBe(3);
    server.partsRule = true;
    await d.sync.retryNow();
    await settle();
    expect(listed(server, 1)).toBe(3);
    expect(d.sync.state().status).toBe('synced');
  });

  it('규칙 파일: 본인만, 정해진 칸만, 한도 아래만', () => {
    const rules = readFileSync('firestore.rules', 'utf8');
    expect(rules).toContain('match /users/{uid}/parts/{part}');
    expect(rules).toContain("hasOnly(['slot', 'n', 'savedAt', 'text'])");
  });
});

describe('S6 두 기기가 서로 다른 슬롯을 진행', () => {
  it('목록과 원문이 어긋나지 않고, 덮인 판은 백업에, 다른 기기가 새로 만든 슬롯은 받아 온다', async () => {
    const server = new FakeServer();
    const a = memStore();
    put(a, 1, 1);
    put(a, 2, 0);
    const A = await login(server, a);
    A.fb.deaf = true;
    await vi.advanceTimersByTimeAsync(60_000);
    const b = memStore();
    const B = await login(server, b, { name: 'b' });
    put(b, 1, 3);
    put(b, 3, 2);
    B.d.sync.schedule();
    await settle();
    await vi.advanceTimersByTimeAsync(60_000);
    put(a, 2, 2);
    A.d.sync.schedule();
    await settle();
    const doc = (n: number) => (JSON.parse(server.accounts.get('acct-a')!.slots.get(n)!.text) as SaveData).evolution.tierIndex;
    for (const n of [1, 2, 3]) expect([n, listed(server, n), tierOf(a, n)]).toEqual([n, doc(n), doc(n)]);
    expect(doc(2)).toBe(2);
    expect(doc(3)).toBe(2);
    expect(JSON.parse(a.getItem(slotBackupKey(1))!).evolution.tierIndex).toBe(3);
    expect(A.d.toasts).toContain('이 기기의 진행으로 이어 합니다');
  });
});

describe('S8 시계가 틀린 기기', () => {
  const DAY = 86_400_000;
  it('3일 앞선 기기의 옛 진행이 다른 기기의 더 최근 진행을 이기지 않는다', async () => {
    const server = new FakeServer();
    const a = memStore();
    const fast = () => Date.now() + 3 * DAY;
    put(a, 1, 0, 0, fast());
    const A = await login(server, a, { skew: -3 * DAY, now: fast });
    A.fb.offline = true;
    put(a, 1, 1, 0, fast());
    A.d.sync.schedule();
    await settle();
    await vi.advanceTimersByTimeAsync(DAY);
    const b = memStore();
    const B = await login(server, b, { name: 'b' });
    put(b, 1, 3);
    B.d.sync.schedule();
    await settle();
    A.fb.offline = false;
    await A.d.sync.reclaim();
    A.d.sync.onOnline();
    await settle();
    expect(listed(server, 1)).toBe(3);
    expect(tierOf(a, 1)).toBe(3);
  });
  it('Date 머리글로 잰다 · 없거나 못 받으면 null', async () => {
    const f = (h: Record<string, string>) => (async () => ({ headers: new Headers(h) })) as unknown as typeof fetch;
    expect(await measureClockSkew('x', f({ date: new Date(5_000_000).toUTCString(), age: '10' }), () => 4_000_000)).toBe(1_010_000);
    expect(await measureClockSkew('x', f({}), () => 0)).toBeNull();
    expect(await measureClockSkew('x', (async () => { throw new Error('x'); }) as unknown as typeof fetch)).toBeNull();
  });
});

describe('S9~S14', () => {
  it('S9 저장소 접근이 막히면 메모리 저장소로 켠다', () => {
    const r = openLocalStore(() => { throw new Error('denied'); });
    expect(r.blocked).toBe(true);
    r.store.setItem('a', '1');
    expect(r.store.getItem('a')).toBe('1');
  });

  it('S10 공간이 모자라면: 지우기·백업은 실패로 알리고 그대로, 고르면 백업 없이 지운다 · 가져오기는 공간을 비워서 하고 못 하면 그대로', () => {
    const st = quotaStore();
    put(st, 1, 1, 5000);
    st.limit = st.used() + 100;
    expect(stashSlot(st, 1)).toBe(false);
    expect(deleteSlot(st, 1)).toBe(false);
    expect(applyImport(st, newSaveData('hollow', 1), 1)).toBe(false);
    expect(tierOf(st, 1)).toBe(1);
    expect(deleteSlot(st, 1, { noBackup: true })).toBe(true);
    expect(tierOf(st, 1)).toBeNull();

    const s2 = quotaStore();
    put(s2, 1, 1, 100);
    put(s2, 2, 2, 20_000);
    stashSlot(s2, 2);
    s2.limit = s2.used() + 2 * s2.getItem(slotKey(1))!.length;
    const big = newSaveData('hollow', 1);
    (big as unknown as { pad: string }).pad = noise(15_000, 9);
    expect(applyImport(s2, big, 1)).toBe(true); // 다른 슬롯 백업을 비워 쓴다
    expect(JSON.parse(s2.getItem(slotBackupKey(1))!).evolution.tierIndex).toBe(1); // 방금 남긴 백업은 지킨다
    expect(tierOf(s2, 2)).toBe(2);
  });

  it('S11 올리기 응답을 잃은 내 판은 다른 기기 판이 아니다 — 슬롯 백업을 덮지 않는다', async () => {
    const server = new FakeServer();
    const st = memStore();
    put(st, 1, 1);
    const { d, fb } = await login(server, st);
    stashSlot(st, 1, 'rebirth');
    const write = fb.backend.writeAccount;
    fb.backend.writeAccount = async (...a) => { await write(...a); throw Object.assign(new Error('x'), { code: 'deadline-exceeded' }); };
    put(st, 1, 2);
    d.sync.schedule();
    await settle(3100);
    fb.backend.writeAccount = write;
    put(st, 1, 3);
    d.sync.schedule();
    await settle(120_000);
    expect(listed(server, 1)).toBe(3);
    expect(readBackupMeta(st, 1)?.reason).toBe('rebirth');
    expect(decideSameAccount(null, { hashes: {}, latestAt: 0 }, null, 'x')).toBe('none');
  });

  it('S12 자산을 안 부르는 화면(/tools/)은 게임 셸이 되지 않는다', () => {
    const src = readFileSync('scripts/sw-template.js', 'utf8');
    expect(src).toContain('shellAssets(html).length === 0 ? false');
    expect(src).toContain("url.pathname.includes('/tools/')");
  });

  it("S13 이름이 'feast' 인 캐릭터의 이름은 그대로, 먹이는 옮긴다", () => {
    const s = newSaveData('hollow', 1);
    s.name = 'feast';
    s.meta.format = 141;
    (s as unknown as { zz: unknown }).zz = { feast: 2 };
    const r = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(r.name).toBe('feast');
    expect(r.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect((r as unknown as { zz: unknown }).zz).toEqual({ tonic: 2 });
  });

  it('S14 두 창을 동시에 열면 하나만 플레이한다', async () => {
    type C = { onmessage: ((e: { data: unknown }) => void) | null; postMessage: (m: unknown) => void; close: () => void };
    const chans: C[] = [];
    const channel = () => {
      const c: C = { onmessage: null, postMessage: (m) => chans.filter((o) => o !== c).forEach((o) => o.onmessage?.({ data: m })), close: () => void chans.splice(chans.indexOf(c), 1) };
      chans.push(c);
      return c;
    };
    const wait = () => flushAsync(5);
    for (const [t1, t2] of [[1, 1], [1, 2], [2, 1]] as const) {
      chans.length = 0;
      const r = await Promise.all([acquirePlayLock({ locks: null, channel, wait, now: () => t1 }), acquirePlayLock({ locks: null, channel, wait, now: () => t2 })]);
      expect(r.filter(Boolean)).toHaveLength(1);
    }
  });
});

it('S7 로그인이 밖에서 풀린 뒤의 진행: 다른 계정으로 로그인하면 묻고, 바꿔도 백업에 남는다', async () => {
  const server = new FakeServer();
  const st = memStore();
  put(st, 1, 1);
  const { fb, d } = await login(server, st);
  fb.setUser(null);
  put(st, 1, 3);
  fb.setUser(GOOGLE_B);
  await settle();
  expect(d.asks).toHaveLength(1);
  expect(readRescues(st).flatMap((r) => r.slots.map((s) => s.slot))).toContain(1);
});
