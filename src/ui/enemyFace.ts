// 적 미니 얼굴 공용 (C.704 — 사용자 2026-12-08 "샌드트랩 미니 페이스온 뭐야. 사진 바꿔 얼굴쪽으로"): 작은 칸에 적 그림의 얼굴 쪽을 확대해 보인다.
// 기준점 = 적 데이터 faceCrop(도감 그림 칸과 같은 화면 기준 x·y 0~1 · zoom), 없으면 그림 위쪽 가운데. 모험 자주 나오는 적 바둑판·흡수 화면 상대 초상이 이 함수 하나를 쓴다. 종족 무관
import { findEnemyDef } from '../data/bosses';
import { foeArtOf } from './bha/battle';
import { el, icon } from './bha/dom';
import { tintStillImg } from './bha/artTint';

/** 기본 기준점: 그림 위쪽 가운데, 2배 */
export const FACE_CROP_DEFAULT = { x: 0.5, y: 0.3, zoom: 2 } as const;

/** 그림 원본(배율 전) 좌표의 얼굴 가운데와 총 확대 — 도감 칸은 그림을 아래 92% 지점 기준으로 scale 배 키워 보이므로 그 화면의 점을 원본으로 되돌린다.
 *  칸을 다 덮게(그림 밖이 비지 않게) 가운데를 [0.5/Z, 1 − 0.5/Z] 로 자른다 */
export function faceCropFrame(enemyId: string, artScale = 1): { cx: number; cy: number; zoom: number } {
  let own: { x: number; y: number; zoom?: number } | undefined;
  try { own = findEnemyDef(enemyId).faceCrop; } catch { own = undefined; } // 테이블·보스에 없는 id(훈련 인형 등) = 기본
  const fc = { ...FACE_CROP_DEFAULT, ...(own ?? {}) };
  const s = artScale > 0 ? artScale : 1;
  const zoom = fc.zoom * s;
  const clamp = (v: number) => Math.min(1 - 0.5 / zoom, Math.max(0.5 / zoom, v));
  return { cx: clamp(0.5 + (fc.x - 0.5) / s), cy: clamp(0.92 + (fc.y - 0.92) / s), zoom };
}

/** 미니 얼굴 칸: 그림이 있으면 얼굴 쪽 확대, 없으면 강적 소굴 아이콘 */
export function enemyFaceBox(enemyId: string, cls = ''): HTMLElement {
  const box = el('span', `bha-foeface ${cls}`.trim());
  box.dataset.face = enemyId;
  const art = foeArtOf(enemyId);
  if (!art?.src) {
    box.append(icon('i-tile-elite'));
    return box;
  }
  const f = faceCropFrame(enemyId, art.scale);
  const img = el('img', 'bha-foeface__img') as HTMLImageElement;
  img.src = art.src;
  img.alt = '';
  img.draggable = false;
  img.style.setProperty('--face-zoom', String(f.zoom));
  img.style.setProperty('--face-x', String(f.cx));
  img.style.setProperty('--face-y', String(f.cy));
  tintStillImg(img, art.tint);
  box.append(img);
  return box;
}
