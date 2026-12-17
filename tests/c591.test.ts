// C.591 (GDD 5-3 v6.293 — 사용자 2026-12-01 "상점은 이제 그 건빵? 싸구려 그거만 남겨놔."): 소모품 상점 음식 탭 먹이 = 눅눅한 건빵(food-snack)만.
// 식은 죽·주먹밥·군고구마는 상점에서 빠지고 원정 드롭·우라하라·보물·튜토리얼 보상으로만. 가진 먹이·팔기 값은 그대로(세이브 변환 없음)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { GOLD_ITEMS, WANDERER_ITEMS } from '../src/data/shop';
import { newSaveData } from '../src/game';
import { useInventoryItem } from '../src/inventory';
import { foodSellPrice } from '../src/sell';
import { buyShopItem, goldRows } from '../src/shop';

const H = getFaction('hollow');

describe('상점 음식 탭 = 건빵 1종', () => {
  it('골드 품목 중 먹이는 food-snack 하나 · 값 500(C.915 ×25)', () => {
    expect(GOLD_ITEMS.filter((g) => g.kind === 'food').map((g) => g.id)).toEqual(['food-snack', 'food-scrap', 'food-instant', 'food-driedfish']); // C.711 (GDD 5-3 v6.441): 보급 먹이 전부
    expect(BALANCE.shop.goldPrices['food-snack']).toBe(500);
    for (const k of ['food-basic', 'food-hearty']) expect(BALANCE.shop.goldPrices[k], k).toBeUndefined();
    const s = newSaveData('hollow', 1);
    s.shared.tradeCoins = 12500;
    const foodRows = goldRows(s, H).filter((r) => r.id.startsWith('food-'));
    expect(foodRows.map((r) => [r.id, r.price, r.canBuy])).toEqual([['food-snack', 500, true], ['food-scrap', 300, true], ['food-instant', 500, true], ['food-driedfish', 500, true]]);
    expect(buyShopItem(s, H, 'food-basic').ok).toBe(false);
    expect(buyShopItem(s, H, 'food-snack').ok).toBe(true);
  });
  it('빠진 먹이: 이미 가진 것은 그대로 먹고 판다 — 팔기 값 = 옛 산 값 절반(6·17·30, 건빵 = 500 × 0.02 = 10, C.917)', () => {
    expect([foodSellPrice('scrap'), foodSellPrice('basic'), foodSellPrice('hearty'), foodSellPrice('snack')]).toEqual([6, 17, 30, 10]);
    const s = newSaveData('hollow', 1);
    s.help.tutorialSeen = true;
    s.nest.hunger = 90;
    s.shared.food.basic = 2;
    expect(useInventoryItem(s, H, 'food-basic').ok).toBe(true);
  });
  it('우라하라 먹이 상자는 그대로', () => {
    expect(WANDERER_ITEMS.filter((w) => w.kind === 'food').map((w) => w.id)).toEqual(['w-snack-crate']); // C.919 큰 식량 상자(잔칫상) 삭제
  });
  it('밸런스 가드 = 같은 골드 구간을 건빵 수로 (옛 보통 먹이 2~5개 × 35/20)', () => {
    expect(BALANCE.shop.snackFoodPerRunGuard).toEqual([0.14, 0.35]); // C.917: 드랍 골드 유지·건빵 ×25 → 옛 [3.5, 8.75] ÷ 25
    expect((BALANCE.shop as Record<string, unknown>).basicFoodPerRunGuard).toBeUndefined();
  });
});
