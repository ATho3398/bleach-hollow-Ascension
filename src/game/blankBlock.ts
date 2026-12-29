// '등장 안 함' 블록 (GDD 8-3): 게임에 하나. 가졌는지 = shared.blankBlock(얻은 시각), 낀 칸 = build.blank. 이름·조건은 data/traits/blankBlock.json

import raw from '../data/traits/blankBlock.json';
import { getStage } from '../data/adventure';
import { stageBossFoeOf, stageModeOf, type ExpeditionState } from '../engine/expedition';
import type { SaveData } from './types';

type BattleOf = ExpeditionState['battles'][number];

/** 얻는 조건 판정 목록 — 데이터 condition.kind 로 고른다 */
const CONDITIONS: Record<string, (exp: ExpeditionState) => boolean> = {
  // 데이터 condition.stage 의 챕터 보스전을 블록 사용 0번으로 이김 — 앞 전투의 블록은 안 센다 (막기·회복·해방은 블록이 아니다)
  chapterBossNoBlocks: (exp) => {
    if (exp.tutorial || !exp.stage || stageModeOf(exp) !== 'stage' || exp.stage.id !== raw.condition.stage || getStage(exp.stage.id)?.kind !== 'boss') return false;
    const foe = stageBossFoeOf(exp);
    const isBoss = (b: BattleOf): boolean => b.enemyClass === 'boss' || (foe !== null && b.enemyId === foe);
    return exp.battles.some((b) => b.won && isBoss(b) && blocksUsedIn(b) === 0);
  },
};

/** 그 전투에서 쓴 블록 수 (폭주 블록 포함, 옛 모험 기록의 콤보 블록도 센다) */
export function blocksUsedIn(b: Pick<BattleOf, 'blocksByChain' | 'skillsUsed' | 'voidUsed' | 'comboBlocksUsed'>): number {
  return Math.max(b.skillsUsed.length, b.blocksByChain.reduce((a, n) => a + n, 0)) + b.voidUsed + b.comboBlocksUsed;
}

export const BLANK_BLOCK = raw;

export function hasBlankBlock(save: Pick<SaveData, 'shared'>): boolean {
  return save.shared.blankBlock !== undefined;
}

/** 모험 정산: 조건을 채웠고 아직 없으면 준다. 새로 얻었으면 true */
export function checkBlankBlock(save: SaveData, exp: ExpeditionState, nowMs: number): boolean {
  if (hasBlankBlock(save) || !CONDITIONS[raw.condition.kind]?.(exp)) return false;
  save.shared.blankBlock = nowMs;
  exp.blankBlockGot = true;
  return true;
}
