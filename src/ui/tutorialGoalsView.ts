// 첫 걸음 목표 (GDD 23-3, C.170 이름 '튜토리얼' → '첫 걸음 목표' GDD 100장 #80): 도움말 [목표]. 왼쪽 목표 목록(달성/미달성/준비 중), 오른쪽 고른 목표의 보상·달성 시각.
// 목표 문구는 종족 설정 자리표시자로 채우고, 판정·지급은 자동(game.ts claimTutorialGoals) — 여기서는 보기만 한다. 체험 전투(튜토리얼 다시 보기)도 여기서 연다.
import { rewardGrid } from './bha/rewardGrid';
import { goalRewardSpecs, rewardItemsOf } from './rewardItems';
import { BALANCE } from '../config/balance';
import { TUTORIAL_GOALS, TUTORIAL_GOALS_PROVISIONAL, type TutorialGoalDef, type TutorialReward } from '../data/tutorials';
import { helpVars, renderHelpText } from '../data/help';
import { JADE_NAME } from '../data/economy';
import { DEX_LABEL } from '../data/dexRewards';
import type { FactionConfig, FoodId } from '../engine/faction';
import type { DexGrant, SaveData, TutorialGrant } from '../game';
import { button, h, icon, provisionalTag } from './bha/dom';
import { lcdHead, lcdPage, masterDetail, selectLast, type ListRow } from './bha/lcdpage';
import { showToast } from './bha/nest';
import { NOTIFY } from '../config/notify';
import { getOverlayHost } from './bha/overlayHost';
import { formatUnlockTime } from './titleDexView';

export function tutorialGoalText(def: TutorialGoalDef, faction: FactionConfig): string {
  return renderHelpText(def.text, helpVars(faction));
}

/** 보상 한 줄: "간식 3" (도감 보상은 "· 영옥 2") */
export function rewardText(reward: TutorialReward | { food: [FoodId, number][]; jade?: number; gold?: number }, faction: FactionConfig, plus = false): string {
  const p = plus ? '+' : ''; // 알림 띠는 받은 양 "영옥 +11" (GDD 159장 30)
  const food = Array.isArray(reward.food) ? reward.food : (Object.entries(reward.food ?? {}) as [FoodId, number][]);
  const parts = food.filter(([, n]) => n > 0).map(([id, n]) => `${faction.foodNames[id]} ${p}${n}`);
  if ((reward.gold ?? 0) > 0) parts.push(`골드 ${p}${reward.gold}`); // C.611: 튜토리얼 중 채워지는 목표 = 골드
  const jade = 'jade' in reward ? reward.jade ?? 0 : 0;
  if (jade > 0) parts.push(`${JADE_NAME} ${p}${jade}`);
  return parts.length > 0 ? parts.join(' · ') : '보관 한도가 차서 받지 못했다';
}

export type GoalRowState = 'done' | 'open' | 'locked';

export function goalRowState(def: TutorialGoalDef, claimedAt: number | null): GoalRowState {
  return claimedAt !== null ? 'done' : def.available ? 'open' : 'locked';
}

const STATE_TEXT: Record<GoalRowState, string> = { done: '달성', open: '미달성', locked: '준비 중' };
const STATE_ICON: Record<GoalRowState, string> = { done: 'i-check', open: 'i-play', locked: 'i-lock' };

function goalRow(def: TutorialGoalDef, faction: FactionConfig, claimedAt: number | null, save: SaveData | null = null): ListRow {
  const st = goalRowState(def, claimedAt);
  const name = tutorialGoalText(def, faction);
  return {
    label: `${name} ${STATE_TEXT[st]}`,
    cls: `bha-mdrow--${st === 'done' ? 'unlocked' : 'locked'}`,
    content: [icon(STATE_ICON[st]), h('span', 'bha-mdrow__name', name), h('small', 'bha-mdrow__state', STATE_TEXT[st])],
    detail: () => {
      const head = h('div', 'bha-mddetail__head');
      head.append(h('h2', 'bha-mddetail__title', name), h('span', st === 'done' ? 'bha-chip bha-chip--good' : 'bha-chip', STATE_TEXT[st]));
      // 보상 = 공용 획득 보상 바둑판 칸 (GDD 6-12 v6.350, C.634 — 옛 '보상: 먹이 n · 골드 n · 영옥 n' 글). 받기 전이면 미리보기
      const reward = h('div', 'bha-mddetail__body bha-stack bha-stack--tight');
      reward.append(h('span', 'bha-faint', st === 'done' ? '받은 보상' : '보상'), rewardGrid(rewardItemsOf(faction, save, goalRewardSpecs(def.reward, BALANCE.shop.tutorialJade))));
      const when = h('p', 'bha-faint', st === 'done' ? `받음 ${formatUnlockTime(claimedAt!)}` : st === 'locked' ? '이 기능이 아직 없다. 열리면 함께 켜진다.' : '이루면 바로 받는다.');
      return [head, reward, when];
    },
  };
}

export function tutorialGoalsView(root: HTMLElement, faction: FactionConfig, save: SaveData, onReplay: () => void): void {
  const claims = new Map((save.shared.tutorials[faction.id] ?? []).map((c) => [c.goalId, c.at]));
  const rows = TUTORIAL_GOALS.map((d) => goalRow(d, faction, claims.get(d.id) ?? null, save));
  const md = masterDetail(rows, 0, '첫 걸음 목표');
  const sub = h('span');
  sub.append(`${faction.name} 트랙 · 달성 `, h('b', '', String(TUTORIAL_GOALS.filter((d) => claims.has(d.id)).length)), ` / ${TUTORIAL_GOALS.length}`);
  if (TUTORIAL_GOALS_PROVISIONAL) sub.append(' ', provisionalTag('임시 보상'));
  const replay = button({ label: '튜토리얼 다시 보기', icon: 'i-play', size: 'small', onClick: onReplay });
  lcdPage(root, { cls: 'bha-titles-page bha-tutorials-page', cols: 'minmax(0, 1fr) minmax(0, 1fr)' }, lcdHead({ title: '첫 걸음 목표', sub, aside: [selectLast(replay)] }), [md.list], [md.detail]);
}

/** 보상 토스트 한 건 (튜토리얼·도감 보상이 같은 토스트를 쓴다) */
interface RewardToastItem {
  name: string;
  food: [FoodId, number][];
  jade?: number;
  gold?: number;
}

/** 보상 토스트 (GDD 23-3 "튜토리얼 달성: ○○ — 보상 ○○", 24-3 도감 보상도 같은 틀). 한꺼번에 3개 이상이면(기존 세이브 일괄 지급) 한 장으로 묶는다 */
function showRewardToasts(label: string, items0: readonly RewardToastItem[], faction: FactionConfig, center = false): void {
  if (items0.length === 0) return;
  // 161장: 소모품(먹이)은 얻어도 알리지 않는다 — 알림은 남기고 보상 줄에서만 뺀다
  const items = NOTIFY.consumablesInRewardToast ? items0 : items0.map((g) => ({ ...g, food: [] }));
  // 칭호 해금·다른 보상 토스트가 이미 떠 있으면 그 아래로 쌓는다
  const base = getOverlayHost().querySelectorAll('.bha-toast').length;
  if (items.length <= 2) {
    // 가로 LCD 는 토스트 meta 줄을 숨긴다 → 머리 = 종류("도감 보상"), 제목 = "목표 — 받은 양" 한 번에 (GDD 159장 30: '보상'이 두 번 겹쳤다)
    items.forEach((g, i) => showToast({ eyebrow: label, title: rewardTitle(g.name, g, faction), center }, base + i, 3200));
    return;
  }
  const food = new Map<FoodId, number>();
  let jade = 0;
  for (const g of items) {
    for (const [id, n] of g.food) food.set(id, (food.get(id) ?? 0) + n);
    jade += g.jade ?? 0;
  }
  showToast({ eyebrow: label, title: rewardTitle(`목표 ${items.length}개 달성`, { food: [...food.entries()], jade }, faction), center }, base, 3600);
}

/** 보상 토스트 제목: "진화체 도감 10종 등록 — 영옥 +3". 적을 보상이 없으면(소모품만이었으면, 161장) 이름만 */
function rewardTitle(name: string, r: { food: [FoodId, number][]; jade?: number; gold?: number }, faction: FactionConfig): string {
  const any = r.food.some(([, n]) => n > 0) || (r.jade ?? 0) > 0 || (r.gold ?? 0) > 0;
  return any ? `${name} — ${rewardText(r, faction, true)}` : name;
}

/** 새로 받은 튜토리얼 보상 토스트 (GDD 23-3): 화면 가운데 (GDD 109장 5번). 161장: 지금은 끔(NOTIFY.tutorialGoalToast) — 보상은 그대로 받고 책장 > 튜토리얼에서 본다 */
export function showTutorialToasts(grants: readonly TutorialGrant[], faction: FactionConfig): void {
  if (!NOTIFY.tutorialGoalToast) return;
  showRewardToasts('튜토리얼 달성', grants.map((g) => ({ name: tutorialGoalText(g.goal, faction), food: g.food, jade: g.jade, gold: g.gold })), faction, true);
}

/** 도감 이정표 이름: "진화체 도감 10종 등록" */
export function dexMilestoneText(g: Pick<DexGrant, 'milestone'>): string {
  return `${DEX_LABEL[g.milestone.dex]} ${g.milestone.count}${g.milestone.dex === 'forms' ? '종' : '개'} 등록`;
}

/** 새로 받은 도감 보상 토스트 (GDD 24-3, 튜토리얼 보상과 같은 토스트) */
export function showDexToasts(grants: readonly DexGrant[], faction: FactionConfig): void {
  showRewardToasts('도감 보상', grants.map((g) => ({ name: dexMilestoneText(g), food: g.food, jade: g.jade })), faction);
}
