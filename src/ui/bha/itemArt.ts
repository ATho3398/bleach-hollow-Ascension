// 소모품 그림 (GDD 5절, C.762 — 사용자 2026-12-09 "소모품 회복약도 음식처럼 이미지 같이 띄워"): 먹이 그림(foodRows.ts foodArtKey)과 같은 방식.
// 파일 = public/art/item-<품목 id>.png (34×32 도트, 먹이 그림과 같은 틀) — 넣기만 하면 인식한다. 없으면 지금 아이콘 그대로.
import { artUrls } from '../../data/art/manifest';

const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
/** 소모품 그림 키 */
export const itemArtKey = (id: string): string => `item.${id}`;
/** 소모품 그림 주소 (파일이 없으면 null) */
export function itemArtSrc(id: string, files?: readonly string[]): string | null {
  return artUrls(itemArtKey(id), BASE, undefined, files).src;
}
