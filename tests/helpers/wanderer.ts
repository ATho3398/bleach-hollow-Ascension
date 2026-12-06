// 우라하라에서 옛 상점 물건 사기 (C.664 — 소모품 상점 '약' 탭 삭제, 약·정화제·각성제·회복 물건은 우라하라 전용): 그 골드 품목을 item 으로 가진 우라하라 품목 한 칸을 세우고 산다
import { WANDERER_ITEMS } from '../../src/data/shop';
import { wandererPrice } from '../../src/engine/wanderer';
import type { FactionConfig } from '../../src/engine/faction';
import type { SaveData } from '../../src/game';
import { buyWandererItem, type BuyResult } from '../../src/shop';

export function wandererIdOf(goldId: string): string {
  const w = WANDERER_ITEMS.find((x) => x.item === goldId);
  if (!w) throw new Error(`우라하라 품목 없음: ${goldId}`);
  return w.id;
}

export function buyFromWanderer(save: SaveData, faction: FactionConfig, goldId: string, nowMs = 1): BuyResult {
  const itemId = wandererIdOf(goldId);
  save.shared.wanderer.visit = { at: nowMs, runId: 1, tier: 1, stock: [{ itemId, price: wandererPrice(itemId), sold: false }] };
  return buyWandererItem(save, faction, itemId, nowMs);
}
