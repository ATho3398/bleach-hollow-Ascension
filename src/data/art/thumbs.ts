// 카드용 작은 그림 (C.887, GDD 17절 '그림 썸네일'): 카드·목록에서 원본보다 훨씬 작게 보이는 큰 그림은 빌드 전에 구운 작은 그림(public/art-thumb/)을 쓴다.
// 목록 = thumbs.json (scripts/art/thumbs.cjs 가 굽고 원본 지문을 적는다 — 원본이 바뀌면 tests/c887-art-thumbs.test.ts 가 실패해 다시 굽게 한다).
import THUMBS from './thumbs.json';

export interface ArtThumb { thumb: string; w: number; h: number; srcW: number; srcH: number; sha1: string }

export const ART_THUMBS: Readonly<Record<string, ArtThumb>> = THUMBS as Record<string, ArtThumb>;

/** 그림 경로(public/ 기준, 예 'art/device-badge-front.webp') → 구운 작은 그림 경로(예 'art-thumb/device-badge-front.png'). 없으면 원래 경로 */
export function thumbOf(path: string, thumbs: Readonly<Record<string, ArtThumb>> = ART_THUMBS): string {
  const m = /^art\/([^/]+)$/.exec(path);
  return (m && thumbs[m[1]!]?.thumb) || path;
}
