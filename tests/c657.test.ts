// C.657 장비 개편 1차 (GDD 9-1 v6.384, 사용자 2026-12-05 "장비는 간단하게 짜자. 신발도 없애 그냥 … 강화는 전설등급만"):
// 칸 = 방어구·장신구 1·2·3 · 노말~영웅 방어구 5종·장신구 옵션 1줄 · 특수 효과·발동 장비 삭제 · 강화 = 전설만 · 드롭·우라하라 전설 없음 · 세이브 형식 113
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS } from '../src/data/factions';
import { GEAR_SPECIALS, getGearLegend } from '../src/data/gear';
import { buildCombatParams } from '../src/engine/absorb';
import { basicShareOf, defaultCombatParams } from '../src/engine/combat';
import { applyEvolutionToParams } from '../src/engine/evolution';
import { ACC_OPTIONS, accLines, applyGearToParams, carryOfItems, emptyCarry, GEAR_ELEMENT_IDS, sellGold } from '../src/engine/gear';
import { migrateGearRework, migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, type SaveData } from '../src/game';

const GX = BALANCE.provisional.gear;
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('데이터·규칙', () => {
  it('신발 칸·종류·이름이 없다 (종족 설정 gearSlotNames 에도) · 발동 장비 특수 효과 없음(각인석 4종만)', () => {
    for (const f of FACTIONS) expect('shoes' in f.gearSlotNames).toBe(false);
    expect(GEAR_SPECIALS.map((s) => s.effect)).toEqual(['family', 'family', 'family', 'elite', 'critDamage', 'shield']);
    expect(read('src/data/gear/gear.json')).not.toMatch(/"shoes"|방패 부적|폭발석/);
  });
  it('장신구 옵션 = 능력치 5 · 올스탯 · 속성 피해(노멀 + 원소) · 올속성 · 장착 블록 등장 · 치명 · 모션 시간 — 속도는 없음', () => {
    expect(ACC_OPTIONS).toEqual(['hp', 'atk', 'int', 'def', 'spr', 'allStat', ...GEAR_ELEMENT_IDS.map((e) => `el:${e}`), 'allElem', 'block', 'crit', 'motion']);
    expect(GEAR_ELEMENT_IDS).toEqual(['normal', 'water', 'fire', 'earth', 'thunder', 'blood', 'poison', 'kyo']); // 8종 (v6.395 혈·독·허무 칸 추가)
    expect(ACC_OPTIONS).not.toContain('aspd');
    expect(accLines('block', 'normal')).toEqual({ block: 0.02 });
    expect(accLines('block', 'epic')).toEqual({ block: 0.04 });
    expect(accLines('block', 'rare')).toEqual({ block: 0.02 }); // 장신구에 레어 없음 — 일반 값
  });
  it('드롭 등급표에 전설이 없다 (옛 전설 칸 → 영웅) · 장비 던전 = 방어구만', () => {
    for (const row of Object.values(GX.dropGrades)) expect(row.legendary).toBe(0);
    expect(GX.dropGrades.boss).toEqual({ normal: 25, rare: 40, epic: 35, legendary: 0 });
    expect([...BALANCE.provisional.specialDungeon.daily.gear.kinds]).toEqual(['armor']);
  });
});

describe('전투 효과', () => {
  const base = () => {
    const s = newSaveData('hollow', 0);
    const p = buildCombatParams(s.build, 'hollow');
    applyEvolutionToParams(p, s.evolution, 'hollow');
    return p;
  };
  it('회피 = evadeChance 에 더함, 장비 합 상한 +10%p · 받는 피해 − · 속성 피해(%) · 올속성은 속성마다', () => {
    const p = base();
    const c = carryOfItems([{ stats: { dodge: 0.04 }, plus: 0 }, { stats: { dodge: 0.04 }, plus: 0 }, { stats: { dodge: 0.04, taken: 0.03 }, plus: 0 }, { stats: { 'el:fire': 0.07, allElem: 0.03 }, plus: 0 }]);
    applyGearToParams(p, c);
    expect(p.evadeChance).toBeCloseTo(GX.dodgeCap);
    expect(p.damageTakenMultiplier).toBeCloseTo(0.97);
    expect(p.elementDamage!.fire).toBeCloseTo(10);
    expect(p.elementDamage!.water).toBeCloseTo(3);
  });
  it('장착한 블록 등장 확률 = C.653 장착 블록 몫 보정 칸(equippedBlockShareBonus)에 더함 — 무기 코등이와 합산 · 하한 basicShareFloor', () => {
    const p = defaultCombatParams();
    const t = p.blockPool.basicShareBySlots;
    expect(basicShareOf({ ...p, equippedBlockShareBonus: 0.03 }, 3)).toBeCloseTo(t[3]! - 0.03);
    expect(basicShareOf({ ...p, equippedBlockShareBonus: 0.5 }, 3)).toBeCloseTo(p.blockPool.basicShareFloor);
    const c = carryOfItems([{ stats: { block: 0.04 }, plus: 0 }, { stats: {}, plus: 0, blockShare: 0.03 }]); // 장신구 + 코등이
    expect(c.blockShare).toBeCloseTo(0.07);
    const q: Partial<typeof p> = {};
    applyGearToParams(q, c);
    expect(q.equippedBlockShareBonus).toBeCloseTo(0.07);
  });
});

describe('세이브 형식 112 → 113 (옛 세이브)', () => {
  const old = (): SaveData => {
    const s = newSaveData('hollow', 0) as unknown as Record<string, any>;
    s.meta.format = 112;
    s.shared.tradeCoins = 1000;
    s.shared.gear = {
      items: [
        { uid: 'g1', kind: 'shoes', grade: 'rare', star: 2, stats: { aspd: 5 }, special: null, plus: 2, gotAt: 1, name: '낡은 신발' },
        { uid: 'g2', kind: 'armor', grade: 'epic', star: 3, stats: { hp: 9, def: 9 }, special: { id: 'sp-shield', value: 0.03 }, plus: 3, gotAt: 1 },
        { uid: 'g3', kind: 'accessory', grade: 'normal', star: 1, stats: { crit: 0.01, spr: 2 }, special: null, plus: 0, gotAt: 1 },
        { uid: 'g4', kind: 'shoes', grade: 'legendary', star: 4, stats: { aspd: 20 }, special: null, plus: 4, gotAt: 1, legend: 'lg-onmitsu-gaiters' },
        { uid: 'g5', kind: 'shoes', grade: 'legendary', star: 4, stats: { bspd: 20 }, special: null, plus: 1, gotAt: 1, legend: 'lg-hirenkyaku-boots' },
        { uid: 'g6', kind: 'accessory', grade: 'legendary', star: 3, stats: { atk: 9, crit: 0.03 }, special: null, plus: 5, gotAt: 1, legend: 'lg-substitute-badge' },
      ],
      equipped: { weapon: null, armor: null, shoes: 'g4', acc1: 'g3', acc2: 'g6', acc3: null }, nextId: 7,
    };
    s.activeExpedition = { exp: { gearFinds: [{ roll: { kind: 'shoes', grade: 'epic', star: 2, stats: { aspd: 3 }, special: null }, lap: 1, from: 'boss' }] } };
    return s as unknown as SaveData;
  };
  it('형식 113, 변환 단계가 있다', () => {
    expect(SAVE_FORMAT_VERSION).toBe(156) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113 — 이 변환 112 → 113 은 그대로)
    expect(typeof SAVE_MIGRATIONS[112]).toBe('function');
  });
  it('신발 = 판매가 골드(+ 강화 골드)로 지움 · 노말~영웅 강화 환급·단계 0·줄 다시 · 전설 유지·강화 유지 · 옛 전설 신발 → 회피형 방어구 · 비염각 = 판매가', () => {
    const s = old();
    migrateGearRework(s, 50);
    const items = (s.shared.gear as unknown as { items: Record<string, any>[] }).items;
    expect(items.map((i) => i.uid)).toEqual(['g2', 'g3', 'g4', 'g6']);
    const O = GX.oldEnhanceCost;
    const refund = O.rare! * 3 + O.epic! * 6; // 신발 레어 +2 · 방어구 영웅 +3
    const sold = sellGold({ grade: 'rare' }) + sellGold({ grade: 'legendary' }) + O.legendary! * 1; // 낡은 신발 · 비염각의 장화(+1)
    expect(s.shared.tradeCoins).toBe(1000 + refund + sold);
    const [armor, acc, gaiters, badge] = items;
    expect(armor).toMatchObject({ kind: 'armor', grade: 'epic', star: 3, plus: 0 });
    expect(['def', 'spr', 'both', 'hp', 'dodge']).toContain(armor!.opt);
    expect(armor!.special).toBeUndefined();
    expect(acc).toMatchObject({ kind: 'accessory', grade: 'normal', plus: 0 });
    expect(Object.keys(acc!.stats)).toHaveLength(acc!.opt === 'allStat' ? 5 : 1);
    expect(gaiters).toMatchObject({ kind: 'armor', grade: 'legendary', plus: 4, legend: 'lg-onmitsu-gaiters' });
    expect(gaiters!.opts).toHaveLength(3); // C.681: 전설 = 공통 효과 3줄 (legendRoll)
    expect(badge).toMatchObject({ kind: 'accessory', grade: 'legendary', plus: 5, legend: 'lg-substitute-badge' });
    expect(badge!.opts).toHaveLength(3); // C.681
    expect(getGearLegend('lg-hirenkyaku-boots')).toBeUndefined();
    const eq = s.shared.gear.equipped as Record<string, unknown>;
    expect('shoes' in eq).toBe(false);
    expect(eq).toMatchObject({ armor: 'g4', acc1: 'g3', acc2: 'g6' }); // 옛 신발 칸 전설 → 빈 방어구 칸으로
    expect(s.runLog.gear.filter((r) => r.kind === 'sell').map((r) => r.uid)).toEqual(['g1', 'g5']);
    const find = (s.activeExpedition as unknown as { exp: { gearFinds: { roll: Record<string, unknown> }[] } }).exp.gearFinds[0]!.roll;
    expect(find).toMatchObject({ kind: 'armor', grade: 'epic', star: 2 });
  });
  it('migrateSave 로 열면 변환되고 같은 세이브는 같은 결과', () => {
    const m1 = migrateSave(JSON.parse(JSON.stringify(old())))!;
    const m2 = migrateSave(JSON.parse(JSON.stringify(old())))!;
    expect(m1.meta.format).toBe(156); // C.919 형식 142 (옛 141) // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.731 형식 123 (옛 122) // C.659 형식 114 (옛 113)
    expect(m1.shared.gear.items).toEqual(m2.shared.gear.items);
    expect(m1.shared.gear.items.every((i) => i.kind === 'armor' || i.kind === 'accessory')).toBe(true);
    expect(m1.shared.gear.items.filter((i) => i.grade !== 'legendary').every((i) => i.plus === 0)).toBe(true);
  });
});

describe('화면', () => {
  it('장비 탭 3 + 3: 왼쪽 방어구·소모품·펫 / 오른쪽 장신구 1·2·3 · 전설 = 따로 된 전설 상세 창(GDD 9-1 v6.425 — legendGearView)', () => {
    const eq = read('src/ui/equipView.ts');
    expect(eq).toContain("colL.append(...(['armor'] as GearSlot[]).map(slotBtn), battleBtn, petBtn");
    expect(eq).toContain("colR.append(...(['acc1', 'acc2', 'acc3'] as GearSlot[]).map(slotBtn));");
    expect(eq).toContain('if (it.legend && it.opts) return openLegendGear(');
  });
  it('종족 분기 없음 (장비 엔진·데이터)', () => {
    for (const f of ['src/engine/gear.ts', 'src/data/gear/index.ts', 'src/ui/equipView.ts']) expect(read(f)).not.toMatch(/=== 'hollow'|=== 'shinigami'/);
  });
});

describe('장신구 = 일반·영웅·전설 (사용자 2026-12-05 "아니, 일반, 영웅, 전설로 가자. 일반은 진짜 일반, 영웅은 우라하라 상점이나 특수한 방식으로만, 전설은 제작만")', () => {
  it('드롭 등급 굴림에서 장신구는 늘 일반 · 우라하라(epicAccessory)만 영웅 · 일반 이름에 등급 글자 없음', async () => {
    const { rollGear } = await import('../src/engine/gear');
    for (const g of ['normal', 'rare', 'epic', 'legendary'] as const) expect(rollGear({ kind: 'accessory', grade: g, star: 2 }, () => 0.3).grade).toBe('normal');
    expect(rollGear({ kind: 'accessory', grade: 'epic', star: 2, epicAccessory: true }, () => 0.3).grade).toBe('epic');
    expect(rollGear({ kind: 'accessory', grade: 'rare', star: 2, epicAccessory: true }, () => 0.3).grade).toBe('normal');
    expect(rollGear({ kind: 'armor', grade: 'rare', star: 2 }, () => 0.3).grade).toBe('rare'); // 방어구는 노말·레어·영웅 그대로
  });
  it('옛 세이브 장신구: 노말·레어 → 일반, 영웅 유지', () => {
    const s = newSaveData('hollow', 0) as unknown as Record<string, any>;
    s.shared.gear = { items: [
      { uid: 'g1', kind: 'accessory', grade: 'rare', star: 2, stats: { spr: 3 }, special: null, plus: 1, gotAt: 1 },
      { uid: 'g2', kind: 'accessory', grade: 'epic', star: 2, stats: { spr: 3 }, special: { id: 'sp-elite', value: 0.08 }, plus: 0, gotAt: 1 },
    ], equipped: { weapon: null, armor: null, shoes: null, acc1: 'g1', acc2: null, acc3: null }, nextId: 3 };
    migrateGearRework(s as unknown as SaveData, 1);
    expect(s.shared.gear.items.map((i: { grade: string }) => i.grade)).toEqual(['normal', 'epic']);
  });
});
