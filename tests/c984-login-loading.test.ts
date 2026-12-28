// C.984 로그인하면 로딩 다시 (GDD 16-4 — 사용자 2026-12-28 "로그인하고 정보 불러오기할 때 조작 못하게 로그인하면 로딩 다시해"):
// 느린 응답 중 로딩 유지 · 실패/시간 초과 → [다시 시도]/[돌아가기] · 확인 창 취소 · 기기 되찾기 · 어느 경우에도 기기·계정 세이브 보존
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOUD_BOOT_WAIT_MS, readCloudPref, readOwner, type AccountLoadPhase } from '../src/cloudSave';
import { newSaveData } from '../src/game';
import { slotKey, slotSummary, touchSlot, writeSlotSave } from '../src/saveSlots';
import { device, deviceBackend, FakeServer, flushAsync, GOOGLE_A, GOOGLE_B, memStore, type Store } from './helpers/cloudTest';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  vi.useRealTimers();
});
const put = (store: Store, n: number, tier: number, playedAt: number): void => {
  const s = newSaveData('hollow', playedAt);
  s.evolution.tierIndex = tier;
  writeSlotSave(store, s, n);
  touchSlot(store, n, playedAt);
};
const tierOf = (store: Store, n: number) => {
  const s = slotSummary(store, n);
  return s.state === 'ok' ? s.tierIndex : null;
};
const settle = async () => {
  await flushAsync();
  await vi.advanceTimersByTimeAsync(4000);
  await flushAsync();
};
/** 계정 A 에 tier 3 진행이 있는 서버 */
async function serverWithA(): Promise<FakeServer> {
  const server = new FakeServer();
  const s1 = memStore();
  put(s1, 1, 3, 500);
  const pc = device(s1, deviceBackend(server), { name: 'pc' });
  await pc.sync.signIn({ quiet: true });
  await settle();
  expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(3);
  return server;
}
/** 계정 읽기를 붙잡아 두는 기기 */
function phone(server: FakeServer, store: Store, o: { discard?: boolean } = {}) {
  const fb = deviceBackend(server);
  const gate = { open: () => {}, wait: null as Promise<void> | null };
  const hold = () => { gate.wait = new Promise<void>((r) => { gate.open = r; }); };
  const read = fb.backend.readAccount;
  fb.backend.readAccount = async (uid) => { if (gate.wait) await gate.wait; return read(uid); };
  const loads: AccountLoadPhase[] = [];
  const d = device(store, fb, { name: 'phone', loads, ...o });
  return { fb, d, loads, hold, open: () => gate.open() };
}

describe('로그인 = 로딩 다시', () => {
  it('느린 응답: 로그인 순간 로딩 → 응답이 올 때까지 그대로(아무것도 안 바뀜) → 맞춘 뒤 ready', async () => {
    const server = await serverWithA();
    const st = memStore();
    const p = phone(server, st);
    p.hold();
    await p.d.sync.signIn({ quiet: true });
    expect(p.loads).toEqual(['loading']);
    await vi.advanceTimersByTimeAsync(CLOUD_BOOT_WAIT_MS - 1000);
    expect(p.loads).toEqual(['loading']);
    expect(tierOf(st, 1)).toBeNull();
    p.open();
    await flushAsync();
    expect(p.loads).toEqual(['loading', 'ready']);
    expect(p.d.sync.accountLoad()).toBeNull();
    expect(tierOf(st, 1)).toBe(3);
  });

  it('열어 둔 슬롯은 로딩이 닫는다 — 빈 계정이면 기기 진행이 올라간 뒤 ready', async () => {
    const server = new FakeServer();
    const st = memStore();
    put(st, 1, 2, 100);
    const p = phone(server, st);
    p.d.cur.slot = 1;
    p.d.cur.save = newSaveData('hollow', 100);
    await p.d.sync.signIn({ quiet: true });
    expect(p.d.cur.save).toBeNull();
    await settle();
    expect(p.loads).toEqual(['loading', 'ready']);
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(2);
    expect(tierOf(st, 1)).toBe(2);
    expect(readOwner(st)?.uid).toBe('acct-a');
  });

  it('시간 초과 → 실패 단계, 늦게 와도 로딩 안에서 끝난다', async () => {
    const server = await serverWithA();
    const st = memStore();
    const p = phone(server, st);
    p.hold();
    await p.d.sync.signIn({ quiet: true });
    await vi.advanceTimersByTimeAsync(CLOUD_BOOT_WAIT_MS + 10);
    expect(p.loads).toEqual(['loading', 'failed']);
    p.open();
    await flushAsync();
    expect(p.loads).toEqual(['loading', 'failed', 'ready']);
    expect(tierOf(st, 1)).toBe(3);
  });

  it('읽기 실패 → [돌아가기]: 로그인만 풀리고 기기·계정 그대로. 늦게 온 판도 기기를 바꾸지 못한다', async () => {
    const server = await serverWithA();
    const st = memStore();
    put(st, 1, 1, 9000);
    const raw = st.getItem(slotKey(1));
    const p = phone(server, st);
    p.hold();
    await p.d.sync.signIn({ quiet: true });
    await vi.advanceTimersByTimeAsync(CLOUD_BOOT_WAIT_MS + 10);
    const writes = server.writes.length;
    await p.d.sync.cancelLoad();
    expect(p.loads).toEqual(['loading', 'failed', 'cancelled']);
    p.open();
    await settle();
    expect(p.d.sync.state().user).toBeNull();
    expect(readCloudPref(st)).toBeNull();
    expect(p.fb.user).toBeNull();
    expect(st.getItem(slotKey(1))).toBe(raw);
    expect(server.writes.length).toBe(writes);
    expect(p.d.asks).toEqual([]);
    expect(p.loads.at(-1)).toBe('cancelled');
  });

  it('읽기 실패 → [다시 시도] → 받는다', async () => {
    const server = await serverWithA();
    const st = memStore();
    const p = phone(server, st);
    server.fail = 'unavailable';
    await p.d.sync.signIn({ quiet: true });
    await flushAsync();
    expect(p.loads).toEqual(['loading', 'failed']);
    server.fail = null;
    await p.d.sync.retryLoad();
    await flushAsync();
    expect(p.loads).toEqual(['loading', 'failed', 'loading', 'ready']);
    expect(tierOf(st, 1)).toBe(3);
  });

  it('확인 창: 고르는 동안은 시간을 세지 않고, 취소하면 로그인 전 그대로', async () => {
    const server = await serverWithA();
    const st = memStore();
    put(st, 1, 1, 9000);
    const raw = st.getItem(slotKey(1));
    const p = phone(server, st);
    let answer: (v: boolean) => void = () => {};
    p.d.answer.discard = new Promise<boolean>((r) => { answer = r; });
    await p.d.sync.signIn({ quiet: true });
    await flushAsync();
    expect(p.loads).toEqual(['loading', 'ask']);
    await vi.advanceTimersByTimeAsync(CLOUD_BOOT_WAIT_MS * 3);
    expect(p.loads).toEqual(['loading', 'ask']);
    answer(false);
    await settle();
    expect(p.loads).toEqual(['loading', 'ask', 'cancelled']);
    expect(st.getItem(slotKey(1))).toBe(raw);
    expect(p.d.sync.state().user).toBeNull();
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(3);
  });

  it('계정 바꾸기: 올린 뒤 바꾸므로 묻지 않고 로딩 → 새 계정', async () => {
    const server = await serverWithA();
    const st = memStore();
    const p = phone(server, st);
    await p.d.sync.signIn({ quiet: true });
    await settle();
    p.loads.length = 0;
    p.fb.st.google = GOOGLE_B;
    expect(await p.d.sync.switchAccount('google')).toBeNull();
    await settle();
    expect(p.loads).toEqual(['loading', 'ready']);
    expect(p.d.asks).toEqual([]);
    expect(tierOf(st, 1)).toBeNull();
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(3);
  });

  it('켤 때 로그인 확인은 켤 때 로딩이 맡는다 — 따로 띄우지 않는다', async () => {
    const server = await serverWithA();
    const st = memStore();
    const a = phone(server, st);
    await a.d.sync.signIn({ quiet: true });
    await settle();
    a.fb.reload();
    const b = phone(server, st);
    b.fb.setUser(GOOGLE_A);
    b.d.sync.start();
    const r = b.d.sync.ready();
    await settle();
    expect(await r).toBe('ready');
    expect(b.loads).toEqual([]);
  });
});

describe('다른 기기에서 넘어오기', () => {
  it('[다시 이 기기에서 하기]: 그 기기 진행을 다 받을 때까지 로딩, 못 받고 [돌아가기]면 다시 막기 창', async () => {
    const server = await serverWithA();
    const st = memStore();
    const p = phone(server, st);
    await p.d.sync.signIn({ quiet: true });
    await settle();
    server.setActive('acct-a', { device: 'other', at: 99, name: 'pc', build: 't' });
    expect(p.d.blocked).toHaveLength(1);
    p.loads.length = 0;
    p.hold();
    expect(await p.d.sync.reclaim()).toBeNull();
    expect(p.loads).toEqual(['loading']);
    await vi.advanceTimersByTimeAsync(CLOUD_BOOT_WAIT_MS + 10);
    await p.d.sync.cancelLoad();
    expect(p.loads).toEqual(['loading', 'failed', 'blocked']);
    expect(p.d.blocked).toHaveLength(2);
    p.open();
    await settle();
    server.setActive('acct-a', server.active.get('acct-a')!); // 늦게 온 '내가 차지했다' 알림 — 맞추지 않은 채 풀리지 않는다
    expect(p.d.sync.state().status).toBe('other-device');
    expect(tierOf(st, 1)).toBe(3);
    await p.d.sync.reclaim();
    await settle();
    expect(p.loads.slice(3)).toEqual(['loading', 'ready']);
  });

  it('잠든 사이 다른 기기가 썼으면 돌아올 때 로딩부터 — 플레이 중에 갑자기 바뀌지 않는다', async () => {
    const server = await serverWithA();
    const st = memStore();
    const p = phone(server, st);
    await p.d.sync.signIn({ quiet: true });
    await settle();
    p.loads.length = 0;
    p.fb.deaf = true;
    server.setActive('acct-a', { device: 'other', at: 99, name: 'pc', build: 't' });
    await vi.advanceTimersByTimeAsync(60_000);
    p.d.sync.onVisible();
    await settle();
    expect(p.loads).toEqual(['loading', 'ready']);
  });
});

describe('화면', () => {
  const read = (f: string) => readFileSync(f, 'utf8');
  it('로딩은 켤 때와 같은 화면 · 잠긴 화면 · 게임을 닫는다(저장·올리기 없음)', () => {
    const c = read('src/ui/app/cloud.ts');
    expect(c).toContain("{ id: 'account-load', locked: true, render: () => { view = bootLoadingView(ctx.root);");
    expect(c.slice(c.indexOf('function openLoad'))).toMatch(/^[\s\S]{0,260}ctx\.titleScreen\(\);/);
    expect(read('src/ui/app/save.ts')).toContain('if (!ctx.save || ctx.slot === 0) return;');
  });
});
