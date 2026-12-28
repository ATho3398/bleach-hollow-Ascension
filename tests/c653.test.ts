// C.653 (GDD 7-6·9-1 v6.380, 사용자 2026-12-05 "장착한 블록 확률 증가 … 칼 강화 코등이도 효과 이거로 바꾸고 / 이거 껴야 내 블록 수치가 늘어나는거임."):
// 코등이 = 메인 블록 확률(기본 공격 블록 몫 → 장착 블록 몫) — 엔진 '메인 블록 몫 보정' 하나(mainBlockShareBonus), 원천 합산(GearCarry.blockShare)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { defaultCombatParams, spawnTableOf } from '../src/engine/combat/combat';
import { mainShareOf } from '../src/engine/combat/core/pool';
import { buildCombatParams, newBuild } from '../src/engine/absorb';
import { syncFormMain } from '../src/engine/evolution';
import { applyGearToParams, carryOfItems } from '../src/engine/gear';
import { weaponPartStats } from '../src/engine/weapon';
import { newSaveData } from '../src/game';
import { weaponPartText } from '../src/weapon';

const BP = BALANCE.provisional.blockPool;
const W = BALANCE.provisional.weapon;

describe('메인 블록 몫 보정', () => {
  it('메인 블록 몫 + 보정, 상한 mainShareMax · 끼운 블록이 없으면 효과 없음', () => {
    const b = newBuild();
    syncFormMain(b, 't4:fire:physical', 'hollow');
    const p = { ...defaultCombatParams(), ...buildCombatParams(b, 'hollow') };
    const share = (bonus: number) => mainShareOf(spawnTableOf({ ...p, mainBlockShareBonus: bonus }).entries);
    expect(share(0)).toBeCloseTo(BP.mainShare); // 메인 + 흐린 노멀 3
    expect(share(0.1)).toBeCloseTo(BP.mainShare + 0.1);
    expect(share(0.7)).toBeCloseTo(BP.mainShareMax);
    const none = { ...defaultCombatParams(), ...buildCombatParams(newBuild(), 'hollow') };
    expect(spawnTableOf({ ...none, mainBlockShareBonus: 0.5 })).toEqual(spawnTableOf(none));
  });
  it('원천 합산: 합계 blockShare 를 전투 파라미터에 더한다 (장비·특성도 같은 칸)', () => {
    const c = carryOfItems([{ stats: {}, plus: 0, special: null, blockShare: 0.03 }, { stats: {}, plus: 0, special: null, blockShare: 0.02 }]);
    expect(c.blockShare).toBeCloseTo(0.05);
    const p = defaultCombatParams();
    applyGearToParams(p, c);
    expect(p.mainBlockShareBonus).toBeCloseTo(0.05);
    expect(p.critChance).toBe(defaultCombatParams().critChance); // 코등이는 치명이 아니다
  });
  it('코등이 = 메인 블록 확률 단계마다 +1%p, 문구 한 줄', () => {
    expect(weaponPartStats('guard', 4, { tierIndex: 3, formId: null }, 'hollow')).toEqual({ blockShare: W.blockSharePerLevel * 4 });
    const s = newSaveData('hollow', 1);
    s.weapon.parts.guard = 30; // C.748 100강: 옛 +3 = 새 +30
    expect(weaponPartText(s, 'guard', () => '')).toBe('메인 블록 확률 +3%p');
  });
});
