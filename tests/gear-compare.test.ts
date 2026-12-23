// 장비 비교 창·가방 카드 전투력·향전의 발톱 = 장신구·테스트 모드 장비 고르기 (GDD 9-1·9-3, 사용자 2026-12-23)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { GEAR_LEGENDS, slotsForKind } from '../src/data/gear';
import { equippedSlotOf, legendOptPool, legendOptsLines, legendRoll, grantGear, rollGear, type GearItem } from '../src/engine/gear';
import { createRng, nextFloat } from '../src/engine/rng';
import { createTestGearList, newTestSave, parseTestGearId, testGearChoices } from '../src/engine/testMode';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, type SaveData } from '../src/game';
import { gearPowerProbe } from '../src/gearPower';
import { combatPowerOfSave } from '../src/home';
import { equipGearItem } from '../src/inventory';
import { canCompareGear, gearCompareRows } from '../src/ui/gearCompare';

const seeded = (n: number) => { const r = createRng(n); return () => nextFloat(r); };
const clean = (s: SaveData): SaveData => { s.shared.gear = { items: [], equipped: { weapon: null, armor: null, acc1: null, acc2: null, acc3: null }, nextId: 1 }; return s; };
const legend = (s: SaveData, id: string, rand = seeded(7)): GearItem => grantGear(s.shared.gear, legendRoll(GEAR_LEGENDS.find((l) => l.id === id)!, 3, rand), 1)!;
const BASE = { hp: 1000, atk: 300, int: 100, def: 100, spr: 100, aspd: 100, bspd: 100 };

describe('끼웠을 때 전투력 (gearPower)', () => {
  it.each(['hollow', 'shinigami'])('미리 본 값 = 실제로 낀 뒤 전투력 — 모든 종류·등급·칸 (%s)', (fid) => {
    const s = clean(newTestSave(fid));
    createTestGearList(s, testGearChoices(), { plus: 3 }, 1, seeded(11));
    for (const [i, id] of ['lg-ouken', 'lg-kenseikan', 'lg-soul-king-body'].entries()) equipGearItem(s, s.shared.gear.items.find((x) => x.legend === id)!.uid, (['armor', 'acc1', 'acc2'] as const)[i]!, 1);
    const probe = gearPowerProbe(s);
    expect(probe.now).toBe(combatPowerOfSave(s));
    let changed = 0;
    for (const it of s.shared.gear.items) {
      if (equippedSlotOf(s.shared.gear, it.uid)) { expect(probe.best(it)).toBeNull(); continue; }
      for (const slot of slotsForKind(it.kind)) {
        const keep = { ...s.shared.gear.equipped };
        expect(equipGearItem(s, it.uid, slot, 1)).toBe(slot);
        expect(probe.at(it, slot), `${it.legend ?? it.opt} ${slot}`).toBe(combatPowerOfSave(s));
        if (combatPowerOfSave(s) !== probe.now) changed++;
        s.shared.gear.equipped = keep;
      }
      const best = probe.best(it)!;
      expect(best.delta).toBe(Math.max(...slotsForKind(it.kind).map((x) => probe.at(it, x))) - probe.now);
      if (it.kind === 'accessory') expect(best.slot).toBe('acc3'); // 빈 칸이 가장 좋다 (같아도 빈 칸 먼저)
    }
    expect(changed).toBeGreaterThan(50);
  });
  it('잠긴 장신구 칸은 셈하지 않는다', () => {
    const s = clean(newSaveData('hollow', 0));
    const acc = grantGear(s.shared.gear, rollGear({ kind: 'accessory', grade: 'normal', star: 1, opt: 'atk' }, seeded(1)), 1)!;
    expect(gearPowerProbe(s).best(acc)).toBeNull();
    expect(equipGearItem(s, acc.uid)).toBeNull();
  });
});

describe('비교 줄', () => {
  const H = getFaction('hollow');
  const item = (stats: GearItem['stats'], kind: GearItem['kind'] = 'armor'): GearItem => ({ uid: 'x', kind, grade: 'rare', star: 1, stats, plus: 0, gotAt: 0 });
  it('두 장비의 스탯을 모두 한 줄씩, 한쪽에만 있으면 다른 쪽 0 · 실제 값과 % · 같으면 변화 0', () => {
    const rows = gearCompareRows(item({ atk: 0.15, taken: 0.03, crit: 0.02 }), item({ hp: 0.1, atk: 0.12, crit: 0.02 }), H, BASE);
    expect(rows.map((r) => r.key)).toEqual(expect.arrayContaining(['hp', 'atk', 'crit', 'taken']));
    expect(rows).toHaveLength(4);
    const by = Object.fromEntries(rows.map((r) => [r.key, r]));
    expect(by.atk).toMatchObject({ cur: { main: '+36', pct: '12%' }, next: { main: '+45', pct: '15%' }, delta: 9, change: '9' });
    expect(by.hp).toMatchObject({ next: { main: '0' }, delta: -100, change: '100' });
    expect(by.crit!.delta).toBe(0);
    expect(by.taken).toMatchObject({ label: '받는 피해 감소', cur: { main: '0' }, next: { main: '3%' }, change: '3%' });
    expect(by.taken!.delta).toBeGreaterThan(0); // 덜 맞는 쪽 = 상승
  });
  it('빈 칸과 비교하면 전부 상승, 큰 수는 쉼표', () => {
    const rows = gearCompareRows(item({ hp: 0.5, dodge: 0.02 }), undefined, H, { ...BASE, hp: 24690 });
    expect(rows.every((r) => r.delta > 0)).toBe(true);
    expect(rows[0]).toMatchObject({ next: { main: '+12,345' }, change: '12,345' });
  });
  it('[착용 장비와 비교] = 같은 종류 칸에 낀 것이 있고 아직 안 낀 장비만', () => {
    const s = clean(newTestSave('hollow'));
    const a = legend(s, 'lg-ouken'), b = legend(s, 'lg-captain-haori'), c = legend(s, 'lg-medallion');
    expect(canCompareGear(s, a)).toBe(false);
    equipGearItem(s, a.uid);
    expect([a, b, c].map((x) => canCompareGear(s, x))).toEqual([false, true, false]);
  });
});

describe('향전의 발톱 = 장신구 (세이브 형식 154 → 155)', () => {
  const old = (key3: string[]) => ({ uid: 'g1', kind: 'armor', grade: 'legendary', star: 3, legend: 'lg-sonido-claws', stats: {}, plus: 0, gotAt: 1, opts: key3.map((key, i) => ({ key, q: 0.2 + i * 0.3, up: i + 2 })) });
  const oldSave = (fill = 0): SaveData => {
    const s = clean(newTestSave('hollow'));
    s.shared.gear.items = [old(['hp', 'dodge', 'taken']) as unknown as GearItem];
    for (let i = 0; i < fill; i++) grantGear(s.shared.gear, rollGear({ kind: 'armor', grade: 'normal', star: 1, opt: 'def' }, () => 0.5), 1);
    s.shared.gear.items.slice(1).forEach((x, i) => { x.uid = `g${i + 2}`; });
    s.shared.gear.equipped.armor = 'g1';
    s.shared.gear.nextId = 5000;
    s.meta.format = 154;
    return JSON.parse(JSON.stringify(s)) as SaveData;
  };
  it('방어구 칸에서 빠져 가방으로, 줄 = 굴림 위치·강화 그대로 장신구 풀, 가득 차도 남는다', () => {
    const m = migrateSave(oldSave(BALANCE.provisional.gear.cap - 1))!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.shared.gear.items).toHaveLength(BALANCE.provisional.gear.cap);
    const it = m.shared.gear.items.find((x) => x.uid === 'g1')!;
    expect(it).toMatchObject({ kind: 'accessory', legend: 'lg-sonido-claws', grade: 'legendary' });
    expect(m.shared.gear.equipped.armor).toBeNull();
    expect(it.opts!.map((o) => [o.q, o.up])).toEqual([[0.2, 2], [0.5, 3], [0.8, 4]]);
    expect(it.opts![0]!.key).toBe('hp'); // 장신구 풀에도 있는 효과는 그대로
    expect(it.opts!.every((o) => legendOptPool('accessory').includes(o.key))).toBe(true);
    expect(new Set(it.opts!.map((o) => o.key)).size).toBe(3);
    expect(it.stats).toEqual(legendOptsLines('accessory', it.opts!));
    // 왕복 + 같은 세이브는 같은 결과
    expect(migrateSave(JSON.parse(JSON.stringify(m)))!.shared.gear).toEqual(m.shared.gear);
    expect(migrateSave(oldSave(BALANCE.provisional.gear.cap - 1))!.shared.gear).toEqual(m.shared.gear);
    expect(equipGearItem(m, 'g1', 'acc2')).toBe('acc2');
  });
  it('다른 전설·칸·이미 장신구인 발톱은 그대로, 진행 중 원정의 드롭도 같이', () => {
    const s = oldSave();
    const ouken = legend(s, 'lg-ouken');
    s.shared.gear.equipped.armor = ouken.uid;
    const roll = { ...old(['def', 'spr', 'dodge']) };
    (s as unknown as { activeExpedition: unknown }).activeExpedition = { exp: { gearFinds: [{ roll }] } };
    const before = JSON.stringify(ouken);
    SAVE_MIGRATIONS[154]!(s);
    expect(s.shared.gear.equipped.armor).toBe(ouken.uid);
    expect(JSON.stringify(ouken)).toBe(before);
    expect(roll.kind).toBe('accessory');
    expect(roll.opts.map((o) => o.key).slice(0, 2)).toEqual(['def', 'spr']);
    const once = JSON.stringify(s);
    SAVE_MIGRATIONS[154]!(s);
    expect(JSON.stringify(s)).toBe(once);
  });
});

describe('테스트 모드 장비 고르기', () => {
  it('종류·등급에 맞는 것만, 안 고르면 전부', () => {
    const all = testGearChoices();
    const kindOf = (id: string) => parseTestGearId(id)!.kind;
    expect(testGearChoices('armor', 'legendary')).toHaveLength(7);
    expect(testGearChoices('accessory', 'legendary')).toHaveLength(10);
    expect(testGearChoices('armor').every((c) => kindOf(c.id) === 'armor')).toBe(true);
    expect(testGearChoices(null, 'epic').every((c) => c.grade === 'epic')).toBe(true);
    expect(testGearChoices('armor').length + testGearChoices('accessory').length).toBe(all.length);
    expect(testGearChoices('accessory', 'rare')).toEqual([]); // 장신구에 레어 없음 → 화면은 한 줄 안내
  });
  it('목록 그대로 만들어진다 (등급·종류)', () => {
    const s = clean(newTestSave('hollow'));
    const list = testGearChoices();
    expect(createTestGearList(s, list, { plus: 0 }, 1, seeded(3))).toBe(list.length);
    expect(s.shared.gear.items.map((i) => [i.kind, i.grade])).toEqual(list.map((c) => [parseTestGearId(c.id)!.kind, c.grade]));
  });
});
