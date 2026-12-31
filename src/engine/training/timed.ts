// 맡겨 두는 수련 (GDD 8-9 v6.725): 수련 점수를 능력치에 나눠 넣고 1~5회를 이어 맡기면 실제 시간이 흘러 한 회씩 끝난다. 종족 무관 순수 로직 — 정산·비용은 src/game/training.ts.
// 수련 레벨(0~최대)이 오르면 1점당 노력치가 커지고 한 회 시간이 짧아진다. 수치는 BALANCE.provisional.training.session.
import { BALANCE } from '../../config/balance';
import { STAT_IDS, type StatId } from '../../data/schema';
import { capAhead } from '../dayStamp';
import { addEv, type EvolutionState } from '../evolution';

const T = BALANCE.provisional.training.session;

/** 런 로그 trainings.game 에 남는 이름 (옛 미니게임 종목 id 와 구분) */
export const SESSION_ID = 'session';

/** 능력치별로 넣은 점수 (0 은 안 적는다) */
export type TrainingAlloc = Partial<Record<StatId, number>>;
type EvMap = Partial<Record<StatId, number>>;

/** 수련 결과 — 정산은 이미 끝났고, 방에서 한 번 보여 주면 지운다. 진행 중에는 끝난 회까지의 합 */
export interface TrainingResult {
  at: number;
  /** 끝난 회 수 */
  rounds: number;
  /** 실제로 오른 노력치 / 상한에 막힌 몫 */
  ev: EvMap;
  blocked: EvMap;
  /** 허기·컨디션 실제 변화 (허기 + = 배부름 −) */
  hunger: number;
  condition: number;
  points: number;
  completedNow: boolean;
}

/** 진행 중인 수련: 이번 회의 남은 시간을 줄여 가며 잰다 — tickMs(마지막으로 잰 시각)보다 시계가 뒤로 가면 흐르지 않는다 */
export interface ActiveTraining {
  /** 시작할 때의 수련 레벨 (도중에 올라도 이 수련은 그대로) */
  level: number;
  alloc: TrainingAlloc;
  rounds: number;
  done: number;
  startedAt: number;
  remainMs: number;
  tickMs: number;
  got: TrainingResult;
}

export const TRAINING_MAX_LEVEL = T.minutesByLevel.length - 1;
const levelOf = (level: number): number => Math.max(0, Math.min(TRAINING_MAX_LEVEL, Math.floor(level)));

/** 한 회 시간(ms) */
export const roundMs = (level: number): number => T.minutesByLevel[levelOf(level)]! * 60_000;
/** 1점이 한 회에 주는 노력치 (단계·특성 배율 전) */
export const evPerPoint = (level: number): number => T.evTotalByLevel[levelOf(level)]! / T.allotPoints;

export const allocSum = (a: TrainingAlloc): number => STAT_IDS.reduce((n, s) => n + (a[s] ?? 0), 0);

/** 한 회가 주는 노력치 (배율 전) */
export function roundEv(alloc: TrainingAlloc, level: number): EvMap {
  return Object.fromEntries(STAT_IDS.filter((s) => (alloc[s] ?? 0) > 0).map((s) => [s, alloc[s]! * evPerPoint(level)]));
}

export const newTrainingResult = (at: number): TrainingResult => ({ at, rounds: 0, ev: {}, blocked: {}, hunger: 0, condition: 0, points: 0, completedNow: false });

const r2 = (n: number): number => Math.round(n * 100) / 100;

/** 노력치 한 회분을 실제로 더하고 결과에 쌓는다 — 정산과 미리보기가 같이 쓴다 */
export function addRoundEv(e: EvolutionState, alloc: TrainingAlloc, level: number, into: Pick<TrainingResult, 'ev' | 'blocked' | 'rounds'>): void {
  const blocked: EvMap = {};
  const ev = addEv(e, roundEv(alloc, level), blocked);
  for (const s of STAT_IDS) {
    if (ev[s]) into.ev[s] = r2((into.ev[s] ?? 0) + ev[s]!);
    if (blocked[s]) into.blocked[s] = r2((into.blocked[s] ?? 0) + blocked[s]!);
  }
  into.rounds++;
}

/** 이대로 rounds 회를 끝내면: 자란 몸(복사본)과 오를 노력치·막힐 몫. 원본은 그대로 */
export function previewTraining(e: EvolutionState, alloc: TrainingAlloc, level: number, rounds: number): { evolution: EvolutionState; ev: EvMap; blocked: EvMap } {
  const evolution = structuredClone(e);
  const out = newTrainingResult(0);
  for (let i = 0; i < rounds; i++) addRoundEv(evolution, alloc, level, out);
  return { evolution, ev: out.ev, blocked: out.blocked };
}

/** 아직 점수를 넣을 자리가 있는 능력치 (노력치 상한에 이미 닿은 능력치는 못 넣는다) */
export function openStats(e: EvolutionState): StatId[] {
  return STAT_IDS.filter((s) => (previewTraining(e, { [s]: 1 }, 0, 1).ev[s] ?? 0) > 0);
}

/** 남은 시간(ms, 0 = 다 됐다): 이번 회 + 아직 시작 안 한 회 */
export function trainingRemainMs(a: ActiveTraining, nowMs: number): number {
  const all = a.done >= a.rounds ? 0 : a.remainMs + (a.rounds - a.done - 1) * roundMs(a.level);
  return Math.max(0, all - Math.max(0, nowMs - capAhead(a.tickMs, nowMs)));
}

/** 흐른 시간을 반영한다: 그 사이 끝난 회마다 onRound(끝난 시각). 모든 회가 끝났으면 true */
export function tickTraining(a: ActiveTraining, nowMs: number, onRound: (atMs: number) => void): boolean {
  const from = capAhead(a.tickMs, nowMs);
  let elapsed = Math.max(0, nowMs - from);
  a.tickMs = Math.max(from, nowMs);
  while (a.done < a.rounds && elapsed >= a.remainMs) {
    elapsed -= a.remainMs;
    a.remainMs = roundMs(a.level);
    a.done++;
    onRound(nowMs - elapsed);
  }
  if (a.done >= a.rounds) return true;
  a.remainMs -= elapsed;
  return false;
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const int = (v: unknown, lo: number, hi: number): number => (num(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo);
const rec = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

export const sanitizeTrainingLevel = (v: unknown): number => int(v, 0, TRAINING_MAX_LEVEL);

/** 저장된 배분 정리: 정수, 합계는 수련 점수까지 (넘친 몫은 뒤에서부터 버린다) */
export function sanitizeAlloc(raw: unknown): TrainingAlloc {
  const r = rec(raw) ?? {};
  const out: TrainingAlloc = {};
  let left = T.allotPoints;
  for (const s of STAT_IDS) {
    const n = int(r[s], 0, left);
    if (n > 0) out[s] = n;
    left -= n;
  }
  return out;
}

const evMap = (raw: unknown): EvMap => {
  const r = rec(raw) ?? {};
  return Object.fromEntries(STAT_IDS.filter((s) => num(r[s]) && (r[s] as number) > 0).map((s) => [s, r[s]]));
};

export function sanitizeTrainingResult(raw: unknown): TrainingResult | null {
  const r = rec(raw);
  if (!r || !num(r.at)) return null;
  return {
    at: r.at, rounds: int(r.rounds, 0, T.maxRounds), ev: evMap(r.ev), blocked: evMap(r.blocked), hunger: num(r.hunger) ? r.hunger : 0, condition: num(r.condition) ? r.condition : 0,
    points: num(r.points) ? r.points : 0, completedNow: r.completedNow === true,
  };
}

/** 저장된 진행 정리: 깨진 시각·빈 배분이면 없음. 이번 회 남은 시간은 0 ~ 한 회 길이 */
export function sanitizeActiveTraining(raw: unknown): ActiveTraining | null {
  const r = rec(raw);
  if (!r || !num(r.startedAt) || !num(r.remainMs) || !num(r.tickMs)) return null;
  const alloc = sanitizeAlloc(r.alloc);
  if (allocSum(alloc) === 0) return null;
  const level = sanitizeTrainingLevel(r.level);
  const rounds = int(r.rounds, 1, T.maxRounds);
  return {
    level, alloc, rounds, done: int(r.done, 0, rounds), startedAt: r.startedAt, remainMs: Math.max(0, Math.min(roundMs(level), r.remainMs)), tickMs: r.tickMs,
    got: sanitizeTrainingResult(r.got) ?? newTrainingResult(r.startedAt),
  };
}
