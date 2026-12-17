// C.808 (GDD 8-7 v6.531, 사용자 2026-12-10 "얘는 그럼 고유블록으로 만들고, 강화수치에 대한건 고안해봐" · 사신 속성 = ⓐ): 히든 완성형(속성 없음+혼합) 전용 고유 블록 t-prism
// 호로 = 지금 주속성(불 → 흙 → 물 → 뇌) · 사신 = 아직 안 켜진 빛깔(물 → 불 → 흙 → 뇌, 다 켜졌으면 마지막에 켠 빛깔) · 강화 = 물·불·흙·뇌 강화 평균 · 흡수 후보·테스트 지급·이어받기 없음
import { describe, expect, it } from 'vitest';
import { buildCombatParams, enhanceAttackBonus, gainTrait, newBuild } from '../src/engine/absorb';
import { readFileSync } from 'node:fs';
import { applyEvolutionToParams, formMainTraitId } from '../src/engine/evolution';
import { blockEffect, createCombat, type CombatState } from '../src/engine/combat';
import { evoPrismElement } from '../src/engine/combat/evoUnique';
import { ENEMIES } from '../src/data/enemies';
import { getTrait, isFormOnlyTrait } from '../src/data/traits';
import { inheritableTraits } from '../src/engine/rebirth';
import { newTestSave, setForm, testBlockIds } from '../src/engine/testMode';

function battleOf(fid: string): CombatState {
  const s = newTestSave(fid, 1);
  setForm(s, 'h4:complete');
  const p = buildCombatParams(s.build, fid);
  applyEvolutionToParams(p, s.evolution, fid);
  return createCombat(7, { enemy: ENEMIES[1]!, params: p });
}
const setStack = (c: CombatState, k: string, n: number) => { c.evo!.stacks[k] = { n }; };

describe('데이터·지급', () => {
  it('히든 완성형 메인 블록 = t-prism (진화체 전용, 계열 없음), 진화체가 바뀌면 사라진다', () => {
    expect(formMainTraitId('h4:complete', 'hollow')).toBe('t-prism');
    expect(formMainTraitId('h4:complete', 'shinigami')).toBe('t-prism');
    expect(isFormOnlyTrait('t-prism')).toBe(true);
    expect(getTrait('t-prism').family).toBeUndefined();
    const s = newTestSave('hollow', 1);
    setForm(s, 'h4:complete');
    expect(s.build.slots[0]).toBe('t-prism');
    setForm(s, 't4:water:special');
    expect(s.build.owned).not.toContain('t-prism');
    expect(s.build.slots).not.toContain('t-prism');
  });
  it('흡수 후보·테스트 지급·환생 이어받기·직접 얻기에 없다', () => {
    expect(testBlockIds()).not.toContain('t-prism');
    expect(gainTrait(newBuild(), 't-prism')).toEqual({ ok: false, reason: '진화체 전용 블록입니다' });
    expect(inheritableTraits({ slots: ['t-prism', 't-fire-a'] })).toEqual(['t-fire-a']);
    expect(readFileSync('src/engine/absorb/offer.ts', 'utf8')).toContain('!t.formOnly');
  });
  it('강화 = 물·불·흙·뇌 강화 단계 평균 (다른 블록과 같은 식)', () => {
    const b = newBuild();
    b.slots[0] = 't-prism';
    b.owned = ['t-prism'];
    b.enhance = { water: 20, fire: 0, earth: 10, thunder: 30 }; // 평균 15
    const sk = buildCombatParams(b, 'hollow').skills!.find((x) => x.id === 't-prism')!;
    expect(sk.prism).toBe(true);
    expect(sk.powerMultiplier).toBeCloseTo(1 + enhanceAttackBonus(15));
    expect(sk.powerInAttacks).toBe(4.2);
  });
});

describe('쓰는 순간 속성', () => {
  it('호로: 주속성 스택 0~3 = 불 → 흙 → 물 → 뇌, 바의 블록 속성·효과도 그 속성', () => {
    const c = battleOf('hollow');
    expect(evoPrismElement(c)).toBe('fire');
    setStack(c, 'main', 1);
    expect(evoPrismElement(c)).toBe('earth');
    setStack(c, 'main', 3);
    expect(evoPrismElement(c)).toBe('thunder');
    const blk = { uid: 999, kind: 'skill' as const, traitId: 't-prism', family: null, element: 'fire' };
    expect(blockEffect(c, blk)!.skill.element).toBe('thunder');
  });
  it('사신: 아직 안 켜진 첫 빛깔(물 → 불 → 흙 → 뇌), 다 켜졌으면 마지막에 켠 빛깔', () => {
    const c = battleOf('shinigami');
    expect(evoPrismElement(c)).toBe('water');
    setStack(c, 'lw', 1);
    expect(evoPrismElement(c)).toBe('fire');
    setStack(c, 'lf', 1); setStack(c, 'le', 1); setStack(c, 'lt', 1);
    c.evo!.prismLast = 'earth';
    expect(evoPrismElement(c)).toBe('earth');
  });
});
