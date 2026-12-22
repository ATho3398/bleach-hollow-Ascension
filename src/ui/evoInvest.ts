// 고유 능력 설명의 지금 값 (상태 화면·가방 무기 탭 공통)
import { buildCombatParams } from '../engine/absorb';
import { evoBlockLvOf } from '../engine/combat';
import { applyEvolutionToParams } from '../engine/evolution';
import { trait4CondsOfNest } from '../engine/evolution/traitPool';
import { hogyokuDamageOfSave, statBonusOf, type SaveData } from '../game';
import type { EvoInvestNow } from './evolutionPanel';

/** 상태 화면·무기 탭 고유 능력 설명의 지금 값 (C.535): 전투와 같은 재료(buildCombatParams + applyEvolutionToParams)로 effort·blockLv */
export function evoInvestNowOf(save: SaveData, factionId: string): EvoInvestNow {
  const params = buildCombatParams(save.build, factionId);
  applyEvolutionToParams(params, save.evolution, factionId, statBonusOf(save).total, save.training.completed, hogyokuDamageOfSave(save));
  if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(save.nest, save.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
  return { effort: params.evo?.effort ?? 0, blockLv: params.evo ? evoBlockLvOf({ skills: params.skills ?? [], evo: params.evo }) : 0 };
}

