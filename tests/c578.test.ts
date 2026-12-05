// C.578 (GDD 9-1 v6.268, 사용자 2026-11-30 "전설 임의로 구현한거 다빼고. 내가 말하는거 추가해. 능력은 일단 미정"):
// + v6.269 방어구 +2·신발 3(마스터 추가). 전설 = 이름 있는 장비만(방어구 5·신발 3·장신구 8) · 특수 효과 없음 · 무기 전설이 뽑히면 이름 장비가 있는 종류로 · 옛 세이브 변환(형식 102 → 103)
import { describe, expect, it } from 'vitest';
import { GEAR_LEGENDS, GEAR_LEGEND_KINDS, getGearLegend, legendsOfKind } from '../src/data/gear';
import { BALANCE } from '../src/config/balance';
import { convertOldLegendary, gearLineValue, gearCarry, rollGear, sanitizeGear, type GearItem } from '../src/engine/gear';
import { gearName } from '../src/inventory';
import { getFaction } from '../src/data/factions';
import { migrateLegendGear, migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, type SaveData } from '../src/game';
import { buyWandererItem } from '../src/shop';
import { createTestItem, parseTestGearId, testGearIds } from '../src/engine/testMode';

const H = getFaction('hollow');
const S = getFaction('shinigami');
const GX = BALANCE.provisional.gear;
const seq = (vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length]!;
};

describe('전설 = 이름 있는 장비만 (GDD 9-1 v6.268·v6.269)', () => {
  it('목록 = 방어구 5 · 신발 3 · 장신구 8, 무기 없음, 두 종족 공용', () => {
    expect(legendsOfKind('armor').map((l) => l.name)).toEqual(['왕건', '대장 하오리', '영압차단 외투', '에스파다 백의', '반덴라이히 망토']);
    expect(legendsOfKind('shoes').map((l) => l.name)).toEqual(['은밀기동 각반', '비염각의 장화', '향전의 발톱']);
    expect(legendsOfKind('accessory').map((l) => l.name)).toEqual(['견성겸', '은백풍화사', '의혼환', '메달리온', '사신대행증', '머리 방울', '영왕의 신체', '침영약']);
    expect(legendsOfKind('weapon')).toEqual([]);
    expect([...GEAR_LEGEND_KINDS]).toEqual(['armor', 'shoes', 'accessory']);
    expect(GEAR_LEGENDS.length).toBe(16);
    for (const l of GEAR_LEGENDS) expect(l.factions).toEqual([]);
  });

  it('전설 굴림 = 이름 장비(능력치 줄은 데이터, 전설 비율), 특수 효과 없음', () => {
    for (const kind of ['armor', 'shoes', 'accessory'] as const) {
      for (let i = 0; i < 20; i++) {
        const r = rollGear({ kind, grade: 'legendary', star: 3 }, seq([i / 20, (i * 7 % 20) / 20]));
        const def = getGearLegend(r.legend!)!;
        expect(def.kind).toBe(kind);
        expect(r.kind).toBe(kind);
        expect(r.special).toBeNull();
        expect(Object.keys(r.stats).sort()).toEqual([...def.stats].sort());
        for (const k of def.stats) expect(r.stats[k as keyof typeof r.stats]).toBe(gearLineValue(kind, 'legendary', 3, k as 'hp'));
      }
    }
  });

  it('무기로 전설이 뽑히면 종류를 이름 장비가 있는 종류(방어구·신발·장신구) 중에서 다시 뽑는다', () => {
    const kinds = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const r = rollGear({ kind: 'weapon', grade: 'legendary', star: 2 }, seq([(i % 10) / 10, 0.3]));
      expect(['armor', 'shoes', 'accessory']).toContain(r.kind);
      expect(r.legend).toBeTruthy();
      kinds.add(r.kind);
    }
    expect(kinds).toEqual(new Set(['armor', 'shoes', 'accessory']));
    // 종류 없이(드롭·우라하라) 굴려도 늘 이름 장비
    for (let i = 0; i < 20; i++) expect(rollGear({ grade: 'legendary', star: 1 }, seq([i / 20, 0.5, 0.2])).legend).toBeTruthy();
  });

  it('영웅은 그대로 특수 효과 1줄', () => {
    const r = rollGear({ kind: 'weapon', grade: 'epic', star: 1 }, seq([0]));
    expect(r.special).not.toBeNull();
    expect(r.legend).toBeUndefined();
  });

  it('이름 = 고유 이름 + 강화 (두 종족 같은 이름)', () => {
    const it = { kind: 'armor' as const, grade: 'legendary' as const, legend: 'lg-ouken', plus: 2 };
    expect(gearName(it, H)).toBe('왕건 +2');
    expect(gearName(it, S)).toBe('왕건 +2');
    expect(gearName({ ...it, plus: 0, legend: 'lg-chinei-yaku', kind: 'accessory' }, H)).toBe('침영약');
  });

  it('전설 장비 착용 합계에 특수 효과·발동 장비가 없다', () => {
    const s = newSaveData('hollow', 0);
    const g = sanitizeGear({ items: [{ uid: 'g1', kind: 'armor', grade: 'legendary', star: 3, stats: { hp: 50, def: 9 }, special: null, plus: 1, gotAt: 0, legend: 'lg-captain-haori' }], equipped: { armor: 'g1' }, nextId: 2 });
    s.shared.gear = g;
    expect(g.items[0]!.legend).toBe('lg-captain-haori');
    const c = gearCarry(g)!;
    expect(c.active).toBeNull();
    expect([c.elite, c.critDamage, c.shield]).toEqual([0, 0, 0]);
    expect(c.stats.hp).toBeGreaterThan(50);
    // 모르는 이름 id·종류가 맞지 않는 id 는 버린다
    expect(sanitizeGear({ items: [{ uid: 'g1', kind: 'shoes', grade: 'legendary', star: 1, stats: { aspd: 3 }, special: null, plus: 0, gotAt: 0, legend: 'lg-ouken' }] }).items[0]!.legend).toBeUndefined();
  });

  it('우라하라 전설 1500 = 이름 장비', () => {
    const s = newSaveData('hollow', 0);
    s.shared.tradeCoins = 5000;
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 4, stock: [{ itemId: 'w-gear-legend', price: 1500, sold: false }] };
    const r = buyWandererItem(s, H, 'w-gear-legend', 10, () => 0.5);
    expect(r.ok).toBe(true);
    const it = s.shared.gear.items.at(-1)!;
    expect(it.grade).toBe('legendary');
    expect(getGearLegend(it.legend!)).toBeTruthy();
    expect(it.special).toBeNull();
    expect(s.runLog.gear.at(-1)!.legend).toBe(it.legend);
    expect(r.ok && 'detail' in r ? String(r.detail) : '').toContain(getGearLegend(it.legend!)!.name);
  });

  it('테스트 모드 아이템 생성: 이름 장비마다 품목, 고르면 늘 전설', () => {
    const ids = testGearIds().filter((id) => id.startsWith('legend:'));
    expect(ids.length).toBe(GEAR_LEGENDS.length);
    const s = newSaveData('hollow', 0);
    expect(createTestItem(s, { kind: 'gear', id: 'legend:lg-medallion', count: 1, grade: 'normal', plus: 4 }, 1, () => 0.5)).toBe(1);
    expect(s.shared.gear.items.at(-1)).toMatchObject({ kind: 'accessory', grade: 'legendary', legend: 'lg-medallion', plus: 4, special: null });
    expect(parseTestGearId('legend:nope')).toBeNull();
  });
});

describe('세이브 형식 102 → 103: 옛 전설 변환', () => {
  const oldItem = (uid: string, kind: string, plus: number): Record<string, unknown> => ({
    uid, kind, grade: 'legendary', star: 3, stats: kind === 'weapon' ? { atk: 40 } : kind === 'shoes' ? { aspd: 30 } : kind === 'armor' ? { hp: 30, def: 30 } : { crit: 0.03 },
    special: { id: 'sp-active-burst', value: 7 }, plus, gotAt: 5,
  });

  it('형식 103, 변환 단계가 있다', () => {
    expect(SAVE_FORMAT_VERSION).toBe(112); // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110) // C.618 형식 109 (옛 108) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105)
    expect(typeof SAVE_MIGRATIONS[102]).toBe('function');
  });

  it('방어구·신발·장신구 = 같은 종류 이름 장비(강화·착용 유지), 무기 = 같은 종류 영웅(강화 유지)', () => {
    const s = newSaveData('hollow', 0);
    const raw = s as unknown as { shared: { gear: Record<string, unknown> } };
    raw.shared.gear = {
      items: [oldItem('g1', 'weapon', 3), oldItem('g2', 'armor', 5), oldItem('g3', 'shoes', 1), oldItem('g4', 'accessory', 2),
        { uid: 'g5', kind: 'weapon', grade: 'rare', star: 2, stats: { atk: 5 }, special: null, plus: 1, gotAt: 0 }],
      equipped: { weapon: 'g1', armor: 'g2', shoes: null, acc1: 'g4', acc2: null, acc3: null }, nextId: 6,
    };
    migrateLegendGear(s);
    // 무기는 형식 103 에서 영웅 무기 → (C.583 형식 104 가 판매가 골드로 바꾸고 sanitize 는 아이템이 아닌 종류를 버린다)
    const w = (raw.shared.gear.items as Record<string, unknown>[])[0]!;
    expect(w).toMatchObject({ uid: 'g1', kind: 'weapon', grade: 'epic', plus: 3, star: 3 });
    expect(w.special).not.toBeNull();
    s.shared.gear = sanitizeGear(raw.shared.gear);
    const [a, sh, ac] = s.shared.gear.items as GearItem[];
    expect(sh).toMatchObject({ uid: 'g3', kind: 'shoes', grade: 'legendary', plus: 1, special: null });
    expect(getGearLegend(sh!.legend!)!.kind).toBe('shoes');
    expect(a).toMatchObject({ uid: 'g2', kind: 'armor', grade: 'legendary', plus: 5, special: null });
    expect(getGearLegend(a!.legend!)!.kind).toBe('armor');
    expect(ac).toMatchObject({ uid: 'g4', kind: 'accessory', grade: 'legendary', plus: 2, special: null });
    expect(getGearLegend(ac!.legend!)!.kind).toBe('accessory');
    expect(s.shared.gear.items.map((i) => i.uid)).toEqual(['g2', 'g3', 'g4']);
    expect(s.shared.gear.equipped).toMatchObject({ weapon: null, armor: 'g2', acc1: 'g4' });
    expect(gearName(a!, H)).toBe(`${getGearLegend(a!.legend!)!.name} +5`);
  });

  it('migrateSave 로 102 세이브를 열면 변환되고, 같은 세이브는 같은 결과', () => {
    const mk = () => {
      const s = newSaveData('hollow', 0) as unknown as Record<string, any>;
      s.meta.format = 102;
      s.shared.gear = { items: [oldItem('g7', 'accessory', 4), oldItem('g8', 'armor', 0)], equipped: { weapon: null, armor: 'g8', shoes: null, acc1: null, acc2: null, acc3: null }, nextId: 9 };
      return migrateSave(JSON.parse(JSON.stringify(s)))! as SaveData;
    };
    const m1 = mk();
    const m2 = mk();
    expect(m1.meta.format).toBe(112); // C.650 형식 112 (옛 111) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105)
    expect(m1.shared.gear.items.map((i) => i.legend)).toEqual(m2.shared.gear.items.map((i) => i.legend));
    expect(m1.shared.gear.items.every((i) => i.grade === 'legendary' && getGearLegend(i.legend!) && i.special === null)).toBe(true);
    expect(m1.shared.gear.items[0]!.plus).toBe(4);
    expect(m1.shared.gear.equipped.armor).toBe('g8');
  });

  it('이미 이름 장비면 그대로, 전설이 아니면 그대로', () => {
    const named = { uid: 'g1', kind: 'armor', grade: 'legendary', star: 1, stats: { hp: 1 }, special: null, plus: 0, gotAt: 0, legend: 'lg-ouken' };
    expect(convertOldLegendary(named, () => 0.9)).toBe(false);
    expect(named.legend).toBe('lg-ouken');
    expect(convertOldLegendary({ kind: 'armor', grade: 'epic' }, () => 0.9)).toBe(false);
    // 원정 중간 저장 드롭도 바꾼다
    const s = newSaveData('hollow', 0) as unknown as Record<string, any>;
    s.activeExpedition = { exp: { gearFinds: [
      { roll: { kind: 'weapon', grade: 'legendary', star: 2, stats: { atk: 3 }, special: { id: 'sp-elite', value: 0.12 } }, lap: 1, from: 'boss' },
      { roll: { kind: 'shoes', grade: 'legendary', star: 2, stats: { aspd: 3 }, special: { id: 'sp-elite', value: 0.12 } }, lap: 1, from: 'boss' },
    ] } };
    migrateLegendGear(s as unknown as SaveData);
    expect(s.activeExpedition.exp.gearFinds[0].roll).toMatchObject({ kind: 'weapon', grade: 'epic' });
    expect(s.activeExpedition.exp.gearFinds[1].roll).toMatchObject({ kind: 'shoes', grade: 'legendary', special: null });
    expect(GX.maxPlus).toBe(5);
  });
});
