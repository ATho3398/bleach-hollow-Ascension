// C.616 계정 = 세이브 전체의 주인 (GDD 16-4 v6.336): 두 기기 흉내 시나리오 — ①~⑤ · 로그아웃 · 계정 바꾸기 · 게스트 연동 · 옛 문서 변환 · 큰 세이브 · 오프라인
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACCOUNT_COMMON_KEYS, CLOUD_ACCOUNT_VERSION, CLOUD_GATE_KEY, CLOUD_OWNER_KEY, CLOUD_PREF_KEY, CLOUD_SYNC_KEY, CLOUD_TEXT_MAX_BYTES, SIGN_OUT_UNSENT_TEXT, SWITCH_OFFLINE_TEXT, SWITCH_UNSENT_TEXT,
  decideSameAccount, normalizeRead, readOwner, summaryOf, textHash, type CloudDoc,
} from '../src/cloudSave';
import { newSaveData, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { serializeSave } from '../src/saveBackup';
import { readBackupMeta, slotBackupKey, slotKey, slotSummary, touchSlot, writeSlotSave } from '../src/saveSlots';
import { device, deviceBackend, FakeServer, flushAsync, GOOGLE_A, GOOGLE_B, GUEST, memStore, type Store } from './helpers/cloudTest';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  vi.useRealTimers();
});

function put(store: Store, n: number, fid: string, tier = 0, playedAt = 1000): SaveData {
  const s = newSaveData(fid, playedAt);
  s.evolution.tierIndex = tier;
  writeSlotSave(store, s, n);
  touchSlot(store, n, playedAt);
  return s;
}
const slots = (store: Store) => [1, 2, 3].filter((n) => store.getItem(slotKey(n)) !== null);
const tierOf = (store: Store, n: number) => {
  const s = slotSummary(store, n);
  return s.state === 'ok' ? s.tierIndex : null;
};
const settle = async () => {
  await flushAsync();
  await vi.advanceTimersByTimeAsync(4000);
  await flushAsync();
};

/** 서버에 계정 A 판을 만든다: 다른 기기에서 그 슬롯들로 로그인·올림 */
async function seedAccount(server: FakeServer, user: typeof GOOGLE_A, make: (store: Store) => void): Promise<void> {
  const store = memStore();
  make(store);
  const fb = deviceBackend(server, { google: user });
  const d = device(store, fb, { name: 'seed-device' });
  await d.sync.signIn({ quiet: true });
  await settle();
  expect(server.hasData(user.uid)).toBe(true);
}

describe('② 로그인 없이 만든 진행 → 빈 계정: 기기 데이터가 그 계정 것', () => {
  it('슬롯 전부가 계정에 올라가고(슬롯 문서 따로) 주인 = 그 계정, 묻지 않는다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'hollow', 2, 1000);
    put(store, 3, 'shinigami', 1, 2000);
    const fb = deviceBackend(server);
    const d = device(store, fb);
    expect(await d.sync.signIn({ quiet: true })).toBeNull();
    await settle();
    expect(d.asks).toEqual([]);
    expect(server.slotsOf('acct-a')).toEqual([1, 3]);
    const meta = server.accounts.get('acct-a')!.meta;
    expect(meta.v).toBe(CLOUD_ACCOUNT_VERSION);
    expect(meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(meta.slots.map((s) => s.summary.tierIndex)).toEqual([2, 1]);
    expect(server.writes.at(-1)!.put).toEqual([1, 3]);
    expect(readOwner(store)).toEqual({ uid: 'acct-a', anonymous: false });
    expect(slots(store)).toEqual([1, 3]);
    expect(d.sync.state().status).toBe('synced');
  });
});

describe('③ 로그인 없이 만든 진행 → 진행이 있는 계정: 경고 창', () => {
  it('[계속] = 기기 데이터를 지우고 계정 데이터로 켠다 (기기 슬롯 백업도 남기지 않음)', async () => {
    const server = new FakeServer();
    await seedAccount(server, GOOGLE_A, (s) => put(s, 2, 'hollow', 3, 500));
    const store = memStore();
    put(store, 1, 'shinigami', 0, 900);
    const d = device(store, deviceBackend(server), { discard: true });
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(d.asks).toEqual([{ guest: false }]);
    expect(slots(store)).toEqual([2]);
    expect(tierOf(store, 2)).toBe(3);
    expect(store.getItem(slotBackupKey(1))).toBeNull();
    expect(d.replaced).toBe(1);
    expect(readOwner(store)?.uid).toBe('acct-a');
    expect(server.slotsOf('acct-a')).toEqual([2]); // 서버 판은 그대로
  });

  it('[취소] = 로그인 취소, 기기 진행 그대로 · 서버도 그대로', async () => {
    const server = new FakeServer();
    await seedAccount(server, GOOGLE_A, (s) => put(s, 2, 'hollow', 3, 500));
    const writes = server.writes.length;
    const store = memStore();
    put(store, 1, 'shinigami', 0, 900);
    const d = device(store, deviceBackend(server), { discard: false });
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(d.asks).toHaveLength(1);
    expect(d.sync.state().user).toBeNull();
    expect(slots(store)).toEqual([1]);
    expect(readOwner(store)).toBeNull();
    expect(server.writes.length).toBe(writes);
    expect(d.replaced).toBe(0);
  });

  it('게스트 진행 → 진행이 있는 계정으로 연동: confirm 이 오고, [계속]이면 다시 묻지 않고 계정 데이터로', async () => {
    const server = new FakeServer();
    await seedAccount(server, GOOGLE_A, (s) => put(s, 3, 'hollow', 2, 500));
    const store = memStore();
    const fb = deviceBackend(server, { google: GOOGLE_A });
    const d = device(store, fb);
    await d.sync.signInGuest({ quiet: true });
    await settle();
    put(store, 1, 'hollow', 0, 700);
    d.sync.schedule();
    await settle();
    expect(server.slotsOf(GUEST.uid)).toEqual([1]);
    const r = await d.sync.linkAccount('google');
    expect(r.ok).toBe(false);
    expect(r.ok === false && typeof r.confirm).toBe('function');
    if (!r.ok && r.confirm) await r.confirm();
    await settle();
    expect(d.asks).toEqual([]); // 화면이 이미 물었다
    expect(d.sync.state().user?.uid).toBe('acct-a');
    expect(slots(store)).toEqual([3]);
  });
});

describe('① 같은 계정을 다른 기기에서', () => {
  it('빈 기기 = 계정 데이터로 켠다 (슬롯 전부)', async () => {
    const server = new FakeServer();
    await seedAccount(server, GOOGLE_A, (s) => {
      put(s, 1, 'hollow', 1, 100);
      put(s, 3, 'shinigami', 2, 200);
    });
    const store = memStore();
    const d = device(store, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(d.asks).toEqual([]);
    expect(slots(store)).toEqual([1, 3]);
    expect([tierOf(store, 1), tierOf(store, 3)]).toEqual([1, 2]);
    expect(d.sync.state().status).toBe('synced');
    expect(server.writes.length).toBe(1); // 받은 판을 다시 올리지 않는다
  });

  it('두 기기 번갈아: 기기 2 에서 켜면 기기 1 은 막힘(한 기기만) → 기기 1 이 되찾아 진행 → 기기 2 다시 켜면 기기 1 판을 받는다', async () => {
    const server = new FakeServer();
    const s1 = memStore();
    put(s1, 1, 'hollow', 0, 100);
    const d1 = device(s1, deviceBackend(server), { name: 'pc' });
    await d1.sync.signIn({ quiet: true });
    await settle();
    const s2 = memStore();
    const d2 = device(s2, deviceBackend(server), { name: 'phone' });
    await d2.sync.signIn({ quiet: true });
    await settle();
    expect(tierOf(s2, 1)).toBe(0);
    expect(d1.blocked).toHaveLength(1);
    // 기기 1 에서 되찾아 더 진행
    expect(await d1.sync.reclaim()).toBeNull();
    await settle();
    put(s1, 1, 'hollow', 2, 5000);
    d1.sync.schedule();
    await settle();
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(2);
    // 기기 2 를 다시 켠다 (로그인 기억으로 자동 로그인)
    const fb2b = deviceBackend(server);
    fb2b.setUser(GOOGLE_A);
    const d2b = device(s2, fb2b, { name: 'phone' });
    d2b.sync.start();
    await settle();
    expect(tierOf(s2, 1)).toBe(2);
    expect(d2b.toasts).toContain('다른 기기의 진행을 불러왔습니다');
    expect(d2b.asks).toEqual([]);
  });

  it('둘 다 바뀌었으면(막힌 사이 오프라인 진행) 되찾을 때 더 최근 쪽 — 진 쪽은 슬롯 백업(cloud)에 한 벌', async () => {
    const server = new FakeServer();
    let clock = 1000;
    const now = () => clock;
    const s1 = memStore();
    put(s1, 1, 'hollow', 0, 100);
    const d1 = device(s1, deviceBackend(server), { name: 'pc', now });
    await d1.sync.signIn({ quiet: true });
    await settle();
    const s2 = memStore();
    const fb2 = deviceBackend(server);
    const d2 = device(s2, fb2, { name: 'phone', now });
    await d2.sync.signIn({ quiet: true });
    await settle();
    // 기기 2 가 오프라인에서 진행(시각 3000) — 올리지 못한 채
    fb2.offline = true;
    clock = 3000;
    put(s2, 1, 'hollow', 1, 3000);
    d2.sync.schedule();
    await settle();
    // 그동안 기기 1 이 되찾아 더 늦게(9000) 진행·올림
    await d1.sync.reclaim();
    await settle();
    clock = 9000;
    put(s1, 1, 'hollow', 3, 9000);
    d1.sync.schedule();
    await settle();
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(3);
    // 기기 2 연결: 다른 기기가 쓰는 중 → 막힘(올리지 않음). [다시 이 기기에서 하기] → 서버 판(9000)이 더 최근 → 받고 기기 판은 백업
    fb2.offline = false;
    d2.sync.onOnline();
    await settle();
    expect(d2.sync.state().status).toBe('other-device');
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(3);
    clock = 9500;
    expect(await d2.sync.reclaim()).toBeNull();
    await settle();
    expect(tierOf(s2, 1)).toBe(3);
    expect(readBackupMeta(s2, 1)?.reason).toBe('cloud');
  });
});

describe('④⑤ 계정 A → 다른 계정 B', () => {
  it('④ B 에 진행이 있으면: A 마지막 저장을 올린 뒤 B 데이터로 켠다 — 묻지 않는다, A 는 서버에 그대로', async () => {
    const server = new FakeServer();
    await seedAccount(server, GOOGLE_B, (s) => put(s, 2, 'shinigami', 2, 300));
    const store = memStore();
    put(store, 1, 'hollow', 0, 100);
    const fb = deviceBackend(server, { google: GOOGLE_A });
    const d = device(store, fb);
    await d.sync.signIn({ quiet: true });
    await settle();
    // A 로 더 진행(아직 묶음 대기 — 올리기 전)
    put(store, 1, 'hollow', 3, 4000);
    d.sync.schedule();
    fb.st.google = GOOGLE_B;
    expect(await d.sync.switchAccount('google')).toBeNull();
    await settle();
    expect(d.asks).toEqual([]);
    expect(d.sync.state().user?.uid).toBe('acct-b');
    expect(slots(store)).toEqual([2]);
    expect(tierOf(store, 2)).toBe(2);
    expect(server.accounts.get('acct-a')!.meta.slots.map((s) => s.summary.tierIndex)).toEqual([3]);
  });

  it('⑤ B 가 비었으면: A 는 서버에 남고 B 는 빈 슬롯부터 (A 데이터를 B 로 옮기지 않는다)', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'hollow', 1, 100);
    const fb = deviceBackend(server, { google: GOOGLE_A });
    const d = device(store, fb);
    await d.sync.signIn({ quiet: true });
    await settle();
    fb.st.google = GOOGLE_B;
    await d.sync.switchAccount('google');
    await settle();
    expect(slots(store)).toEqual([]);
    expect(readOwner(store)?.uid).toBe('acct-b');
    expect(server.slotsOf('acct-a')).toEqual([1]);
    expect(server.hasData('acct-b')).toBe(false);
    // B 로 새로 시작하면 B 계정에 올라간다
    put(store, 2, 'shinigami', 0, 5000);
    d.sync.schedule();
    await settle();
    expect(server.slotsOf('acct-b')).toEqual([2]);
    expect(server.slotsOf('acct-a')).toEqual([1]);
  });

  it('오프라인이면 바꾸지 않는다 · A 마지막 저장을 못 올리면(서버 오류) 바꾸지 않는다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'hollow', 1, 100);
    const fb = deviceBackend(server, { google: GOOGLE_A });
    const d = device(store, fb);
    await d.sync.signIn({ quiet: true });
    await settle();
    fb.offline = true;
    expect(await d.sync.switchAccount('google')).toBe(SWITCH_OFFLINE_TEXT);
    fb.offline = false;
    put(store, 1, 'hollow', 2, 5000);
    d.sync.schedule();
    server.fail = 'permission-denied';
    fb.st.google = GOOGLE_B;
    expect(await d.sync.switchAccount('google')).toBe(SWITCH_UNSENT_TEXT);
    expect(d.sync.state().user?.uid).toBe('acct-a');
    expect(tierOf(store, 1)).toBe(2);
  });
});

describe('로그아웃 (GDD 16-4 v6.336)', () => {
  it('마지막 저장을 올리고 → 이 기기의 그 계정 데이터(슬롯·백업·플레이 시각) 지움 → 처음 로그인 창 기억도 지움 · 다시 로그인하면 받는다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'hollow', 0, 100);
    store.setItem(CLOUD_GATE_KEY, '{"at":1}');
    const fb = deviceBackend(server);
    const d = device(store, fb);
    await d.sync.signIn({ quiet: true });
    await settle();
    put(store, 1, 'hollow', 2, 5000);
    store.setItem(slotBackupKey(1), 'x');
    d.sync.schedule();
    expect(await d.sync.signOut()).toBeNull();
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(2);
    expect(slots(store)).toEqual([]);
    expect(store.getItem(slotBackupKey(1))).toBeNull();
    expect(store.getItem(CLOUD_OWNER_KEY)).toBeNull();
    expect(store.getItem(CLOUD_SYNC_KEY)).toBeNull();
    expect(store.getItem(CLOUD_GATE_KEY)).toBeNull();
    expect(store.getItem(CLOUD_PREF_KEY)).toBeNull();
    expect(d.replaced).toBeGreaterThan(0);
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(tierOf(store, 1)).toBe(2);
  });

  it('마지막 저장을 못 올리면 로그아웃하지 않는다 (진행이 사라지지 않게) · 막기 창의 강제 로그아웃은 된다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'hollow', 0, 100);
    const fb = deviceBackend(server);
    const d = device(store, fb);
    await d.sync.signIn({ quiet: true });
    await settle();
    put(store, 1, 'hollow', 1, 5000);
    d.sync.schedule();
    server.fail = 'unavailable';
    expect(await d.sync.signOut()).toBe(SIGN_OUT_UNSENT_TEXT);
    expect(d.sync.state().user?.uid).toBe('acct-a');
    expect(slots(store)).toEqual([1]);
    expect(await d.sync.signOut({ force: true })).toBeNull();
    expect(slots(store)).toEqual([]);
  });
});

describe('옛 문서 · 형식 · 크기', () => {
  it('옛 "문서 하나 = 슬롯 하나" 계정: 받을 때 슬롯 1로 넣고 새 꼴로 다시 올린다 (옛 칸은 사라짐)', async () => {
    const server = new FakeServer();
    const old = newSaveData('shinigami', 100);
    old.evolution.tierIndex = 2;
    const doc: CloudDoc = { format: SAVE_FORMAT_VERSION, savedAt: 777, slot: 3, device: 'old-dev', build: 'old', base: null, summary: summaryOf(old), text: serializeSave(old) };
    server.legacy.set('acct-a', doc);
    server.known.add('acct-a');
    const store = memStore();
    const d = device(store, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(slots(store)).toEqual([1]);
    expect(tierOf(store, 1)).toBe(2);
    expect(server.legacy.has('acct-a')).toBe(false);
    expect(server.accounts.get('acct-a')!.meta.v).toBe(CLOUD_ACCOUNT_VERSION);
    expect(server.slotsOf('acct-a')).toEqual([1]);
  });

  it('옛 빌드 기기(로그인 기억은 있는데 주인 기록 없음) = 그 계정의 사본으로 보고 옛 문서와 맞춘다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'hollow', 1, 100);
    put(store, 2, 'hollow', 0, 200);
    store.setItem(CLOUD_PREF_KEY, JSON.stringify(GOOGLE_A));
    store.setItem(CLOUD_SYNC_KEY, JSON.stringify({ uid: 'acct-a', slot: 1, savedAt: 150, localAt: 150, uploadedAt: 150 }));
    const legacy = newSaveData('hollow', 1);
    server.legacy.set('acct-a', { format: SAVE_FORMAT_VERSION, savedAt: 150, slot: 1, device: 'x', build: 'b', base: null, summary: summaryOf(legacy), text: serializeSave(legacy) });
    const fb = deviceBackend(server);
    fb.setUser(GOOGLE_A);
    const d = device(store, fb);
    d.sync.start();
    await settle();
    expect(readOwner(store)?.uid).toBe('acct-a');
    expect(d.asks).toEqual([]);
    expect(server.slotsOf('acct-a')).toEqual([1, 2]); // 기기 판(그 뒤 더 플레이)이 새 꼴로
  });

  it('더 새 형식 계정은 받지도 덮지도 않는다 · 문턱보다 옛 형식 슬롯은 없는 것으로', async () => {
    const server = new FakeServer();
    await seedAccount(server, GOOGLE_A, (s) => put(s, 1, 'hollow', 0, 100));
    server.accounts.get('acct-a')!.meta.format = SAVE_FORMAT_VERSION + 1;
    const writes = server.writes.length;
    const store = memStore();
    const d = device(store, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(d.sync.state().status).toBe('blocked');
    expect(slots(store)).toEqual([]);
    expect(server.writes.length).toBe(writes);
    const r = normalizeRead({ kind: 'legacy', doc: { format: 10, savedAt: 1, slot: 1, device: '', build: '', base: null, summary: { factionId: 'hollow', tierIndex: 0, expeditions: 0 }, text: '{}' } });
    expect(r?.slots).toEqual([]);
  });

  it('큰 세이브: 한 슬롯이 문서 한도를 넘으면 올리지 않고 too-big (기기에는 저장)', async () => {
    const server = new FakeServer();
    server.partsRule = false; // 새 규칙을 게시하기 전 (C.936)
    const store = memStore();
    const s = put(store, 1, 'hollow', 0, 100);
    (s as unknown as { pad: string }).pad = 'x'.repeat(CLOUD_TEXT_MAX_BYTES + 10);
    const d = device(store, deviceBackend(server));
    d.cur.slot = 1;
    d.cur.save = s;
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(d.sync.state().status).toBe('too-big');
    expect(server.hasData('acct-a')).toBe(false);
  });

  it('큰 세이브 셋 = 슬롯마다 따로 문서 (한 문서 한도 밖이어도 합쳐서는 올라간다) · 바뀐 슬롯만 다시 올린다', async () => {
    const server = new FakeServer();
    const store = memStore();
    const big = (n: number) => {
      const s = put(store, n, 'hollow', 0, 100 * n);
      s.runLog.runs = [];
      (s as unknown as { pad: string }).pad = 'y'.repeat(600_000);
      writeSlotSave(store, s, n);
    };
    big(1);
    big(2);
    big(3);
    const d = device(store, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(server.slotsOf('acct-a')).toEqual([1, 2, 3]);
    expect(server.writes.at(-1)!.put).toEqual([1, 2, 3]);
    put(store, 2, 'hollow', 1, 9000);
    d.sync.schedule();
    await settle();
    expect(server.writes.at(-1)!.put).toEqual([2]);
    expect(server.writes.at(-1)!.del).toEqual([]);
  });
});

describe('오프라인 · 서버 판을 모를 때', () => {
  it('오프라인으로 켜면(로그인 기억) 서버 판을 모르니 올리지 않는다 → 연결되면 읽어 맞추고 올린다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'hollow', 0, 100);
    const fb = deviceBackend(server);
    const d0 = device(store, fb);
    await d0.sync.signIn({ quiet: true });
    await settle();
    // 다시 켬 — 오프라인
    const fb2 = deviceBackend(server, { offline: true });
    fb2.setUser(GOOGLE_A);
    const d = device(store, fb2);
    d.sync.start();
    await settle();
    expect(d.sync.knowsServer).toBe(false);
    put(store, 1, 'hollow', 2, 5000);
    d.sync.schedule();
    await settle();
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(0);
    expect(d.sync.state().status).toBe('offline');
    fb2.offline = false;
    d.sync.onOnline();
    await settle();
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(2);
  });

  it('지운 슬롯도 계정에서 지운다 (슬롯 문서 삭제)', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, 'hollow', 0, 100);
    put(store, 2, 'hollow', 0, 200);
    const d = device(store, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    store.removeItem(slotKey(2));
    d.sync.schedule();
    await settle();
    expect(server.slotsOf('acct-a')).toEqual([1]);
    expect(server.writes.at(-1)!.del).toEqual([2]);
  });
});

describe('판정 함수 · 구조', () => {
  it('decideSameAccount: 서버가 맞춘 판 그대로면 바뀐 것만 올림 · 다른 기기 판이면 받기 · 둘 다면 더 최근', () => {
    const acc = (savedAt: number, h: string) => ({ meta: { v: 2, format: SAVE_FORMAT_VERSION, savedAt, device: 'other', build: '', base: null, slots: [{ slot: 1, savedAt, format: SAVE_FORMAT_VERSION, summary: { factionId: 'hollow', tierIndex: 0, expeditions: 0 }, hash: h }], common: {} }, slots: [] });
    const synced = { uid: 'a', savedAt: 10, hashes: { 1: 'h1' }, legacyLocalAt: null };
    expect(decideSameAccount(null, { hashes: { 1: 'h1' }, latestAt: 5 }, null, 'me')).toBe('upload');
    expect(decideSameAccount(null, { hashes: {}, latestAt: 0 }, null, 'me')).toBe('none');
    expect(decideSameAccount(acc(10, 'h1'), { hashes: { 1: 'h1' }, latestAt: 5 }, synced, 'me')).toBe('none');
    expect(decideSameAccount(acc(10, 'h1'), { hashes: { 1: 'h2' }, latestAt: 5 }, synced, 'me')).toBe('upload');
    expect(decideSameAccount(acc(20, 'h3'), { hashes: { 1: 'h1' }, latestAt: 5 }, synced, 'me')).toBe('download');
    expect(decideSameAccount(acc(20, 'h3'), { hashes: { 1: 'h2' }, latestAt: 30 }, synced, 'me')).toBe('upload-keep-cloud');
    expect(decideSameAccount(acc(20, 'h3'), { hashes: { 1: 'h2' }, latestAt: 15 }, synced, 'me')).toBe('download-keep-device');
    expect(decideSameAccount(acc(20, 'h2'), { hashes: { 1: 'h2' }, latestAt: 15 }, synced, 'me')).toBe('none');
  });

  it('해시: 같은 글 = 같은 값, 한 글자만 달라도 다르다 · 계정 공용 키 목록(기기별 설정은 넣지 않음)', () => {
    expect(textHash('abc')).toBe(textHash('abc'));
    expect(textHash('abc')).not.toBe(textHash('abd'));
    expect(ACCOUNT_COMMON_KEYS.some((k) => /settings|input|bgm|fx/.test(k))).toBe(false);
  });

  it('보안 규칙: users/{uid} 목록(정해진 칸) · slots/{1|2|3} 원문 크기 제한 · devices 그대로 · 그 밖 막힘', () => {
    const rules = readFileSync('firestore.rules', 'utf8');
    expect(rules).toContain("hasOnly(['v', 'format', 'savedAt', 'device', 'build', 'base', 'slots', 'common'])");
    expect(rules).toContain('match /slots/{slot}');
    expect(rules).toContain("slot in ['1', '2', '3']");
    expect(rules).toContain('request.resource.data.text.size() < 900000');
    expect(rules).toContain("hasOnly(['device', 'at', 'name', 'build'])");
    expect(rules).toContain('allow read, write: if false;');
  });

  it('옛 고르기 창·연동 거절 창 없음 · ③ 확인 창 문구 · 종족 분기 없음', () => {
    const view = readFileSync('src/ui/cloudView.ts', 'utf8');
    expect(view).not.toMatch(/showCloudConflict|linkRefusedDialog/);
    expect(view).toContain('이 기기의 게스트 진행은 저장되지 않고 사라집니다. 계속하시겠습니까?');
    for (const f of ['src/cloudSave.ts', 'src/cloudFirebase.ts', 'src/ui/cloudView.ts']) expect(readFileSync(f, 'utf8')).not.toMatch(/'hollow'|'shinigami'/);
    void slotBackupKey;
  });
});
