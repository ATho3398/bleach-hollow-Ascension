// C.668 속성 피해 칸 8종 (GDD 7-5·9-2 v6.395 — 사용자 2026-12-07 "혈독허랑 요일던전은 추천대로해", 마스터 추천안 '혈 공격 피해 +n%')
import { describe, expect, it } from 'vitest';
import { SPECIAL_ELEMENT_IDS } from '../src/data/elements';
import { ELEMENT_DAMAGE_IDS, createCombat, step } from '../src/engine/combat';
import { getEnemy } from '../src/data/enemies';
import { ACC_OPTIONS, accLines, applyGearToParams, carryOfItems, emptyCarry, rollGear } from '../src/engine/gear';
import { getFaction } from '../src/data/factions';
import { gearName, gearStatText } from '../src/inventory';

const H = getFaction('hollow');

describe('혈·독·허무 칸', () => {
  it('속성 피해 칸·장신구 옵션에 혈·독·허무 · 값 = 원소와 같음', () => {
    for (const sp of SPECIAL_ELEMENT_IDS) {
      expect(ELEMENT_DAMAGE_IDS).toContain(sp);
      expect(ACC_OPTIONS).toContain(`el:${sp}`);
      expect(accLines(`el:${sp}`, 'normal', 1)).toEqual({ [`el:${sp}`]: accLines('el:fire', 'normal', 1)['el:fire'] });
    }
    const r = rollGear({ kind: 'accessory', grade: 'normal', star: 2, opt: 'el:blood' }, () => 0);
    expect(gearName(r, H)).toBe('혈 장신구');
    expect(gearStatText({ ...r, plus: 0 }, H)).toBe('혈 피해 +5%');
  });
  it('올속성 = 8칸 전부 · 각인석 속성은 혈 몸이면 혈 칸(옛 노멀 칸)', () => {
    const p: Record<string, any> = {};
    applyGearToParams(p, carryOfItems([{ stats: { allElem: 0.04 }, plus: 0 }]));
    for (const id of ELEMENT_DAMAGE_IDS) expect(p.elementDamage[id]).toBeCloseTo(4);
    const q: Record<string, any> = { playerElements: ['blood'] };
    applyGearToParams(q, { ...emptyCarry(), ownElement: 6 });
    expect(q.elementDamage).toEqual({ blood: 6 });
  });
  it('독 지속 피해는 독 피해 % 를 받지 않는다', () => {
    const dot = (pct: number) => {
      const s = createCombat(7, { enemy: getEnemy('test-a'), params: { critChance: 0, enemyCritChance: 0, playerElements: ['poison'], elementDamage: { poison: pct } } });
      while (s.status === 'playing' && !s.enemy.dot) step(s, null);
      return s.enemy.dot?.perTick;
    };
    expect(dot(0)).toBeGreaterThan(0);
    expect(dot(100)).toBeCloseTo(dot(0)!, 9);
  });
});
