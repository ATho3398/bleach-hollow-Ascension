// C.623 (GDD 13-1 v6.334 — 사용자 2026-12-02 "그리고 한 계정에서, 첫 튜토 끝내면, 그 이후로 새 슬롯으로 만들어도 튜토리얼 건너뛸 수 있게 해. 튜토리얼 건너뛰기 버튼 만들어서,
// 건너뛰기 누르면 정말 건너뛰겠습니까? 하고, 튜토에서 얻는 보상은 그대로 주셈.(올스텟+3, 구급상자 등)"):
// ① 슬롯 공용 '한 번 마침' 기록 ② 건너뛴 세이브 = 끝까지 한 세이브 (다른 점 = 런 로그 tutorialSkipped 하나) — 어느 단계에서 눌러도 ③ 화면 버튼·확인 창·처음 하는 계정엔 없음
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import type { FoodId } from '../src/engine/faction';
import { advance, branchChoices, chooseAbsorb, createExpedition, enterBranchNode, finishBattle, resolveEvent, startBattle } from '../src/engine/expedition';
import { guidePending, markGuideDone, markTutorialSeen, queueGuide } from '../src/engine/tutorial';
import {
  claimTutorialGoals, departCareOf, departHpOf, feedNest, finishGuide, newSaveData, nextRunId, recordExpedition, statBonusOf, tutorialFinished, tutorialInProgress, type SaveData,
} from '../src/game';
import { grantCureReward, grantFirstMealReward, grantRecoverFood, recoverCure, recoverFeedDone, recoverGrantBag, recoverSpa } from '../src/recoverTutorial';
import { markTutorialDoneHere, slotKey, TUTORIAL_DONE_KEY, tutorialDoneHere, writeSlotSave } from '../src/saveSlots';
import { skipTutorial, tutorialStage } from '../src/tutorialSkip';
import { uiSource } from './helpers/uiSource';

const T0 = Date.UTC(2026, 11, 2, 10, 0, 0);
const SEED = 4242;
const mem = () => {
  const m = new Map<string, string>();
  return { m, store: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } };
};
const fresh = (fid = 'hollow'): SaveData => {
  const s = newSaveData(fid, T0);
  queueGuide(s.help, 'birth'); // 화면이 새 세이브에 넣는 탄생 연출 차례 (app.ts)
  return s;
};

/** 정상 진행 (화면이 부르는 엔진 함수 순서 그대로): 탄생 연출 → 홈 안내 → 첫 모험(갈림길 첫 카드·전투 승리·흡수 연습) → 회복 안내 5장 → '다음 할 일' */
const homeStage = (s: SaveData) => {
  markGuideDone(s.help, 'birth');
  finishGuide(s, 'home-intro', T0);
};
const expeditionStage = (s: SaveData) => {
  const e = createExpedition({
    factionId: s.factionId, seed: SEED, runId: nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, care: departCareOf(s), hpFraction: departHpOf(s), deck: [],
    risk: s.nest.risk, build: s.build, evolution: s.evolution, gold: s.shared.tradeCoins, statBonus: statBonusOf(s).total, tutorial: true, branch: { dungeon: 'tutorial' },
  });
  for (let g = 0; g < 200 && e.phase !== 'ended'; g++) {
    if (e.phase === 'moving') {
      const ch = branchChoices(e);
      if (ch.length) enterBranchNode(e, ch[0]!);
      else advance(e);
    } else if (e.phase === 'battle') {
      const b = startBattle(e);
      b.enemy.hp = 0;
      b.status = 'won';
      finishBattle(e, b);
    } else if (e.phase === 'absorb') chooseAbsorb(e, null);
    else if (e.phase === 'event') resolveEvent(e, null); // 보물 방 (C.617)
  }
  markTutorialSeen(s.help); // 각본 전투 카드를 끝까지 봄
  recordExpedition(s, e, T0);
  claimTutorialGoals(s, T0); // 저장할 때마다
};
const recoverStage = (s: SaveData, upTo: 'cure' | 'all' = 'all') => {
  recoverGrantBag(s); // ① 가방 카드
  recoverCure(s, T0, false); // ② 구급상자 사용 → '빈사가 풀렸다!' 카드
  grantCureReward(s); // 카드 [다음] 뒤 노란 알림 '빈사 치료 보상' 때 지급 (C.624)
  claimTutorialGoals(s, T0);
  if (upTo === 'cure') return;
  recoverSpa(s, T0); // ③ 온천
  grantRecoverFood(s); // ⑤ 첫 끼니 카드
  feedNest(s, BALANCE.provisional.tutorialRecover.food as FoodId, T0); // 독 [먹이]
  recoverFeedDone(s, false); // '배가 든든해졌다.' 카드
  grantFirstMealReward(s); // 카드 [다음] 뒤 노란 알림 '첫 식사 보상' 때 지급 (C.624)
};
const roomStage = (s: SaveData) => {
  finishGuide(s, 'first-run-room', T0);
  claimTutorialGoals(s, T0);
};
const normal = (fid = 'hollow'): SaveData => {
  const s = fresh(fid);
  homeStage(s);
  expeditionStage(s);
  recoverStage(s);
  roomStage(s);
  return s;
};
/** 런 로그 tutorialSkipped 만 뺀 사본 */
const withoutMark = (s: SaveData) => {
  const c = structuredClone(s);
  delete c.runLog.tutorialSkipped;
  return c;
};

describe('② 건너뛴 세이브 = 끝까지 한 세이브 (다른 점 = 런 로그 tutorialSkipped 하나)', () => {
  for (const fid of ['hollow', 'shinigami']) {
    it(`${fid}: 처음(홈 안내)에서 건너뛰기 = 정상 끝까지`, () => {
      const done = normal(fid);
      const sk = fresh(fid);
      expect(tutorialStage(sk)).toBe('home');
      expect(skipTutorial(sk, T0, SEED)).toBe(true);
      expect(sk.runLog.tutorialSkipped).toEqual({ at: T0, from: 'home' });
      expect(done.runLog.tutorialSkipped).toBeUndefined();
      expect(withoutMark(sk)).toEqual(done);
    });
  }
  it('보상이 실제로 들어 있다: 올스텟 +3(노력치 각 +3, 상한 밖) · 구급상자·치료제 · 일반 먹이 각 3 · 첫 끼니는 먹음 · 빈사 아님·배부름·체력 가득 · 안내 완료 · 튜토리얼 목표 보상', () => {
    const s = fresh();
    const gold0 = s.shared.tradeCoins;
    skipTutorial(s, T0, SEED);
    for (const v of Object.values(s.evolution.ev)) expect(v).toBe(3);
    expect(Object.values(s.evolution.evFree ?? {}).every((v) => v === 3)).toBe(true);
    for (const [id, n] of Object.entries(BALANCE.provisional.tutorialRecover.cureReward)) expect(s.shared.items[id] ?? 0, id).toBeGreaterThanOrEqual(n);
    expect(Object.values(s.shared.food).filter((n) => (n as number) >= BALANCE.provisional.tutorialRecover.rewardEach).length).toBeGreaterThanOrEqual(6);
    expect(s.shared.food[BALANCE.provisional.tutorialRecover.food as FoodId] ?? 0).toBe(0); // 첫 끼니는 먹었다
    expect(s.nest.collapsed).toBe(false);
    expect(s.nest.hunger).toBe(0);
    expect(tutorialInProgress(s)).toBe(false);
    expect(tutorialFinished(s)).toBe(true);
    for (const id of ['birth', 'home-intro', 'first-run', 'recover', 'recover-cure', 'recover-cure-reward', 'first-run-room']) expect(s.help.guides[id], id).toBe('done');
    expect(s.runLog.runs).toHaveLength(1); // 첫 모험 기록은 그대로 남는다
    expect(s.shared.tradeCoins).toBeGreaterThanOrEqual(gold0);
  });
  it('첫 모험 중에 건너뛰기: 진행 중이던 튜토리얼 원정은 비우고 처음부터 = 정상 끝까지', () => {
    const done = normal();
    const sk = fresh();
    homeStage(sk);
    sk.activeExpedition = { fake: true } as unknown as SaveData['activeExpedition'];
    expect(tutorialStage(sk)).toBe('expedition');
    skipTutorial(sk, T0, SEED);
    expect(sk.runLog.tutorialSkipped?.from).toBe('expedition');
    expect(sk.activeExpedition).toBeNull();
    expect(withoutMark(sk)).toEqual(done);
  });
  it('회복 안내 중(구급상자까지 함)에 건너뛰기 = 정상 끝까지 — 지난 단계는 다시 안 함(구급상자·보상 두 번 없음)', () => {
    const done = normal();
    const sk = fresh();
    homeStage(sk);
    expeditionStage(sk);
    recoverStage(sk, 'cure');
    expect(tutorialStage(sk)).toBe('recover');
    skipTutorial(sk, T0, SEED);
    expect(withoutMark(sk)).toEqual(done);
  });
  it("'다음 할 일'에서 건너뛰기 = 정상 끝까지 · 튜토리얼이 끝난 세이브는 아무것도 안 함", () => {
    const done = normal();
    const sk = fresh();
    homeStage(sk);
    expeditionStage(sk);
    recoverStage(sk);
    expect(tutorialStage(sk)).toBe('room');
    skipTutorial(sk, T0, SEED);
    expect(withoutMark(sk)).toEqual(done);
    const again = structuredClone(done);
    expect(skipTutorial(again, T0, SEED)).toBe(false);
    expect(again).toEqual(done);
  });
});

describe('① 슬롯 공용 \'한 번 마침\' 기록', () => {
  it('처음 하는 기기: 꺼짐 · 튜토리얼 중인 슬롯만 있으면 꺼짐', () => {
    const { store } = mem();
    expect(tutorialDoneHere(store)).toBe(false);
    writeSlotSave(store, fresh(), 1);
    expect(tutorialDoneHere(store)).toBe(false);
  });
  it('마친 슬롯이 하나라도 있으면 켜짐(옛 세이브·클라우드에서 받은 세이브도 세이브 값으로) — 그때 기록을 켜 두어 그 슬롯을 지워도 그대로', () => {
    const { m, store } = mem();
    writeSlotSave(store, fresh(), 1);
    writeSlotSave(store, normal(), 3);
    expect(tutorialFinished(normal())).toBe(true);
    expect(tutorialDoneHere(store, T0)).toBe(true);
    expect(m.has(TUTORIAL_DONE_KEY)).toBe(true);
    m.delete(slotKey(3));
    expect(tutorialDoneHere(store)).toBe(true);
  });
  it('끝까지 하면 기록을 켠다(화면 persist) · 옛 세이브(안내 키 없음, 각본 전투 봄)도 마친 것', () => {
    const { store } = mem();
    markTutorialDoneHere(store, T0);
    expect(tutorialDoneHere(store)).toBe(true);
    const old = newSaveData('hollow', T0);
    old.help = { tutorialSeen: true, guides: {} };
    expect(tutorialFinished(old)).toBe(true);
    expect(tutorialFinished(fresh())).toBe(false);
    expect(guidePending(fresh().help, 'home-intro')).toBe(true);
  });
});

describe('③ 화면: [튜토리얼 건너뛰기] 버튼 · 확인 창 · 처음 하는 계정엔 없음', () => {
  const app = uiSource('app');
  it('버튼은 튜토리얼 중 + 이 기기에서 한 번 마침 + 테스트 모드 아님일 때만 · 확인 창 문구', () => {
    expect(app).toContain('const canSkipTutorial = (): boolean =>');
    expect(app).toContain('tutorialDoneHere(store)');
    expect(app).toContain("title: '튜토리얼 건너뛰기'");
    expect(app).toContain("body: '정말 건너뛰겠습니까?");
    expect(app).toContain("yes: '건너뛰기', no: '취소'");
    expect(app).toContain('skipTutorial(save, Date.now())');
    expect(app).toContain('if (tutorialFinished(save)) markTutorialDoneHere(store);'); // 끝까지 하면 기록
  });
  it('종족·이름·성별 고르는 화면엔 없다(세이브가 생긴 뒤 방부터)', () => {
    expect(app).toMatch(/TUTORIAL_SKIP_SCREENS = new Set\(\[[^\]]*'room'/);
    expect(app).not.toMatch(/TUTORIAL_SKIP_SCREENS = new Set\(\[[^\]]*'species'/);
  });
});
