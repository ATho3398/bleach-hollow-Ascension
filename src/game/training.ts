// 맡겨 두는 수련 — 시작·그만두기·회마다 정산·결과 꺼내기 · 수련 강화 비용 (GDD 8-9 v6.725). 시간·배분 계산은 engine/training/timed.ts
import { BALANCE } from '../config/balance';
import { refreshCareStatus } from '../engine/nest';
import type { TrainingUpgradeRecord } from '../engine/runLog';
import {
  addRoundEv, addTrainingPoints, addTrainingTicket, allocSum, newTrainingResult, openStats, roundMs, SESSION_ID, tickTraining, TRAINING_MAX_LEVEL, type TrainingAlloc, type TrainingResult,
} from '../engine/training';
import { careBlock } from './care';
import { checkTitles } from './records';
import type { SaveData } from './types';

type TrainSave = Pick<SaveData, 'training'>;
const T = BALANCE.provisional.training.session;

/** 수련 중인가 — 모험·전투·환생·합체를 막는다 */
export const trainingBusy = (save: TrainSave): boolean => save.training.active !== null;

/** 모험·전투를 막는 상태: 사망 또는 수련 중 (방 활동·온천은 careBlock 만 본다) */
export function battleBlock(save: Pick<SaveData, 'nest' | 'training'>): 'dead' | 'training' | null {
  return careBlock(save) ?? (trainingBusy(save) ? 'training' : null);
}

/** 한 번에 맡길 수 있는 가장 많은 회 수 (수련권·배부름·컨디션이 받쳐 주는 만큼) */
export function maxTrainingRounds(save: Pick<SaveData, 'training' | 'nest'>): number {
  const by = (have: number, cost: number): number => (cost > 0 ? Math.floor((have + 1e-9) / cost) : T.maxRounds);
  return Math.max(0, Math.min(T.maxRounds, save.training.tickets, by(100 - save.nest.hunger, T.fullnessCost), by(save.nest.condition, T.conditionCost)));
}

export type SessionBlock = 'tier' | 'busy' | 'dead' | 'dying' | 'expedition' | 'full' | 'tickets' | 'fullness' | 'condition' | 'points';

/** 이 배분으로 rounds 회를 맡길 수 있나 — 막힌 첫 이유 하나 */
export function trainingStartGate(save: SaveData, alloc: TrainingAlloc, rounds: number): SessionBlock | null {
  const n = save.nest;
  if (save.evolution.tierIndex < BALANCE.provisional.liberation.minTierIndex) return 'tier';
  if (trainingBusy(save)) return 'busy';
  if (n.dead) return 'dead';
  if (n.collapsed) return 'dying';
  if (save.activeExpedition != null || save.evolution.trial != null) return 'expedition';
  const open = openStats(save.evolution);
  if (open.length === 0) return 'full';
  const want = Math.max(1, rounds);
  if (save.training.tickets < want) return 'tickets';
  if (100 - n.hunger < T.fullnessCost * want) return 'fullness';
  if (n.condition < T.conditionCost * want) return 'condition';
  if (rounds < 1 || rounds > T.maxRounds || allocSum(alloc) !== T.allotPoints || Object.entries(alloc).some(([s, v]) => v > 0 && !(open as string[]).includes(s))) return 'points';
  return null;
}

/** 수련을 맡긴다: 수련권을 회 수만큼 바로 쓰고 배분을 기억한다. 막혔으면 이유, 시작했으면 null */
export function startTraining(save: SaveData, alloc: TrainingAlloc, rounds: number, nowMs: number = Date.now()): SessionBlock | null {
  settleTraining(save, nowMs);
  const block = trainingStartGate(save, alloc, rounds);
  if (block) return block;
  const t = save.training;
  t.tickets -= rounds;
  t.alloc = { ...alloc };
  t.active = { level: t.level, alloc: { ...alloc }, rounds, done: 0, startedAt: nowMs, remainMs: roundMs(t.level), tickMs: nowMs, got: newTrainingResult(nowMs) };
  return null;
}

/** 그만두기: 끝난 회 몫은 그대로, 진행 중이던 회는 버리고, 시작 안 한 회의 수련권은 돌려준다. 돌려준 장 수 — 그사이 다 됐거나 수련 중이 아니면 null */
export function cancelTraining(save: SaveData, nowMs: number = Date.now()): number | null {
  if (settleTraining(save, nowMs)) return null;
  const a = save.training.active;
  if (!a) return null;
  const back = a.rounds - a.done - 1;
  addTrainingTicket(save.training, back);
  save.training.active = null;
  if (a.done > 0) save.training.result = { ...a.got, at: nowMs };
  return back;
}

/** 흐른 시간을 반영하고, 그 사이 끝난 회마다 한 번씩 정산한다: 노력치(상한까지) · 수련치 · 배부름·컨디션 하락(0 바닥) · 런 로그 · 칭호. 모든 회가 끝났으면 true.
 *  끝난 회 수(done)·진행(active)·결과(result)가 노력치와 같은 저장에 들어가므로 두 번 정산되지 않는다 */
export function settleTraining(save: SaveData, nowMs: number = Date.now()): boolean {
  const t = save.training;
  const a = t.active;
  if (!a) return false;
  const all = tickTraining(a, nowMs, (at) => {
    const n = save.nest;
    const before = { hunger: n.hunger, condition: n.condition };
    addRoundEv(save.evolution, a.alloc, a.level, a.got);
    const completedNow = addTrainingPoints(t, T.trainPoints, at);
    n.hunger = Math.min(100, n.hunger + T.fullnessCost);
    n.condition = Math.max(0, n.condition - T.conditionCost);
    refreshCareStatus(n, at, { atMs: at, condition: before.condition }); // 피곤 문턱을 넘으면 걸린다 (쇠약·빈사는 굶은 시간 기준이라 해당 없음)
    a.got.hunger += n.hunger - before.hunger;
    a.got.condition += n.condition - before.condition;
    a.got.points += T.trainPoints;
    a.got.completedNow ||= completedNow;
    save.runLog.trainings.push({ at, factionId: save.factionId, game: SESSION_ID, won: true, level: a.level, points: T.trainPoints, completedNow, alloc: { ...a.alloc } });
    checkTitles(save, 'training', at);
  });
  if (!all) return false;
  t.active = null;
  t.result = { ...a.got, at: nowMs };
  return true;
}

/** 테스트 모드 [바로 끝내기]: 남은 회를 모두 */
export function finishTrainingNow(save: SaveData, nowMs: number = Date.now()): boolean {
  const a = save.training.active;
  if (!a) return false;
  a.tickMs = Math.min(a.tickMs, nowMs) - a.rounds * roundMs(a.level);
  return settleTraining(save, nowMs);
}

/** 아직 안 보여 준 결과를 꺼낸다 (꺼내면 지워진다 — 부르는 쪽이 바로 저장) */
export function takeTrainingResult(save: TrainSave): TrainingResult | null {
  const r: TrainingResult | null = save.training.result;
  save.training.result = null;
  return r;
}

// ── 수련 강화 (수련 레벨 +1): 비용은 미니게임을 시작하는 순간 쓰고, 지거나 나가거나 꺼도 돌려주지 않는다 ──

/** 다음 레벨로 가는 비용. 이미 최대면 null */
export function trainingUpgradeCost(level: number): { gold: number; tickets: number } | null {
  return level >= TRAINING_MAX_LEVEL ? null : { gold: T.upgradeGold[level]!, tickets: T.upgradeTickets };
}

/** 수련 강화를 할 수 없는 까닭 (null = 할 수 있다) */
export function trainingUpgradeGate(save: SaveData): 'tier' | 'dead' | 'max' | 'gold' | 'tickets' | null {
  if (save.evolution.tierIndex < BALANCE.provisional.liberation.minTierIndex) return 'tier';
  if (save.nest.dead) return 'dead';
  const c = trainingUpgradeCost(save.training.level);
  if (!c) return 'max';
  if (save.shared.tradeCoins < c.gold) return 'gold';
  return save.training.tickets < c.tickets ? 'tickets' : null;
}

/** 미니게임이 시작되는 순간: 비용을 쓰고 도전 기록을 남긴다 (부르는 쪽이 바로 저장). 막혔으면 null */
export function payTrainingUpgrade(save: SaveData, nowMs: number = Date.now()): TrainingUpgradeRecord | null {
  if (trainingUpgradeGate(save) !== null) return null;
  const c = trainingUpgradeCost(save.training.level)!;
  save.shared.tradeCoins -= c.gold;
  save.training.tickets -= c.tickets;
  const rec: TrainingUpgradeRecord = { at: nowMs, factionId: save.factionId, from: save.training.level, gold: c.gold, tickets: c.tickets, won: false };
  (save.runLog.trainingUpgrades ??= []).push(rec);
  return rec;
}

/** 그 도전을 이겼다: 수련 레벨 +1 (한 도전에 한 번) */
export function winTrainingUpgrade(save: SaveData, rec: TrainingUpgradeRecord): boolean {
  if (rec.won || save.training.level !== rec.from) return false;
  rec.won = true;
  save.training.level = Math.min(TRAINING_MAX_LEVEL, rec.from + 1);
  return true;
}
