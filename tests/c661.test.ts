// C.661 (GDD 9-1 v6.388, 사용자 2026-12-05 "무기 각인도 만들자. 일단 공속, 블속, 깡 힘, 깡 지능, 깡 속성, 내 블록 확률 증가 만들어."): 각인석 6종 · 옛 각인석 변환
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { GEAR_GRADES } from '../src/data/gear';
import { defaultCombatParams } from '../src/engine/combat/combat';
import { applyGearToParams, carryOfItems } from '../src/engine/gear';
import { ENGRAVE_EFFECTS, ENGRAVE_IDS, engraveId, oldEngraveGrade, parseEngraveId, rollEngrave, weaponCarryItems } from '../src/engine/weapon';
import { migrateEngraveEffects, newSaveData, SAVE_MIGRATIONS } from '../src/game';
import { engraveName } from '../src/weapon';

const W = BALANCE.provisional.weapon;
const EVO = { tierIndex: 3, formId: null };
const weapon = (stones: string[]) => ({ parts: { handle: 0, guard: 0, blade: 0, engrave: 10 }, engraves: stones });

describe('각인석 6종', () => {
  it('효과 = 공격속도·블록속도·힘·지능·속성·장착 블록, 등급 4단계, 옛 효과 id 는 각인석 아님', () => {
    expect(ENGRAVE_EFFECTS.slice(0, 6)).toEqual(['aspd', 'bspd', 'atk', 'int', 'element', 'blockShare']);
    expect(ENGRAVE_IDS.length).toBe(ENGRAVE_EFFECTS.length * 4);
    expect(parseEngraveId('eg:sp-elite:rare')).toBeNull();
    expect(oldEngraveGrade('eg:sp-elite:rare')).toBe('rare');
    expect(oldEngraveGrade(engraveId('atk', 'rare'))).toBeNull();
    for (const g of GEAR_GRADES) expect(parseEngraveId(rollEngrave(g, () => 0.99))!.grade).toBe(g);
  });
  it('합계: 속도·힘·지능 = 능력치 줄 · 블록 = 코등이와 같은 메인 블록 몫 · 속성 = 내 속성 칸 속성 피해 %', () => {
    const items = weaponCarryItems({ ...weapon([engraveId('aspd', 'legendary'), engraveId('blockShare', 'epic'), engraveId('element', 'rare')]), parts: { handle: 0, guard: 2, blade: 0 } }, EVO, 'hollow');
    const c = carryOfItems(items);
    expect(c.stats.aspd).toBe(W.engrave.aspd![3]);
    expect(c.blockShare).toBeCloseTo(W.engrave.blockShare![2]! + W.blockSharePerLevel * 2);
    expect(c.ownElement).toBe(W.engrave.element![1]);
    const p = defaultCombatParams();
    p.playerElements = ['fire'];
    applyGearToParams(p, c);
    expect(p.elementDamage.fire).toBe(W.engrave.element![1]);
    expect(p.mainBlockShareBonus).toBeCloseTo(c.blockShare!);
    const n = defaultCombatParams();
    applyGearToParams(n, carryOfItems(weaponCarryItems(weapon([engraveId('element', 'normal')]), EVO, 'hollow')));
    expect(Object.entries(n.elementDamage).filter(([, v]) => v > 0).map(([k]) => k)).toEqual(['normal']); // 속성 없는 몸 = 노멀 칸
  });
  it('이름 = 효과만 한 줄', () => {
    expect(engraveName(engraveId('atk', 'rare'), { id: 'hollow' })).toMatch(/^각인석 · .+ \+5$/);
    expect(engraveName(engraveId('element', 'epic'), { id: 'hollow' })).toBe('각인석 · 속성 피해 +8%');
    expect(engraveName(engraveId('blockShare', 'legendary'), { id: 'hollow' })).toBe('각인석 · 메인 블록 확률 +5%p');
  });
});

describe('형식 114 → 115: 옛 각인석 → 같은 등급 새 각인석 무작위', () => {
  it('가방(개수만큼)·무기 칸·원정 중 얻은 것 모두, 새 것은 그대로', () => {
    expect(typeof SAVE_MIGRATIONS[114]).toBe('function');
    const s = newSaveData('hollow', 1) as unknown as Record<string, any>;
    const keep = engraveId('int', 'epic');
    s.shared.engraves = { 'eg:sp-elite:rare': 3, [keep]: 1 };
    s.weapon = { parts: { handle: 0, guard: 0, blade: 0, engrave: 10 }, engraves: ['eg:sp-shield:legendary', null, keep] };
    s.activeExpedition = { exp: { engraveFinds: [{ stone: 'eg:sp-family-a:normal', lap: 1, from: 'boss' }] } };
    migrateEngraveEffects(s as never, () => 0.5);
    const counts = Object.entries(s.shared.engraves as Record<string, number>);
    expect(counts.reduce((a, [, n]) => a + n, 0)).toBe(4);
    for (const [id] of counts) expect(parseEngraveId(id)).not.toBeNull();
    expect(counts.filter(([id]) => parseEngraveId(id)!.grade === 'rare').reduce((a, [, n]) => a + n, 0)).toBe(3);
    expect(parseEngraveId(s.weapon.engraves[0])!.grade).toBe('legendary');
    expect(s.weapon.engraves.slice(1)).toEqual([null, keep]);
    expect(parseEngraveId(s.activeExpedition.exp.engraveFinds[0].stone)!.grade).toBe('normal');
  });
});
