// C.904 로그인 세이브 연동 버그 (GDD 16-4, 19-3 3번): 잠들어 있던 기기가 깨어나 서버 판을 읽지 않고 다시 차지 → 옛 진행으로 서버 판(다른 기기 진행)을 덮던 것.
// 고침 = ⓐ 복귀 때 활성 기기를 읽고, 다른 기기가 썼으면 차지한 뒤 서버 판과 다시 맞춘다 ⓑ 올릴 때 '이 기기가 아는 서버 판' 위에만 쓴다(다르면 다시 읽어 맞춤)
// ⓒ 실패는 화면에 이유를 알린다(합니다체).
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOUD_RECLAIM_MIN_MS, CLOUD_STALE_CODE, CLOUD_STALE_MAX, cloudErrorToast } from '../src/cloudSave';
import { CLOUD_COLLECTION, DEVICE_COLLECTION, SLOT_SUBCOLLECTION } from '../src/config/firebase';
import { newSaveData, type SaveData } from '../src/game';
import { readBackupMeta, slotBackupKey, slotKey, slotSummary, touchSlot, writeSlotSave } from '../src/saveSlots';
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

function put(store: Store, n: number, tier: number, playedAt: number): SaveData {
  const s = newSaveData('hollow', playedAt);
  s.evolution.tierIndex = tier;
  writeSlotSave(store, s, n);
  touchSlot(store, n, playedAt);
  return s;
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
const serverTier = (server: FakeServer) => server.accounts.get(GOOGLE_A.uid)!.meta.slots[0]!.summary.tierIndex;

/** 폰이 슬롯 1(0단계)을 올린 뒤 잠들고(감시 알림 안 옴), PC 가 같은 계정으로 받아 2단계까지 진행해 올린다 */
async function phoneSleepsPcPlays() {
  const server = new FakeServer();
  const sPhone = memStore();
  put(sPhone, 1, 0, 100);
  const fbPhone = deviceBackend(server);
  const phone = device(sPhone, fbPhone, { name: 'phone' });
  await phone.sync.signIn({ quiet: true });
  await settle();
  expect(serverTier(server)).toBe(0);
  fbPhone.deaf = true; // 화면을 끄고 잠듦 — 탭은 살아 있지만 감시 알림은 오지 않는다
  const sPc = memStore();
  const pc = device(sPc, deviceBackend(server), { name: 'pc' });
  await pc.sync.signIn({ quiet: true });
  await settle();
  expect(tierOf(sPc, 1)).toBe(0);
  put(sPc, 1, 2, Date.now());
  pc.sync.schedule();
  await settle();
  expect(serverTier(server)).toBe(2);
  expect(phone.blocked).toHaveLength(0); // 폰은 모른다
  return { server, sPhone, sPc, phone, pc, fbPhone };
}

describe('C.904 두 기기 번갈아 — 잠들어 있던 기기가 깨어날 때', () => {
  it('복귀(onVisible): 다른 기기가 쓰던 계정이면 차지한 뒤 서버 판을 받는다 — 옛 진행으로 서버를 덮지 않는다', async () => {
    const { server, sPhone, phone } = await phoneSleepsPcPlays();
    const before = server.writes.length;
    await vi.advanceTimersByTimeAsync(CLOUD_RECLAIM_MIN_MS + 1000);
    phone.sync.onVisible();
    await settle();
    expect(server.active.get(GOOGLE_A.uid)!.name).toBe('phone'); // 복귀 = 켜짐(다시 차지)은 그대로
    expect(serverTier(server)).toBe(2); // PC 진행이 서버에 그대로
    expect(tierOf(sPhone, 1)).toBe(2); // 폰이 받았다
    expect(phone.toasts).toContain('다른 기기의 진행을 불러왔습니다');
    expect(server.writes.slice(before).every((w) => w.meta.slots[0]!.summary.tierIndex === 2)).toBe(true);
    expect(phone.sync.state().status).toBe('synced');
  });

  it('복귀 직후 저장이 먼저 나가도(서버 판을 다시 읽기 전) 올리지 않는다 → 맞춘 뒤 더 최근 쪽, 진 쪽은 슬롯 백업', async () => {
    const { server, sPhone, phone } = await phoneSleepsPcPlays();
    await vi.advanceTimersByTimeAsync(CLOUD_RECLAIM_MIN_MS + 1000);
    phone.sync.onVisible();
    put(sPhone, 1, 1, 200); // 폰의 옛 진행(PC 판보다 먼저 플레이)이 저장됨
    phone.sync.schedule();
    await settle();
    expect(serverTier(server)).toBe(2);
    expect(tierOf(sPhone, 1)).toBe(2);
    expect(readBackupMeta(sPhone, 1)?.reason).toBe('cloud'); // 폰의 1단계 판은 슬롯 백업에 한 벌
    expect(sPhone.getItem(slotBackupKey(1))).not.toBeNull();
  });

  it('복귀 판정 없이 바로 저장해도(잠든 탭의 타이머·pagehide): 서버 판이 아는 판과 다르면 쓰지 않고 다시 읽어 맞춘다', async () => {
    const { server, sPhone, phone } = await phoneSleepsPcPlays();
    put(sPhone, 1, 1, 200);
    phone.sync.schedule();
    await settle();
    expect(server.stale).toBe(1); // 거절된 쓰기 한 번
    expect(serverTier(server)).toBe(2); // PC 진행 그대로
    expect(tierOf(sPhone, 1)).toBe(2);
    expect(phone.toasts).toContain('다른 기기의 진행을 불러왔습니다');
    expect(phone.sync.state().lastError).toBeNull(); // 오류가 아니다
  });

  it('둘 다 바뀌었고 이 기기 쪽이 더 최근이면 이 기기 판을 올리고 서버 판은 슬롯 백업에 (서버 판을 읽은 뒤에만)', async () => {
    const { server, sPhone, phone } = await phoneSleepsPcPlays();
    await vi.advanceTimersByTimeAsync(60_000);
    put(sPhone, 1, 3, Date.now()); // PC 가 올린 뒤에 폰에서 더 진행
    phone.sync.schedule();
    await settle();
    expect(server.stale).toBe(1);
    expect(serverTier(server)).toBe(3);
    expect(readBackupMeta(sPhone, 1)?.reason).toBe('cloud'); // PC 의 2단계 판이 백업에
  });

  it('같은 기기만 쓰면 평소대로: 거절 없이 바뀐 슬롯만 올라간다', async () => {
    const server = new FakeServer();
    const st = memStore();
    put(st, 1, 0, 100);
    const d = device(st, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    for (const tier of [1, 2, 3]) {
      put(st, 1, tier, Date.now());
      d.sync.schedule();
      await settle();
      expect(serverTier(server)).toBe(tier);
    }
    await vi.advanceTimersByTimeAsync(CLOUD_RECLAIM_MIN_MS + 1000);
    const reads = server.writes.length;
    d.sync.onVisible(); // 활성 기기가 여전히 나 — 서버 판을 다시 받지 않는다
    await settle();
    expect(server.stale).toBe(0);
    expect(server.writes.length).toBe(reads);
    expect(d.replaced).toBe(0); // 복귀로 화면이 바뀌지 않는다(빈 계정 ② 로그인도 그대로)
  });

  it(`목록 문서를 읽을 수 없어 판이 계속 어긋나면 ${CLOUD_STALE_MAX}번 맞춰 본 뒤 검사 없이 쓴다 (끝없이 돌지 않는다)`, async () => {
    const server = new FakeServer();
    const st = memStore();
    put(st, 1, 0, 100);
    const fb = deviceBackend(server);
    const d = device(st, fb);
    await d.sync.signIn({ quiet: true });
    await settle();
    fb.backend.readAccount = async () => null; // 깨진 목록 문서: 읽으면 '없음'인데 서버에는 문서가 있다
    server.accounts.get(GOOGLE_A.uid)!.meta.savedAt += 1; // 아는 판과 어긋나게
    put(st, 1, 3, Date.now());
    d.sync.schedule();
    await settle();
    await settle();
    await settle();
    expect(server.stale).toBe(CLOUD_STALE_MAX);
    expect(serverTier(server)).toBe(3);
    expect(d.sync.pending).toBe(false);
  });
});

describe('C.904 열 수 없는 기기 슬롯', () => {
  it('기기 슬롯 원문이 깨져 열 수 없으면 서버의 그 슬롯 원문을 지우지 않는다 (지운 슬롯만 지운다)', async () => {
    const server = new FakeServer();
    const st = memStore();
    put(st, 1, 0, 100);
    put(st, 2, 1, 100);
    const d = device(st, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    expect([...server.accounts.get(GOOGLE_A.uid)!.slots.keys()]).toEqual([1, 2]);
    st.setItem(slotKey(2), '{깨진 원문');
    put(st, 1, 2, Date.now());
    d.sync.schedule();
    await settle();
    expect(server.writes.at(-1)!.del).toEqual([]);
    expect(server.accounts.get(GOOGLE_A.uid)!.slots.has(2)).toBe(true); // 서버 원문은 남는다
    st.removeItem(slotKey(2)); // 정말 지운 슬롯
    d.sync.schedule();
    await settle();
    expect(server.writes.at(-1)!.del).toEqual([2]);
  });
});

describe('C.904 실패는 화면에 이유를 알린다 (합니다체)', () => {
  it('올리기 권한 없음: 한 번만 알리고(재시도마다 되풀이하지 않음) · 고쳐진 뒤 다시 실패하면 다시 알린다', async () => {
    const server = new FakeServer();
    const st = memStore();
    put(st, 1, 0, 100);
    const d = device(st, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    server.fail = 'permission-denied';
    put(st, 1, 1, Date.now());
    d.sync.schedule();
    await settle();
    await vi.advanceTimersByTimeAsync(60_000); // 재시도 여러 번
    await flushAsync();
    const title = '클라우드 저장에 실패했습니다. (권한 없음)';
    expect(d.toasts.filter((t) => t === title)).toHaveLength(1);
    expect(d.sync.state().lastError).toMatchObject({ stage: 'write', code: 'permission-denied' });
    server.fail = null;
    await d.sync.retryNow();
    await settle();
    expect(d.sync.state().status).toBe('synced');
    server.fail = 'permission-denied';
    put(st, 1, 2, Date.now());
    d.sync.schedule();
    await settle();
    expect(d.toasts.filter((t) => t === title)).toHaveLength(2);
  });

  it('읽기 실패도 알린다 · 오프라인은 알리지 않는다(정상 상황)', async () => {
    const server = new FakeServer();
    server.fail = 'permission-denied';
    const d = device(memStore(), deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(d.toasts).toContain('클라우드 세이브를 불러오지 못했습니다. (권한 없음)');
    const server2 = new FakeServer();
    const fb2 = deviceBackend(server2, { offline: true });
    fb2.setUser(GOOGLE_A);
    const d2 = device(memStore(), fb2);
    d2.sync.start();
    await settle();
    expect(d2.toasts.filter((t) => t.includes('못했습니다') || t.includes('실패했습니다'))).toEqual([]);
  });

  it('문구: 단계별 제목 + 짧은 이유 + 다음에 할 일', () => {
    expect(cloudErrorToast({ stage: 'write', code: 'permission-denied' })).toEqual({ title: '클라우드 저장에 실패했습니다. (권한 없음)', meta: 'Firebase 콘솔에 보안 규칙을 다시 게시해야 합니다. 이 기기에는 저장됩니다.' });
    expect(cloudErrorToast({ stage: 'read', code: 'unavailable' }).title).toBe('클라우드 세이브를 불러오지 못했습니다. (연결 불안정)');
    expect(cloudErrorToast({ stage: 'device', code: 'deadline-exceeded' }).title).toBe('클라우드에 이 기기를 등록하지 못했습니다. (응답 없음)');
    expect(cloudErrorToast({ stage: 'sdk', code: 'TypeError' }).title).toBe('클라우드 연결을 불러오지 못했습니다. (불러오기 실패)');
    expect(cloudErrorToast({ stage: 'write', code: 'weird-code' }).title).toBe('클라우드 저장에 실패했습니다. (weird-code)');
  });
});

describe('C.904 구조 · 문서', () => {
  it('실제 백엔드: 아는 판을 주면 트랜잭션으로 확인하고 쓴다 · 서버 응답 대기 한도 · 규칙 경로 = 코드 경로', () => {
    const fb = readFileSync('src/cloudFirebase.ts', 'utf8');
    expect(fb).toContain('runTransaction');
    expect(fb).toContain('CLOUD_STALE_CODE');
    expect(fb).toContain('CLOUD_OP_TIMEOUT_MS');
    expect(CLOUD_STALE_CODE).toBe('bha/server-changed');
    const rules = readFileSync('firestore.rules', 'utf8');
    expect(rules).toContain(`match /${CLOUD_COLLECTION}/{uid}`);
    expect(rules).toContain(`match /${SLOT_SUBCOLLECTION}/{slot}`);
    expect(rules).toContain(`match /${DEVICE_COLLECTION}/{uid}`);
  });

  it('사용자 할 일 체크리스트(docs/firebase-setup.md): 익명 로그인 · 규칙 게시 · 승인 도메인 · 확인 방법', () => {
    const doc = readFileSync('docs/firebase-setup.md', 'utf8');
    for (const word of ['익명', '규칙', '게시', '승인된 도메인', 'atho3398.github.io', '확인']) expect(doc).toContain(word);
  });
});
