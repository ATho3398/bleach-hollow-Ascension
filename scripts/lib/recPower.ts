import { recommendedPower } from '../../src/engine/combatPower';
import { stageRecommendedR } from '../../src/engine/expedition';
export const stageRecommendedPower = (id: string, d: 'normal' | 'hard') => recommendedPower(stageRecommendedR(id, d));
