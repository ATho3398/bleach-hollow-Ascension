// 여러 파일이 같이 쓰는 작은 도구 (값 검사·복사·반올림)

import type { BuildState } from '../engine/absorb';
import { tryGetForm } from '../data/evolution';
import { slotStatBonus } from '../engine/transcend';
import type { SaveData } from './types';

export const nonNegInt = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

export const r2 = (x: number) => Math.round(x * 100) / 100;

/** 슬롯 보너스 (GDD 12-4 v6.406, C.679): 초월자 1종마다 전 능력치 +2%(999 위로도). 지금 캐릭터 둘 모두에. 옛 붕옥 강화 % 몫은 삭제 → hogyokuDamageOfSave */
export function statBonusOf(save: Pick<SaveData, 'transcendentDex'>): ReturnType<typeof slotStatBonus> {
  return slotStatBonus(save.transcendentDex.length);
}

export const jsonClone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

export function cloneBuildOf(b: BuildState): BuildState {
  return { owned: [...b.owned], slots: [...b.slots], equipOrder: [...(b.equipOrder ?? [])], enhance: { ...(b.enhance ?? {}) }, ...(b.main ? { main: b.main } : {}), ...(b.blank !== undefined ? { blank: b.blank } : {}) };
}

/** 지금까지 마친 원정 수 (등급전 재도전 대기 기준, GDD 21-1) */
export function runsCompleted(save: SaveData): number {
  return save.runLog.runs.length;
}

/** 실패형(망한 진화체 포함)을 거친 적 있는 계보 (각성형 ①, GDD 126장 협의 답): 이 슬롯 런 로그의 진화 기록·지금 진화 경로 */
export function failLineageOf(save: Pick<SaveData, 'runLog' | 'evolution'>): boolean {
  const isFail = (id: string | null | undefined) => !!id && tryGetForm(id)?.label.kind === 'fail';
  return save.runLog.tiers.evolutions.some((r) => isFail(r.toFormId)) || save.evolution.formHistory.some(isFail);
}

/** 새 원정의 runId = 지금까지 기록된 원정 수 + 1 */
export function nextRunId(save: SaveData): number {
  return save.runLog.runs.length + 1;
}

export const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
