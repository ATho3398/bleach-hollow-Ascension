// 다른 콘텐츠 재배치 (GDD 6-16·11-2 v6.445, 레벨 디자인 v3 코딩 F): 탑·요일던전·보스전·토벌전·번호 쟁탈전의 세기를 ★ 대신 스테이지와 같은 축 R(적 기준 능력치)·A(공격 지수)로.
//  - 탑 50층: 층 곡선 R = 45 × 13.3^((층−1)/49) 에 가장 가까운 스테이지의 R·A 그대로 (v6.446 — 50층 ≈ 8-12)
//  - 요일던전 8단계: 단계마다 스테이지(노멀) R·A (1-3 · 2-7 · 3-7 · 3-10 · 4-6 · 5-6 · 6-4 · 7-5)
//  - 보스전·토벌전: ★ 고르기 → 쉬움·노멀·어려움 (노멀 = 권장 스테이지 R·A, 쉬움 R × 0.85 · 어려움 R × 1.2, 보상 × 0.7 / 1 / 1.5)
//  - 번호 쟁탈전: No.10 R200 → No.1 R575 · A 1 → 2.0 (번호 사이 로그 보간)
// 수치는 전부 BALANCE.provisional.adventure.content. 종족 무관.
import { BALANCE } from '../config/balance';
import { recommendedPower } from './combatPower';
import { MAX_DIFFICULTY, stageEnemyScale, stageRA, starForR } from './difficulty';

const CX = BALANCE.provisional.adventure.content;
/** 다른 콘텐츠가 보는 스테이지 표 (C.903): R = content.refR 고정값(있으면) — 스토리 스테이지 R 을 다시 잡아도 탑·요일던전·보스전·토벌전은 안 움직인다 */
const STAGES = BALANCE.provisional.adventure.stages.map((s) => ({ ...s, R: BALANCE.provisional.adventure.content.refR[s.id] ?? s.R }));
/** 다른 콘텐츠용 스테이지 R·A (노멀): 둘 다 고정표 (C.958 — A 도 스토리와 갈라 둔다) */
export function contentStageRA(id: string): RA {
  return { R: CX.refR[id] ?? stageRA(id, 'normal').R, A: CX.refA[id] ?? 1 };
}

export interface RA { R: number; A: number }

/** 보스전·토벌전 난이도 (세이브·런 로그 = 번호 1 쉬움 · 2 노멀 · 3 어려움) */
export const CONTENT_DIFFS = ['easy', 'normal', 'hard'] as const;
export type ContentDiff = (typeof CONTENT_DIFFS)[number];
/** 난이도 번호(1~3) → 이름 (모르는 값 = 노멀) */
export function contentDiffOf(n: number): ContentDiff {
  return CONTENT_DIFFS[Math.round(n) - 1] ?? 'normal';
}

/** 난이도 배율을 R·A 에 입힌다 (A > 1 이면 A 도 같은 배율, 1 아래로는 안 내려감) */
export function scaleRA(ra: RA, d: ContentDiff): RA {
  const m = CX.diffs[d].R;
  return { R: ra.R * m, A: ra.A > 1 ? Math.max(1, ra.A * m) : ra.A };
}

/** 난이도 보상 배율 */
export function contentRewardMult(d: ContentDiff): number {
  return CX.diffs[d].reward;
}

/** R·A → 적 체력·공격 배율 (스테이지와 같은 식) */
export function raEnemyScale(ra: RA, cls?: 'normal' | 'elite' | 'boss' | string): { hp: number; attack: number } {
  return stageEnemyScale(ra.R, ra.A, cls);
}

/** R 에 맞는 장비·배경 ★ (1 ~ 단계 수) */
export function contentStar(R: number): number {
  return Math.min(MAX_DIFFICULTY, starForR(R));
}

/** 세기 표시용: R 에 가장 가까운 일반 모험 스테이지 id (로그 거리) */
export function stageEquivOf(R: number): string {
  let best = STAGES[0]!;
  for (const s of STAGES) if (Math.abs(Math.log(s.R / R)) < Math.abs(Math.log(best.R / R))) best = s;
  return best.id;
}

/** 스토리가 아닌 콘텐츠의 권장 전투력 (C.958, GDD 6-8 — provisional): 그 R 이 스토리(고정표 refR)의 어디쯤인지 찾아 그 스테이지 권장 전투력(adventure.recPower, 측정값) 사이를 로그 보간.
 *  표 밖(1-1 아래·8-12 위)은 끝 값 × 기준 몸 전투력 비 */
export function contentRecommendedPower(R: number): number {
  const rec = BALANCE.provisional.adventure.recPower.normal;
  const pts = STAGES.map((s) => ({ R: s.R, p: rec[s.id] ?? recommendedPower(s.R) })).sort((a, b) => a.R - b.R);
  let i = pts.findIndex((q) => q.R >= R);
  if (i <= 0) {
    const end = i < 0 ? pts[pts.length - 1]! : pts[0]!;
    return Math.round((end.p * recommendedPower(R)) / recommendedPower(end.R) / 10) * 10;
  }
  while (i > 1 && pts[i - 1]!.R === pts[i]!.R) i--;
  const a = pts[i - 1]!, b = pts[i]!;
  return Math.round(a.p * Math.pow(b.p / a.p, Math.log(R / a.R) / Math.log(b.R / a.R)) / 10) * 10;
}

// ── 탑 ──
const TOWER_FLOORS = BALANCE.provisional.tower.floors;
/** 탑 층 곡선 R (45 × 13.3^((층−1)/49)) — 층이 붙는 스테이지를 고르는 값 */
export function towerCurveR(floor: number): number {
  const f = Math.min(TOWER_FLOORS, Math.max(1, Math.floor(Number.isFinite(floor) ? floor : 1)));
  return CX.tower.R1 * Math.pow(CX.tower.growth, (f - 1) / Math.max(1, TOWER_FLOORS - 1));
}

/** 탑 층의 스테이지 = 층 곡선 R 에 가장 가까운 일반 모험 스테이지 (화면 '세기 ≈ 스테이지' 와 같다) */
export function towerFloorStage(floor: number): string {
  return stageEquivOf(towerCurveR(floor));
}

/** 탑 층의 R·A = 그 스테이지(노멀)의 R·A 그대로 (v6.446 — 옛 '50층 A 3.0' 지정 철회, 8챕터 A 를 그대로 따른다) */
export function towerFloorRA(floor: number): RA {
  return contentStageRA(towerFloorStage(floor));
}

// ── 요일던전 ──
/** 요일던전 단계 수 (8) */
export const DAILY_LEVELS: number = CX.daily.length;
/** 단계 보정: 정수 1~DAILY_LEVELS */
export function clampDailyLevel(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(DAILY_LEVELS, Math.max(1, Math.round(n)));
}
/** 요일던전 단계의 기준 스테이지 id */
export function dailyLevelStage(level: number): string {
  return CX.daily[clampDailyLevel(level) - 1]!;
}
/** 요일던전 단계의 R·A = 기준 스테이지(노멀) */
export function dailyLevelRA(level: number): RA {
  return contentStageRA(dailyLevelStage(level));
}
/** 요일던전 장비 ★ = 단계(1~단계 수) — 1~4단계 = 옛 ★1~4 와 같은 몸 칸 */
export function dailyGearStar(level: number): number {
  return Math.min(MAX_DIFFICULTY, clampDailyLevel(level));
}

// ── 보스전·토벌전 ──
/** 보스전 보스의 권장(노멀) 스테이지 id */
export function bossRushStage(id: string): string {
  return CX.bossRush[id] ?? STAGES[STAGES.length - 1]!.id;
}
/** 토벌전 작전의 권장(노멀) 스테이지 id */
export function raidStage(id: string): string {
  return CX.raid[id] ?? STAGES[STAGES.length - 1]!.id;
}
export function bossRushRA(id: string, d: ContentDiff): RA {
  return scaleRA(contentStageRA(bossRushStage(id)), d);
}
export function raidRA(id: string, d: ContentDiff): RA {
  const ra = contentStageRA(raidStage(id));
  return scaleRA({ R: ra.R, A: ra.A * (CX.raidAttack[id] ?? 1) }, d); // 작전마다 공격 배율 (C.958)
}

// ── 번호 쟁탈전 ──
/** 번호 n(1 = 맨 위 ~ 10)의 R·A: No.10 bottomR → No.1 topR, A 1 → topA (로그 보간) */
export function rankHolderRA(rank: number, count = 10): RA {
  const n = Math.min(count, Math.max(1, Math.round(rank)));
  const t = count > 1 ? (count - n) / (count - 1) : 1;
  const K = CX.rank;
  return { R: K.bottomR * Math.pow(K.topR / K.bottomR, t), A: Math.pow(K.topA, t) };
}
