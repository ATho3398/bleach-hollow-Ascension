// 메인 블록 등장 확률 (GDD 7-6): 블록이 나오는 총 속도는 그대로, 다른 칸 몫에서 비율대로 떼어 메인 블록으로 · 견성겸 −35% 는 고유 블록으로
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { baseSpawnSecondsOf, defaultCombatParams, spawnRatesOf, spawnTableOf, type CombatParams } from '../src/engine/combat';
import { applyGearToParams, carryOfItems } from '../src/engine/gear';
import { isOwnEntry, mainShareOf } from '../src/engine/combat/core/pool';
import { engraveId, weaponCarryItems } from '../src/engine/weapon';
import { syncFormMain } from '../src/engine/evolution';
import { buildCombatParams, gainTrait, newBuild } from '../src/engine/absorb';

const BP = BALANCE.provisional.blockPool;
const IDS = ['t-earth-c', 't-thunder-b', 't-poison-c']; // 계열 겹침 없이
/** 불+물리 진화체(메인 = 불 조) + 서브 칸에 n개 */
const body = (n: number, main = true): CombatParams => {
  const b = newBuild();
  if (main) {
    b.slots = [null, null, null, null];
    syncFormMain(b, 't4:fire:physical', 'hollow');
  }
  for (const id of IDS.slice(0, n)) gainTrait(b, id);
  return { ...defaultCombatParams(), ...buildCombatParams(b, 'hollow') };
};
const chanceOf = (p: CombatParams, pick: (e: ReturnType<typeof spawnTableOf>['entries'][number]) => boolean) => spawnTableOf(p).entries.filter(pick).reduce((a, e) => a + e.chance, 0);
const main = (p: CombatParams) => mainShareOf(spawnTableOf(p).entries);

describe('메인 블록 등장 확률 = 몫만 옮긴다', () => {
  it.each([0, 1, 2, 3])('메인 + 서브 %i칸: 총 속도 그대로 · 다른 칸이 비율대로 준다', (n) => {
    const p = body(n), q = { ...p, mainBlockShareBonus: 0.07 };
    expect(spawnTableOf(q).seconds).toBeCloseTo(spawnTableOf(p).seconds, 9);
    expect(baseSpawnSecondsOf(q)).toBeCloseTo(baseSpawnSecondsOf(p), 9);
    expect(main(p)).toBeCloseTo(1 / 4, 9);
    expect(main(q)).toBeCloseTo(1 / 4 + 0.07, 9);
    const rest = (x: CombatParams) => spawnTableOf(x).entries.filter((e) => e.kind === 'skill' && !e.source!.main).map((e) => e.chance);
    const k = rest(q)[0]! / rest(p)[0]!;
    expect(k).toBeLessThan(1);
    rest(q).forEach((c, i) => expect(c / rest(p)[i]!).toBeCloseTo(k, 9));
  });
  it('상한 mainShareMax · 폭주 블록 몫 그대로', () => {
    const p = { ...body(3), voidChance: 0.1 }, q = { ...p, mainBlockShareBonus: 0.9 };
    expect(main(q)).toBeCloseTo(BP.mainShareMax, 9);
    expect(chanceOf(q, (e) => e.kind === 'void')).toBeCloseTo(chanceOf(p, (e) => e.kind === 'void'), 9);
  });
  it('메인 없는 몸: 끼운 블록이 나눠 받는다 · 끼운 블록이 없으면 그대로', () => {
    const p = body(2, false), a = spawnRatesOf(p), b = spawnRatesOf({ ...p, mainBlockShareBonus: 0.06 });
    expect(b.absorbedShare).toBeCloseTo(a.absorbedShare + 0.06, 9);
    expect(spawnTableOf({ ...body(0, false), mainBlockShareBonus: 0.5 })).toEqual(spawnTableOf(body(0, false)));
  });
  it('코등이 · 장신구 옵션 · 각인석이 같은 셈을 쓴다', () => {
    const W = BALANCE.provisional.weapon, base = body(3);
    const weapon = (guard: number, stones: string[]) => weaponCarryItems({ parts: { handle: 0, guard, blade: 0 }, engraves: stones } as unknown as Parameters<typeof weaponCarryItems>[0], { tierIndex: 3, formId: null } as Parameters<typeof weaponCarryItems>[1], 'hollow');
    const cases: [string, Parameters<typeof carryOfItems>[0], number][] = [
      ['코등이', weapon(50, []), W.blockSharePerLevel * 50],
      ['장신구', [{ stats: { block: 0.04 }, plus: 0 }], 0.04],
      ['각인석', weapon(0, [engraveId('blockShare', 'legendary')]), W.engrave.blockShare![3]!],
    ];
    for (const [name, items, bonus] of cases) {
      const p = { ...base };
      applyGearToParams(p, carryOfItems(items));
      expect(p.mainBlockShareBonus, name).toBeCloseTo(bonus);
      expect(main(p), name).toBeCloseTo(main(base) + bonus, 9);
    }
  });
});

describe('견성겸: 고유 블록이 아닌 블록 −35%', () => {
  it.each([0, 0.07])('줄어든 몫은 고유 블록으로, 폭주 블록·총 속도 그대로 (메인 블록 보정 %f)', (bonus) => {
    const p: CombatParams = { ...body(3), voidChance: 0.1, mainBlockShareBonus: bonus, formBlock: { element: 'fire', family: 'family-a' } as CombatParams['formBlock'] };
    const q = { ...p };
    applyGearToParams(q, carryOfItems([{ stats: {}, plus: 0, legend: 'lg-kenseikan' }]));
    const own = (x: CombatParams) => chanceOf(x, (e) => isOwnEntry(x, e));
    const other = (x: CombatParams) => chanceOf(x, (e) => e.kind === 'skill' && !isOwnEntry(x, e));
    const rage = (x: CombatParams) => chanceOf(x, (e) => e.kind === 'void');
    expect(own(p)).toBeGreaterThan(0);
    expect(other(q)).toBeCloseTo(other(p) * 0.65, 9);
    expect(own(q) - own(p)).toBeCloseTo(other(p) * 0.35, 9);
    expect(main({ ...q, mainBlockShareBonus: 0.5 })).toBeCloseTo(BP.mainShareMax, 9); // 겹쳐도 상한
    expect(rage(q)).toBeCloseTo(rage(p), 9);
    expect(spawnTableOf(q).seconds).toBeCloseTo(spawnTableOf(p).seconds, 9);
  });
});
