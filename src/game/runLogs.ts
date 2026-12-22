// 런 로그 기록 도우미 — 홈 회복·온천·상태 변화·전투 기록

import type { SpaEnd } from '../engine/nest';
import { recordEvolutionFaint } from '../engine/evolution';
import type { BattleRecord, VitalRecord, HomeHealRecord } from '../engine/runLog';
import type { SaveData } from './types';
import { r2 } from './util';

/** 런 로그 홈 회복 기록 (GDD 123장 4·9장, C.198) */
export function logHomeHeal(t: Pick<SaveData, 'runLog' | 'factionId' | 'nest'>, rec: Omit<HomeHealRecord, 'factionId'>): void {
  (t.runLog.homeHeals ??= []).push({ ...rec, factionId: t.factionId, ...(t.nest.collapsed ? { dying: true } : {}) });
}

/** 온천에서 나온 결과를 런 로그에 (없으면 그대로) */
export function logSpaEnd(t: Pick<SaveData, 'runLog' | 'factionId' | 'nest'>, e: SpaEnd | null | undefined, tutorial = false): void {
  if (!e) return;
  logHomeHeal(t, { at: e.at, kind: 'spa', since: Math.round(e.at - e.minutes * 60_000), minutes: r2(e.minutes), hpFrom: r2(e.hpFrom), hpTo: r2(e.hpTo), fullnessFrom: Math.round(e.fullnessFrom), fullnessTo: Math.round(e.fullnessTo), reason: e.reason, ...(tutorial ? { tutorial: true } : {}) });
}

/** 런 로그 돌봄 상태 기록 (GDD 102장·9장) */
export function logVital(save: SaveData, rec: Omit<VitalRecord, 'factionId' | 'bond'>): void {
  save.runLog.vitals.push({ ...rec, factionId: save.factionId, bond: save.nest.bond });
  // 안정형 조건 (GDD 126장 7, C.220): 그 단계에 빈사가 된 수 (튜토리얼 빈사는 세지 않는다)
  if (rec.kind === 'collapse' && rec.cause !== 'tutorial') recordEvolutionFaint(save.evolution);
}

/** 세이브에 전투 기록을 더한다 */
export function recordBattle(save: SaveData, record: BattleRecord): void {
  save.runLog.battles.push(record);
}
