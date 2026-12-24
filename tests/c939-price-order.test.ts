// C.939 (GDD 5-3·5-5): 같은 물건을 여러 곳에서 팔 때 묶음(큰 것)의 1단위 값이 낱개보다 비싸면 안 되고, 사서 되팔아 이득이 나면 안 된다.
// 사용자 2026-12-22 "건빵 1개 500원인데 우라하라가 파는거 3개묶음 2000원 넘으면 …"
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { GOLD_ITEMS, WANDERER_ITEMS } from '../src/data/shop';
import { sellGold } from '../src/engine/gear';
import { ENGRAVE_IDS } from '../src/engine/weapon';
import { consumableName } from '../src/inventory';
import { wandererAmount, wandererFirstPrice, wandererPrice } from '../src/engine/wanderer';
import { newSaveData } from '../src/game';
import type { FoodId } from '../src/engine/faction';
import { goldRows } from '../src/shop';
import { foodSellPrice, itemSellPrice, sellRows } from '../src/sell';

const H = getFaction('hollow');
const P = BALANCE.provisional;
interface Offer { from: string; qty: number; price: number }

/** 같은 물건 → 파는 곳마다 (양, 값). 정화·각성은 효과량, 나머지는 개수 */
function offers(): Map<string, Offer[]> {
  const out = new Map<string, Offer[]>();
  const add = (key: string, o: Offer): void => void out.set(key, [...(out.get(key) ?? []), o]);
  const save = newSaveData('hollow', 0);
  const shopQty: Record<string, number> = { calm: BALANCE.shop.calmRisk, wake: BALANCE.shop.wakeCondition };
  for (const r of goldRows(save, H)) {
    const g = GOLD_ITEMS.find((x) => x.id === r.id)!;
    if (r.price === null || ['tileDraw', 'traitDraw', 'engraveDraw', 'deckSlot', 'gear'].includes(g.kind)) continue; // 무작위·한 번뿐인 것
    add(g.id, { from: '상점', qty: shopQty[g.id] ?? 1, price: r.price });
  }
  const seen = new Set<string>();
  for (const w of WANDERER_ITEMS) {
    const pk = w.group ?? w.id;
    if (seen.has(pk)) continue;
    seen.add(pk);
    const o = { from: `우라하라 ${w.id}`, qty: wandererAmount(w.id), price: wandererPrice(w.id) };
    if (w.kind === 'food') add(`food-${w.food}`, o);
    else if (w.id.startsWith('w-refine-')) add('refine', o);
    else if (w.id === 'w-calm-deep' || w.id === 'w-wake-deep') add(w.id.slice(2, 6), o);
    else if (w.id === 'w-calm' || w.id === 'w-wake') add(w.id.slice(2), { ...o, qty: shopQty[w.id.slice(2)]! });
    else if (w.id.startsWith('w-rare-tile')) add('rare-tile', o);
    else if (w.id.startsWith('w-ticket-')) add(`ticket-${w.id.slice(9)}`, o);
    else if (GOLD_ITEMS.some((g) => g.id === w.id)) add(w.id, o); // 치료제
    else if (GOLD_ITEMS.some((g) => g.id === w.id.slice(2))) add(w.id.slice(2), o);
    else add(pk, o);
  }
  for (const [id, price] of Object.entries(BALANCE.provisional.tileVariants.events.merchant.prices)) if (id !== 'tile') add(`food-${id}`, { from: '모험 상인', qty: 1, price });
  return out;
}

describe('파는 곳마다 값 순서', () => {
  it('많이 담긴 쪽의 1단위 값이 적게 담긴 쪽보다 비싸지 않다', () => {
    const all = offers();
    const bad: string[] = [];
    let pairs = 0;
    for (const [key, list] of all) for (const small of list) for (const big of list) {
      if (big.qty <= small.qty) continue;
      if (small.from === '모험 상인') continue; // 길에서 우연히 만나는 할인 값 — 아래에서 상점보다 싼지만 본다
      pairs++;
      if (big.price / big.qty > small.price / small.qty) bad.push(`${key}: ${big.from} ${big.price}/${big.qty} > ${small.from} ${small.price}/${small.qty}`);
    }
    expect(bad).toEqual([]);
    expect(pairs).toBeGreaterThanOrEqual(4); // 건빵 · 정화 · 각성 · 제련석
  });
  it('같은 양을 파는 곳끼리는 우라하라·모험 상인이 상점보다 비싸지 않다', () => {
    const bad: string[] = [];
    for (const [key, list] of offers()) {
      const shop = list.find((o) => o.from === '상점');
      if (shop) for (const o of list) if (o.qty === shop.qty && o.price > shop.price) bad.push(`${key}: ${o.from} ${o.price} > 상점 ${shop.price}`);
    }
    expect(bad).toEqual([]);
  });
  it('건빵 묶음 = 낱개와 같거나 조금 쌈 (C.972: 1,500 = 500 × 3)', () => {
    const rate = wandererPrice('w-snack-crate') / (wandererAmount('w-snack-crate') * BALANCE.shop.goldPrices['food-snack']!);
    expect(rate).toBeGreaterThanOrEqual(0.8);
    expect(rate).toBeLessThanOrEqual(1);
  });
});

describe('사서 되팔아 이득 없음', () => {
  it('먹이·소모품: 가장 싼 값(첫 방문 반값 포함)보다 판매가가 낮다', () => {
    const first = new Set(P.wanderer.firstVisit.items);
    const bad: string[] = [];
    for (const [key, list] of offers()) {
      const sell = key.startsWith('food-') ? foodSellPrice(key.slice(5) as FoodId) : consumableName(key) !== key ? itemSellPrice(key) : 0;
      for (const o of list) {
        const id = o.from.replace('우라하라 ', '');
        const unit = (first.has(id) ? wandererFirstPrice(id) : o.price) / (key.startsWith('food-') ? o.qty : 1) /* 먹이만 여러 개 묶음, 나머지 양 = 효과량 */;
        if (sell >= unit) bad.push(`${key}: ${o.from} ${unit} → 판매 ${sell}`);
      }
    }
    for (const w of WANDERER_ITEMS) if (w.kind !== 'gear' && itemSellPrice(w.id) >= wandererFirstPrice(w.id)) bad.push(`${w.id} 판매 ${itemSellPrice(w.id)}`);
    expect(bad).toEqual([]);
  });
  it('장비: 상점 노말 · 우라하라 레어·영웅', () => {
    const G = P.gear;
    expect(sellGold({ grade: 'normal' })).toBeLessThan(G.shopPrice);
    expect(sellGold({ grade: 'rare' })).toBeLessThan(P.wanderer.items['w-gear-rare']!.price);
    expect(sellGold({ grade: 'epic' })).toBeLessThan(P.wanderer.items['w-gear-epic']!.price);
  });
  it('각인석: 우라하라·뽑기에서 사서 팔면 손해 (C.959 부터 판매 가능)', () => {
    const s = newSaveData('hollow', 0);
    for (const id of ENGRAVE_IDS) s.shared.engraves[id] = 3;
    const rows = sellRows(s, H).filter((r) => r.group === 'engrave');
    expect(rows).toHaveLength(ENGRAVE_IDS.length);
    for (const [g, id] of [['rare', 'w-engrave-int-rare'], ['epic', 'w-engrave-int-epic'], ['legendary', 'w-engrave-int-legend']] as const)
      expect(rows.find((r) => r.grade === g)!.unit).toBeLessThan(wandererPrice(id));
  });
  it('각인석 값: 뽑기 10만 · 우라하라 전설 300만, 그 등급을 뽑기로 얻는 평균 비용보다 우라하라가 싸다', () => {
    const d = P.gacha.engraveDraw;
    expect([d.price, wandererPrice('w-engrave-int-legend')]).toEqual([100000, 3000000]);
    for (const [g, id] of [['rare', 'w-engrave-int-rare'], ['epic', 'w-engrave-int-epic'], ['legendary', 'w-engrave-int-legend']] as const) expect(wandererPrice(id)).toBeLessThan(d.price / (d.grades[g]! / 100));
  });
});
