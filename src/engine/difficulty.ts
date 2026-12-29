// 원정 난이도 ★ (GDD 32장, C.75): 적의 세기는 플레이어 단계가 아니라 난이도 ★1~★4 로 정한다(일반 모험만 ★5 '다 키운 몸' 더 — GDD 6-8 v6.367, C.640). 종족 무관 — ★ 이름·문구는 종족 설정(difficulty)에서 읽는다.
//  - ★n 적 능력치 = n단계 기준 능력치(tierTotals[n-1] ÷ 6) × 적 성향. 체력·공격("기본 공격 N회분")은 그 난이도의 권장 단계 플레이어 기준이라 k = 기준 능력치 비만큼 같이 오른다
//  - ★n 은 n단계에 처음 닿으면 열린다(영구, 환생해도 유지). 기본 선택 = 내 단계(권장)
//  - 보상은 재화마다(11번): 먹이·노력치 ★당 rewardPerStar + 연속당, 골드 ★당 goldPerStar + 연속당(상한). 영옥 없음. 리스크는 그대로
//  - 연속 클리어(10번): 같은 ★ 자유 원정을 클리어할 때마다 다음 원정 적 +enemyPerClear(최대 maxClears), 지거나 ★를 바꾸면 0
import { BALANCE } from '../config/balance';
import { scaleEnemy } from '../data/enemies';
import { STAT_IDS, type EnemyDef, type StatId } from '../data/schema';
import type { CombatParams } from './combat/combat';
import { evCaps, refStatOf, worldRefStat } from './evolution/evolution';

const DX = BALANCE.provisional.difficulty;

/** ★ 최대 = 단계 수 (탑·특수 던전·스토리·등급전·연습이 쓰는 범위) */
export const MAX_DIFFICULTY: number = BALANCE.provisional.stats.tierTotals.length;

/** '다 키운 몸' ★ (GDD 6-8 v6.367, C.640): 일반 모험 전용 맨 위 ★ = 단계 수 + 1. 마지막 단계에 처음 닿으면 열린다(영구) */
export const PEAK_DIFFICULTY: number = MAX_DIFFICULTY + 1;

/** 일반 모험(자유 원정)에서 고를 수 있는 ★ 최대 = '다 키운 몸' ★ */
export const MAX_EXPEDITION_DIFFICULTY: number = PEAK_DIFFICULTY;

/** ★ 값 보정: 정수 1~MAX_DIFFICULTY ('다 키운 몸' ★ 는 마지막 ★ 로 내려간다 — 탑·특수 던전·스토리 등) */
export function clampDifficulty(star: number): number {
  if (!Number.isFinite(star)) return 1;
  return Math.min(MAX_DIFFICULTY, Math.max(1, Math.round(star)));
}

/** 일반 모험 ★ 값 보정: 정수 1~MAX_EXPEDITION_DIFFICULTY ('다 키운 몸' ★ 포함) */
export function clampExpeditionDifficulty(star: number): number {
  if (!Number.isFinite(star)) return 1;
  return Math.min(MAX_EXPEDITION_DIFFICULTY, Math.max(1, Math.round(star)));
}

/** '다 키운 몸' ★ 인가 */
export function isPeakDifficulty(star: number): boolean {
  return clampExpeditionDifficulty(star) === PEAK_DIFFICULTY;
}

/** 그 단계(tierIndex, 0부터)의 권장 난이도 = 단계 번호 */
export function recommendedDifficulty(tierIndex: number): number {
  return clampDifficulty(tierIndex + 1);
}

/** 이 단계까지 닿은 몸이 연 ★ 최대 (n단계 = ★n, 마지막 단계 = '다 키운 몸' ★ 까지) */
export function unlockedByTier(maxTierIndex: number): number {
  return maxTierIndex >= MAX_DIFFICULTY - 1 ? PEAK_DIFFICULTY : clampDifficulty(maxTierIndex + 1);
}

/** '다 키운 몸' 기준 능력치 (GDD 6-8 v6.369): 마지막 단계 기준 능력치 + 그 단계 노력치 실제 총 상한(evCaps — 진화체 능력 기준 472 가 아님) ÷ 능력치 수 */
export function peakRefStat(): number {
  const last = MAX_DIFFICULTY - 1;
  return refStatOf(last) + evCaps(last).total / STAT_IDS.length;
}

/** ★n 의 적 기준 능력치 = n단계 기준 능력치 ('다 키운 몸' ★ = peakRefStat) */
export function difficultyRefStat(star: number): number {
  const s = clampExpeditionDifficulty(star);
  return s === PEAK_DIFFICULTY ? peakRefStat() : refStatOf(s - 1);
}

/** k = ★n 기준 능력치 ÷ 세계 기준(★1 = 1) */
export function difficultyFactor(star: number): number {
  return difficultyRefStat(star) / worldRefStat();
}

/** ★ 가 아닌 연속 난이도 (GDD 6-8 v6.405, C.678 — 레벨 디자인 v3 코딩 A): 적 기준 능력치 R · 공격 지수 A → 적 체력·공격 배율.
 *  R ≤ ★4 기준(97.5) = 옛 ★ 식(k = R ÷ 세계 기준, 강적 입문 보정 eliteEase 는 ★ 사이 로그 보간), 그 위 = ★4 → ★5 '다 키운 몸'(peak 보정 포함) 로그 보간·연장, 공격 × A.
 *  ★1~★5 는 이 함수를 그 ★ 기준 능력치·A 1 로 부르는 별칭(difficultyEnemyScale) — 값이 옛 ★ 식과 같다 */
export function stageEnemyScale(R: number, A = 1, cls?: 'normal' | 'elite' | 'boss' | string): { hp: number; attack: number } {
  const W = worldRefStat();
  const R4 = refStatOf(MAX_DIFFICULTY - 1);
  const elite = cls === 'elite';
  const starScale = (k: number) => ({ hp: 1 + (k - 1) * DX.hpGrowth, attack: 1 + (k - 1) * DX.attackGrowth });
  const r = Number.isFinite(R) && R > 0 ? R : W;
  const a = Number.isFinite(A) && A > 0 ? A : 1;
  let out: { hp: number; attack: number };
  if (r <= R4) {
    const s = starScale(r / W);
    let eh = 1, ea = 1;
    if (elite || cls === 'normal') {
      // ★ 점(★1~★4)마다 강적 eliteEase·일반 normalEase(없으면 1), 사이는 로그 보간 — ★ 점 위에서는 보간 u = 0 이라 정확히 그 ★ 값
      const pts = Array.from({ length: MAX_DIFFICULTY }, (_, i) => refStatOf(i));
      const ease = pts.map((_, i) => (elite ? DX.eliteEase : DX.normalEase)[i + 1] ?? { hp: 1, attack: 1 });
      let i = 0;
      while (i < pts.length - 2 && r >= pts[i + 1]!) i++;
      const lo = pts[i]!, hi = pts[i + 1]!;
      const u = r <= lo ? 0 : Math.log(r / lo) / Math.log(hi / lo);
      eh = ease[i]!.hp * Math.pow(ease[i + 1]!.hp / ease[i]!.hp, u);
      ea = ease[i]!.attack * Math.pow(ease[i + 1]!.attack / ease[i]!.attack, u);
      if (r >= R4) { eh = ease[pts.length - 1]!.hp; ea = ease[pts.length - 1]!.attack; }
    }
    out = { hp: s.hp * eh, attack: s.attack * ea };
  } else {
    const RP = peakRefStat();
    const s4 = starScale(R4 / W);
    const sp = starScale(RP / W);
    const pk = elite ? DX.peak.elite : DX.peak.normal;
    const top = { hp: sp.hp * pk.hp, attack: sp.attack * pk.attack };
    const u = r === RP ? 1 : Math.log(r / R4) / Math.log(RP / R4); // 0 = ★4, 1 = ★5 다 키운 몸, > 1 연장
    out = u === 1 ? top : { hp: s4.hp * Math.pow(top.hp / s4.hp, u), attack: s4.attack * Math.pow(top.attack / s4.attack, u) };
  }
  return { hp: out.hp, attack: out.attack * a };
}

/** ★n 적 체력·공격 배율 (바퀴 강화·사냥터와 곱한다). cls 가 'elite' 면 ★별 입문 보정(eliteEase, C.76)도 곱한다 — 연속 난이도 stageEnemyScale 의 별칭(R = ★ 기준 능력치, A 1) */
export function difficultyEnemyScale(star: number, cls?: 'normal' | 'elite' | 'boss' | string): { hp: number; attack: number } {
  const s = stageEnemyScale(difficultyRefStat(star), 1, cls);
  // ★별 보스 보정 (C.908, GDD 6-8 — 강적 보정 eliteEase 와 같은 꼴): ★ 로 바로 싸우는 보스(자유 원정 보스·아란칼화/구상화 시험)만. 스테이지·탑 보스(R·A)는 자기 배율(chapterBossScaleBy 등)이 따로 있어 안 탄다
  const e = cls === 'boss' ? DX.bossEase[star] : undefined;
  return e ? { hp: s.hp * e.hp, attack: s.attack * e.attack } : s;
}

/** 적 정의에 ★ 배율을 입힌다 (등급전·연습·튜토리얼처럼 원정 밖에서 바로 싸울 때). 강적 입문 보정은 적 등급으로 */
export function enemyAtDifficulty(enemy: EnemyDef, star: number): EnemyDef {
  return scaleEnemy(enemy, difficultyEnemyScale(star, enemy.class));
}

/** 보스 정의에 ★ 배율 + ★별 보스 보정(bossEase)을 입힌다 (아란칼화/구상화 시험처럼 원정 밖에서 ★ 로 바로 싸우는 보스, C.908) */
export function bossAtDifficulty(enemy: EnemyDef, star: number): EnemyDef {
  return scaleEnemy(enemy, difficultyEnemyScale(star, 'boss'));
}

/** 전투 파라미터에 ★ 의 적 기준 능력치를 싣는다 (applyEvolutionToParams 뒤에 불러도, 앞에 불러도 된다) */
export function applyDifficultyToParams(params: Partial<CombatParams>, star: number): void {
  params.refStat = difficultyRefStat(star);
}

/** 연속 클리어 수 보정: 정수 0~maxClears */
export function clampStreak(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(DX.streak.maxClears, Math.max(0, Math.floor(n)));
}

/** 연속 클리어가 적에 곱하는 배율 (체력·공격 같이): 1 + 연속 × enemyPerClear (GDD 32-1 10번) */
export function streakEnemyFactor(streak: number): number {
  return 1 + clampStreak(streak) * DX.streak.enemyPerClear;
}

/** 먹이 굴림·흡수 노력치 보상 배율 = 1 + (★ − 1) × rewardPerStar + 연속 × foodPerClear (GDD 32-1 5·11번) */
export function difficultyRewardMultiplier(star: number, streak = 0): number {
  return 1 + (clampExpeditionDifficulty(star) - 1) * DX.rewardPerStar + clampStreak(streak) * DX.streak.foodPerClear;
}

/** 골드 보상 배율 = 1 + (★ − 1) × goldPerStar + min(연속 × goldPerClear, goldMaxBonus) (GDD 32-1 11번: 재화 인플레 막기) */
export function difficultyGoldMultiplier(star: number, streak = 0): number {
  return 1 + (clampExpeditionDifficulty(star) - 1) * DX.goldPerStar + Math.min(DX.streak.goldMaxBonus, clampStreak(streak) * DX.streak.goldPerClear);
}

/** 흡수 노력치에 보상 배율을 입힌다 (정수로 반올림, 0 은 0) */
export function scaleEv(ev: Partial<Record<StatId, number>>, star: number, streak = 0): Partial<Record<StatId, number>> {
  const m = difficultyRewardMultiplier(star, streak);
  const out: Partial<Record<StatId, number>> = {};
  for (const [k, v] of Object.entries(ev)) if (typeof v === 'number' && v > 0) out[k as StatId] = Math.round(v * m);
  return out;
}

// ── 일반 모험 스테이지 (GDD 6-8 v6.405, C.678): 스테이지 표·쉬움/노멀/어려움은 balance(provisional.adventure) ──
/** 모험 갈래: 일반 · 어려움 (v6.423 — 옛 쉬움 삭제) */
export type StageDiff = 'normal' | 'hard';
export type StageKind = 'normal' | 'elite' | 'boss';
export interface StageBalance { id: string; R: number; A: number; kind: StageKind }

const ADV = BALANCE.provisional.adventure;

/** 스테이지 수치 한 줄 (없는 id 면 null) */
export function stageBalance(id: string): StageBalance | null {
  return ADV.stages.find((s) => s.id === id) ?? null;
}

/** 그 스테이지·갈래의 적 기준 능력치 R · 공격 지수 A (일반 = stages, 어려움 = hardStages — GDD 6-8 v6.423) */
export function stageRA(id: string, diff: StageDiff = 'normal'): { R: number; A: number } {
  const row = diff === 'hard' ? ADV.hardStages.find((s) => s.id === id) : stageBalance(id);
  if (!row) return { R: worldRefStat(), A: 1 };
  return { R: row.R, A: row.A };
}

/** 스테이지·난이도의 적 체력·공격 배율 */
export function stageScaleFor(id: string, diff: StageDiff, cls?: 'normal' | 'elite' | 'boss' | string): { hp: number; attack: number } {
  const { R, A } = stageRA(id, diff);
  return stageEnemyScale(R, A, cls);
}

/** R 에 맞는 ★ 별칭 (C.678): ★ 기준 능력치가 R 이하인 가장 높은 ★ (최소 ★1, '다 키운 몸' ★ 포함). 스테이지 모험의 바퀴 공격 배율·장비 ★·특수 적 문턱이 읽는다 */
export function starForR(R: number): number {
  let s = 1;
  for (let i = 1; i <= MAX_EXPEDITION_DIFFICULTY; i++) if (difficultyRefStat(i) <= R * (1 + 1e-9)) s = i;
  return s;
}

/** 스토리 스테이지의 보상 ★ (C.960): ★1~★4 는 R 로, ★5 는 adventure.star5From 스테이지부터 — 난이도 R 을 다시 재도 먹이·골드·대기 보상 배율이 안 움직인다 */
export function stageStar(id: string, diff: StageDiff = 'normal'): number {
  const at = (x: string) => ADV.stages.findIndex((s) => s.id === x);
  if (at(id) >= at(ADV.star5From[diff])) return PEAK_DIFFICULTY;
  return Math.min(MAX_DIFFICULTY, starForR(stageRA(id, diff).R));
}
