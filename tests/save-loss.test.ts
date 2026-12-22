// C.933 세이브 손실 막기 (GDD 16-4): 올린 것이 확인되지 않았거나 사용자가 고르지 않았으면 기기·계정 어느 쪽 진행도 지우거나 덮지 않는다.
// 창을 띄운 채 새로고침 · 앱 종료 · 연결 끊김 · 다른 탭 · 계정 A → B · 저장 공간 부족. 가짜 서버만 쓴다
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOUD_OWNER_KEY, CLOUD_TEXT_MAX_BYTES, readOwner } from '../src/cloudSave';
import { newSaveData, type SaveData } from '../src/game';
import { loadRescueSlot } from '../src/saveBackup';
import { readRescues, slotBackupKey, slotKey, slotSummary, touchSlot, writeSlotSave } from '../src/saveSlots';
import { device, deviceBackend, FakeServer, flushAsync, GOOGLE_A, GOOGLE_B, GUEST, memStore, quotaStore, type Store } from './helpers/cloudTest';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  vi.useRealTimers();
});

function put(store: Store, n: number, fid: string, tier = 0, pad = 0): SaveData {
  const s = newSaveData(fid, 1000);
  s.evolution.tierIndex = tier;
  if (pad) (s as unknown as { pad: string }).pad = noise(pad);
  writeSlotSave(store, s, n);
  touchSlot(store, n, Date.now());
  return s;
}
/** 압축되지 않는 글 */
function noise(n: number): string {
  let x = 12345, out = '';
  while (out.length < n) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    out += String.fromCharCode(0xac00 + ((x >>> 8) % 11172));
  }
  return out;
}
const tierOf = (store: Store, n: number) => {
  const s = slotSummary(store, n);
  return s.state === 'ok' ? s.tierIndex : null;
};
const settle = async (ms = 4000) => {
  await flushAsync(60);
  await vi.advanceTimersByTimeAsync(ms);
  await flushAsync(60);
};
const serverTier = (server: FakeServer, uid: string, n = 1) => server.accounts.get(uid)?.meta.slots.find((s) => s.slot === n)?.summary.tierIndex ?? null;
/** 되돌리기 백업에 든 그 슬롯의 단계들 (최근 먼저) */
const rescuedTiers = (store: Store, n: number) => readRescues(store).flatMap((r) => r.slots.filter((s) => s.slot === n && s.kind === 'slot').map((s) => {
  const x = loadRescueSlot(store, r.id, s);
  return x.ok ? x.save.evolution.tierIndex : null;
}));
async function seed(server: FakeServer, user: typeof GOOGLE_A, tier: number, n = 1): Promise<void> {
  const store = memStore();
  put(store, n, 'hollow', tier);
  const d = device(store, deviceBackend(server, { google: user }), { name: 'seed' });
  await d.sync.signIn({ quiet: true });
  await settle();
  expect(serverTier(server, user.uid, n)).toBe(tier);
  vi.setSystemTime(Date.now() + 60_000);
}
const never = () => new Promise<boolean>(() => {});
async function loggedIn(server: FakeServer, store: Store, user = GOOGLE_A) {
  const fb = deviceBackend(server, { google: user });
  const d = device(store, fb);
  await d.sync.signIn({ quiet: true });
  await settle();
  return { fb, d };
}

describe('① 한도를 넘은 세이브', () => {
  it('로그아웃·계정 바꾸기를 막고 세이브를 지우지 않는다 · 이유와 할 일(내보내기)을 말한다', async () => {
    const server = new FakeServer();
    server.partsRule = false; // 새 규칙을 게시하기 전 (C.936: 게시 뒤에는 조각으로 올라간다)
    const store = memStore();
    put(store, 1, 'hollow', 1);
    const { d, fb } = await loggedIn(server, store);
    put(store, 1, 'hollow', 3, CLOUD_TEXT_MAX_BYTES);
    d.sync.schedule();
    await settle();
    expect(d.sync.state().status).toBe('too-big');
    const err = await d.sync.signOut();
    expect(err).toContain('내보내');
    expect(err).toContain('너무 커');
    expect(d.sync.state().user?.uid).toBe('acct-a');
    expect(tierOf(store, 1)).toBe(3);
    fb.st.google = GOOGLE_B;
    expect(await d.sync.switchAccount('google')).toContain('내보내');
    expect(d.sync.state().user?.uid).toBe('acct-a');
    expect(tierOf(store, 1)).toBe(3);
    expect(serverTier(server, 'acct-a')).toBe(1); // 서버의 옛 판은 그대로
  });

  it('한 슬롯이 커도 다른 슬롯은 올라가고, 큰 슬롯의 서버 판은 목록에서 빠지지 않는다 · 같은 알림을 되풀이하지 않는다', async () => {
    const server = new FakeServer();
    server.partsRule = false; // 새 규칙을 게시하기 전 (C.936: 게시 뒤에는 조각으로 올라간다)
    const store = memStore();
    put(store, 1, 'hollow', 1);
    const { d } = await loggedIn(server, store);
    put(store, 1, 'hollow', 3, CLOUD_TEXT_MAX_BYTES);
    put(store, 2, 'hollow', 2);
    d.sync.schedule();
    await settle();
    d.sync.schedule();
    await settle();
    expect(serverTier(server, 'acct-a', 1)).toBe(1);
    expect(serverTier(server, 'acct-a', 2)).toBe(2);
    expect(server.accounts.get('acct-a')!.slots.size).toBe(2);
    expect(d.sync.state().status).toBe('too-big');
    expect(d.toasts.filter((t) => t.includes('너무 커'))).toHaveLength(1);
  });
});

describe('② 확인 창을 띄운 채 새로고침·앱 종료', () => {
  for (const guest of [false, true]) {
    it(`${guest ? '게스트' : '로그인 없이'} 진행: 다음에 켤 때 다시 묻는다 — 답하기 전에는 어느 쪽도 그대로`, async () => {
      const server = new FakeServer();
      await seed(server, GOOGLE_A, 3);
      const store = memStore();
      const fb = deviceBackend(server);
      const d1 = device(store, fb);
      if (guest) {
        await d1.sync.signInGuest({ quiet: true });
        await settle();
      }
      put(store, 1, 'shinigami', 0);
      d1.answer.discard = never();
      await d1.sync.signIn({ quiet: true });
      await settle();
      expect(d1.asks).toEqual([{ guest }]);
      const writes = server.writes.length;
      // 새로고침 (Firebase 로그인은 남아 있다)
      fb.reload();
      const d2 = device(store, fb);
      d2.answer.discard = never();
      d2.sync.start();
      await settle();
      expect(d2.asks).toEqual([{ guest }]);
      expect(await d2.sync.ready()).toBe('ready'); // 켤 때 로딩은 창 때문에 멈추지 않는다
      d2.sync.schedule();
      await d2.sync.flush();
      d2.sync.onOnline();
      await settle();
      expect(tierOf(store, 1)).toBe(0);
      expect(serverTier(server, 'acct-a')).toBe(3);
      expect(server.writes.filter((w) => w.uid === 'acct-a').length).toBe(server.writes.slice(0, writes).filter((w) => w.uid === 'acct-a').length);
      // 다시 켜서 [취소] = 기기 진행 그대로
      fb.reload();
      const d3 = device(store, fb, { discard: false });
      d3.sync.start();
      await settle();
      expect(d3.sync.state().user).toBeNull();
      expect(tierOf(store, 1)).toBe(0);
      // 다시 로그인해서 [계속] = 계정 판 + 되돌리기 백업
      fb.reload();
      const d4 = device(store, fb, { discard: true });
      await d4.sync.signIn({ quiet: true });
      await settle();
      expect(tierOf(store, 1)).toBe(3);
      expect(rescuedTiers(store, 1)).toEqual([0]);
      expect(serverTier(server, 'acct-a')).toBe(3);
    });
  }

  it('빈 계정으로 옮기는 중 새로고침: 올리기 전에는 주인을 바꾸지 않는다 — 그 사이 계정에 진행이 생기면 덮지 않고 묻는다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'shinigami', 0);
    const fb = deviceBackend(server);
    const write = fb.backend.writeAccount;
    fb.backend.writeAccount = async () => { throw Object.assign(new Error('x'), { code: 'unavailable' }); };
    const d1 = device(store, fb);
    await d1.sync.signIn({ quiet: true });
    await flushAsync(60);
    expect(readOwner(store)).toBeNull();
    await seed(server, GOOGLE_A, 3);
    fb.backend.writeAccount = write;
    fb.reload();
    const d2 = device(store, fb, { discard: false });
    d2.sync.start();
    await settle();
    expect(d2.asks).toHaveLength(1);
    expect(tierOf(store, 1)).toBe(0);
    expect(serverTier(server, 'acct-a')).toBe(3);
  });
});

describe('③ 로그인 직후 읽기 실패 → 연결이 돌아옴', () => {
  for (const guest of [false, true]) {
    it(`${guest ? '게스트' : '로그인 없이'} 진행: 확인 창을 띄운다`, async () => {
      const server = new FakeServer();
      await seed(server, GOOGLE_A, 3);
      const store = memStore();
      const fb = deviceBackend(server);
      const d = device(store, fb, { discard: false });
      if (guest) {
        await d.sync.signInGuest({ quiet: true });
        await settle();
      }
      put(store, 1, 'shinigami', 0);
      server.fail = 'unavailable';
      await d.sync.signIn({ quiet: true });
      await flushAsync(60);
      server.fail = null;
      d.sync.onOnline();
      await settle();
      expect(d.asks).toEqual([{ guest }]);
      expect(tierOf(store, 1)).toBe(0);
      expect(serverTier(server, 'acct-a')).toBe(3);
    });
  }

  it('연동 창에서 [계속]을 눌렀어도 읽기에 실패했으면 다시 묻는다 (그 사이 더 플레이한 진행)', async () => {
    const server = new FakeServer();
    await seed(server, GOOGLE_A, 3);
    const store = memStore();
    const fb = deviceBackend(server);
    const d = device(store, fb, { discard: false });
    await d.sync.signInGuest({ quiet: true });
    await settle();
    put(store, 1, 'shinigami', 0);
    const r = await d.sync.linkAccount('google');
    expect(r.ok).toBe(false);
    server.fail = 'unavailable';
    if (!r.ok) await r.confirm!();
    await flushAsync(60);
    put(store, 1, 'shinigami', 2);
    server.fail = null;
    d.sync.onOnline();
    await settle();
    expect(d.asks).toHaveLength(1);
    expect(tierOf(store, 1)).toBe(2);
  });
});

describe('계정 A → B', () => {
  it('A 로그인이 풀린 사이의 진행(못 올림)이 있으면 B 로 바꾸기 전에 묻는다 · 취소하면 그대로 남아 A 로 다시 들어가 올린다', async () => {
    for (const bHas of [true, false]) {
      const server = new FakeServer();
      if (bHas) await seed(server, GOOGLE_B, 3);
      const store = memStore();
      put(store, 1, 'hollow', 1);
      const { d, fb } = await loggedIn(server, store);
      fb.setUser(null); // 토큰 만료 등으로 로그인이 풀림
      put(store, 1, 'hollow', 2);
      fb.st.google = GOOGLE_B;
      d.answer.discard = false;
      await d.sync.signIn({ quiet: true });
      await settle();
      expect(d.asks).toEqual([{ guest: false, other: true }]);
      expect(tierOf(store, 1)).toBe(2);
      fb.st.google = GOOGLE_A;
      await d.sync.signIn({ quiet: true });
      await settle();
      expect(serverTier(server, 'acct-a')).toBe(2);
      expect(serverTier(server, 'acct-b')).toBe(bHas ? 3 : null);
    }
  });

  it('다 올렸으면 묻지 않고 바꾸고, 바꾸기 전 판은 이 기기 백업에 남는다', async () => {
    const server = new FakeServer();
    await seed(server, GOOGLE_B, 3);
    const store = memStore();
    put(store, 1, 'hollow', 1);
    const { d, fb } = await loggedIn(server, store);
    fb.st.google = GOOGLE_B;
    expect(await d.sync.switchAccount('google')).toBeNull();
    await settle();
    expect(d.asks).toEqual([]);
    expect(tierOf(store, 1)).toBe(3);
    expect(rescuedTiers(store, 1)).toEqual([1]);
    expect(serverTier(server, 'acct-a')).toBe(1);
  });
});

describe('다른 탭', () => {
  it('한 탭이 계정을 B 로 바꾸면, A 의 슬롯을 열어 둔 다른 탭은 그 판을 B 에 올리거나 덮지 않고 닫는다', async () => {
    const server = new FakeServer();
    await seed(server, GOOGLE_B, 3);
    const store = memStore();
    put(store, 1, 'hollow', 1);
    const t1 = await loggedIn(server, store);
    const fb2 = deviceBackend(server);
    fb2.setUser(GOOGLE_A);
    const t2 = device(store, fb2);
    t2.sync.start();
    await settle();
    t2.cur.slot = 1;
    t2.cur.save = newSaveData('hollow', 1000);
    t2.cur.save.evolution.tierIndex = 2; // 아직 저장하지 않은 진행
    t1.fb.st.google = GOOGLE_B;
    // 탭 2 의 진행은 메모리에만 있다
    expect(await t1.d.sync.switchAccount('google')).toBeNull();
    await settle();
    expect(tierOf(store, 1)).toBe(3);
    // 앱의 persist 가 저장하기 전에 묻는다
    expect(t2.sync.replacedElsewhere()).toBe(true);
    expect(t2.replaced).toBe(1);
    expect(t2.cur.save).toBeNull();
    expect(rescuedTiers(store, 1)).toContain(2);
    fb2.setUser(GOOGLE_B); // 로그인도 탭끼리 맞춰진다
    await settle();
    expect(serverTier(server, 'acct-b')).toBe(3);
    expect(serverTier(server, 'acct-a')).toBe(1);
    expect(t2.sync.replacedElsewhere()).toBe(false);
  });

  it('저장이 없어도: 다른 탭의 로그인 알림만 와도 열어 둔 A 판이 B 를 덮지 않는다', async () => {
    const server = new FakeServer();
    await seed(server, GOOGLE_B, 3);
    const store = memStore();
    put(store, 1, 'hollow', 1);
    const t1 = await loggedIn(server, store);
    const fb2 = deviceBackend(server);
    fb2.setUser(GOOGLE_A);
    const t2 = device(store, fb2);
    t2.sync.start();
    await settle();
    t2.cur.slot = 1;
    t2.cur.save = newSaveData('hollow', 1000);
    t1.fb.st.google = GOOGLE_B;
    expect(await t1.d.sync.switchAccount('google')).toBeNull();
    fb2.setUser(GOOGLE_B);
    await settle();
    expect(serverTier(server, 'acct-b')).toBe(3);
    expect(t2.replaced).toBe(1);
  });
});

describe('되돌리기 백업 · 저장 공간 부족', () => {
  it('로그아웃(정상·게스트·막기 창)은 지우기 전에 백업을 남긴다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'hollow', 1);
    const { d } = await loggedIn(server, store);
    expect(await d.sync.signOut()).toBeNull();
    expect(tierOf(store, 1)).toBeNull();
    expect(rescuedTiers(store, 1)).toEqual([1]);
    await d.sync.signInGuest({ quiet: true });
    await settle();
    put(store, 2, 'hollow', 2);
    expect(d.sync.state().user?.uid).toBe(GUEST.uid);
    expect(await d.sync.signOut()).toBeNull();
    expect(rescuedTiers(store, 2)).toEqual([2]);
    expect(readRescues(store).map((r) => r.synced)).toEqual([false, true]);
  });

  it('백업을 남길 공간이 없으면 지우지 않고, 로그인도 유지한다', async () => {
    const server = new FakeServer();
    const store = quotaStore();
    put(store, 1, 'hollow', 1, 20_000);
    const { d } = await loggedIn(server, store);
    store.limit = store.used() + 500;
    const err = await d.sync.signOut();
    expect(err).toContain('저장 공간');
    expect(err).toContain('내보내');
    expect(tierOf(store, 1)).toBe(1);
    expect(d.sync.state().user?.uid).toBe('acct-a');
    expect(readRescues(store)).toEqual([]);
    store.limit = Infinity;
    expect(await d.sync.signOut()).toBeNull();
    expect(tierOf(store, 1)).toBeNull();
  });

  it('계정 판을 쓰다가 공간이 모자라면 기기를 원래대로 돌리고, 반쪽 판으로 서버를 덮지 않는다', async () => {
    const server = new FakeServer();
    const store = quotaStore();
    put(store, 1, 'hollow', 1);
    put(store, 3, 'hollow', 1);
    const { d } = await loggedIn(server, store);
    // 다른 기기가 슬롯 1·2·3 을 큰 판으로 올렸다
    const s2 = memStore();
    const o = await loggedIn(server, s2);
    put(s2, 1, 'hollow', 2);
    put(s2, 2, 'hollow', 2, 50_000);
    put(s2, 3, 'hollow', 2);
    o.d.sync.schedule();
    await settle();
    expect(server.slotsOf('acct-a')).toEqual([1, 2, 3]);
    store.limit = store.used() + 30_000;
    await d.sync.reclaim();
    await settle();
    expect([1, 2, 3].map((n) => tierOf(store, n))).toEqual([1, null, 1]);
    d.sync.schedule();
    await settle();
    expect([1, 2, 3].map((n) => serverTier(server, 'acct-a', n))).toEqual([2, 2, 2]);
    expect(readOwner(store)?.uid).toBe('acct-a');
    store.limit = Infinity;
    await d.sync.retryNow();
    await settle();
    expect([1, 2, 3].map((n) => tierOf(store, n))).toEqual([2, 2, 2]);
  });

  it('진 서버 판을 백업에 못 남기면 서버를 덮지 않는다', async () => {
    const server = new FakeServer();
    const store = quotaStore();
    put(store, 1, 'hollow', 1);
    const { d } = await loggedIn(server, store);
    const s2 = memStore();
    const o = await loggedIn(server, s2);
    put(s2, 1, 'hollow', 2, 50_000);
    o.d.sync.schedule();
    await settle();
    expect(serverTier(server, 'acct-a')).toBe(2);
    vi.setSystemTime(Date.now() + 60_000);
    put(store, 1, 'hollow', 3); // 막힌 사이 이 기기에서 더 최근에 플레이
    store.limit = store.used() + 10_000;
    await d.sync.reclaim();
    await settle();
    expect(serverTier(server, 'acct-a')).toBe(2);
    expect(tierOf(store, 1)).toBe(3);
    store.limit = Infinity;
    await d.sync.retryNow();
    await settle();
    expect(serverTier(server, 'acct-a')).toBe(3);
    expect(store.getItem(slotBackupKey(1))!.length).toBeGreaterThan(40_000);
  });

  it('열 수 없는(깨진) 슬롯이 있으면 로그아웃을 막고 원문을 지우지 않는다 · 서버 목록의 그 슬롯도 남긴다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'hollow', 1);
    put(store, 2, 'hollow', 2);
    const { d } = await loggedIn(server, store);
    store.setItem(slotKey(2), '{"broken');
    put(store, 1, 'hollow', 3);
    d.sync.schedule();
    await settle();
    expect(serverTier(server, 'acct-a', 1)).toBe(3);
    expect(serverTier(server, 'acct-a', 2)).toBe(2);
    expect(await d.sync.signOut()).toContain('열 수 없는 슬롯');
    expect(store.getItem(slotKey(2))).toBe('{"broken');
    expect(store.getItem(CLOUD_OWNER_KEY)).not.toBeNull();
  });

  it('되돌리기 백업이 쓰는 압축 덩어리는 정리해도 남는다 (긴 런 로그)', async () => {
    const server = new FakeServer();
    const store = memStore();
    const s = put(store, 1, 'hollow', 1);
    s.runLog.absorbs = Array.from({ length: 200 }, (_, i) => ({ id: i })) as never;
    writeSlotSave(store, s, 1);
    const { d } = await loggedIn(server, store);
    expect(await d.sync.signOut()).toBeNull();
    put(store, 1, 'hollow', 0); // 새로 시작
    const r = readRescues(store)[0]!;
    const x = loadRescueSlot(store, r.id, r.slots[0]!);
    expect(x.ok && x.save.runLog.absorbs.length).toBe(200);
  });
});
