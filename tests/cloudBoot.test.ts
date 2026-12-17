// C.865 켤 때 로딩 화면에서 로그인·계정 판 확인 (GDD 16-4 v6.579): 기다림 결과 · 로그인 기억 없으면 SDK 안 받음 · 시간 초과 뒤 늦은 계정 판이 이어하기 슬롯을 덮지 않음
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOUD_BOOT_WAIT_MS, CloudSync, type CloudHost } from '../src/cloudSave';
import { newSaveData } from '../src/game';
import { readBackupMeta, slotSummary, touchSlot, writeSlotSave } from '../src/saveSlots';
import { device, deviceBackend, FakeServer, flushAsync, GOOGLE_A, memStore, type Store } from './helpers/cloudTest';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  vi.useRealTimers();
});

function put(store: Store, n: number, tier: number, playedAt: number): void {
  const s = newSaveData('hollow', playedAt);
  s.evolution.tierIndex = tier;
  writeSlotSave(store, s, n);
  touchSlot(store, n, playedAt);
}
const tierOf = (store: Store, n: number) => {
  const s = slotSummary(store, n);
  return s.state === 'ok' ? s.tierIndex : null;
};
const settle = async () => {
  await flushAsync();
  await vi.advanceTimersByTimeAsync(4000);
  await flushAsync();
};

/** 기기 1 이 계정 A 로 슬롯 1(tier)을 올려 둔다. 기기 2 는 그 전 판(tier 0)을 맞춘 채 로그인 기억이 남아 있다 */
async function twoDevices(clock: { t: number }) {
  const server = new FakeServer();
  const now = () => clock.t;
  const s2 = memStore();
  put(s2, 1, 0, 100);
  const d2 = device(s2, deviceBackend(server), { name: 'phone', now });
  await d2.sync.signIn({ quiet: true });
  await settle();
  // 기기 1 이 같은 계정으로 받아 더 진행 (tier 3)
  const s1 = memStore();
  const d1 = device(s1, deviceBackend(server), { name: 'pc', now });
  await d1.sync.signIn({ quiet: true });
  await settle();
  clock.t = 9000;
  put(s1, 1, 3, 9000);
  d1.sync.schedule();
  await settle();
  expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(3);
  return { server, s2, now };
}

describe('켤 때 로그인 확인 기다림 (C.865)', () => {
  it('로그인 기억이 없으면 바로 none — 백엔드(SDK)를 부르지 않는다', async () => {
    const store = memStore();
    const loadBackend = vi.fn();
    const h: CloudHost = {
      storage: store, loadBackend, build: 't', current: () => ({ slot: 0, save: null }), confirmDiscard: async () => true, onReplaced: () => {},
      notify: () => {}, deviceName: 'x', onBlocked: () => {}, onUnblocked: () => {}, online: () => true,
    };
    const sync = new CloudSync(h);
    sync.start();
    expect(await sync.ready()).toBe('none');
    expect(loadBackend).not.toHaveBeenCalled();
  });

  it('로그인 기억이 있으면 계정 판을 받은 뒤에 ready — 처음 화면 전에 이미 최신 판', async () => {
    const clock = { t: 1000 };
    const { server, s2, now } = await twoDevices(clock);
    const fb = deviceBackend(server);
    fb.setUser(GOOGLE_A);
    const d = device(s2, fb, { name: 'phone', now });
    d.sync.start();
    const r = d.sync.ready();
    await settle();
    expect(await r).toBe('ready');
    expect(tierOf(s2, 1)).toBe(3);
  });

  it('오프라인이면 offline — 로컬 세이브 그대로', async () => {
    const clock = { t: 1000 };
    const { server, s2, now } = await twoDevices(clock);
    const fb = deviceBackend(server, { offline: true });
    fb.setUser(GOOGLE_A);
    const d = device(s2, fb, { name: 'phone', now });
    d.sync.start();
    const r = d.sync.ready();
    await flushAsync();
    await vi.advanceTimersByTimeAsync(100);
    expect(await r).toBe('offline');
    expect(tierOf(s2, 1)).toBe(0);
  });

  it('시간 초과 뒤 이어하기로 플레이 중이면 늦게 온 계정 판이 덮지 않는다 — 서버 판은 슬롯 백업, 이 기기 진행을 올린다', async () => {
    const clock = { t: 1000 };
    const { server, s2, now } = await twoDevices(clock);
    const fb = deviceBackend(server);
    fb.setUser(GOOGLE_A);
    let release: () => void = () => {};
    const gate = new Promise<void>((res) => { release = res; });
    const read = fb.backend.readAccount;
    fb.backend.readAccount = async (uid) => {
      await gate;
      return read(uid);
    };
    const d = device(s2, fb, { name: 'phone', now });
    d.sync.start();
    const r = d.sync.ready();
    await vi.advanceTimersByTimeAsync(CLOUD_BOOT_WAIT_MS + 10);
    expect(await r).toBe('timeout');
    // 처음 화면 → [이어하기]: 슬롯 1 을 열었다(아직 저장 전 — 옛 규칙이면 '받기'로 판정돼 처음 화면으로 튕기고 판이 바뀐다)
    d.cur.slot = 1;
    release();
    await settle();
    expect(d.replaced).toBe(0);
    expect(tierOf(s2, 1)).toBe(0);
    expect(readBackupMeta(s2, 1)?.reason).toBe('cloud');
    expect(d.toasts).toContain('이 기기의 진행으로 이어 합니다');
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(0);
  });

  it('시간 초과 뒤라도 아직 처음 화면이면 늦게 온 계정 판을 받는다', async () => {
    const clock = { t: 1000 };
    const { server, s2, now } = await twoDevices(clock);
    const fb = deviceBackend(server);
    fb.setUser(GOOGLE_A);
    let release: () => void = () => {};
    const gate = new Promise<void>((res) => { release = res; });
    const read = fb.backend.readAccount;
    fb.backend.readAccount = async (uid) => {
      await gate;
      return read(uid);
    };
    const d = device(s2, fb, { name: 'phone', now });
    d.sync.start();
    const r = d.sync.ready();
    await vi.advanceTimersByTimeAsync(CLOUD_BOOT_WAIT_MS + 10);
    expect(await r).toBe('timeout');
    release();
    await settle();
    expect(tierOf(s2, 1)).toBe(3);
  });
});
