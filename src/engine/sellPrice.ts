// 판매가 (GDD 5-7, 사용자 확정 2026-12-24 "판매금액은 구매금액의 1/5"): 그 물건을 살 수 있는 가장 싼 정가 × sell.shopRate(내림, 최소 1).
// 정가 = 상점 · 우라하라 · 모험 상인(먹이). 묶음은 1개 값으로 나누고, 첫 방문 반값은 정가로 치지 않는다. 물건별 예외 비율은 없다.
// 어디서도 안 파는 것만 표(sell.prices · sell.engrave · gear.sellLegendary)에서 읽는다. 종족 무관.
import { BALANCE } from '../config/balance';
import { WANDERER_ITEMS } from '../data/shop';
import { wandererAmount, wandererPrice } from './wanderer';

const P = BALANCE.provisional;

/** 정가 → 판매가 */
export const sellFromPrice = (price: number): number => Math.max(1, Math.floor(price * P.sell.shopRate));

/** 파는 곳마다의 1개 정가 (물건 id: food-<먹이> · 소모품 id · 우라하라 품목 id). 아무 데서도 안 팔면 빈 배열 */
export function listPrices(id: string): number[] {
  const out: (number | undefined)[] = [BALANCE.shop.goldPrices[id], P.nest.medicinePrices[id], P.battleItems[id]?.price, P.sortie.items[id]?.price];
  if (id.startsWith('food-')) out.push(P.tileVariants.events.merchant.prices[id.slice('food-'.length)]);
  for (const w of WANDERER_ITEMS) {
    if (w.kind === 'food' ? `food-${w.food}` === id : w.id === id || w.item === id) out.push(wandererPrice(w.id) / (w.kind === 'food' ? wandererAmount(w.id) : 1)); // 먹이만 여러 개 묶음 — 나머지 amount 는 효과량
  }
  return out.filter((v): v is number => v !== undefined && v > 0);
}

/** 먹이·소모품 1개 판매가 */
export function sellPriceOf(id: string): number {
  const list = listPrices(id);
  return list.length > 0 ? sellFromPrice(Math.min(...list)) : P.sell.prices[id] ?? 1;
}

/** 장비 판매가: 노말 = 상점 · 레어·영웅 = 우라하라 · 전설 = 표 */
export function gearSellPrice(grade: string): number {
  if (grade === 'legendary') return P.gear.sellLegendary;
  return sellFromPrice(P.wanderer.items[`w-gear-${grade}`]?.price ?? P.gear.shopPrice);
}

/** 각인석 판매가: 우라하라가 파는 등급 = 그 값의 1/5, 노말 = 표 */
export function engraveSellPrice(grade: string): number {
  const p = P.wanderer.items[`w-engrave-${grade === 'legendary' ? 'legend' : grade}`]?.price;
  return p === undefined ? P.sell.engrave[grade] ?? 1 : sellFromPrice(p);
}
