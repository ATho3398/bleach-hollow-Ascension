// 무한 모험 (GDD 6-18, C.738 — 사용자 2026-12-09 "환생하면 모험 무한모드 열리는거지 … 난이도는 1부터 20까지" · "보스 잡아도 계속 돌기 가능. 걍 캐릭만 안죽으면 자기 원할때까지"):
//  - 진입 = 환생 minRebirths 회부터 · 난이도 1~20 (깬 최고 + 1 까지 열림 — '깸' = 그 난이도에서 clearLaps 바퀴 이상 또는 보스 1회 처치)
//  - 적 세기 = 1-1 R·A → top(d = 20) 지수 보간, 바퀴마다 R × (1 + lapGrowth) 누적 · 적 풀·사냥터·보스 = chapterByLevel 챕터
//  - 트랙 기록(세이브 endless): 난이도별 최고 바퀴·한 모험 최고 보스 처치 · 열린 최고 난이도. 영옥 = 난이도마다 첫 '깸' 1회(d × jadePerLevel, 최대 maxJade)
//  종족 무관 — 수치는 BALANCE.provisional.endless
import { BALANCE } from '../config/balance';
import { CHAPTERS } from '../data/adventure';
import { stageRA } from './difficulty';

const EX = BALANCE.provisional.endless;

export interface EndlessLevelRecord {
  /** 그 난이도에서 한 모험에 간 최고 바퀴 (1부터) */
  laps: number;
  /** 그 난이도에서 한 모험에 잡은 최고 보스 수 */
  boss: number;
}

export interface EndlessState {
  /** 열린 최고 난이도 (1부터) */
  open: number;
  /** 난이도('1'~'20') → 기록 */
  levels: Record<string, EndlessLevelRecord>;
}

export function newEndlessState(): EndlessState {
  return { open: 1, levels: {} };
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
  const base = stageRA('1-1', 'normal');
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

/** 고를 수 있는 난이도인가 (1 ~ 열린 최고) */
export function isEndlessLevelOpen(s: Pick<EndlessState, 'open'>, d: number): boolean {
  return Number.isInteger(d) && d >= 1 && d <= Math.min(EX.levels, s.open);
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
  /** 새로 열린 난이도 (없으면 null) */
  opened: number | null;
}

/** 무한 모험 정산 (귀환·쓰러짐 둘 다): 난이도별 최고 바퀴·보스 · 첫 '깸' 영옥 · 다음 난이도 열림. 영옥은 돌려준 값을 부르는 쪽이 지갑에 더한다 */
export function settleEndless(s: EndlessState, level: number, laps: number, boss: number): EndlessSettlement {
  const d = clampEndlessLevel(level);
  const key = String(d);
  const prev = s.levels[key];
  const wasClear = isEndlessClear(prev);
  const best = !prev || laps > prev.laps;
  const next: EndlessLevelRecord = { laps: Math.max(prev?.laps ?? 0, Math.max(1, Math.floor(laps))), boss: Math.max(prev?.boss ?? 0, Math.max(0, Math.floor(boss))) };
  s.levels[key] = next;
  const firstClear = !wasClear && isEndlessClear(next);
  const openBefore = s.open;
  if (isEndlessClear(next)) s.open = Math.max(s.open, Math.min(EX.levels, d + 1));
  return { level: d, laps, boss, best, firstClear, jade: firstClear ? endlessJadeOf(d) : 0, opened: s.open > openBefore ? s.open : null };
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
  let open = typeof r.open === 'number' && Number.isInteger(r.open) ? Math.min(EX.levels, Math.max(1, r.open)) : 1;
  // 깬 난이도 + 1 까지는 늘 열려 있다
  for (const [k, v] of Object.entries(out.levels)) if (isEndlessClear(v)) open = Math.max(open, Math.min(EX.levels, Number(k) + 1));
  out.open = open;
  return out;
}

/** 여러 트랙 기록 합치기 (초월자 트랙 만들 때 — 높은 쪽) */
export function mergeEndless(list: readonly (EndlessState | undefined)[]): EndlessState {
  const out = newEndlessState();
  for (const x of list) {
    if (!x) continue;
    out.open = Math.max(out.open, x.open);
    for (const [k, v] of Object.entries(x.levels)) {
      const p = out.levels[k];
      out.levels[k] = { laps: Math.max(p?.laps ?? 0, v.laps), boss: Math.max(p?.boss ?? 0, v.boss) };
    }
  }
  return out;
}
