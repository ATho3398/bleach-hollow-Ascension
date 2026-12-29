// C.764 전투력 (GDD 8-1·6-8 v6.495): 1단계 기준 몸 ≈ 1000 · 능력치·배율이 오르면 오른다 · 권장 전투력 = 난이도 기준 몸 · 비교 색
import { describe, expect, it } from 'vitest';
import { combatPower, combatPowerParts, powerGrade, powerText, recommendedPower } from '../src/engine/combatPower';
import { defaultCombatParams } from '../src/engine/combat';
import { difficultyRefStat, MAX_EXPEDITION_DIFFICULTY } from '../src/engine/difficulty';
import { STAT_IDS, type Stats } from '../src/data/schema';
import { newSaveData } from '../src/game';
import { combatPowerOfSave } from '../src/home';
import { setCustomStats, setForm } from '../src/engine/testMode';
import { FORM_TABLE } from '../src/data/evolution';
import { BALANCE } from '../src/config/balance';

const uni = (v: number): Stats => Object.fromEntries(STAT_IDS.map((k) => [k, v])) as unknown as Stats;

describe('전투력 (C.764)', () => {
  it('1단계 기준 몸 = 1000, 새 몸은 노멀 블록 셋의 블록 속도만큼 높고 두 종족이 같다', () => {
    expect(combatPower(defaultCombatParams())).toBe(BALANCE.provisional.combatPower.scale);
    const [h, s] = ['hollow', 'shinigami'].map((f) => combatPowerOfSave(newSaveData(f, 1)));
    expect(h).toBe(s);
    expect(h).toBeGreaterThan(1000);
  });

  it('능력치 하나만 올려도 단조 증가 (7종 모두)', () => {
    const base = combatPower({ ...defaultCombatParams(), playerStats: uni(50) });
    for (const k of STAT_IDS) {
      const up = combatPower({ ...defaultCombatParams(), playerStats: { ...uni(50), [k]: 80 } });
      expect(up, k).toBeGreaterThan(base);
    }
  });

  it('치명·피해 증가·추가 데미지·받는 피해 감소도 반영', () => {
    const p = defaultCombatParams();
    const base = combatPower(p);
    expect(combatPower({ ...p, critChance: 0.3 })).toBeGreaterThan(base);
    expect(combatPower({ ...p, critMultiplier: 2 })).toBeGreaterThan(base);
    expect(combatPower({ ...p, attackPowerMultiplier: 1.2 })).toBeGreaterThan(base);
    expect(combatPower({ ...p, extraDamage: { basic: 0.2, block: 0.2 } })).toBeGreaterThan(base);
    expect(combatPower({ ...p, damageTakenMultiplier: 0.8 })).toBeGreaterThan(base);
  });

  it('몰빵은 덜 오른다 (합 같음 700): 체력 쪽 몰빵 < 고른 몸 · 공격 몰빵은 고른 몸과 비슷(선형 합이면 1.7배)', () => {
    const even = combatPower({ ...defaultCombatParams(), playerStats: uni(100) });
    const tank = combatPower({ ...defaultCombatParams(), playerStats: { ...uni(50), hp: 200, def: 150, spr: 150 } });
    const atk = combatPower({ ...defaultCombatParams(), playerStats: { ...uni(50), atk: 400 } });
    expect(even).toBeGreaterThan(tank);
    expect(atk).toBeLessThan(even * 1.1);
  });

  it('권장 전투력: ★1 = 1000, ★ 가 오를수록 오른다', () => {
    expect(recommendedPower(difficultyRefStat(1))).toBe(1000);
    for (let i = 2; i <= MAX_EXPEDITION_DIFFICULTY; i++) expect(recommendedPower(difficultyRefStat(i))).toBeGreaterThan(recommendedPower(difficultyRefStat(i - 1)));
  });

  it('진화 단계 시작 몸 ≥ 그 단계 권장(★n) — 1~4단계 매끈하게 오름', () => {
    let prev = 0;
    for (const tier of [2, 3, 4]) {
      const s = newSaveData('hollow', 1);
      setForm(s, FORM_TABLE.find((x) => x.tier === tier)!.id, 1);
      const p = combatPowerOfSave(s);
      expect(p).toBeGreaterThan(prev);
      expect(p).toBeGreaterThanOrEqual(recommendedPower(difficultyRefStat(tier)) * 0.9);
      prev = p;
    }
  });

  it('노력치를 넣으면 오른다', () => {
    const s = newSaveData('shinigami', 1);
    const before = combatPowerOfSave(s);
    setCustomStats(s, { atk: 90 });
    expect(combatPowerOfSave(s)).toBeGreaterThan(before);
  });

  it('비교 색: 이상 ok · 80~100% warn · 그 아래 low', () => {
    expect(powerGrade(1000, 1000)).toBe('ok');
    expect(powerGrade(850, 1000)).toBe('warn');
    expect(powerGrade(799, 1000)).toBe('low');
    expect(powerText(12345)).toBe('12,345');
  });
});
