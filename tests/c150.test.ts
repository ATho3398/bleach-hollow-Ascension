// C.150 장비 시스템 (GDD 91장 v5.187 확정, 가칭·provisional) + 같은 속성 3개 보너스 삭제·흡수 화면 문구 (94장 B 후속)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSplit } from './helpers/splitSource';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { elementName, statName } from '../src/data/elements';
import { GEAR_KINDS, GEAR_SLOTS, GEAR_SLOT_KIND, getGearLegend } from '../src/data/gear';
import { getGoldItem, getWandererItem } from '../src/data/shop';
import { buildCombatParams } from '../src/engine/absorb';
import { applyEvolutionToParams } from '../src/engine/evolution';
import { advance, chooseRelease, createExpedition, finishBattle, finishRest, startBattle, type ExpeditionState } from '../src/engine/expedition';
import {
  accLines, applyGearToParams, armorLines, carryOfItems, enhanceCost, equipGear, gearCarry, gearStatsOf, grantGear, newGearState, referenceLoadout, rollGear, sanitizeGear, type GearRoll,
  sellGold,
} from '../src/engine/gear';
import { refStatOf } from '../src/engine/evolution';
import { checkUnlocks, migrateSave, newSaveData, recordExpedition, type SaveData } from '../src/game';
import { enhanceGearItem, equipGearItem, gearName, gearSlotName, gearSpecialText, inventoryOf, sellGearEntry, unequipGearItem } from '../src/inventory';
import { buyShopItem, buyWandererItem, goldRows } from '../src/shop';

const H = getFaction('hollow');
const S = getFaction('shinigami');
const GX = BALANCE.provisional.gear;
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
/** 0,1,2,… 를 돌려주는 고정 난수 (값 / n) */
const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]!; };

const weapon = (over: Partial<GearRoll> = {}): GearRoll => ({ kind: 'weapon', grade: 'rare', star: 1, stats: { atk: 5 }, ...over });
/** C.583 (GDD 9-1 v6.269): 무기는 아이템이 아니라 보관함·정산 시험은 아이템으로 — C.657 신발 삭제로 장신구 */
const shoes = (over: Partial<GearRoll> = {}): GearRoll => ({ kind: 'armor', grade: 'rare', star: 1, opt: 'spr', stats: { spr: 5 }, ...over });

/** 원정을 바퀴 끝까지 (전투는 이긴 것으로, 흡수는 놓아줌) */
function walkLap(e: ExpeditionState): void {
  for (let i = 0; i < 300 && e.phase !== 'nest-choice' && e.phase !== 'ended'; i++) {
    if (e.phase === 'battle') {
      const b = startBattle(e);
      b.status = 'won';
      finishBattle(e, b);
    } else if (e.phase === 'absorb') chooseRelease(e);
    else if (e.phase === 'rest') finishRest(e);
    else advance(e);
  }
}

describe('91장 장비 데이터 (C.657 GDD 9-1 v6.384 장비 개편 1차)', () => {
  it('칸 5개 = 무기·방어구·장신구 1·2·3 (신발 삭제, 장신구 세 칸은 같은 종류), 칸 이름은 종족 설정 — 두 종족 같은 이름', () => {
    expect(GEAR_SLOTS).toEqual(['weapon', 'armor', 'acc1', 'acc2', 'acc3']);
    expect(GEAR_KINDS).toEqual(['weapon', 'armor', 'accessory']);
    expect([GEAR_SLOT_KIND.acc1, GEAR_SLOT_KIND.acc2, GEAR_SLOT_KIND.acc3]).toEqual(['accessory', 'accessory', 'accessory']);
    expect(GEAR_SLOTS.map((s) => H.gearSlotNames[s])).toEqual(['무기', '방어구', '장신구', '장신구', '장신구']);
    expect(GEAR_SLOTS.map((s) => S.gearSlotNames[s])).toEqual(['무기', '방어구', '장신구', '장신구', '장신구']);
    expect(gearSlotName('acc2', H)).toBe('장신구 2');
    expect(gearSlotName('acc3', S)).toBe('장신구 3');
    expect(gearSlotName('weapon', S)).toBe('무기');
    expect(gearName({ kind: 'armor', grade: 'rare', opt: 'def' }, H)).toBe('레어 물방 방어구');
    expect(gearName({ kind: 'accessory', grade: 'epic', opt: 'atk' }, H)).toBe(`영웅 ${statName('atk', 'hollow')} 장신구`);
    expect(gearName({ kind: 'accessory', grade: 'normal', opt: 'atk' }, H)).toBe(`${statName('atk', 'hollow')} 장신구`); // 일반 장신구 = 등급 글자 없음
    expect(gearName({ kind: 'armor', grade: 'legendary', legend: 'lg-ouken', plus: 3 }, H)).toBe('왕건 +3');
  });

  it('굴림: 방어구 = 5종 중 하나(레어부터 체력 줄) · 장신구 = 옵션 1줄 · 특수 효과 없음 · 전설은 이름 장비를 줄 때만(아니면 영웅)', () => {
    const types = ['def', 'spr', 'both', 'hp', 'dodge'];
    types.forEach((t, i) => expect(rollGear({ kind: 'armor', grade: 'normal', star: 1 }, seq([i / 5 + 0.01])).opt).toBe(t));
    expect(Object.keys(rollGear({ kind: 'armor', grade: 'normal', star: 1, opt: 'def' }, seq([0])).stats)).toEqual(['def']);
    expect(Object.keys(rollGear({ kind: 'armor', grade: 'normal', star: 1, opt: 'both' }, seq([0])).stats).sort()).toEqual(['def', 'spr']);
    for (const t of types) {
      const r = rollGear({ kind: 'armor', grade: 'rare', star: 2, opt: t }, seq([0]));
      expect(r.stats.hp).toBeGreaterThan(0); // 레어부터 다섯 종 모두 체력 줄
      expect('special' in r).toBe(false);
    }
    expect(rollGear({ kind: 'armor', grade: 'normal', star: 1, opt: 'dodge' }, seq([0])).stats).toEqual({ dodge: GX.armorLines.normal!.dodge!.dodge![0] });
    expect(Object.keys(rollGear({ kind: 'accessory', grade: 'rare', star: 1 }, seq([0])).stats)).toHaveLength(1);
    expect(rollGear({ kind: 'accessory', grade: 'epic', star: 1, opt: 'el:fire', epicAccessory: true }, seq([0])).stats).toEqual({ 'el:fire': GX.accLines.elem![1]![0] });
    // 장신구 = 일반·영웅·전설 (C.657 사용자 2026-12-05): 레어 → 일반, 영웅은 우라하라(epicAccessory)에서만 — 드롭 굴림은 일반
    expect(rollGear({ kind: 'accessory', grade: 'rare', star: 1 }, seq([0])).grade).toBe('normal');
    expect(rollGear({ kind: 'accessory', grade: 'epic', star: 1 }, seq([0])).grade).toBe('normal');
    expect(Object.keys(rollGear({ kind: 'accessory', grade: 'epic', star: 3, opt: 'allStat', epicAccessory: true }, seq([0])).stats).sort()).toEqual(['atk', 'def', 'hp', 'int', 'spr']);
    expect(rollGear({ kind: 'armor', grade: 'legendary', star: 3 }, seq([0.99, 0])).grade).toBe('epic');
    const lg = rollGear({ kind: 'accessory', grade: 'legendary', star: 3, legend: 'lg-medallion' }, seq([0.99, 0]));
    expect(lg).toMatchObject({ grade: 'legendary', legend: 'lg-medallion' });
    expect(lg.opts).toHaveLength(3); // C.681 GDD 9-1 v6.408: 고유 효과 + 공통 효과 3줄
    expect(lg.extra).toBeUndefined();
    expect(gearSpecialText({ special: { id: 'sp-family-a', value: 0.1 } }, H)).toBe('조(爪) 블록 피해 +10%'); // 무기 각인석 문구는 그대로
  });

  it('값 = 내 능력치의 % 범위에서 굴림 (등급이 높을수록 크다, ★ 무관) — 영웅 = 레어 구성 × 수치만 높게', () => {
    expect(armorLines('def', 'normal').def).toBeCloseTo(0.12);
    expect(armorLines('def', 'rare', () => 0).def).toBeCloseTo(0.15);
    expect(armorLines('def', 'rare', () => 1).def).toBeCloseTo(0.19);
    for (const t of ['def', 'spr', 'both', 'hp', 'dodge'] as const) {
      expect(Object.keys(armorLines(t, 'epic')).sort()).toEqual(Object.keys(armorLines(t, 'rare')).sort());
      for (const [k, v] of Object.entries(armorLines(t, 'rare'))) expect((armorLines(t, 'epic') as Record<string, number>)[k]!).toBeGreaterThan(v!);
    }
    expect(accLines('atk', 'epic').atk!).toBeGreaterThan(accLines('atk', 'normal').atk!);
  });
});

describe('91장 강화·장착·판매 (보관함)', () => {
  it('장비 하나 강화는 없다 — 노말~영웅은 강화 없음, 전설은 공통 효과 줄마다(C.681 GDD 9-1 v6.408, tests/legendOpts.test.ts)', () => {
    const s = newSaveData('hollow', 0);
    const rare = grantGear(s.shared.gear, shoes(), 1)!;
    expect(enhanceCost(rare)).toBeNull();
    expect(enhanceGearItem(s, rare.uid)).toEqual({ ok: false, reason: '강화는 전설 장비만 할 수 있습니다' });
    const it = grantGear(s.shared.gear, { kind: 'accessory', grade: 'legendary', star: 1, stats: { atk: 10 }, legend: 'lg-substitute-badge' }, 1)!;
    expect(enhanceCost(it)).toBeNull();
    expect(enhanceGearItem(s, it.uid)).toEqual({ ok: false, reason: '전설은 공통 효과 줄마다 강화합니다' });
    expect([0, 1, 3, 5].map((p) => gearStatsOf({ stats: { int: 0.3 }, plus: p }).int)).toEqual([0.3, 0.33, 0.39, 0.45]); // 옛 강화 배율 함수는 그대로
  });

  it('장착: 장신구는 빈 칸부터 세 칸, 넷째는 첫 칸 교체 · 다른 종류 칸은 거절 · 원정 중 잠금 · 해제 · 낀 장비는 못 판다', () => {
    const s = newSaveData('hollow', 0);
    s.shared.unlocks = { ...s.shared.unlocks, accessory: 1 }; // 장신구 칸 = 2단계 해방 뒤 (GDD 10절)
    const g = s.shared.gear;
    const acc = (n: number) => grantGear(g, { kind: 'accessory', grade: 'normal', star: 1, stats: { spr: n } }, n)!;
    const [a, b, d, c] = [acc(1), acc(2), acc(4), acc(3)];
    expect(equipGearItem(s, a.uid)).toBe('acc1');
    expect(equipGearItem(s, b.uid)).toBe('acc2');
    expect(equipGearItem(s, d.uid)).toBe('acc3');
    s.runLog.gear = s.runLog.gear.filter((r) => r.uid !== d.uid);
    expect(equipGearItem(s, c.uid)).toBe('acc1');
    expect(g.equipped).toMatchObject({ acc1: c.uid, acc2: b.uid, acc3: d.uid });
    expect(equipGear(g, a.uid, 'weapon')).toBeNull();
    expect(equipGearItem(s, a.uid, 'acc2')).toBe('acc2');
    expect(s.runLog.gear.map((r) => r.kind)).toEqual(['equip', 'equip', 'unequip', 'equip', 'unequip', 'equip']);
    expect(sellGearEntry(s, a.uid)).toBeNull();
    expect(unequipGearItem(s, a.uid)).toBe(true);
    s.shared.tradeCoins = 0;
    expect(sellGearEntry(s, a.uid)).toBe(sellGold({ grade: 'normal' }));
    expect(s.shared.tradeCoins).toBe(sellGold({ grade: 'normal' }));
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(equipGearItem(s, b.uid, 'acc1')).toBeNull();
    expect(inventoryOf(s, H).find((e) => e.id === c.uid)!.lock).toBe('모험 중에는 바꿀 수 없습니다');
  });

  it('보관함 장비 탭: 낀 것 먼저 · 이름 "등급 옵션 칸이름" · 등급·낀 칸 정보 · 줄 문구', () => {
    const s = newSaveData('hollow', 0);
    const a = grantGear(s.shared.gear, { kind: 'armor', grade: 'normal', star: 1, opt: 'dodge', stats: { dodge: 0.02 } }, 1)!;
    const b = grantGear(s.shared.gear, { kind: 'accessory', grade: 'epic', star: 2, opt: 'el:fire', stats: { 'el:fire': 0.09 } }, 2)!;
    equipGearItem(s, a.uid);
    const rows = inventoryOf(s, H).filter((e) => e.category === 'equipment');
    expect(rows.map((e) => e.id)).toEqual([a.uid, b.uid]);
    expect(rows[0]).toMatchObject({ name: '노멀 회피 방어구', action: 'unequip', detail: '회피 +2%', gear: { grade: 'normal', kind: 'armor', slot: 'armor' } });
    const fire = elementName('fire', 'hollow');
    expect(rows[1]).toMatchObject({ name: `영웅 ${fire} 장신구`, action: 'equip', detail: `${fire} 피해 +9%` });
  });
});

describe('91장 전투 효과 (능력치·치명·특수 효과)', () => {
  const base = () => {
    const s = newSaveData('hollow', 0);
    const p = buildCombatParams(s.build, 'hollow');
    applyEvolutionToParams(p, s.evolution, 'hollow');
    return p;
  };

  it('낀 장비 능력치·치명 확률이 더해지고, 계열 블록 피해·치명 피해·시작 보호막, 강적 피해는 강적·보스만', () => {
    const p0 = base();
    const carry = carryOfItems([
      { stats: { atk: 0.1, crit: 0.02 }, plus: 0, special: { id: 'sp-family-a', value: 0.1 } },
      { stats: { hp: 6 }, flat: true, plus: 0, special: { id: 'sp-elite', value: 0.08 } },
      { stats: { aspd: 0.04 }, plus: 0, special: { id: 'sp-crit-damage', value: 0.15 } },
      { stats: { spr: 0.03 }, plus: 0, special: { id: 'sp-shield', value: 0.03 } },
    ]);
    const p = base();
    applyGearToParams(p, carry, false);
    expect(p.playerStats!.atk).toBe(p0.playerStats!.atk + Math.round(p0.playerStats!.atk * 0.1)); // 장비 줄 = 내 능력치의 %
    expect(p.playerStats!.hp).toBe(p0.playerStats!.hp + 6); // 고유 무기·각인석 = 고정값
    expect(p.critChance).toBeCloseTo((p0.critChance ?? BALANCE.provisional.combat.critChance) + 0.02);
    expect(p.critMultiplier).toBeCloseTo(BALANCE.provisional.combat.critMultiplier + 0.15);
    expect(p.startShieldFraction).toBeCloseTo(0.03);
    expect(p.families!['family-a']!.tiers[0]!.multiplier).toBeCloseTo(p0.families!['family-a']!.tiers[0]!.multiplier * 1.1);
    expect(p.families!['family-b']).toEqual(p0.families!['family-b']);
    expect(p.playerPowerMultiplier ?? 1).toBe(p0.playerPowerMultiplier ?? 1);
    const strong = base();
    applyGearToParams(strong, carry, true);
    expect(strong.playerPowerMultiplier).toBeCloseTo((p0.playerPowerMultiplier ?? 1) * 1.08);
    const none = base();
    applyGearToParams(none, null, true);
    expect(none).toEqual(p0);
  });

  it('원정: 출발 때 낀 장비가 전투에 실린다 · 장비 없음(기준 봇)은 예전과 같다', () => {
    const s = newSaveData('hollow', 0);
    equipGear(s.shared.gear, grantGear(s.shared.gear, weapon({ stats: { atk: 0.18 } }), 1)!.uid);
    const mk = (gear: ReturnType<typeof gearCarry>) => createExpedition({ factionId: 'hollow', seed: 11, hunger: 0, condition: 80, deck: ['prey-nest-a'], build: s.build, evolution: s.evolution, gear });
    const withGear = mk(gearCarry(s.shared.gear));
    const plain = mk(null);
    for (const e of [withGear, plain]) while (e.phase === 'moving') advance(e);
    expect(withGear.pending!.params.playerStats!.atk).toBe(plain.pending!.params.playerStats!.atk + Math.round(plain.pending!.params.playerStats!.atk * 0.18));
    expect(withGear.pending!.enemy).toEqual(plain.pending!.enemy);
  });
});

describe('91장 얻는 법 (원정 드롭·기본 상점·우라하라)', () => {
  const run = (seed: number, gearDrops: boolean) => {
    const e = createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 80, deck: ['prey-nest-a', 'elite-den-a', 'prey-nest-a'], gearDrops });
    walkLap(e);
    return e;
  };

  it('드롭은 따로 만든 난수: 켜도 전투·전리품은 같다 · 같은 시드 = 같은 드롭 · 끄면(기준 봇) 없음', () => {
    let found = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const on = run(seed, true);
      const off = run(seed, false);
      expect(on.battles).toEqual(off.battles);
      expect(on.goldLoot).toEqual(off.goldLoot);
      expect(off.gearFinds).toBeUndefined();
      expect(run(seed, true).gearFinds).toEqual(on.gearFinds);
      for (const f of on.gearFinds ?? []) {
        expect(f.roll.star).toBe(1);
        expect(['normal', 'elite', 'boss']).toContain(f.from);
      }
      found += on.gearFinds?.length ?? 0;
    }
    expect(found).toBeGreaterThan(0);
    expect(GX.dropChance.elite).toBeGreaterThan(GX.dropChance.normal);
    expect(GX.dropChance.boss).toBeGreaterThan(GX.dropChance.elite);
  });

  it('귀환 정산: 드롭 장비 → 보관함(런 로그 get, 지고 와도) · 가득이면 바로 판 골드(autoSell)', () => {
    const save = newSaveData('hollow', 0);
    { save.shared.unlocks.gear = 0; save.shared.unlocks.weapon = 0; } // C.840: 장비·무기 해금 뒤 (해금 전엔 드롭 없음)
    const exp = createExpedition({ factionId: 'hollow', seed: 3, hunger: 20, condition: 80, deck: [], build: save.build, evolution: save.evolution });
    Object.assign(exp, { phase: 'ended', outcome: 'defeated', endReason: 'battle-lost', lapsCompleted: 1, gearFinds: [{ roll: shoes(), lap: 1, from: 'elite' }] });
    recordExpedition(save, exp, 50);
    expect(save.shared.gear.items).toHaveLength(1);
    expect(save.runLog.gear[0]).toMatchObject({ kind: 'get', source: 'drop', from: 'elite', gearKind: 'armor', grade: 'rare', uid: 'g1' });
    for (let i = 1; i < GX.cap; i++) grantGear(save.shared.gear, shoes(), i);
    const coins = save.shared.tradeCoins;
    const exp2 = createExpedition({ factionId: 'hollow', seed: 4, hunger: 20, condition: 80, deck: [], build: save.build, evolution: save.evolution });
    Object.assign(exp2, { phase: 'ended', outcome: 'returned', endReason: 'returned', lapsCompleted: 1, gearFinds: [{ roll: shoes({ grade: 'epic' }), lap: 1, from: 'boss' }] });
    recordExpedition(save, exp2, 60);
    expect(save.shared.gear.items).toHaveLength(GX.cap);
    expect(save.runLog.gear.at(-1)).toMatchObject({ kind: 'autoSell', gold: sellGold({ grade: 'epic' }) });
    expect(save.shared.tradeCoins - coins).toBeGreaterThanOrEqual(sellGold({ grade: 'epic' }));
  });

  it('기본 상점 장비 탭 = 노말 방어구·장신구(★ = 권장, C.583 무기·C.657 신발 줄 없음) · 우라하라 = 레어·영웅 (전설 = 제작으로만)', () => {
    const s = newSaveData('hollow', 0);
    const rows = goldRows(s, H).filter((r) => getGoldItem(r.id)?.kind === 'gear');
    expect(rows.map((r) => [r.name, r.price])).toEqual([['노멀 방어구', GX.shopPrice], ['일반 장신구', GX.shopPrice]]);
    s.shared.tradeCoins = GX.shopPrice; // C.915 장비 상점 30000
    expect(buyShopItem(s, H, 'gear-armor', 9, () => 0)).toMatchObject({ ok: false, reason: '아쥬커스 진화 후 해방' }); // 241-0 수정: 장비 = 3단계
    s.evolution.tierIndex = 2;
    checkUnlocks(s, 1); // C.403: 해금은 진화 때 저장된다 (engine/unlocks)
    expect(buyShopItem(s, H, 'gear-armor', 9, () => 0)).toMatchObject({ ok: true, detail: '노멀 방어구' }); // C.676: '→ 가방 장비 탭' 삭제
    expect(s.shared.gear.items.map((i) => i.name ?? null)).toEqual(['낡은 방어구', null]); // GDD 243장 3: 해금 때 낡은 방어구
    expect(s.shared.gear.items.at(-1)).toMatchObject({ kind: 'armor', grade: 'normal', star: 3, opt: 'def' }); // 3단계 권장 ★3
    expect(s.runLog.gear.map((g) => g.source)).toEqual(['unlock', 'shop']);
    expect(['w-gear-rare-armor-def', 'w-gear-epic-acc-atk'].map((id) => getWandererItem(id)!.grade)).toEqual(['rare', 'epic']); // C.682: 정해진 장비
    expect(getWandererItem('w-gear-legend')).toBeUndefined();
    s.shared.tradeCoins = 5000;
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 4, stock: [{ itemId: 'w-gear-epic-armor-dodge', price: 600, sold: false }] };
    expect(buyWandererItem(s, H, 'w-gear-epic-armor-dodge', 10, () => 0.5).ok).toBe(true);
    expect(s.shared.gear.items.at(-1)).toMatchObject({ grade: 'epic', kind: 'armor', opt: 'dodge' });
    expect(s.shared.gear.items.at(-1)!.legend).toBeUndefined();
  });
});

describe('91장 세이브·참고 줄', () => {
  it('공용 보관함(shared.gear): 저장·불러오기로 남고, 깨진 값·칸에 안 맞는 장착은 정리', () => {
    const s = newSaveData('hollow', 0);
    const it = grantGear(s.shared.gear, shoes(), 1)!;
    equipGearItem(s, it.uid);
    const raw = JSON.parse(JSON.stringify(s));
    const m = migrateSave(raw)!;
    expect(m.shared.gear).toEqual(s.shared.gear);
    expect(m.runLog.gear).toHaveLength(1);
    raw.shared.gear = { items: [{ uid: 'g1', kind: 'armor', grade: 'rare', opt: 'hp', star: 99, stats: { hp: 4, nope: 3 }, plus: 77, special: { id: 'sp-x', value: 1 } }, { uid: 'g2', kind: 'hat' }], equipped: { weapon: 'g1', armor: 'g1' }, nextId: 'x' };
    const g = migrateSave(JSON.parse(JSON.stringify(raw)))!.shared.gear;
    expect(g.items).toEqual([{ uid: 'g1', kind: 'armor', grade: 'rare', opt: 'hp', star: 4, stats: { hp: 4 }, plus: 0, gotAt: 0 }]); // 레어는 강화 없음 (C.657)
    expect(g.equipped).toEqual({ weapon: null, armor: 'g1', acc1: null, acc2: null, acc3: null });
    expect(g.nextId).toBe(2);
    expect(sanitizeGear(undefined)).toEqual(newGearState());
  });

  it('balance:check 참고 줄 = 그 단계 평균 장비(C.657: 레어 양방 방어구 + 일반 장신구 정신력·치명·방어, ★ 권장) — 줄은 내 능력치의 %', () => {
    const r1 = referenceLoadout(0);
    const r5 = referenceLoadout(4);
    expect(Object.keys(r1.pct!).sort()).toEqual(['def', 'hp', 'spr']); // C.595: 1단계 = 무기 몫 0(무기 4단계부터, GDD 9-1 v6.298) · C.657: 레어 양방 방어구 + 장신구 정신력·치명·방어
    expect(Object.keys(r5.stats).sort()).toEqual(['aspd', 'bspd']); // C.649: 무기 몫 = 손잡이 공속·블속(옛 칼날 힘 줄 없음)
    expect(r5.pct!.def!).toBeCloseTo(r1.pct!.def!); // % 라 단계와 무관 — 실제 값은 몸이 클수록 크다
    expect(r1.crit).toBeCloseTo(accLines('crit', 'normal').crit!); // 일반 장신구 치명 (C.657)
    expect(r5.crit).toBeCloseTo(accLines('crit', 'normal').crit!); // C.653: 무기 코등이 = 장착 블록 몫(치명 아님)
    expect(r5.blockShare).toBeCloseTo(BALANCE.provisional.weapon.blockSharePerLevel * BALANCE.provisional.weapon.refLevel);
    expect(readSplit('scripts/balance.ts')).toContain('참고 — 그 단계 평균 장비');
  });
});

describe('94장 B 후속: 같은 속성 3개 보너스 삭제 · 흡수 화면 문구', () => {
  it('흡수 화면: n/3 표시 없음, 임시 데이터 문구는 테스트 모드에서만 (갈래 설명 "강화" 바꿈은 C.176 GDD 106장 1 에 삭제 — 가진 속성도 후보가 뜬다)', () => {
    const src = read('src/ui/absorbView.ts');
    expect(src).not.toContain("MODE_LABELS[m].sub.replace('특성', '강화')");
    expect(src).not.toContain('elementBonusCount');
    expect(src).not.toContain('completedElements');
    expect(src).not.toContain('PROVISIONAL_NOTE'); // C.247 (GDD 168장 4): 개발 메모 줄 삭제
    expect('elementBonusCount' in BALANCE.provisional.absorb).toBe(false);
    expect('elementSkillBonus' in BALANCE.provisional.absorb).toBe(false);
  });
});
