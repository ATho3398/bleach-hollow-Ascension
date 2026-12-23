// 칭호 조건 평가기 (GDD 14-7). 순수 함수: 런 로그·진화 기록·세이브 상태를 읽어 새로 충족된 칭호를 돌려준다.
// 종족 id 로 분기하지 않는다(종족 차이는 칭호 데이터의 이름 텍스트뿐).
import type { TitleCondition, TitleDef, TitleKind } from '../../data/schema';
import type { RankBattleRecord, RunLog, RunRecord } from '../runLog';
import { BOSS_RUSH } from '../../data/bossRush';
import { RANK_COUNT } from '../../data/ranks';
import { tryGetForm } from '../../data/evolution';
import { BALANCE } from '../../config/balance';
import { CHAPTERS } from '../../data/adventure';

/** 지금 상태 (런 로그에 없는 값, lineageStatTotal 조건이 읽는다 — GDD 49-8). 부르는 쪽(game.ts)이 채운다 */
export interface TitleLive {
  /** 거친 진화체들의 label.kind */
  lineageKinds: string[];
  /** 지금 단계 (1부터) */
  tier: number;
  /** 지금 능력치 6종 합계 */
  statTotal: number;
  /** 그때의 총 노력치 상한을 다 채웠나 */
  evCapFilled?: boolean;
  /** 지금 낀 이름 장비(전설) id */
  wornLegends?: readonly string[];
  /** 보관함에 가진 이름 장비(전설) id — 끼지 않은 것도 */
  ownedLegends?: readonly string[];
  hogyokuOpen?: boolean;
  /** 이 종류의 칭호를 전부 가졌나 — evaluateTitles 가 채운다 */
  ownsAllOf?: (kind: TitleKind) => boolean;
  /** 이 런 로그 밖에서 센 값 (합체로 지워진 기록·같은 종족의 다른 트랙) */
  past?: TitleCounts;
}

/** 해금 순간의 스냅샷 (영구 기록) */
export interface TitleSnapshot {
  runs: number;
  returned: number;
  defeated: number;
  absorbs: number;
  maxLap: number;
  tierIndex: number;
  formId: string | null;
  factionId: string;
}

export interface UnlockedTitle {
  titleId: string;
  /** 해금 시각(ms) */
  at: number;
  /** 어느 시점에 해금됐나 */
  trigger: TitleTrigger;
  snapshot: TitleSnapshot;
  /** 해금 알림을 보여 줬는가 */
  seen: boolean;
}

export type TitleTrigger = 'expedition' | 'evolution' | 'load' | 'rank' | 'training' | 'fusion' | 'tower' | 'special' | 'gear' | 'craft' | 'room';

/** 평가기가 읽는 세이브 상태 (SaveData 의 일부) */
export interface TitleEvalState {
  factionId: string;
  titles: UnlockedTitle[];
  evolution: { tierIndex: number; formId: string | null };
  /** 지금 상태 (없으면 lineageStatTotal 조건은 늘 거짓) */
  live?: TitleLive;
}

type Leaf = Exclude<TitleCondition, { type: 'and' } | { type: 'or' }>;

/** 무한 모험 한 번에서 마친 바퀴 수 — 그다음 바퀴에서 져도 마친 만큼은 센다. 런 로그 laps = 귀환이면 마친 바퀴, 지면 지던 바퀴 번호(미완) */
function lapsClearedOf(r: RunRecord): number {
  return r.stageMode !== 'endless' ? 0 : r.outcome === 'returned' ? r.laps : r.laps - 1;
}

/** 도전한 번호: 기록에 없으면(옛 기록) 바로 위 1칸 */
export function rankNumberOf(b: Pick<RankBattleRecord, 'targetRank' | 'rankBefore'>): number {
  return b.targetRank ?? (b.rankBefore === null ? RANK_COUNT : b.rankBefore - 1);
}

const formKind = (id: string | null): string | undefined => (id ? tryGetForm(id)?.label.kind : undefined);

/** 조건 하나를 이 런 로그에서 센 값 (있다/없다 조건은 1/0) */
export function measureLeaf(c: Leaf, log: RunLog, live?: TitleLive): number {
  const bool = (v: boolean): number => (v ? 1 : 0);
  const worn = (title: string | undefined, r: { title?: string }): boolean => title === undefined || r.title === title;
  switch (c.type) {
    case 'lineageStatTotal': {
      const need = BALANCE.provisional.stats.tierTotals[c.totalOfTier - 1];
      return bool(live !== undefined && need !== undefined && live.lineageKinds.includes(c.lineageKind) && live.tier >= c.minTier && live.statTotal >= need);
    }
    case 'absorbCount':
      return log.absorbs.filter((a) => a.absorbed && (!c.element || a.element === c.element) && (!c.rareOnly || a.rare)).length;
    case 'passedForm':
      return bool(log.tiers.evolutions.some((e) => e.toFormId === c.formId || e.fromFormId === c.formId));
    case 'breakthroughs':
      return log.risk.breakthroughs;
    case 'survivedBreakthroughs':
      return log.risk.survivedBreakthroughs;
    case 'chain3Total':
      return log.battles.reduce((n, b) => n + (b.chain3Count ?? 0), 0);
    case 'guardTotal':
      return log.battles.reduce((n, b) => n + (b.guardSuccesses ?? 0), 0);
    case 'elitesDefeated':
      return log.battles.filter((b) => b.won && b.enemyClass === 'elite').length;
    case 'runsReturned':
      return log.runs.filter((r) => r.outcome === 'returned' && r.endReason !== 'abort').length; // 도중 귀환(GDD 81장)은 세지 않는다
    case 'runsDefeated':
      return log.runs.filter((r) => r.outcome === 'defeated').length;
    case 'maxLap':
      return log.runs.reduce((m, r) => Math.max(m, r.laps), 0);
    case 'defeatedAtTier':
      return log.battles.filter((b) => b.won && b.tierIndex === c.tier && (!c.enemyClass || b.enemyClass === c.enemyClass)).length;
    case 'rankReached':
      return bool((log.rankBattles ?? []).some((r) => r.won && !r.rematch && r.rankAfter !== null && r.rankAfter <= c.rank));
    case 'trainingCompleted':
      return bool((log.trainings ?? []).some((t) => t.completedNow));
    case 'legendObtained':
      return bool(live?.ownedLegends?.includes(c.legendId) === true || (log.smith ?? []).some((r) => r.kind === 'craft' && r.legend === c.legendId) || (log.gear ?? []).some((r) => r.kind === 'get' && r.legend === c.legendId));
    case 'bossDefeated':
      return bool((log.bossBattles ?? []).some((b) => b.won && b.bossId === c.bossId));
    case 'chapterBossCleared': {
      // 스토리 모험 n챕터 마지막 스테이지를 일반으로 깬 원정 기록 (C.734)
      const ch = CHAPTERS.find((x) => x.no === c.chapter);
      const last = ch?.stages[ch.stages.length - 1]?.id;
      return bool(!!last && log.runs.some((r) => !!r.stageClear && r.stage === last && (r.stageDiff ?? 'normal') === 'normal'));
    }
    case 'towerFloorCleared':
      return bool((log.towerBattles ?? []).some((b) => b.won && b.floor >= c.floor));
    case 'transcendentsCollected':
      return new Set((log.fusions ?? []).map((f) => f.transcendentId)).size;
    case 'rankNumberWon':
      return (log.rankBattles ?? []).filter((b) => b.won && rankNumberOf(b) === c.number && worn(c.title, b)
        && (log.rebirths ?? []).filter((r) => r.at <= b.at).length >= (c.minRebirths ?? 0)).length;
    case 'rankCleanWins':
      return log.battles.filter((b) => b.won && b.enemyClass === 'rank' && !b.guardSuccesses && !b.itemUsed && !b.liberationUsed).length;
    case 'bossRushWon':
      return bossRushWins(log).filter((r) => r.target === c.bossId && worn(c.title, r)).length;
    case 'bossRushSwift':
      return bossRushWins(log).filter((r) => BOSS_RUSH.findIndex((b) => b.id === r.target) + 1 >= (c.minBossOrder ?? 0) && r.evade !== undefined && r.evade >= c.minEvade - 1e-6 && r.battles.reduce((n, b) => n + b.durationSeconds, 0) <= c.maxSeconds).length;
    case 'endlessLapsCleared':
      return log.runs.reduce((m, r) => (worn(c.title, r) ? Math.max(m, lapsClearedOf(r)) : m), 0);
    case 'chainUses':
      return log.battles.reduce((n, b) => n + (b.blocksByChain?.[c.chain - 1] ?? 0), 0);
    case 'legendCrafts':
      return (log.smith ?? []).filter((r) => r.kind === 'craft' && r.legend !== undefined).length;
    case 'evolvedAfter': {
      const ev = log.tiers.evolutions;
      const from = ev.findIndex((e) => formKind(e.toFormId) === c.from);
      return bool(from >= 0 && ev.some((e, i) => i > from && formKind(e.toFormId) === c.to));
    }
    case 'titlesOwned':
      return bool(live?.ownsAllOf?.(c.kind) === true);
    case 'evCapFilled':
      return bool(live !== undefined && live.tier >= c.minTier && live.evCapFilled === true);
    case 'gearWorn':
      return bool(live?.wornLegends?.includes(c.legend) === true);
    case 'hogyokuOpen':
      return bool(live?.hogyokuOpen === true);
    case 'liberationsAfterBoss': {
      if (c.bossId === null) return 0;
      const i = log.battles.findIndex((b) => b.won && b.enemyId === c.bossId);
      return i < 0 ? 0 : log.battles.slice(i + 1).reduce((n, b) => n + (b.liberationUses ?? (b.liberationUsed ? 1 : 0)), 0);
    }
  }
}

const bossRushWins = (log: RunLog) => (log.specialRuns ?? []).filter((r) => r.mode === 'boss' && r.won && !r.practice);

/** 채워야 하는 값 (있다/없다 조건은 1) */
const needOf = (c: Leaf): number => ('min' in c ? c.min : 1);

/** 여러 기록을 합칠 때 더하지 않고 가장 큰 것을 쓰는 조건 (한 번의 모험 기록) */
const MAX_LEAVES: ReadonlySet<Leaf['type']> = new Set(['maxLap', 'endlessLapsCleared'] as const);

/** 다른 기록(합체로 지워진 트랙·같은 종족의 다른 트랙)에서 센 값 — 조건 열쇠 → 값 */
export type TitleCounts = Record<string, number>;

/** 조건 열쇠: 채워야 하는 값(min)은 뺀다 — 나중에 n 만 바꿔도 센 값이 이어진다 */
export function leafKey(c: Leaf): string {
  return Object.entries(c).filter(([k, v]) => k !== 'min' && v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('|');
}

function leavesOf(c: TitleCondition): Leaf[] {
  return c.type === 'and' ? c.all.flatMap(leavesOf) : c.type === 'or' ? c.any.flatMap(leavesOf) : [c];
}

/** 이 런 로그에서 센 값을 counts 에 합친다 (있다/없다·지금 상태 조건 포함, 0 은 적지 않는다) */
export function addTitleCounts(counts: TitleCounts, log: RunLog, defs: readonly TitleDef[]): TitleCounts {
  const leaves = new Map(defs.flatMap((d) => (d.condition ? leavesOf(d.condition) : [])).map((c) => [leafKey(c), c]));
  for (const [k, c] of leaves) {
    const v = measureLeaf(c, log);
    if (v > 0) counts[k] = MAX_LEAVES.has(c.type) ? Math.max(counts[k] ?? 0, v) : (counts[k] ?? 0) + v;
  }
  return counts;
}

export function checkCondition(c: TitleCondition, log: RunLog, live?: TitleLive): boolean {
  if (c.type === 'and') return c.all.every((x) => checkCondition(x, log, live));
  if (c.type === 'or') return c.any.some((x) => checkCondition(x, log, live));
  const here = measureLeaf(c, log, live);
  const past = live?.past?.[leafKey(c)] ?? 0;
  return (MAX_LEAVES.has(c.type) ? Math.max(here, past) : here + past) >= needOf(c);
}

/** 새로 충족된 칭호(이미 해금한 것·조건 없는 것·다른 종족 전용 제외). 상태를 바꾸지 않는다 */
export function evaluateTitles(runLog: RunLog, state: Pick<TitleEvalState, 'titles'> & Partial<Pick<TitleEvalState, 'factionId' | 'live'>>, defs: readonly TitleDef[]): TitleDef[] {
  const have = new Set(state.titles.map((t) => t.titleId));
  const mine = (d: TitleDef) => d.factions === undefined || state.factionId === undefined || d.factions.includes(state.factionId);
  const live = state.live && { ...state.live, ownsAllOf: (kind: TitleKind) => defs.every((d) => d.kind !== kind || !mine(d) || have.has(d.id)) };
  return defs.filter((d) => d.condition !== null && !have.has(d.id) && mine(d) && checkCondition(d.condition, runLog, live));
}

export function snapshotOf(runLog: RunLog, state: TitleEvalState): TitleSnapshot {
  return {
    runs: runLog.runs.length,
    returned: runLog.runs.filter((r) => r.outcome === 'returned' && r.endReason !== 'abort').length,
    defeated: runLog.runs.filter((r) => r.outcome === 'defeated').length,
    absorbs: runLog.absorbs.filter((a) => a.absorbed).length,
    maxLap: runLog.runs.reduce((m, r) => Math.max(m, r.laps), 0),
    tierIndex: state.evolution.tierIndex,
    formId: state.evolution.formId,
    factionId: state.factionId,
  };
}

/** 평가해서 새 해금을 state.titles 에 기록하고 그 정의를 돌려준다. 한 번 해금하면 지우지 않는다 */
export function unlockTitles(
  runLog: RunLog,
  state: TitleEvalState,
  defs: readonly TitleDef[],
  trigger: TitleTrigger,
  nowMs: number,
): TitleDef[] {
  const fresh = evaluateTitles(runLog, state, defs);
  if (fresh.length === 0) return fresh;
  const snapshot = snapshotOf(runLog, state);
  for (const d of fresh) state.titles.push({ titleId: d.id, at: nowMs, trigger, snapshot: { ...snapshot }, seen: false });
  return fresh;
}
