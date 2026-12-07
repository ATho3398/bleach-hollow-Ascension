// 튜토리얼 건너뛰기 (GDD 13-1 v6.334 — 사용자 2026-12-02 "그리고 한 계정에서, 첫 튜토 끝내면, 그 이후로 새 슬롯으로 만들어도 튜토리얼 건너뛸 수 있게 해.
// 튜토리얼 건너뛰기 버튼 만들어서, 건너뛰기 누르면 정말 건너뛰겠습니까? 하고, 튜토에서 얻는 보상은 그대로 주셈.(올스텟+3, 구급상자 등)", C.623).
// 세이브 쪽 순수 함수 — 화면은 ui/app.ts. 남은 튜토리얼을 화면 없이 **화면이 부르는 것과 같은 엔진 함수로** 끝까지 진행해 '끝까지 한 것과 같은 상태'를 만든다:
// 첫 모험(튜토리얼 미로 → 갈림길 → 보물 방·보급 칸 구급상자·첫 끼니 → 각본 전투 승리 → 흡수 연습 노력치 각 +3 → 빈사 귀환) → 회복 안내(구급상자 → 빈사 치료 보상 → 온천 → 첫 끼니 → 일반 먹이 각 3)
// → '다음 할 일' → 튜토리얼 목표 보상. 다른 점은 런 로그 tutorialSkipped 하나. 이미 지난 단계는 다시 하지 않는다(어느 단계에서 눌러도). 종족 분기 없음.
import { BALANCE } from './config/balance';
import type { FoodId } from './engine/faction';
import { advance, branchChoices, chooseAbsorb, createExpedition, enterBranchNode, finishBattle, resolveEvent, startBattle } from './engine/expedition';
import { guidePending, markGuideDone, markTutorialSeen } from './engine/tutorial';
import {
  claimTutorialGoals, departCareOf, departHpOf, feedNest, finishGuide, nextRunId, recordExpedition, statBonusOf, hogyokuDamageOfSave, tutorialFinished, tutorialInProgress, type SaveData,
} from './game';
import { grantRecoverFood, recoverCure, recoverFeedDone, recoverPending, recoverSpa } from './recoverTutorial';

type SkipFrom = NonNullable<SaveData['runLog']['tutorialSkipped']>['from'];

/** 지금 튜토리얼의 어느 자리인가 (런 로그 tutorialSkipped.from) */
export function tutorialStage(save: SaveData): SkipFrom {
  if (guidePending(save.help, 'first-run')) return save.activeExpedition ? 'expedition' : 'home';
  if (recoverPending(save)) return 'recover';
  return 'room';
}

/** 튜토리얼 첫 모험을 화면 없이 끝까지: 시작은 화면 startTutorialRun 과 같은 출발 값, 갈림길은 첫 카드(어느 쪽이든 보급이 같다 — 13-2), 전투는 이김(각본 전투는 지지 않는다), 흡수 연습은 실행.
 *  진행 중이던 튜토리얼 원정은 정산 없이 비우고 처음부터(13-2 '튜토리얼 중이던 원정을 이어 받으면 처음부터'와 같은 규칙) */
function runTutorialExpedition(save: SaveData, nowMs: number, seed: number): void {
  save.activeExpedition = null;
  const exp = createExpedition({
    factionId: save.factionId,
    seed,
    runId: nextRunId(save),
    hunger: save.nest.hunger,
    condition: save.nest.condition,
    care: departCareOf(save),
    hpFraction: departHpOf(save),
    deck: [],
    risk: save.nest.risk,
    build: save.build,
    evolution: save.evolution,
    gold: save.shared.tradeCoins,
    statBonus: statBonusOf(save).total,
    hogyokuDamage: hogyokuDamageOfSave(save),
    tutorial: true,
    branch: { dungeon: 'tutorial' },
  });
  for (let g = 0; g < 200 && exp.phase !== 'ended'; g++) {
    if (exp.phase === 'moving') {
      const ch = branchChoices(exp);
      if (ch.length) enterBranchNode(exp, ch[0]!);
      else advance(exp);
    } else if (exp.phase === 'battle') {
      const b = startBattle(exp);
      b.enemy.hp = 0;
      b.status = 'won';
      finishBattle(exp, b);
    } else if (exp.phase === 'absorb') chooseAbsorb(exp, null);
    else if (exp.phase === 'event') resolveEvent(exp, null); // 갈림길 다음 칸 보물 방 (C.617 — 고르기 없이 챙김)
    else break;
  }
  recordExpedition(save, exp, nowMs);
}

/**
 * 튜토리얼 건너뛰기: 남은 튜토리얼을 끝까지 한 것과 같은 상태로. 튜토리얼 중이 아니면 아무것도 안 하고 false.
 * seed = 첫 모험 원정 시드(화면은 무작위 — 시험이 같은 값을 넘겨 정상 진행과 맞춰 본다)
 */
export function skipTutorial(save: SaveData, nowMs: number = Date.now(), seed: number = Math.floor(Math.random() * 2 ** 32)): boolean {
  if (!tutorialInProgress(save) || tutorialFinished(save)) return false; // 정식 원정을 다녀온 옛 세이브에 남은 안내 차례로는 다시 하지 않는다 (C.631)
  const from = tutorialStage(save);
  // 탄생 연출·홈 안내 (13-1·13-2)
  markGuideDone(save.help, 'birth');
  if (guidePending(save.help, 'home-intro')) finishGuide(save, 'home-intro', nowMs);
  // 첫 모험 (13-2~13-4): 각본 전투를 본 것으로
  if (guidePending(save.help, 'first-run')) runTutorialExpedition(save, nowMs, seed);
  markTutorialSeen(save.help);
  // 회복 안내 (13-5): 화면 runRecover 와 같은 순서 — 구급상자(빈사 치료 보상 포함) → 온천 → 첫 끼니 먹이기 → 일반 먹이 각 3·'다음 할 일' 차례
  if (recoverPending(save)) {
    if (save.nest.collapsed) recoverCure(save, nowMs);
    recoverSpa(save, nowMs);
    grantRecoverFood(save);
    feedNest(save, BALANCE.provisional.tutorialRecover.food as FoodId, nowMs);
    recoverFeedDone(save);
  }
  // '다음 할 일' (13-5 끝)
  if (guidePending(save.help, 'first-run-room')) finishGuide(save, 'first-run-room', nowMs);
  claimTutorialGoals(save, nowMs); // 튜토리얼 동안 이룬 첫 걸음 목표 보상 (화면은 저장할 때마다 같은 함수)
  save.runLog.tutorialSkipped = { at: nowMs, from };
  return true;
}
