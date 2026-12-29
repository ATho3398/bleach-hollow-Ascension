// 소모품 그림 (GDD 5절, C.762 — 사용자 2026-12-09 "소모품 회복약도 음식처럼 이미지 같이 띄워"): 먹이 그림(foodRows.ts foodArtKey)과 같은 방식.
// 파일 = public/art/item-<품목 id>.png (새 그림 = 64×64 캔버스·긴 쪽 64칸 꽉 채움, GDD 9-1 v6.574 — 옛 34×32 도 칸 맞춤으로 그대로 보인다) — 넣기만 하면 인식한다. 없으면 지금 아이콘 그대로.
// C.828 그림 바꾸기 도구(GDD 17절): 가방 물건 전부(출정품·기타·각인·입장권·재료)가 같은 규칙. id 에 쌍점이 든 각인석·설계도는 묶음 그림 키 —
//   각인석 'eg:<효과>:<등급>[:강화]' → item.engrave-<효과> (효과마다 한 장, 등급은 색), 설계도 'bp:…' → item.blueprint (한 장)
import { artUrls } from '../../data/art/manifest';
import { parseEngraveId } from '../../engine/weapon';
import { iconArtKey } from './dom';

const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
/** 이미 다른 그림을 쓰는 물건 (C.992 — 사용자 2026-12-29 "가방에 제련석 왜 이미지 없어"): 상점·보상 창의 그림 아이콘(iconImages.json)과 같은 파일을 가리킨다 — 그림을 복사하지 않는다 */
export const ITEM_ICON_IDS: Readonly<Record<string, string>> = { 'refine-stone': 'v2-refine' };
/** 소모품 그림 키 (각인석·설계도는 묶음 키) */
export function itemArtKey(id: string): string {
  const eng = parseEngraveId(id);
  if (eng) return `item.engrave-${eng.effect}`;
  if (id.startsWith('bp:')) return 'item.blueprint';
  return iconArtKey(ITEM_ICON_IDS[id]) ?? `item.${id}`;
}
/** 소모품 그림 주소 (파일이 없으면 null) */
export function itemArtSrc(id: string, files?: readonly string[]): string | null {
  return artUrls(itemArtKey(id), BASE, undefined, files).src;
}
