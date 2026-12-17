import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { applyExpeditionEnd } from '../src/engine/nest';
import { createExpedition, type ExpeditionState } from '../src/engine/expedition';
import { newSaveData, type SaveData } from '../src/game';

const CP = BALANCE.provisional.nest.care;

function defeated(save: SaveData, condition: number): ExpeditionState {
  const exp = createExpedition({ factionId: save.factionId, seed: 7, hunger: save.nest.hunger, condition, deck: [], build: save.build, evolution: save.evolution });
  exp.phase = 'ended';
  exp.outcome = 'defeated';
  exp.endReason = 'battle-lost';
  return exp;
}

describe('C.863 패배 → 빈사만, 피곤 자동 동반 없음', () => {
  it('컨디션 문턱 위에서 지면 빈사만 걸리고 피곤은 없다(컨디션은 급락)', () => {
    const s = newSaveData('hollow', 0);
    applyExpeditionEnd(s.nest, defeated(s, 80), 1000);
    expect(s.nest.collapsed).toBe(true);
    expect(s.nest.condition).toBeLessThanOrEqual(CP.tiredCondition);
    expect(s.nest.tired).toBe(false);
  });
  it('모험 중 컨디션(활동)이 이미 문턱 이하였으면 피곤은 원래대로 걸린다', () => {
    const s = newSaveData('hollow', 0);
    applyExpeditionEnd(s.nest, defeated(s, CP.tiredCondition), 1000);
    expect(s.nest.tired).toBe(true);
  });
  it('이미 걸려 있던 피곤은 건드리지 않는다', () => {
    const s = newSaveData('hollow', 0);
    s.nest.tired = true;
    applyExpeditionEnd(s.nest, defeated(s, 80), 1000);
    expect(s.nest.tired).toBe(true);
  });
});
