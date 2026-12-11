// 가방 카드 아이콘 (C.629 보물 상자 바둑판에서 시작 — 바둑판은 공용 rewardGrid.ts 로 옮김, GDD 6-12 v6.350): 가방 보관함 artOf 와 획득 보상 칸이 같은 함수를 쓴다.
import { getGoldItem } from '../../data/shop';
import type { FoodId } from '../../engine/faction';
import { el } from './dom';
import { foodArtSrc } from './foodRows';
import { iconArt } from './itemUi';
import { itemArtSrc } from './itemArt';
import { tagPlace } from './artPlace';

/** 가방 카드 아이콘 (순수, 가방 보관함 artOf 의 먹이·소모품 몫 그대로): 약 = 고치는 상태 아이콘, 먹이 = 배고픔, 소모품 = 리스크·바꾸기·컨디션 */
export function bagIconId(id: string, category: string): string {
  const med = getGoldItem(id)?.cures; // 약 (GDD 102-4): 상점과 같은 아이콘
  if (med) return med === 'collapsed' ? 'i-heal' : med === 'weak' ? 'i-hunger' : 'i-cond';
  return category === 'food' ? 'i-hunger' : category === 'consumable' ? (id.includes('calm') || id === 'elixir' ? 'i-risk' : 'i-cond') : 'i-practice';
}

/** 먹이 그림 칸 (GDD 4-4 — C.741 마스터 2026-12-09 사용자 "간편식 이미지 왜 반영안했어"): 먹이가 보이는 모든 칸(보상 바둑판·가방·상점·팔기·상세 창)이 이걸 쓴다.
 *  public/art/food-<id>.png 가 있으면 도트 그림(정수 배율, pixelated — bha-itemart--food), 없으면 지금 아이콘(배고픔) 그대로 */
export function foodArt(food: FoodId): HTMLElement {
  const src = foodArtSrc(food);
  if (!src) return iconArt(bagIconId(food, 'food'));
  const img = el('img', 'bha-itemart bha-itemart--img bha-itemart--food');
  img.src = src;
  img.alt = '';
  img.draggable = false;
  return tagPlace(img); // 그림 배치값 (C.828)
}

/** 소모품 그림 칸 (GDD 5절, C.762 — 먹이 그림과 같은 방식): public/art/item-<id>.png 가 있으면 도트 그림(bha-itemart--item), 없으면 지금 아이콘(bagIconId) 그대로.
 *  소모품이 보이는 칸(가방·보상 바둑판·상점·상세 창)이 이걸 쓴다 */
export function consumableArt(id: string, category = 'consumable'): HTMLElement {
  const src = itemArtSrc(id);
  if (!src) return iconArt(bagIconId(id, category));
  const img = el('img', 'bha-itemart bha-itemart--img bha-itemart--item');
  img.src = src;
  img.alt = '';
  img.draggable = false;
  return tagPlace(img); // 그림 배치값 (C.828)
}

/** 가방 물건 그림 (C.828, GDD 17절 그림 바꾸기 도구): public/art/item-<id>.png 가 있으면 도트 그림, 없으면 주어진 아이콘 — 출정품·기타·재료 카드 */
export function itemArtOr(id: string, fallbackIcon: string): HTMLElement {
  const src = itemArtSrc(id);
  if (!src) return iconArt(fallbackIcon);
  const img = el('img', 'bha-itemart bha-itemart--img bha-itemart--item');
  img.src = src;
  img.alt = '';
  img.draggable = false;
  return tagPlace(img); // 그림 배치값 (C.828)
}

/** 가방 카드 그림: 먹이 = 그림(있으면 — 가방 항목 id 는 'food-<먹이 id>'), 소모품 = 그림(있으면), 나머지 = bagIconId 아이콘 */
export function bagArt(id: string, category: string): HTMLElement {
  return category === 'food' ? foodArt(id.replace(/^food-/, '') as FoodId) : consumableArt(id, category);
}
