// 판매가 = 살 수 있는 가장 싼 정가의 1/5 (GDD 5-7, 사용자 2026-12-24 "판매금액은 구매금액의 1/5이라니까 … 일반음식들은 판매금액이 더 높아야지. 특식은 더높고.")
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { WANDERER_ITEMS } from '../src/data/shop';
import { FOOD_IDS } from '../src/engine/faction';
import { foodTypeOf } from '../src/engine/foodPref';
import { sellGold } from '../src/engine/gear';
import { sureMinTier, weightOdds } from '../src/engine/gachaTier';
import { petTraitTier, PET_TRAIT_KINDS } from '../src/engine/pet';
import { engraveSellPrice, listPrices, sellPriceOf } from '../src/engine/sellPrice';
import { SORTIE_IDS } from '../src/engine/sortie';
import { wandererAmount, wandererFirstPrice, wandererPrice } from '../src/engine/wanderer';
import { newSaveData } from '../src/game';
import { BATTLE_ITEM_IDS, CONSUMABLE_IDS } from '../src/inventory';
import { goldRows } from '../src/shop';
import { foodSellPrice, itemSellPrice } from '../src/sell';

const P = BALANCE.provisional;
const MERCHANT = P.tileVariants.events.merchant.prices;
const ITEMS = [...new Set([...CONSUMABLE_IDS, ...BATTLE_ITEM_IDS, ...SORTIE_IDS])];

describe('한 규칙: 가장 싼 정가 ÷ 5', () => {
  it('판매 목록에 나오는 소모품은 전부 파는 곳이 있고 그 1/5 이다', () => {
    for (const id of ITEMS) {
      const list = listPrices(id);
      expect(list.length, id).toBeGreaterThan(0);
      expect(itemSellPrice(id), id).toBe(Math.max(1, Math.floor(Math.min(...list) / 5)));
    }
  });
  it('실제 상점 · 우라하라 · 모험 상인 값보다 5배 싸다', () => {
    const bad: string[] = [];
    const check = (from: string, id: string, price: number): void => void (sellPriceOf(id) * 5 > price && bad.push(`${from} ${id} ${price} → ${sellPriceOf(id)}`));
    for (const r of goldRows(newSaveData('hollow', 0), getFaction('hollow'))) if (r.price !== null && (r.id.startsWith('food-') || ITEMS.includes(r.id))) check('상점', r.id, r.price);
    for (const w of WANDERER_ITEMS) {
      if (w.kind === 'food') check('우라하라', `food-${w.food}`, wandererPrice(w.id) / wandererAmount(w.id));
      else if (ITEMS.includes(w.item ?? w.id)) check('우라하라', w.item ?? w.id, wandererPrice(w.id));
    }
    for (const [f, price] of Object.entries(MERCHANT)) if (f !== 'tile') check('모험 상인', `food-${f}`, price);
    expect(bad).toEqual([]);
  });
  it('첫 방문 반값은 정가로 치지 않고, 반값에 사서 팔아도 손해', () => {
    for (const id of P.wanderer.firstVisit.items) {
      const w = WANDERER_ITEMS.find((x) => x.id === id)!;
      const [key, qty] = w.kind === 'food' ? [`food-${w.food}`, wandererAmount(id)] : [id, 1];
      expect(sellPriceOf(key) * qty, id).toBeLessThan(wandererFirstPrice(id));
    }
    expect(itemSellPrice('w-calm-deep')).toBe(1400);
  });
  it('각인석 · 장비', () => {
    expect(['normal', 'rare', 'epic', 'legendary'].map(engraveSellPrice)).toEqual([5000, 30000, 120000, 600000]);
    expect((['normal', 'rare', 'epic'] as const).map((grade) => sellGold({ grade }))).toEqual([1000, 12000, 30000]);
    expect(sellGold({ grade: 'legendary' })).toBe((wandererPrice('w-bp-lg-ouken') + P.smith.craft.gold) / 5); // 105,000 = 설계도 + 제작 골드의 1/5
  });
});

describe('음식 순서', () => {
  const by = (t: string): number[] => FOOD_IDS.filter((f) => f !== 'tutorial' && foodTypeOf(f) === t).map(foodSellPrice);
  it('보급 < 일반 < 특식, 진상품이 가장 비싸다', () => {
    const [cheap, normal, special] = [by('cheap'), by('normal'), by('special')];
    for (const l of [cheap, normal, special]) expect(l.length).toBeGreaterThan(0);
    expect(Math.max(...cheap)).toBeLessThan(Math.min(...normal));
    expect(Math.max(...normal)).toBeLessThan(Math.min(...special));
    expect(Math.min(...special)).toBeGreaterThanOrEqual(500);
    for (const f of FOOD_IDS) if (f !== 'relic') expect(foodSellPrice(f), f).toBeLessThan(foodSellPrice('relic'));
  });
  it('튜토리얼 음식은 1', () => expect(foodSellPrice('tutorial')).toBe(1));
});

describe('뽑기 · 제작으로 불릴 수 없다', () => {
  const GRADES = ['normal', 'rare', 'epic', 'legendary'];
  const tier = (k: string): number => GRADES.indexOf(k) + 1;
  const petAvg = (g: string): number => { expect(PET_TRAIT_KINDS.some((k) => petTraitTier(k) === g)).toBe(true); return P.pets.common.sell[g]!; };
  const T = P.gacha.traitTiers, S = P.traitEnhance.sell;
  const byGrade = (t: Readonly<Record<number, number>>): Record<string, number> => Object.fromEntries(GRADES.map((g, i) => [g, t[i + 1]!]));
  const draws = [
    { name: '각인석', price: P.gacha.engraveDraw.price, weights: P.gacha.engraveDraw.grades, sell: engraveSellPrice },
    { name: '특성', price: P.gacha.traitDrawPrice, weights: byGrade(T), sell: (g: string) => byGrade(S)[g]! },
    { name: '펫 특성', price: P.gacha.petTraitDraw.price, weights: P.gacha.petTraitDraw.grades, sell: petAvg },
  ];
  it.each(draws)('$name 뽑기: 1회 · 10회 확정 평균 판매 값 ≤ 산 값의 절반', ({ price, weights, sell }) => {
    const mean = (minTier: number): number => Object.entries(weightOdds(weights, tier, minTier)).reduce((a, [g, p]) => a + p * sell(g), 0);
    const one = mean(1);
    // 10회: 앞 9개가 모두 노말이면 마지막은 레어 이상
    const sure = sureMinTier(10, 9, Array(9).fill(1));
    expect(sure).toBe(2);
    const miss = weightOdds(weights).normal! ** 9;
    const ten = 9 * one + (1 - miss) * one + miss * mean(sure);
    expect(one).toBeLessThanOrEqual(price / 2);
    expect(ten).toBeLessThanOrEqual((price * 10) / 2);
  });
  it('대장간: 설계도 값 + 제작 골드보다 만든 장비 판매가가 싸다 (설계도는 우라하라에서만 나오고 1장 소모)', () => {
    const bps = WANDERER_ITEMS.filter((w) => w.kind === 'blueprint');
    expect(bps.length).toBeGreaterThan(0);
    for (const w of bps) {
      const legend = w.item!.startsWith('bp:legend:');
      expect(sellGold({ grade: legend ? 'legendary' : 'epic' }), w.id).toBeLessThan(wandererPrice(w.id) + (legend ? P.smith.craft.gold : P.blueprint.gold));
    }
    for (const [id, r] of Object.entries(P.smith.items)) if (ITEMS.includes(id)) expect(itemSellPrice(id), id).toBeLessThan(r.gold);
  });
});

describe('등급이 낮은 물건이 높은 물건보다 비싸지 않다 (사는 값 · 파는 값)', () => {
  const rising = (l: number[]): void => l.forEach((v, i) => i > 0 && expect(v, JSON.stringify(l)).toBeGreaterThan(l[i - 1]!));
  it('장비', () => {
    rising([P.gear.shopPrice, wandererPrice('w-gear-rare-armor-def'), wandererPrice('w-gear-epic-armor-def'), wandererPrice('w-bp-lg-ouken')]);
    rising((['normal', 'rare', 'epic', 'legendary'] as const).map((grade) => sellGold({ grade })));
  });
  it('설계도 · 각인석', () => {
    rising([wandererPrice('w-bp-armor-def'), wandererPrice('w-bp-lg-ouken')]);
    rising(['rare', 'epic', 'legend'].map((g) => wandererPrice(`w-engrave-atk-${g}`)));
    rising(['normal', 'rare', 'epic', 'legendary'].map(engraveSellPrice));
  });
  it('음식을 사는 값: 보급 < 일반 < 특식 (파는 곳마다의 값 전부)', () => {
    const buy = (t: string): number[] => FOOD_IDS.filter((f) => f !== 'tutorial' && foodTypeOf(f) === t).flatMap((f) => listPrices(`food-${f}`));
    expect(Math.max(...buy('cheap'))).toBeLessThan(Math.min(...buy('normal')));
    expect(Math.max(...buy('normal'))).toBeLessThan(Math.min(...buy('special')));
  });
  it('회복약: 소형 < 중형 < 대형 < 치료제', () => rising(['heal-patch', 'battle-potion', 'heal-salve', 'w-hp-potion'].map(itemSellPrice)));
  it('같은 물건은 상점 표와 우라하라 값이 같다', () => {
    for (const w of WANDERER_ITEMS) if (w.item && ITEMS.includes(w.item)) expect(new Set(listPrices(w.item)).size, w.id).toBe(1);
    expect([P.evItems.resets['ev-reset-1']!.price, P.evItems.resets['ev-reset-10']!.price, BALANCE.shop.goldPrices['training-ticket']]).toEqual(['w-ev-reset-1', 'w-ev-reset-10', 'w-training-ticket'].map(wandererPrice));
    const t = P.specialDungeon.tickets;
    expect([t.daily.price, t.boss.price, t.raid.price]).toEqual(['w-ticket-daily', 'w-ticket-boss', 'w-ticket-raid'].map(wandererPrice));
  });
});
