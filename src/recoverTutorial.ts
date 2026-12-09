// 튜토리얼 원정 뒤 회복 안내 (GDD 123장 5 수정 v5.280, C.199): 세이브 쪽 순수 함수 — 화면은 ui/app.ts runRecover.
// 시작(빈사로 복귀 + 안내 차례)은 recordExpedition(game.ts). 순서 고정: ① 빈사로 복귀(설명) ② 가방 — 구급상자 지급 ③ 구급상자 → 빈사 해제 (④ 체력 포션은 GDD 144장 4 에서 삭제) ⑤ 온천 → 쉬기(체력 ↑·배부름 ↓) ⑥ 먹이 1개 → 배부름·체력 가득 ⑦ 기존 '다음 할 일' 안내.
// 진행 상태는 저장하지 않고 세이브 값에서 다시 읽는다(앱을 껐다 켜도 이어짐): 빈사 → ①, 체력 < spaTo → ⑤, 아니면 ⑥.
// 홈 체력·온천은 C.198 API(src/home.ts), 빈사·구급상자는 102장 엔진(cureNest). 종족 분기 없음.
import { BALANCE } from './config/balance';
import type { FoodId } from './engine/faction';
import { guidePending, markGuideDone, queueGuide } from './engine/tutorial';
import { clearFoodStreak } from './engine/nest';
import { NORMAL_FOODS } from './engine/foodPref';
import { cureNest, feedNest, tickIdle, type SaveData } from './game';
import { grantFood, homeHp, setHomeHpOf, spaEnter, spaLeave, spaSoak } from './home';
import { consumableName, HEAL_ITEM_IDS } from './inventory';
import { storeConsumable } from './shop';

const TR = BALANCE.provisional.tutorialRecover;
const SPA = BALANCE.provisional.nest.homeHp.tutorialSpa; // 튜토리얼 온천 = 10초 (GDD 145장 1)
/** 빈사 구급상자 품목 id (GDD 102-4) */
export const CURE_ITEM_ID = 'med-cure';
const EPS = 1e-6;

export type RecoverStep = 'dying' | 'spa' | 'feed';

export function recoverPending(save: Pick<SaveData, 'help'>): boolean {
  return guidePending(save.help, 'recover');
}

/** 지금 어느 단계부터인가 (세이브 값에서). 안내 차례가 아니면 null */
export function recoverStep(save: SaveData): RecoverStep | null {
  if (!recoverPending(save) || save.nest.dead) return null;
  if (save.nest.collapsed) return 'dying';
  const hp = homeHp(save).fraction;
  if (hp < TR.spaTo - EPS) return 'spa';
  return 'feed';
}

/** ② 가방: 안내용 구급상자 1개는 시작 구급상자(GDD 134장 1)와 따로 한 번만 넣는다(빈사 중에만, 다 썼으면 다시). 체력 포션 지급은 삭제 (GDD 144장 4) */
export function recoverGrantBag(save: SaveData): void {
  const cures = save.shared.items[CURE_ITEM_ID] ?? 0;
  // 튜토리얼 미로 보급 칸에서 이미 주웠으면 다시 주지 않는다 (GDD 13-2 v6.313, C.611 — 옛 세이브·못 주운 경우는 옛 지급 그대로)
  if (save.nest.collapsed && cures > 0 && save.help.guides['recover-cure'] !== 'done') {
    markGuideDone(save.help, 'recover-cure');
    return;
  }
  if (save.nest.collapsed && (save.help.guides['recover-cure'] !== 'done' || cures <= 0)) {
    storeConsumable(save, CURE_ITEM_ID, 1);
    markGuideDone(save.help, 'recover-cure');
  }
}

/** 빈사 치료 보상 (GDD 245장 9 · v6.005): 회복 안내 중 빈사가 풀렸으면 한 번만 치료제·회복 물건(tutorialRecover.cureReward). 먹이는 주지 않는다 — 옛 싸구려 간식 5(cureFood)는 C.613 에 삭제
 *  (GDD v6.329 사용자 "그거 왜 빈사치료 보상으로 줌? 주지 마. 먹이 튜토 하면 잔뜩 주잖아."). 줬으면 true */
export function grantCureReward(save: SaveData): boolean {
  if (!recoverPending(save) || save.nest.collapsed || save.nest.dead || save.help.guides['recover-cure-reward'] === 'done') return false;
  for (const [id, n] of Object.entries(TR.cureReward)) storeConsumable(save, id, n);
  markGuideDone(save.help, 'recover-cure-reward');
  return true;
}

/** 빈사 치료 보상 알림 문구 (GDD 13-5 v6.335): 실제 지급 목록(cureReward)에서 — 치료제·회복 물건(전투 회복 HEAL_ITEM_IDS) 갈래와 개수가 같은 것끼리 이어 묶는다.
 *  예 '구급상자·링거·에너지 드링크 +3 · 소형 회복약 +3 · 중형 회복약 +2 · 대형 회복약 +1' */
export function cureRewardText(): string {
  const parts: { heal: boolean; n: number; names: string[] }[] = [];
  for (const [id, n] of Object.entries(TR.cureReward)) {
    const heal = HEAL_ITEM_IDS.includes(id);
    const last = parts.at(-1);
    if (last && last.heal === heal && last.n === n) last.names.push(consumableName(id));
    else parts.push({ heal, n, names: [consumableName(id)] });
  }
  return parts.map((p) => `${p.names.join('·')} +${p.n}`).join(' · ');
}

/** ③ 구급상자 → 빈사 해제 (구급상자 1개 사용). reward = 빈사 치료 보상도 바로 (화면은 false — '빈사가 풀렸다' 카드 뒤 노란 알림 때 grantCureReward, GDD 13-5 v6.335) */
export function recoverCure(save: SaveData, nowMs: number, reward = true): boolean {
  recoverGrantBag(save);
  if (!cureNest(save, 'collapsed', nowMs)) return false;
  const n = (save.shared.items[CURE_ITEM_ID] ?? 1) - 1;
  if (n <= 0) delete save.shared.items[CURE_ITEM_ID];
  else save.shared.items[CURE_ITEM_ID] = n;
  if (reward) grantCureReward(save); // 빈사 치료 뒤 치료제 보상 (GDD 245장 9)
  return true;
}

/** ⑤ 온천에서 쉬기: spaTo 까지 걸리는 온천 시간을 바로 흘리고 나온다 (배부름이 그만큼 준다) */
export function recoverSpa(save: SaveData, nowMs: number): boolean {
  if (homeHp(save).fraction >= TR.spaTo - EPS) return false;
  if (!save.nest.spa && spaEnter(save, nowMs)) return false;
  tickIdle(save, nowMs); // 지금까지 흘린 뒤 남은 만큼만 (C.214 — 온천이 빨라 앞선 시간도 크게 잡힘)
  const from = homeHp(save).fraction;
  spaSoak(save, (TR.spaTo - from) / (SPA.hpPerSecond * 60), nowMs, true);
  spaLeave(save, nowMs, true);
  setHomeHpOf(save, Math.max(homeHp(save).fraction, TR.spaTo)); // 배부름이 먼저 바닥나 저절로 나왔어도 각본 값까지
  return true;
}

/** ⑤ 온천에 들어간 순간 (GDD 129-2 2, C.206): spaTo 까지 걸리는 온천 시간을 바로 흘린다 — 온천에서 나오지는 않는다(쉬기 설명 뒤 방으로) */
export function recoverSpaSoak(save: SaveData, nowMs: number): boolean {
  if (save.nest.spa) tickIdle(save, nowMs); // 지금까지 흘린 뒤 남은 만큼만 (C.214)
  const from = homeHp(save).fraction;
  if (!save.nest.spa || from >= TR.spaTo - EPS) return false;
  spaSoak(save, (TR.spaTo - from) / (SPA.hpPerSecond * 60), nowMs, true);
  if (homeHp(save).fraction < TR.spaTo - EPS) setHomeHpOf(save, TR.spaTo); // 배부름이 먼저 바닥났어도 각본 값까지
  return true;
}

/** ⑥ 먹이 카드가 뜰 때 먹이 1개 지급 (GDD 129-2 2: 먹이는 사용자가 독 [먹이]로 직접 준다).
 *  이미 1개 이상 가졌으면 주지 않는다 (C.508 점검C 5: 카드에서 껐다 켜면 카드가 다시 떠 또 지급됐다 — 첫 끼니는 한 번만) */
export function grantRecoverFood(save: SaveData): void {
  if ((save.shared.food[TR.food as FoodId] ?? 0) < 1) grantFood(save, TR.food as FoodId, 1);
  clearFoodStreak(save.nest, TR.food as FoodId); // 튜토리얼 예외 (GDD 234장 3): 같은 먹이 한도로 안내 먹이가 막히지 않게 그 종류 묶음만 비운다
}

/** 회복 안내 보상 (GDD 241-B 5): 먹이 안내를 마치면 일반 먹이 6종 각 rewardEach 개. 받은 [먹이, 개수] (새 게임 시작 지급 241-C 5 와 별개) */
export function grantRecoverReward(save: SaveData): [FoodId, number][] {
  return NORMAL_FOODS.map((f) => [f, grantFood(save, f, TR.rewardEach)] as [FoodId, number]);
}

/** 첫 식사 보상 (GDD 13-5 v6.335): 첫 끼니를 먹인 뒤 '첫 식사 보상' 노란 알림 때 일반 먹이 6종 각 rewardEach 개. 받을 차례('recover-feed-reward' pending)일 때만 한 번 — 줬으면 받은 목록, 아니면 null */
export function grantFirstMealReward(save: SaveData): [FoodId, number][] | null {
  if (save.help.guides['recover-feed-reward'] !== 'pending') return null;
  markGuideDone(save.help, 'recover-feed-reward');
  return grantRecoverReward(save);
}

/** ⑥ 사용자가 먹이를 준 뒤: 배부름·체력 가득(튜토리얼 각본 값) · 안내를 마친다 → 다음 안내('다음 할 일') 차례.
 *  첫 식사 보상은 받을 차례로 두고 reward 면 바로 준다 (화면은 false — '배가 든든해졌다' 카드 뒤 노란 알림 때 grantFirstMealReward, GDD 13-5 v6.335) */
export function recoverFeedDone(save: SaveData, reward = true): void {
  save.nest.hunger = 0;
  setHomeHpOf(save, 1);
  queueGuide(save.help, 'recover-feed-reward');
  if (reward) grantFirstMealReward(save);
  markGuideDone(save.help, 'recover');
  queueGuide(save.help, 'first-run-room');
}

/** ⑥ 먹이 1개 지급 → 먹임 → 배부름·체력 가득 (튜토리얼 각본 값). 안내를 마친다 → 다음 안내('다음 할 일') 차례 */
export function recoverFeed(save: SaveData, nowMs: number): void {
  const food = TR.food as FoodId;
  grantFood(save, food, 1);
  clearFoodStreak(save.nest, food); // 튜토리얼 예외 (GDD 234장 3)
  feedNest(save, food, nowMs);
  recoverFeedDone(save);
}
