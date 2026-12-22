// C.959 (3차 검수 56·69·86·91·92번)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { STAGES } from '../src/data/adventure';
import { getFaction } from '../src/data/factions';
import { WANDERER_ITEMS } from '../src/data/shop';
import { GEAR_GRADES, type GearGrade } from '../src/data/gear';
import { getEnemy } from '../src/data/enemies';
import { buildCombatParams } from '../src/engine/absorb/build';
import { createCombat, kitRiskOf, type CombatParams } from '../src/engine/combat';
import { applyEvolutionToParams } from '../src/engine/evolution';
import { testGrantTranscendent } from '../src/engine/testMode';
import { botEventChoice } from '../src/engine/expedition/bot';
import { createExpedition, crossroadsGold, playExpedition, resolveEvent } from '../src/engine/expedition';
import { applyPracticeRisk } from '../src/engine/practiceArena';
import { ENGRAVE_EFFECTS, engraveFuseInfo, engraveId } from '../src/engine/weapon';
import { wandererPrice } from '../src/engine/wanderer';
import { newSaveData, type SaveData } from '../src/game';
import { gearLinesText, gearName } from '../src/inventory';
import { bulkGradeKeys, bulkPickable, itemSellPrice, sellBulk, sellEntry, sellNeedsConfirm, sellRows } from '../src/sell';
import { buyShopItem, shopBuyPrice } from '../src/shop';
import { boughtGearText } from '../src/ui/shopView';

const H = getFaction('hollow');
const P = BALANCE.provisional;
const X = P.tileVariants.events.crossroads;

function stageExp(id: string, diff: 'normal' | 'hard' = 'normal', seed = 9100) {
  const s = newSaveData('hollow', 0);
  return createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff }, branch: { auto: true } });
}

describe('56 갈림길 골드 = 스테이지 클리어 골드의 약 10%', () => {
  /** 다 이긴 한 판의 전투 골드 */
  const clearGold = (id: string) => {
    const e = stageExp(id);
    playExpedition(e, { returnAfterLap: 1, playBattle: (b) => { b.status = 'won'; } });
    expect(e.endReason, id).toBe('map-clear');
    const events = e.variantLog.events.reduce((a, v) => a + (Number(/^gold:(\d+)/.exec(v.choice)?.[1] ?? 0)) + (v.choice === 'gold' ? crossroadsGold(e) : 0), 0);
    return e.goldLoot.reduce((a, g) => a + Math.max(0, g.amount), 0) - events;
  };
  it('챕터마다 평균 클리어 골드의 7~14%, 최소 25', () => {
    for (let c = 1; c <= 8; c++) {
      const ids = STAGES.filter((s) => s.chapter === c).map((s) => s.id);
      const avg = ids.reduce((a, id) => a + clearGold(id), 0) / ids.length;
      const g = crossroadsGold(stageExp(ids[0]!));
      expect(g, `챕터 ${c}`).toBeGreaterThanOrEqual(X.gold);
      if (g > X.gold) { expect(g / avg, `챕터 ${c}`).toBeGreaterThan(0.07); expect(g / avg, `챕터 ${c}`).toBeLessThan(0.14); }
      else expect(avg * 0.1, `챕터 ${c}`).toBeLessThan(X.gold * 1.3);
    }
  });
  it('챕터를 따라 내려가지 않고, 어려움은 보상 배율만큼 더', () => {
    const v = [1, 2, 3, 4, 5, 6, 7, 8].map((c) => crossroadsGold(stageExp(`${c}-1`)));
    expect(v).toEqual([...v].sort((a, b) => a - b));
    expect(v[7]).toBeGreaterThan(v[0]!);
    expect(crossroadsGold(stageExp('8-1', 'hard'))).toBeGreaterThan(v[7]!);
  });
  it('고르면 그 값을 받는다', () => {
    const e = stageExp('8-1');
    e.phase = 'event';
    e.eventPending = { event: 'crossroads', tileId: 'event-crossroads', cell: 1 };
    expect(resolveEvent(e, 1)).toMatchObject({ ok: true, text: `골드 +${crossroadsGold(e)}` });
    expect(e.goldLoot.at(-1)!.amount).toBe(crossroadsGold(e));
  });
});

it('69 구급상자 = 산 값 100의 20%, 사서 팔면 손해', () => {
  expect(shopBuyPrice('med-cure')).toBe(100);
  expect(itemSellPrice('med-cure')).toBe(20);
  expect(itemSellPrice('med-cure')).toBeLessThan(wandererPrice('w-med-cure'));
  expect(itemSellPrice('med-iv')).toBe(Math.floor(P.nest.medicinePrices['med-iv']! * P.sell.shopRate)); // 다른 약은 그대로
});

it('86 자동 진행은 골드가 넉넉해도 상인에게서 사지 않는다', () => {
  const e = stageExp('4-1');
  e.goldBank = 1_000_000;
  e.phase = 'event';
  e.eventPending = { event: 'merchant', tileId: 'event-merchant', cell: 1, offers: [{ kind: 'food', id: 'snack', price: 5 }] };
  expect(botEventChoice(e)).toBeNull();
});

describe('91 연습 전투의 감응도 = 방의 지금 값', () => {
  it('게이지 해방 초월자만 방 값으로 시작한다', () => {
    const s = newSaveData('hollow', 1000);
    expect(testGrantTranscendent(s, 'aizen', 2000)).toBe('added');
    const p: Partial<CombatParams> = { ...buildCombatParams(s.build, s.factionId) };
    applyEvolutionToParams(p, s.evolution, s.factionId, 0, false);
    const enemy = getEnemy('test-a');
    expect(kitRiskOf(createCombat(1, { enemy, params: p }))).toBe(20); // 옛 특수던전 연습
    applyPracticeRisk(p, 60);
    expect(kitRiskOf(createCombat(1, { enemy, params: p }))).toBe(60);
    const plain = {} as Parameters<typeof applyPracticeRisk>[0];
    applyPracticeRisk(plain, 60);
    expect(plain.riskStart).toBeUndefined();
  });
});

describe('92 각인석 판매', () => {
  const PRICE: Record<GearGrade, number> = { normal: 5000, rare: 20000, epic: 60000, legendary: 200000 };
  const withStones = (): SaveData => {
    const s = newSaveData('hollow', 0);
    s.shared.items = {};
    for (const g of GEAR_GRADES) s.shared.engraves[engraveId('atk', g)] = 2;
    s.shared.engraves[engraveId('atk', 'rare', 1)] = 1;
    s.weapon.engraves[0] = engraveId('aspd', 'legendary');
    return s;
  };
  const rowsOf = (s: SaveData) => sellRows(s, H).filter((r) => r.group === 'engrave');
  it('등급 값대로 나오고 장착한 것은 없다', () => {
    const rows = rowsOf(withStones());
    for (const g of GEAR_GRADES) expect(rows.find((r) => r.grade === g && !r.single)).toMatchObject({ unit: PRICE[g], count: 2 });
    expect(rows.some((r) => r.key.includes('aspd'))).toBe(false);
  });
  it('판 만큼 줄고 골드·기록이 는다', () => {
    const s = withStones();
    const gold = s.shared.tradeCoins;
    const id = engraveId('atk', 'epic');
    expect(sellEntry(s, H, `engrave-${id}`, 1, 'gear').ok).toBe(true);
    expect(s.shared.engraves[id]).toBe(1);
    sellEntry(s, H, `engrave-${id}`, 1, 'gear');
    expect(s.shared.engraves[id]).toBeUndefined();
    expect(s.shared.tradeCoins).toBe(gold + 120000);
    expect(s.runLog.sales.at(-1)).toMatchObject({ gold: 60000, count: 1 });
  });
  it('한꺼번에 팔기: 강화한 것은 못 고른다 · 전설은 확인 창', () => {
    const s = withStones();
    const rows = rowsOf(s);
    const plus = rows.find((r) => r.single)!;
    expect(bulkPickable(plus)).toBe(false);
    expect(bulkGradeKeys(rows, new Set(GEAR_GRADES))).not.toContain(plus.key);
    expect(bulkGradeKeys(rows, new Set(['normal']))).toEqual([`engrave-${engraveId('atk', 'normal')}`]);
    expect(sellBulk(s, H, rows.map((r) => r.key), 'gear').count).toBe(8);
    expect(s.shared.engraves).toEqual({ [engraveId('atk', 'rare', 1)]: 1 });
    expect(sellNeedsConfirm(rows.find((r) => r.grade === 'legendary')!, 1)).toBe(true);
  });
  it('뽑기 1회 평균 판매 값 = 산 값의 20% 아래, 합성해서 팔아도 이득 없음', () => {
    const D = P.gacha.engraveDraw;
    const total = Object.values(D.grades).reduce((a, n) => a + n, 0);
    const avg = GEAR_GRADES.reduce((a, g) => a + ((D.grades[g] ?? 0) / total) * PRICE[g], 0);
    expect(avg).toBeLessThan(D.price * 0.2);
    for (const g of GEAR_GRADES) {
      const f = engraveFuseInfo(g);
      if (f) expect(f.chance * PRICE[f.to] + (1 - f.chance) * PRICE[g] - f.gold, g).toBeLessThan(3 * PRICE[g]);
    }
  });
  it('우라하라에서 사서 팔면 손해', () => {
    const list = WANDERER_ITEMS.filter((w) => w.kind === 'engrave');
    expect(list.length).toBeGreaterThanOrEqual(ENGRAVE_EFFECTS.length);
    for (const w of list) expect(PRICE[w.grade as GearGrade], w.id).toBeLessThan(wandererPrice(w.id) * 0.5);
  });
});

it('92 장비를 사면 붙은 옵션을 알려 준다', () => {
  const s = newSaveData('hollow', 0);
  s.shared.unlocks.gear = 0;
  s.shared.unlocks.accessory = 0;
  s.shared.tradeCoins = 1_000_000;
  for (const id of ['gear-armor', 'gear-accessory']) {
    const r = buyShopItem(s, H, id);
    if (!r.ok) throw new Error(`${id}: ${r.reason}`);
    const it0 = s.shared.gear.items.find((g) => g.uid === r.gear)!;
    const t = boughtGearText(s, H, r)!;
    expect(t.title).toContain(gearName(it0, H));
    expect(t.title).toContain(gearLinesText(it0.stats, H));
  }
});
