// C.578 (GDD 9-1 v6.268, 사용자 2026-11-30 "전설 임의로 구현한거 다빼고. 내가 말하는거 추가해. 능력은 일단 미정"):
// + v6.269 방어구 +2·신발 3(마스터 추가). 전설 = 이름 있는 장비만(방어구 5·신발 3·장신구 8) · 특수 효과 없음 · 무기 전설이 뽑히면 이름 장비가 있는 종류로 · 옛 세이브 변환(형식 102 → 103)
import { describe, expect, it } from 'vitest';
import { GEAR_LEGENDS, GEAR_LEGEND_KINDS, getGearLegend, legendsOfKind } from '../src/data/gear';
import { BALANCE } from '../src/config/balance';
import { convertOldLegendary, gearCarry, rollGear, sanitizeGear, type GearItem } from '../src/engine/gear';
import { getWandererItem } from '../src/data/shop';
import { gearName } from '../src/inventory';
import { getFaction } from '../src/data/factions';
import { migrateLegendGear, migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, type SaveData } from '../src/game';
import { createTestItem, parseTestGearId, testGearIds } from '../src/engine/testMode';

const H = getFaction('hollow');
const S = getFaction('shinigami');
const GX = BALANCE.provisional.gear;
const seq = (vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length]!;
};

describe('전설 = 이름 있는 장비만 (GDD 9-1 v6.268 → v6.384 전설 15개)', () => {
  it('목록 = 방어구 7 · 장신구 10(향전의 발톱 = 장신구, 2026-12-23), 비염각의 장화 삭제, 무기 없음, 두 종족 공용', () => {
    expect(legendsOfKind('armor').map((l) => l.name)).toEqual(['왕건', '대장 하오리', '영압차단 외투', '에스파다 백의', '반덴라이히 망토', '은밀기동 각반', '어딘가 이상한 도복']);
    expect(legendsOfKind('accessory').map((l) => l.name)).toEqual(['견성겸', '은백풍화사', '의혼환', '메달리온', '사신대행증', '머리 방울', '영왕의 신체', '침영약', '향전의 발톱', '슈퍼 부대장 완장']);
    expect(legendsOfKind('weapon')).toEqual([]);
    expect([...GEAR_LEGEND_KINDS]).toEqual(['armor', 'accessory']);
    expect(GEAR_LEGENDS.length).toBe(17);
    expect(getGearLegend('lg-hirenkyaku-boots')).toBeUndefined();
    for (const l of GEAR_LEGENDS) expect(l.factions).toEqual([]);
  });

  it('전설 굴림 = 고유 효과(준비 중) + 공통 효과 3줄(C.681 GDD 9-1 v6.408 — 옛 기본 옵션 + 랜덤 1줄 대체), 특화 옵션 없음', () => {
    const ouken = rollGear({ kind: 'armor', grade: 'legendary', star: 3, legend: 'lg-ouken' }, seq([0.1, 0.5, 0.9]));
    expect(ouken.opts).toHaveLength(3);
    expect(ouken.extra).toBeUndefined();
    for (const l of legendsOfKind('accessory')) {
      const r = rollGear({ kind: 'accessory', grade: 'legendary', star: 2, legend: l.id }, seq([0.5, 0.1, 0.7]));
      expect(r.legend).toBe(l.id);
      expect(r.opts).toHaveLength(3);
    }
    // 드롭·상점처럼 이름 없이 전설을 굴리면 영웅 (전설 = 제작으로만)
    for (let i = 0; i < 20; i++) { const r = rollGear({ grade: 'legendary', star: 1 }, seq([i / 20, 0.5, 0.2])); expect(r.grade).toBe(r.kind === 'armor' ? 'epic' : 'normal'); expect(r.legend).toBeUndefined(); } // 장신구는 드롭 굴림에서 늘 일반 (C.657)
  });

  it('이름 = 고유 이름 + 강화 (두 종족 같은 이름)', () => {
    const it = { kind: 'armor' as const, grade: 'legendary' as const, legend: 'lg-ouken', plus: 2 };
    expect(gearName(it, H)).toBe('왕건 +2');
    expect(gearName(it, S)).toBe('왕건 +2');
    expect(gearName({ ...it, plus: 0, legend: 'lg-chinei-yaku', kind: 'accessory' }, H)).toBe('침영약');
  });

  it('전설 장비 착용 합계에 특수 효과가 없다 · 모르는 이름 id·종류가 맞지 않는 id 는 버린다', () => {
    const g = sanitizeGear({ items: [{ uid: 'g1', kind: 'armor', grade: 'legendary', star: 3, stats: { hp: 50, def: 9 }, extra: { taken: 0.03 }, plus: 1, gotAt: 0, legend: 'lg-captain-haori' }], equipped: { armor: 'g1' }, nextId: 2 });
    expect(g.items[0]!.legend).toBe('lg-captain-haori');
    const c = gearCarry(g)!;
    expect([c.elite, c.critDamage, c.shield]).toEqual([0, 0, 0]);
    expect(g.items[0]!.opts).toHaveLength(3); // C.697: 공통 효과 3줄이 없으면 불러올 때 채움 — 줄 = 그 합 (옛 랜덤 1줄·강화는 버림)
    expect(c.pct?.hp ?? 0).toBeCloseTo(g.items[0]!.stats.hp ?? 0);
    expect(sanitizeGear({ items: [{ uid: 'g1', kind: 'accessory', grade: 'legendary', star: 1, stats: { atk: 3 }, plus: 0, gotAt: 0, legend: 'lg-ouken' }] }).items[0]!.legend).toBeUndefined();
  });

  it('우라하라에 전설 장비가 없다 (전설 = 제작으로만)', () => {
    expect(getWandererItem('w-gear-legend')).toBeUndefined();
    expect(GX.dropGrades.boss!.legendary).toBe(0);
  });

  it('테스트 모드 아이템 생성: 이름 장비마다 품목, 고르면 늘 전설, 강화 유지', () => {
    const ids = testGearIds().filter((id) => id.startsWith('legend:'));
    expect(ids.length).toBe(GEAR_LEGENDS.length);
    const s = newSaveData('hollow', 0);
    expect(createTestItem(s, { kind: 'gear', id: 'legend:lg-medallion', count: 1, grade: 'normal', plus: 4 }, 1, () => 0.5)).toBe(1);
    expect(s.shared.gear.items.at(-1)).toMatchObject({ kind: 'accessory', grade: 'legendary', legend: 'lg-medallion', plus: 0 });
    expect(s.shared.gear.items.at(-1)!.opts!.every((o) => o.up === 4)).toBe(true); // C.697: 강화 = 공통 효과 줄마다
    expect(parseTestGearId('legend:nope')).toBeNull();
  });
});

describe('세이브 형식 102 → 103: 옛 전설 변환', () => {
  const oldItem = (uid: string, kind: string, plus: number): Record<string, unknown> => ({
    uid, kind, grade: 'legendary', star: 3, stats: kind === 'weapon' ? { atk: 40 } : kind === 'shoes' ? { aspd: 30 } : kind === 'armor' ? { hp: 30, def: 30 } : { crit: 0.03 },
    special: { id: 'sp-active-burst', value: 7 }, plus, gotAt: 5,
  });

  it('형식 103, 변환 단계가 있다', () => {
    expect(SAVE_FORMAT_VERSION).toBe(156) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112) // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110) // C.618 형식 109 (옛 108) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105)
    expect(typeof SAVE_MIGRATIONS[102]).toBe('function');
  });

  it('방어구·장신구 = 같은 종류 이름 장비(강화·착용 유지), 무기 = 영웅 무기 · 신발은 그대로(형식 112 가 정리 — C.649)', () => {
    const s = newSaveData('hollow', 0);
    const raw = s as unknown as { shared: { gear: Record<string, unknown> } };
    raw.shared.gear = {
      items: [oldItem('g1', 'weapon', 3), oldItem('g2', 'armor', 5), oldItem('g3', 'shoes', 1), oldItem('g4', 'accessory', 2)],
      equipped: { weapon: 'g1', armor: 'g2', shoes: null, acc1: 'g4', acc2: null, acc3: null }, nextId: 5,
    };
    migrateLegendGear(s);
    const items = raw.shared.gear.items as Record<string, unknown>[];
    expect(items[0]).toMatchObject({ uid: 'g1', kind: 'weapon', grade: 'epic', plus: 3, star: 3 });
    expect(items[2]).toMatchObject({ uid: 'g3', kind: 'shoes', grade: 'legendary' });
    s.shared.gear = sanitizeGear(raw.shared.gear);
    const [a, ac] = s.shared.gear.items as GearItem[];
    expect(a).toMatchObject({ uid: 'g2', kind: 'armor', grade: 'legendary' }); // 옛 강화 단계는 버림 (C.697 — 마이그레이션 없음)
    expect(getGearLegend(a!.legend!)!.kind).toBe('armor');
    expect(ac).toMatchObject({ uid: 'g4', kind: 'accessory', grade: 'legendary' });
    expect(getGearLegend(ac!.legend!)!.kind).toBe('accessory');
    expect(s.shared.gear.items.map((i) => i.uid)).toEqual(['g2', 'g4']);
    expect(s.shared.gear.equipped).toMatchObject({ weapon: null, armor: 'g2', acc1: 'g4' });
    expect(gearName(a!, H)).toBe(getGearLegend(a!.legend!)!.name);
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
    expect(m1.meta.format).toBe(156); // C.919 형식 142 (옛 141) // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.731 형식 123 (옛 122) // C.659 형식 114 (옛 113) // C.650 형식 112 (옛 111) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105)
    expect(m1.shared.gear.items.map((i) => i.legend)).toEqual(m2.shared.gear.items.map((i) => i.legend));
    expect(m1.shared.gear.items.every((i) => i.grade === 'legendary' && getGearLegend(i.legend!))).toBe(true);
    expect(m1.shared.gear.items[0]!.opts).toHaveLength(3); // 옛 강화 단계는 버림 (C.697 GDD 9-1 v6.425 — 마이그레이션 없음)
    expect(m1.shared.gear.equipped.armor).toBe('g8');
  });

  it('이미 이름 장비면 그대로, 전설이 아니면 그대로', () => {
    const named = { uid: 'g1', kind: 'armor', grade: 'legendary', star: 1, stats: { hp: 1 }, plus: 0, gotAt: 0, legend: 'lg-ouken' };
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
    expect(s.activeExpedition.exp.gearFinds[1].roll).toMatchObject({ kind: 'shoes', grade: 'legendary' }); // 신발은 형식 113 이 정리 (C.657)
    expect(GX.maxPlus).toBe(10); // C.663 전설 강화 +10
  });
});
