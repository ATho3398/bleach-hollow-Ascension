// 튜토리얼 진행 판정·목표 보상·도감 보상

import { BALANCE } from '../config/balance';
import { guidePending } from '../engine/tutorial';
import { addFood } from '../engine/food';
import type { FoodId } from '../engine/faction';
import { TUTORIAL_GOALS, type TutorialGoalDef } from '../data/tutorials';
import { newlyAchieved } from '../engine/tutorialGoals';
import { DEX_MILESTONES, newlyReachedMilestones, type DexMilestoneDef } from '../data/dexRewards';
import type { SaveData } from './types';

/** 튜토리얼 보상 1건의 실제 지급량 (먹이는 상한까지만) */
export interface TutorialGrant {
  goal: TutorialGoalDef;
  food: [FoodId, number][];
  /** 골드 (C.611 — 튜토리얼 중 채워지는 목표의 먹이 보상 대신) */
  gold?: number;
  /** 영옥 (GDD 25-9: 목표마다 +1) */
  jade: number;
}

/** 지금 트랙(종족)에서 새로 이룬 튜토리얼 목표를 판정해 보상을 준다 (GDD 23-3). 자동 판정·자동 지급 — 화면은 돌려준 목록으로 토스트를 띄운다.
 *  기존 세이브는 처음 부를 때 이미 이룬 목표를 한꺼번에 받는다 */
export function claimTutorialGoals(save: SaveData, nowMs: number = Date.now(), defs: readonly TutorialGoalDef[] = TUTORIAL_GOALS): TutorialGrant[] {
  const claims = (save.shared.tutorials[save.factionId] ??= []);
  const fresh = newlyAchieved(defs, claims.map((c) => c.goalId), {
    factionId: save.factionId, tutorialSeen: save.help.tutorialSeen, runLog: save.runLog, tierIndex: save.evolution.tierIndex, everRanked: save.rank.history.everRanked, trainingCompleted: save.training.completed, rebirths: save.rebirth.count,
  });
  return fresh.map((goal) => {
    claims.push({ goalId: goal.id, at: nowMs });
    const food: [FoodId, number][] = [];
    for (const [id, n] of Object.entries(goal.reward.food ?? {}) as [FoodId, number][]) food.push([id, addFood(save.shared.food, id, n)]);
    const gold = goal.reward.gold ?? 0;
    save.shared.tradeCoins += gold;
    // 영옥 (GDD 25-9): 목표 하나마다 +1 (기존 보상은 그대로)
    const jade = BALANCE.shop.tutorialJade;
    save.shared.jade += jade;
    return { goal, food, jade, ...(gold > 0 ? { gold } : {}) };
  });
}

/** 도감 보상 1건의 실제 지급량 (먹이는 상한까지만) */
export interface DexGrant {
  milestone: DexMilestoneDef;
  food: [FoodId, number][];
  jade: number;
}

/** 도감 등록 수 (GDD 24-3): 진화체 도감 = 해금한 진화체, 칭호 도감 = 해금한 칭호 */
export function dexCounts(save: Pick<SaveData, 'formDex' | 'titles'>): { forms: number; titles: number } {
  return { forms: save.formDex.length, titles: save.titles.length };
}

/** 도감 등록 수가 새 이정표에 닿았으면 보상을 준다 (GDD 24-3, 튜토리얼 보상과 같은 틀). 기존 세이브는 처음 부를 때 이미 닿은 이정표를 한꺼번에 받는다 */
export function claimDexRewards(save: SaveData, nowMs: number = Date.now(), defs: readonly DexMilestoneDef[] = DEX_MILESTONES): DexGrant[] {
  const claims = save.shared.dexRewards;
  const fresh = newlyReachedMilestones(defs, claims.map((c) => c.goalId), dexCounts(save));
  return fresh.map((milestone) => {
    claims.push({ goalId: milestone.id, at: nowMs });
    const food: [FoodId, number][] = [];
    for (const [id, n] of Object.entries(milestone.reward.food ?? {}) as [FoodId, number][]) food.push([id, addFood(save.shared.food, id, n)]);
    const jade = milestone.reward.jade ?? 0;
    save.shared.jade += jade;
    return { milestone, food, jade };
  });
}

/** 첫 모험 튜토리얼을 도중 [포기](C.862 — C.835~C.855 는 [귀환])로 나온 원정 기록 — 튜토리얼 완료로 치지 않는다 (런 로그는 그대로 남김) */
export function isTutorialAbort(r: { tutorial?: boolean; endReason?: string | null }): boolean {
  return r.tutorial === true && r.endReason === 'abort';
}

/** 튜토리얼 안내가 아직 남았다 (GDD 245장 8): 홈 안내·첫 모험·회복 안내·'다음 할 일' 중 하나라도 띄울 차례 */
export function tutorialInProgress(save: Pick<SaveData, 'help'>): boolean {
  return TUTORIAL_FLOW_GUIDES.some((id) => guidePending(save.help, id));
}
const TUTORIAL_FLOW_GUIDES = ['home-intro', 'first-run', 'recover', 'first-run-room'] as const;

/** 이 세이브가 튜토리얼을 끝까지 마쳤나 (GDD 13-1 v6.334 튜토리얼 건너뛰기, C.623): 각본 전투를 봤고(tutorialSeen) 튜토리얼 흐름 안내가 하나도 안 남았다.
 *  건너뛴 세이브도 마친 것으로 센다(같은 상태). 안내 키가 없는 옛 세이브는 tutorialSeen 만으로.
 *  튜토리얼이 아닌 원정을 한 번이라도 다녀왔으면 마친 것 (C.631 — 첫 원정이 튜토리얼 원정이 아니던 옛 세이브는 'first-run' 이 끝나지 않은 채 남아 마친 슬롯으로 안 셌다) */
export function tutorialFinished(save: Pick<SaveData, 'help'> & { runLog?: { runs?: readonly { tutorial?: boolean }[] } }): boolean {
  if (save.runLog?.runs?.some((r) => r.tutorial !== true)) return true;
  return save.help.tutorialSeen === true && !tutorialInProgress(save);
}

/** 첫 원정 튜토리얼을 할 차례인가 (GDD 67장 1·4번): 새 세이브에서 첫 원정을 아직 안 떠났다. 첫 원정이 지난 세이브에는 안 뜬다 */
export function firstRunPending(save: Pick<SaveData, 'help' | 'runLog'>): boolean {
  // 첫 모험 튜토리얼을 [포기](C.862 — C.835~C.855 는 [귀환])로 나온 원정(tutorial · abort)은 세지 않는다 — 다음 모험이 튜토리얼 그대로
  return guidePending(save.help, 'first-run') && save.runLog.runs.every((r) => isTutorialAbort(r));
}
