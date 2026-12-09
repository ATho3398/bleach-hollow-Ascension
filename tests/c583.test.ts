// C.583 (GDD 9-1 v6.269, 사용자 2026-11-30 "무기는 각 고유 무기 들고있는거고. 장비에서 무기는 누르면 능력 옵션으로 띄워라 … 무기 강화랑 각인석 만들거니까 구현해놓고"):
// 무기 = 장비 아이템이 아닌 고유 무기(트랙마다) · 무기 강화(골드 + 제련석) · 각인석(박아 두고 쓰는 것) · 제련석·각인석 얻는 곳 · 세이브 형식 103 → 104
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS, getFaction } from '../src/data/factions';
import { GEAR_ITEM_KINDS, GEAR_ITEM_SLOTS, STARTER_GEAR } from '../src/data/gear';
import { getGoldItem } from '../src/data/shop';
import type { CombatState } from '../src/engine/combat';
import { createExpedition } from '../src/engine/expedition';
import { referenceLoadout, rollGear, sellGold } from '../src/engine/gear';
import { refStatOf } from '../src/engine/evolution/evolution';
import { ENGRAVE_IDS, engraveId, engraveSlotsAt, engraveValue, newWeaponState, parseEngraveId, sanitizeWeapon, weaponCostTo, weaponEnhanceCost, weaponStats } from '../src/engine/weapon';
import { migrateSave, migrateUniqueWeapon, newSaveData, recordExpedition, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, settleSpecialRun, TRACK_KEYS, type SaveData } from '../src/game';
import { bossRushEntries, raidEntries, raidBattleCount } from '../src/engine/specialDungeon';
import { buyWandererItem, goldRows } from '../src/shop';
import { createTestItem, testItemIds } from '../src/engine/testMode';
import { enhanceWeapon, gainRefine, loadoutCarry, setEngrave } from '../src/weapon';

const W = BALANCE.provisional.weapon;
const H = getFaction('hollow');
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const fake = (won: boolean): CombatState => ({ status: won ? 'won' : 'lost', lossReason: won ? null : 'hp', tick: 100, enemy: { def: { id: 'e1' } }, player: { hp: 50, maxHp: 100 }, params: { playerStartHpFraction: 1 } } as unknown as CombatState);
const NOW = Date.UTC(2026, 10, 30, 3);
const seq = (vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length]!;
};

describe('무기 = 아이템이 아님 (GDD 9-1 v6.269)', () => {
  it('아이템 종류·칸에서 무기가 빠진다 · 낡은 무기·상점 무기 줄 없음 · 굴림에 무기가 안 나온다', () => {
    expect([...GEAR_ITEM_KINDS]).toEqual(['armor', 'accessory']); // C.657 신발 삭제
    expect(GEAR_ITEM_SLOTS).not.toContain('weapon');
    expect(STARTER_GEAR.map((s) => s.kind)).toEqual(['armor']); // C.657 신발 삭제
    expect(getGoldItem('gear-weapon')).toBeUndefined();
    const s = newSaveData('hollow', 0);
    expect(goldRows(s, H).filter((r) => getGoldItem(r.id)?.kind === 'gear').map((r) => r.id)).toEqual(['gear-armor', 'gear-accessory']); // C.657 신발 삭제
    for (let i = 0; i < 60; i++) for (const grade of ['normal', 'rare', 'epic', 'legendary'] as const) expect(rollGear({ grade, star: 2 }, seq([i / 60, 0.4, 0.7])).kind).not.toBe('weapon');
    expect(BALANCE.provisional.specialDungeon.daily.gear.kinds).not.toContain('weapon');
  });

  it('종족 설정에 무기 이름·제련석 이름 (코드 분기 없음)', () => {
    for (const f of FACTIONS) {
      expect(f.weaponName.length).toBeGreaterThan(0);
      expect(f.refineStoneName.length).toBeGreaterThan(0);
    }
    expect(getFaction('shinigami').weaponName).toBe('참백도');
    expect(read('src/engine/weapon.ts')).not.toMatch(/'hollow'|'shinigami'/);
    expect(read('src/weapon.ts')).not.toMatch(/'hollow'|'shinigami'/);
  });

  it('트랙 칸 weapon (트랙마다, 새 세이브 = 단계 0)', () => {
    expect(TRACK_KEYS).toContain('weapon');
    const s = newSaveData('shinigami', 0);
    expect(s.weapon).toEqual(newWeaponState());
    expect(s.shared.refineStones).toBe(0);
    expect(s.shared.engraves).toEqual({});
    expect(s.runLog.weapon).toEqual([]);
  });
});

describe('무기 강화·능력치', () => {
  it('비용 = 누적 비용(다음 단계에 비례하는 곡선)의 차이, 0→최대 합 = costTotal(C.748 100강), 최대면 null · 각인 칸은 slotLevels 에서 열림', () => {
    expect(weaponEnhanceCost(0)).toEqual(weaponCostTo(1));
    expect(weaponEnhanceCost(4)).toEqual({ gold: weaponCostTo(5).gold - weaponCostTo(4).gold, stones: weaponCostTo(5).stones - weaponCostTo(4).stones });
    const all = Array.from({ length: W.maxLevel }, (_, i) => weaponEnhanceCost(i)!);
    expect(all.reduce((a, c) => a + c.gold, 0)).toBe(W.costTotal.gold);
    expect(all.reduce((a, c) => a + c.stones, 0)).toBe(W.costTotal.stones);
    for (let i = 1; i < all.length; i++) expect(all[i]!.gold).toBeGreaterThanOrEqual(all[i - 1]!.gold - 1); // 곡선 = 오르막(반올림 차 1 이내)
    expect(weaponEnhanceCost(W.maxLevel)).toBeNull();
    expect(engraveSlotsAt(0)).toBe(0);
    expect(engraveSlotsAt(W.slotLevels[0]!)).toBe(1);
    expect(engraveSlotsAt(W.maxLevel)).toBe(W.slotLevels.length);
  });

  it('칼날 = 내 피해 damagePerLevel × 단계 (C.657 GDD 9-1 v6.384 — 옛 힘/지능 줄 대체, 진화체 타입 무관)', () => {
    const blade = (n: number) => ({ parts: { handle: 0, guard: 0, blade: n, engrave: 0 } });
    expect(weaponStats(blade(5), { tierIndex: 3, formId: 't4:fire:physical' }, 'hollow')).toEqual({ damage: Math.round(W.damagePerLevel * 5 * 10000) / 10000 });
    expect(weaponStats(blade(5), { tierIndex: 3, formId: 't4:fire:special' }, 'hollow')).toEqual({ damage: Math.round(W.damagePerLevel * 5 * 10000) / 10000 });
    expect(weaponStats(blade(0), { tierIndex: 3, formId: 't4:fire:physical' }, 'hollow')).toEqual({});
  });

  it('enhanceWeapon(각인 부위): 골드·제련석을 쓰고 +1, 새 각인 칸은 빈 칸, 런 로그 · 모자라면·원정 중·최대면 안 됨 (C.595 부위 4개)', () => {
    const s = newSaveData('hollow', 0);
    expect(enhanceWeapon(s, 'engrave', NOW)).toEqual({ ok: false, reason: 'gold' });
    s.shared.tradeCoins = 100000;
    s.weapon.parts.handle = W.maxLevel - 1; // 제련석이 드는 단계에서 모자람 확인 (앞 단계는 제련석 0 인 칸이 있다)
    expect(enhanceWeapon(s, 'handle', NOW)).toEqual({ ok: false, reason: 'stones' });
    gainRefine(s, 1000, 'test', NOW);
    const c0 = weaponEnhanceCost(0)!;
    expect(enhanceWeapon(s, 'engrave', NOW)).toMatchObject({ ok: true, part: 'engrave', level: 1, gold: c0.gold, stones: c0.stones });
    expect(s.weapon.engraves).toEqual([]);
    expect(s.runLog.weapon.at(-1)).toMatchObject({ kind: 'enhance', part: 'engrave', level: 1, gold: c0.gold, stones: c0.stones });
    while (s.weapon.parts.engrave < W.slotLevels[0]!) expect(enhanceWeapon(s, 'engrave', NOW).ok).toBe(true);
    expect(s.weapon.engraves).toEqual([null]);
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(enhanceWeapon(s, 'engrave', NOW)).toEqual({ ok: false, reason: 'expedition' });
    s.activeExpedition = null;
    while (s.weapon.parts.engrave < W.maxLevel) expect(enhanceWeapon(s, 'engrave', NOW).ok).toBe(true);
    expect(s.weapon.engraves).toHaveLength(W.slotLevels.length);
    expect(enhanceWeapon(s, 'engrave', NOW)).toEqual({ ok: false, reason: 'max' });
    expect(s.shared.refineStones).toBe(1000 - W.costTotal.stones);
  });
});

describe('각인석', () => {
  it('id = 효과 6종 × 등급 4단계 (C.661 공속·블속·힘·지능·속성·장착 블록), 값 = engrave[효과][등급]', () => {
    expect(ENGRAVE_IDS.length).toBe(6 * 4);
    expect(parseEngraveId('eg:sp-active-burst:epic')).toBeNull();
    expect(parseEngraveId('eg:sp-elite:nope')).toBeNull();
    expect(engraveValue(engraveId('atk', 'legendary'))).toBe(W.engrave.atk![3]);
    expect(engraveValue(engraveId('element', 'normal'))).toBe(W.engrave.element![0]);
  });

  it('박기·바꾸기·빼기: 가방 개수가 맞고, 전투 합계에 효과가 붙는다', () => {
    const s = newSaveData('hollow', 0);
    s.evolution.tierIndex = 3;
    s.evolution.formId = 't4:fire:physical';
    s.weapon = sanitizeWeapon({ parts: { engrave: W.slotLevels[1] }, engraves: [] });
    s.shared.unlocks = { ...s.shared.unlocks, weapon: NOW }; // C.595: 무기 효과는 무기가 열린 뒤 (GDD 9-1 v6.298 4단계)
    expect(s.weapon.engraves).toEqual([null, null]);
    const elite = engraveId('atk', 'epic');
    const crit = engraveId('aspd', 'rare');
    expect(setEngrave(s, 0, elite, NOW)).toBe(false); // 없는 각인석
    expect(createTestItem(s, { kind: 'engrave', id: elite, count: 2 })).toBe(2);
    expect(createTestItem(s, { kind: 'engrave', id: crit, count: 1 })).toBe(1);
    expect(setEngrave(s, 0, elite, NOW)).toBe(true);
    expect(setEngrave(s, 1, elite, NOW)).toBe(true);
    expect(s.shared.engraves[elite]).toBeUndefined();
    const c = loadoutCarry(s)!;
    expect(c.stats.atk).toBe(engraveValue(elite) * 2); // C.661: 각인석 힘 = 능력치 줄
    expect(c.damage ?? 0).toBeCloseTo(weaponStats(s.weapon, s.evolution, 'hollow').damage ?? 0);
    expect(setEngrave(s, 1, crit, NOW)).toBe(true); // 바꾸기 — 있던 것은 가방으로
    expect(s.shared.engraves).toEqual({ [elite]: 1 });
    expect(loadoutCarry(s)!.stats.aspd).toBe(engraveValue(crit)); // C.661: 각인석 공격속도
    expect(setEngrave(s, 1, null, NOW)).toBe(true);
    expect(s.shared.engraves).toEqual({ [elite]: 1, [crit]: 1 });
    expect(setEngrave(s, 5, elite, NOW)).toBe(false); // 열리지 않은 칸
    expect(s.runLog.weapon.map((r) => r.kind)).toEqual(['stone', 'stone', 'stone', 'engrave', 'engrave', 'unengrave', 'engrave', 'unengrave']);
  });

  it('원정 강적·보스 드롭 → 귀환 정산으로 가방 (지고 와도) · 우라하라 각인석 = 품목 등급', () => {
    const save = newSaveData('hollow', 0);
    const exp = createExpedition({ factionId: 'hollow', seed: 3, hunger: 20, condition: 80, deck: [], build: save.build, evolution: save.evolution });
    const stone = engraveId('blockShare', 'rare');
    Object.assign(exp, { phase: 'ended', outcome: 'defeated', endReason: 'battle-lost', lapsCompleted: 1, engraveFinds: [{ stone, lap: 1, from: 'boss' }] });
    recordExpedition(save, exp, 50);
    expect(save.shared.engraves[stone]).toBe(1);
    expect(save.runLog.weapon.at(-1)).toMatchObject({ kind: 'stone', stone, source: 'drop', from: 'boss' });
    expect(W.engraveDrop.normal).toBe(0);
    expect(W.engraveDrop.boss).toBeGreaterThan(W.engraveDrop.elite);
    save.shared.tradeCoins = 5000;
    save.shared.wanderer.visit = { at: 1, runId: 1, tier: 4, stock: [{ itemId: 'w-engrave-int-legend', price: 1800, sold: false }] };
    const r = buyWandererItem(save, H, 'w-engrave-int-legend', 10, () => 0.5);
    expect(r.ok).toBe(true);
    const got = Object.keys(save.shared.engraves).find((id) => id !== stone)!;
    expect(parseEngraveId(got)).toEqual({ effect: 'int', grade: 'legendary' }); // C.676: 효과가 정해진 각인석
  });
});

describe('제련석 얻는 곳 · 특수던전', () => {
  it('보스전·토벌전 = 제련석 (토벌전 × rewardMult) · 토벌전 장비는 무기가 아님', () => {
    const SX = BALANCE.provisional.specialDungeon;
    const s = newSaveData('hollow', 0);
    const b = bossRushEntries()[0]!;
    const r = settleSpecialRun(s, { mode: 'boss', target: b.id, bossId: b.bossId, star: 2, battles: [fake(true)], total: 1, quit: false }, NOW); // 코딩 F: star = 난이도(2 노멀) — 보상 = 보스 권장 ★ 표 × 1
    expect(r.refine).toBe(SX.boss.refineEach[b.def.star - 1]);
    expect(s.shared.refineStones).toBe(SX.boss.refineEach[b.def.star - 1]);
    const e = raidEntries()[0]!;
    const total = raidBattleCount(e);
    for (let i = 0; i < 12; i++) {
      const rr = settleSpecialRun(s, { mode: 'raid', target: e.id, bossId: e.boss.id, star: 2, battles: Array.from({ length: total }, () => fake(true)), total, quit: false }, NOW + i * 7919);
      expect(rr.refine).toBe(Math.round(SX.boss.refineEach[1]! * SX.raid.rewardMult));
      for (const g of rr.gear) expect(g.kind).not.toBe('weapon');
    }
    expect(s.runLog.weapon.filter((x) => x.kind === 'refine').map((x) => x.source)).toContain('raid');
  });

  it('테스트 모드: 재화 제련석 · 각인석 분류', () => {
    const s = newSaveData('hollow', 0);
    expect(createTestItem(s, { kind: 'currency', id: 'refineStones', count: 30 })).toBe(30);
    expect(s.shared.refineStones).toBe(30);
    expect(testItemIds('engrave')).toEqual(ENGRAVE_IDS);
    expect(testItemIds('gear')).not.toContain('weapon');
  });
});

describe('밸런스 참고 줄 · 세이브', () => {
  it('그 단계 평균 장비 = 무기 몫(네 부위 +refLevel): 칼날 피해 · 손잡이 속도 · 코등이 치명 (C.657 GDD 9-1 v6.384), 4단계 전 = 0', () => {
    for (const t of [0, 1, 2]) expect(referenceLoadout(t).damage ?? 0).toBe(0); // C.595: 4단계 전 = 무기 몫 0 (GDD 9-1 v6.298)
    for (const t of [3, 4]) {
      expect(referenceLoadout(t).damage).toBeCloseTo(W.damagePerLevel * W.refLevel);
      expect(referenceLoadout(t).stats.bspd).toBe(Math.max(1, Math.round(refStatOf(t) * W.speedPerLevel * W.refLevel)));
      expect(referenceLoadout(t).stats.atk).toBeUndefined();
    }
  });


  it('형식 104 · 103 → 104: 옛 무기 아이템 = 판매가 골드(칸 비움), 다른 장비 그대로, 트랙마다 새 무기', () => {
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(104); // C.595 형식 105 (옛 104)
    expect(typeof SAVE_MIGRATIONS[103]).toBe('function');
    const s = newSaveData('hollow', 0) as unknown as Record<string, any>;
    s.meta.format = 103;
    s.shared.tradeCoins = 10;
    s.shared.gear = {
      items: [
        { uid: 'g1', kind: 'weapon', grade: 'epic', star: 2, stats: { atk: 9 }, special: { id: 'sp-elite', value: 0.08 }, plus: 4, gotAt: 1 },
        { uid: 'g2', kind: 'armor', grade: 'rare', star: 2, stats: { hp: 9, def: 3 }, special: null, plus: 1, gotAt: 1 },
        { uid: 'g3', kind: 'weapon', grade: 'normal', star: 1, stats: { atk: 2 }, special: null, plus: 0, gotAt: 1, name: '낡은 무기' },
      ],
      equipped: { weapon: 'g1', armor: 'g2', shoes: null, acc1: null, acc2: null, acc3: null }, nextId: 4,
    };
    delete s.weapon;
    delete s.shared.refineStones;
    delete s.shared.engraves;
    delete s.runLog.weapon;
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION); // 103 → 104 → 105 (C.595)
    expect(m.shared.gear.items.map((i) => i.uid)).toEqual(['g2']);
    expect(m.shared.gear.equipped).toMatchObject({ weapon: null, armor: 'g2' });
    expect(m.shared.tradeCoins).toBe(10 + sellGold({ grade: 'epic' }) + sellGold({ grade: 'normal' }) + BALANCE.provisional.gear.oldEnhanceCost.rare! * 1); // C.657 형식 113: 레어 +1 강화 골드 환급
    expect(m.weapon).toEqual(newWeaponState());
    expect(m.shared.refineStones).toBe(0);
    expect(m.runLog.weapon).toEqual([]);
    // 두 번 돌려도 골드가 늘지 않는다
    const again = m as unknown as SaveData;
    migrateUniqueWeapon(again);
    expect(again.shared.tradeCoins).toBe(m.shared.tradeCoins);
  });

  it('무기 강화·각인은 저장·불러오기로 남는다 (깨진 각인석·넘친 칸은 정리)', () => {
    const s = newSaveData('hollow', 0);
    const elite = engraveId('atk', 'rare');
    s.weapon = { parts: { handle: 0, guard: 0, blade: 3, engrave: W.slotLevels[0]! }, engraves: [elite] };
    s.shared.refineStones = 7;
    s.shared.engraves = { [elite]: 2, 'eg:nope:rare': 3 };
    const back = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(back.weapon).toEqual({ parts: { handle: 0, guard: 0, blade: 3, engrave: W.slotLevels[0] }, engraves: [elite] });
    expect(back.shared.refineStones).toBe(7);
    expect(back.shared.engraves).toEqual({ [elite]: 2 });
    expect(sanitizeWeapon({ parts: { blade: 999, engrave: 999 }, engraves: ['x', elite, elite, elite, elite] })).toEqual({ parts: { handle: 0, guard: 0, blade: W.maxLevel, engrave: W.maxLevel }, engraves: [null, elite, elite] });
  });
});
