// 무한 모험 (GDD 6-18, C.738 — 사용자 2026-12-09 "환생하면 모험 무한모드 열리는거지 … 난이도는 1부터 20까지" · "보스 잡아도 계속 돌기 가능. 걍 캐릭만 안죽으면 자기 원할때까지"):
//  - 진입 = 환생 minRebirths 회부터 · 난이도 1~20 처음부터 전부 고를 수 있다(C.751 — 사용자 2026-12-09 "클리어해야 난이도 선택되게 하지말고, 무한은 걍 난이도 맘대로 선택할 수 있게해", 옛 '깬 최고 + 1 열림' 폐기)
//  - 추천 난이도 = endlessRecommend(내 몸 점수) — 자동 진행으로 약 3바퀴 도는 가장 높은 난이도 (C.751, 같은 사용자 원문 "내 현재스펙 계산해서 추천하는 난이도에 추천난이도 표기하고")
//  - 적 세기 = 1-1 R·A → top(d = 20) 지수 보간, 바퀴마다 R × (1 + lapGrowth) 누적 · 적 풀·사냥터·보스 = chapterByLevel 챕터
//  - 트랙 기록(세이브 endless): 난이도별 최고 바퀴·한 모험 최고 보스 처치. 영옥 = 난이도마다 첫 '깸' 1회(d × jadePerLevel, 최대 maxJade)
//  종족 무관 — 수치는 BALANCE.provisional.endless
import { BALANCE } from '../config/balance';
import { CHAPTERS } from '../data/adventure';
import { stageRA } from './difficulty';
import type { Stats } from '../data/schema';

const EX = BALANCE.provisional.endless;

export interface EndlessLevelRecord {
  /** 그 난이도에서 한 모험에 간 최고 바퀴 (1부터) */
  laps: number;
  /** 그 난이도에서 한 모험에 잡은 최고 보스 수 */
  boss: number;
}

export interface EndlessState {
  /** 난이도('1'~'20') → 기록 */
  levels: Record<string, EndlessLevelRecord>;
}

export function newEndlessState(): EndlessState {
  return { levels: {} };
}

/** 무한 모험이 열렸나 (환생 수 ≥ minRebirths) */
export function endlessUnlocked(rebirthCount: number): boolean {
  return rebirthCount >= EX.minRebirths;
}

export function clampEndlessLevel(d: number): number {
  return Math.min(EX.levels, Math.max(1, Math.round(Number.isFinite(d) ? d : 1)));
}

/** 난이도 d 의 챕터 번호 (적 풀·사냥터·보스) */
export function endlessChapterOf(d: number): number {
  return EX.chapterByLevel[clampEndlessLevel(d) - 1] ?? CHAPTERS.length;
}

/** 난이도 d 의 바탕 스테이지 id = 그 챕터 마지막(보스) 스테이지 — 사냥터·챕터 적 풀·챕터 보스 배율을 여기서 읽는다(R·A 는 endlessRA) */
export function endlessStageId(d: number): string {
  const c = CHAPTERS[endlessChapterOf(d) - 1] ?? CHAPTERS[CHAPTERS.length - 1]!;
  return c.stages[c.stages.length - 1]!.id;
}

/** 난이도 d · n바퀴째 적 기준 능력치 R · 공격 지수 A: 1-1 → top 지수 보간, R 은 바퀴마다 (1 + lapGrowth) 누적 */
export function endlessRA(d: number, run = 1): { R: number; A: number } {
  const CX = BALANCE.provisional.adventure.content;
  const base = { R: CX.refR['1-1'] ?? stageRA('1-1', 'normal').R, A: CX.refA['1-1'] ?? 1 }; // 바닥 R·A = 다른 콘텐츠용 고정표 (C.903·C.960 — 스토리 1-1 을 바꿔도 무한 모험은 그대로)
  const u = (clampEndlessLevel(d) - 1) / Math.max(1, EX.levels - 1);
  const R = base.R * Math.pow(EX.top.R / base.R, u);
  const A = base.A * Math.pow(EX.top.A / base.A, u);
  const lap = Math.max(1, Math.floor(Number.isFinite(run) ? run : 1));
  return { R: R * Math.pow(1 + EX.lapGrowth, lap - 1), A };
}

/** 일반·강적 보상 배율 (바퀴): 1 + lapReward × (바퀴 − 1) */
export function endlessLapRewardMult(run: number): number {
  return 1 + EX.lapReward * Math.max(0, Math.floor(run) - 1);
}

/** '깸' 인가: clearLaps 바퀴 이상 또는 보스 1회 이상 */
export function isEndlessClear(r: EndlessLevelRecord | undefined): boolean {
  return !!r && (r.laps >= EX.clearLaps || r.boss >= 1);
}

/** 내 몸 점수 = 능력치 평균 × (1 + 붕옥 데미지) — 능력치는 종족값 + 노력치 + 초월자 보너스를 넣은 지금 능력치 */
export function endlessBodyScore(body: { stats: Stats; hogyokuDamage?: number }): number {
  const v = Object.values(body.stats).filter((x) => Number.isFinite(x));
  const mean = v.length ? v.reduce((a, x) => a + x, 0) / v.length : 0;
  return mean * (1 + Math.max(0, body.hogyokuDamage ?? 0));
}

/** 추천 난이도 (C.751): 몸 점수 S 를 측정 기준점(점수 → 자동 진행 약 3바퀴 도는 난이도) 사이에서 로그 보간 → 반올림, 1~20.
 *  기준점 = scripts/endless-calibrate.ts 측정에 맞춘 provisional 값(balance endless.recommend.anchors) — 종족 무관 */
export function endlessRecommend(body: { stats: Stats; hogyokuDamage?: number }): number {
  const A = EX.recommend.anchors;
  const S = endlessBodyScore(body);
  if (!(S > 0) || A.length === 0) return 1;
  let lv: number;
  if (S <= A[0]![0]) lv = A[0]![1];
  else if (S >= A[A.length - 1]![0]) lv = A[A.length - 1]![1];
  else {
    let i = 1;
    while (A[i]![0] < S) i++;
    const [s0, d0] = A[i - 1]!;
    const [s1, d1] = A[i]!;
    lv = d0 + (d1 - d0) * (Math.log(S / s0) / Math.log(s1 / s0));
  }
  return clampEndlessLevel(Math.round(lv));
}

/** 깬 난이도 첫 영옥 = d × jadePerLevel (최대 maxJade) */
export function endlessJadeOf(d: number): number {
  return Math.min(EX.maxJade, clampEndlessLevel(d) * EX.jadePerLevel);
}

export interface EndlessSettlement {
  level: number;
  laps: number;
  boss: number;
  /** 이 난이도 최고 바퀴 기록을 넘었나 */
  best: boolean;
  /** 이번에 처음 '깸' */
  firstClear: boolean;
  jade: number;
}

/** 무한 모험 정산 (귀환·쓰러짐 둘 다): 난이도별 최고 바퀴·보스 · 첫 '깸' 영옥. 영옥은 돌려준 값을 부르는 쪽이 지갑에 더한다 */
export function settleEndless(s: EndlessState, level: number, laps: number, boss: number): EndlessSettlement {
  const d = clampEndlessLevel(level);
  const key = String(d);
  const prev = s.levels[key];
  const wasClear = isEndlessClear(prev);
  const best = (laps > 1 || boss > 0) && (!prev || laps > prev.laps || boss > prev.boss); // 1바퀴도 못 마치고 보스도 못 이긴 모험은 '최고 기록'이라고 하지 않는다 (laps = 지금 도는 바퀴)
  const next: EndlessLevelRecord = { laps: Math.max(prev?.laps ?? 0, Math.max(1, Math.floor(laps))), boss: Math.max(prev?.boss ?? 0, Math.max(0, Math.floor(boss))) };
  s.levels[key] = next;
  const firstClear = !wasClear && isEndlessClear(next);
  return { level: d, laps, boss, best, firstClear, jade: firstClear ? endlessJadeOf(d) : 0 };
}

/** 세이브 보정 (없거나 깨진 값 = 새 상태) */
export function sanitizeEndless(raw: unknown): EndlessState {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<EndlessState>;
  const out = newEndlessState();
  if (typeof r.levels === 'object' && r.levels !== null) {
    for (const [k, v] of Object.entries(r.levels as Record<string, unknown>)) {
      const d = Number(k);
      if (!Number.isInteger(d) || d < 1 || d > EX.levels || typeof v !== 'object' || v === null) continue;
      const x = v as Partial<EndlessLevelRecord>;
      const laps = Number.isInteger(x.laps) && x.laps! >= 1 ? x.laps! : 0;
      const boss = Number.isInteger(x.boss) && x.boss! >= 0 ? x.boss! : 0;
      if (laps > 0) out.levels[String(d)] = { laps, boss };
    }
  }
  return out;
}

/** 여러 트랙 기록 합치기 (초월자 트랙 만들 때 — 높은 쪽) */
export function mergeEndless(list: readonly (EndlessState | undefined)[]): EndlessState {
  const out = newEndlessState();
  for (const x of list) {
    if (!x) continue;
    for (const [k, v] of Object.entries(x.levels)) {
      const p = out.levels[k];
      out.levels[k] = { laps: Math.max(p?.laps ?? 0, v.laps), boss: Math.max(p?.boss ?? 0, v.boss) };
    }
  }
  return out;
}
