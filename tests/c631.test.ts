// C.631 (GDD 13-1 v6.334 튜토리얼 건너뛰기 — 긴급 버그): 사용자 "튜토 건너뛰기 어디감. 내 계정으로 한번 다 깼는데 왜 안떠 건너뛰기"
// 원인: '한 번 마침' 기록이 이 기기 열쇠 + 지금 슬롯만 보고, 계정 흐름(받기·로그아웃)이 계정에 기록이 없으면 기기 열쇠를 지웠다. 마친 슬롯 위에 새 게임을 만들면(덮어쓰기 = 백업) 기록이 사라졌다.
// 고침: 기록 = 기기 열쇠 OR 기기 슬롯·슬롯 백업 중 마침 OR 계정 common OR 계정 슬롯 요약 중 마침. 계정에 없다는 이유로 지우지 않는다 — 다른 계정으로 바꿀 때만 그 계정 값으로.
// 시험마다 마지막에 '새 슬롯'(튜토리얼 중)을 만들고 버튼 조건(tutorialDoneHere)을 본다
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyAccountToDevice, ACCOUNT_COMMON_KEYS, summaryOf, type CloudAccount, type CloudDoc } from '../src/cloudSave';
import { newSaveData, SAVE_FORMAT_VERSION, tutorialFinished, tutorialInProgress, type SaveData } from '../src/game';
import { serializeSave } from '../src/saveBackup';
import { markTutorialDoneHere, slotBackupKey, slotKey, stashSlot, touchSlot, TUTORIAL_DONE_KEY, tutorialDoneHere, writeSlotSave } from '../src/saveSlots';
import { skipTutorial } from '../src/tutorialSkip';
import { device, deviceBackend, FakeServer, flushAsync, GOOGLE_A, GOOGLE_B, memStore, type Store } from './helpers/cloudTest';
import { uiSource } from './helpers/uiSource';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  vi.useRealTimers();
});
const settle = async () => {
  await flushAsync();
  await vi.advanceTimersByTimeAsync(4000);
  await flushAsync();
};

/** 튜토리얼을 끝까지 마친 세이브 (건너뛰기 = 끝까지 한 것과 같은 상태) */
const finished = (fid = 'hollow', t = 1000): SaveData => {
  const s = newSaveData(fid, t);
  skipTutorial(s, t, 7);
  return s;
};
/** 슬롯에 넣고(화면 persist 처럼 마쳤으면 기록도) */
const put = (store: Store, n: number, s: SaveData, t = 1000, mark = true) => {
  writeSlotSave(store, s, n);
  touchSlot(store, n, t);
  if (mark && !tutorialInProgress(s) && s.help.tutorialSeen) markTutorialDoneHere(store, t);
};
/** 새 슬롯(종족·이름 고른 직후 = 홈 안내 차례)을 만들고, 그 방에서 건너뛰기 버튼 조건을 본다 */
const newSlotShowsSkip = (store: Store, n: number): boolean => {
  const s = newSaveData('shinigami', 9000);
  expect(tutorialInProgress(s)).toBe(true);
  put(store, n, s, 9000, false);
  return tutorialDoneHere(store);
};

describe('실제 사용자 경로 — 새 슬롯 방에서 건너뛰기 버튼 (C.631)', () => {
  it('(a) 로그인 없이: 슬롯 1 마침 → 새 슬롯 2', () => {
    const store = memStore();
    put(store, 1, finished(), 1000, false); // 기록 없이 옛 세이브만(C.623 전에 마침)
    expect(newSlotShowsSkip(store, 2)).toBe(true);
  });

  it('(a-2) 마친 슬롯 위에 새 게임(덮어쓰기): 기록이 없던 옛 세이브여도 덮기 전에 기록 · 이미 덮였으면 슬롯 백업에서 찾는다', () => {
    const store = memStore();
    put(store, 1, finished(), 1000, false);
    stashSlot(store, 1, 'overwrite'); // 화면 새 게임이 덮기 전에 하는 것
    expect(store.getItem(TUTORIAL_DONE_KEY)).not.toBeNull();
    expect(newSlotShowsSkip(store, 1)).toBe(true);
    // 고치기 전에 이미 덮인 기기: 기록 없음 + 슬롯 백업에 마친 판
    const old = memStore();
    old.setItem(slotBackupKey(1), serializeSave(finished()));
    expect(newSlotShowsSkip(old, 1)).toBe(true);
  });

  it('(b) 로그인 상태: 슬롯 1 마침이 계정에 올라간다(요약 tutorialDone·공용 키) → 새 슬롯 2', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, finished());
    const d = device(store, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    const meta = server.accounts.get('acct-a')!.meta;
    expect(meta.slots[0]!.summary.tutorialDone).toBe(true);
    expect(meta.common[TUTORIAL_DONE_KEY]).toBe(store.getItem(TUTORIAL_DONE_KEY));
    expect(newSlotShowsSkip(store, 2)).toBe(true);
  });

  it('(c) 로그인 상태 + 올리기가 계속 실패(permission-denied): 기기 기록으로 그대로 · 다시 켜도 그대로', async () => {
    const server = new FakeServer();
    server.fail = 'permission-denied';
    const store = memStore();
    put(store, 1, finished());
    const d = device(store, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(server.accounts.has('acct-a')).toBe(false);
    expect(newSlotShowsSkip(store, 2)).toBe(true);
    const again = device(store, deviceBackend(server));
    await again.sync.signIn({ quiet: true });
    await settle();
    expect(tutorialDoneHere(store)).toBe(true);
  });

  it('(d) 다른 기기에서 같은 계정 로그인 → 새 슬롯: 계정 공용 키·요약으로 켜진다 (마친 슬롯을 덮어 계정에 원문이 없어도)', async () => {
    const server = new FakeServer();
    const s1 = memStore();
    put(s1, 1, finished());
    const d1 = device(s1, deviceBackend(server));
    await d1.sync.signIn({ quiet: true });
    await settle();
    // 기기 1 에서 마친 슬롯 위에 새 게임 → 계정에는 튜토리얼 중인 슬롯만
    stashSlot(s1, 1, 'overwrite');
    put(s1, 1, newSaveData('hollow', 5000), 5000, false);
    d1.sync.schedule();
    await settle();
    expect(server.accounts.get('acct-a')!.meta.slots.every((m) => !m.summary.tutorialDone)).toBe(true);
    const s2 = memStore();
    const d2 = device(s2, deviceBackend(server), { name: 'phone' });
    await d2.sync.signIn({ quiet: true });
    await settle();
    expect(newSlotShowsSkip(s2, 2)).toBe(true);
  });

  it('(d-2) 계정 공용 키가 없는 옛 판(C.623 전 올림)이어도 계정 슬롯 원문이 마쳤으면 켜진다', async () => {
    const server = new FakeServer();
    const s1 = memStore();
    put(s1, 1, finished(), 1000, false);
    const d1 = device(s1, deviceBackend(server));
    await d1.sync.signIn({ quiet: true });
    await settle();
    const meta = server.accounts.get('acct-a')!.meta;
    meta.common = {};
    for (const m of meta.slots) delete m.summary.tutorialDone; // 옛 요약
    const s2 = memStore();
    const d2 = device(s2, deviceBackend(server), { name: 'phone' });
    await d2.sync.signIn({ quiet: true });
    await settle();
    expect(newSlotShowsSkip(s2, 2)).toBe(true);
  });

  it('(e) 옛 꼴 계정 문서(슬롯 하나) + 마친 세이브 → 받은 뒤 새 슬롯', async () => {
    const server = new FakeServer();
    const old = finished('shinigami', 100);
    const doc: CloudDoc = { format: SAVE_FORMAT_VERSION, savedAt: 777, slot: 3, device: 'old-dev', build: 'old', base: null, summary: summaryOf(old), text: serializeSave(old) };
    server.legacy.set('acct-a', doc);
    server.known.add('acct-a');
    const store = memStore();
    const d = device(store, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(store.getItem(slotKey(1))).not.toBeNull();
    expect(newSlotShowsSkip(store, 2)).toBe(true);
  });
});

describe('마친 판정 — 정식 원정을 다녀온 옛 세이브 (C.631)', () => {
  it("첫 원정이 튜토리얼 원정이 아니라 'first-run' 이 남은 옛 세이브도 마친 슬롯으로 센다 · 그 세이브엔 버튼·건너뛰기가 없다", () => {
    const s = newSaveData('hollow', 1000);
    s.help.tutorialSeen = true;
    s.runLog.runs.push({ ...(finished().runLog.runs[0]!), tutorial: false });
    expect(tutorialInProgress(s)).toBe(true); // 옛 안내 차례가 남아 있다
    expect(tutorialFinished(s)).toBe(true);
    expect(skipTutorial(s, 2000, 7)).toBe(false);
    const store = memStore();
    put(store, 1, s, 1000, false);
    expect(newSlotShowsSkip(store, 2)).toBe(true);
    expect(uiSource('app')).toContain('tutorialRunning(save) && !tutorialFinished(save) && tutorialDoneHere(store)');
  });
});

describe('계정 흐름이 기록을 지우지 않는다 · 다른 계정일 때만 그 계정 값 (C.631)', () => {
  const acc = (o: { common?: Record<string, string>; done?: boolean } = {}): CloudAccount => ({
    meta: {
      v: 2, format: SAVE_FORMAT_VERSION, savedAt: 1000, device: 'other', build: '', base: null, common: o.common ?? {},
      slots: [{ slot: 1, savedAt: 1000, format: SAVE_FORMAT_VERSION, summary: { factionId: 'hollow', tierIndex: 0, expeditions: 0, ...(o.done ? { tutorialDone: true as const } : {}) }, hash: 'h' }],
    },
    slots: [{ slot: 1, savedAt: 1000, format: SAVE_FORMAT_VERSION, base: null, summary: { factionId: 'hollow', tierIndex: 0, expeditions: 0 }, text: serializeSave(newSaveData('hollow', 1000)), hash: 'h' } as never],
  });

  it('같은 계정 받기(keepBackups): 계정에 기록이 없어도 기기 기록 그대로', () => {
    const store = memStore();
    markTutorialDoneHere(store, 500);
    expect(applyAccountToDevice(store, acc(), { keepBackups: true })).toBe('ok');
    expect(tutorialDoneHere(store)).toBe(true);
  });

  it('다른 계정으로: 그 계정 값(없으면 꺼짐) — 단 그 계정 슬롯 요약에 마친 슬롯이 있으면 켬', () => {
    const store = memStore();
    markTutorialDoneHere(store, 500);
    expect(applyAccountToDevice(store, acc())).toBe('ok');
    expect(store.getItem(TUTORIAL_DONE_KEY)).toBeNull();
    expect(applyAccountToDevice(store, acc({ done: true }))).toBe('ok');
    expect(tutorialDoneHere(store)).toBe(true);
    expect(ACCOUNT_COMMON_KEYS).toContain(TUTORIAL_DONE_KEY);
  });

  it('로그아웃 → 같은 계정으로 다시 로그인: 계정에 기록이 없어도(올리기 실패 등) 그대로 · 다른 계정 B 로그인이면 B 값', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, finished());
    const fb = deviceBackend(server);
    const d = device(store, fb);
    await d.sync.signIn({ quiet: true });
    await settle();
    // 계정 판에서 기록을 뺀다(옛 클라이언트가 올린 판 흉내) — 마친 슬롯도 튜토리얼 중인 것으로 바꿔 둔다
    put(store, 1, newSaveData('hollow', 3000), 3000, false);
    d.sync.schedule();
    await settle();
    server.accounts.get('acct-a')!.meta.common = {};
    server.fail = 'permission-denied'; // 올리기가 계속 실패하는 상태(콘솔 옛 규칙) — 막기 창의 강제 로그아웃
    expect(await d.sync.signOut({ force: true })).toBeNull();
    server.fail = null;
    expect(store.getItem(slotKey(1))).toBeNull();
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(newSlotShowsSkip(store, 2)).toBe(true);
    // 로그아웃 뒤 다른 계정 B(기록 없음)로 들어오면 B 값 = 꺼짐
    expect(await d.sync.signOut()).toBeNull();
    fb.st.google = GOOGLE_B;
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(store.getItem(TUTORIAL_DONE_KEY)).toBeNull();
  });
});
