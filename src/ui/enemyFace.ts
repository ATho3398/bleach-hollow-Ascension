// 적 미니 얼굴 공용 (C.704 — 사용자 2026-12-08 "샌드트랩 미니 페이스온 뭐야. 사진 바꿔 얼굴쪽으로"): 작은 칸에 적 그림의 얼굴 쪽을 확대해 보인다.
// 기준점 = 적 데이터 faceCrop(그림 원본 기준 x·y 0~1 · zoom, C.722), 없으면 그림 위쪽 가운데. 모험 자주 나오는 적 바둑판·흡수 화면 상대 초상이 이 함수 하나를 쓴다. 종족 무관
import { findEnemyDef } from '../data/bosses';
import { foeArtOf } from './bha/battle';
import { el, icon } from './bha/dom';
import { tintStillImg } from './bha/artTint';

/** 기본 기준점 (faceCrop 없는 적 — 테스트 적 등): 적 그림은 정사각 칸 아래쪽 가운데에 몸이 있으므로 그 위쪽, 1.6배 */
export const FACE_CROP_DEFAULT = { x: 0.5, y: 0.55, zoom: 1.6 } as const;

/** 얼굴 칸 (C.722 — 사용자 12-08 "얼굴 전체가 보여야지. 얼굴은커녕 가면 일부만 보이잖아"): faceCrop = **그림 원본 기준** 얼굴(가면) 가운데 x·y 0~1 · zoom(그림 한 변 / 칸 한 변).
 *  예전(C.704)엔 도감 칸 기준 값에 도감 배율(art.scale 1.2~2.3)을 또 곱해 3.3~5배로 커져 가면 한 조각만 보였다 — 이제 배율을 곱하지 않는다.
 *  값은 그림마다 몸 상자 위쪽(가면 전체 + 둘레)을 잰 값(scripts/c722-face-crop.py). 칸을 다 덮게 가운데를 [0.5/Z, 1 − 0.5/Z] 로 자른다 */
export function faceCropFrame(enemyId: string): { cx: number; cy: number; zoom: number } {
  let own: { x: number; y: number; zoom?: number } | undefined;
  try { own = findEnemyDef(enemyId).faceCrop; } catch { own = undefined; } // 테이블·보스에 없는 id(훈련 인형 등) = 기본
  const fc = { ...FACE_CROP_DEFAULT, ...(own ?? {}) };
  const zoom = Math.max(1, fc.zoom);
  const clamp = (v: number) => Math.min(1 - 0.5 / zoom, Math.max(0.5 / zoom, v));
  return { cx: clamp(fc.x), cy: clamp(fc.y), zoom };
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
  const f = faceCropFrame(enemyId);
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
