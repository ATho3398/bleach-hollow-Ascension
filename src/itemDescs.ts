// 아이템 설명 문구 (GDD 5절 v6.534, C.815): 그림 있는 상세 창 오른쪽 이름 아래 흐린 한두 줄. 데이터 = src/data/items/descs.json (두 종족 공통)
import descs from './data/items/descs.json';

const FOOD = descs.food as Record<string, string>;
const ITEM = descs.item as Record<string, string>;

/** 설명 문구 — 먹이 = 'food-<먹이 id>' 또는 먹이 id(food 표), 그 밖 = 물건 id(item 표). 없으면 undefined(설명 줄을 안 그림) */
export function itemFlavor(id: string): string | undefined {
  const food = id.startsWith('food-') ? id.slice(5) : null;
  if (food !== null) return FOOD[food] || undefined;
  return ITEM[id] || FOOD[id] || undefined;
}
