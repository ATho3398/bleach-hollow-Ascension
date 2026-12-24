// 고른 PNG 를 읽고 검사한다 (C.828 · C.978): 받은 그대로 쓰고, 규격과 다른 점은 알려만 준다.
import { canvasOf, type StudioItem } from '../../studio/catalog';
import { artSpecWarnings, checkPng, hasTransparency } from '../../studio/png';

export interface PicFile { bytes: Uint8Array; ext: 'png' | 'webp'; width: number; height: number; warnings: string[] }

/** 못 쓰는 파일이면 까닭 글 */
export async function readPng(it: StudioItem, file: File): Promise<PicFile | string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const c = checkPng(bytes, file.name);
  if (!c.ok) return c.errors.join(' · ');
  const warnings = [...c.warnings];
  const cv = canvasOf(it);
  const own = it.group === 'gear' || !!it.canvas;
  const px = await pixels(bytes, 'png');
  if (px && !hasTransparency(px.data) && !warnings.some((w) => w.startsWith('투명'))) warnings.push('투명한 칸이 하나도 없습니다. 배경까지 그려진 그림이면 카드에서 네모로 보입니다.');
  warnings.push(...artSpecWarnings(c.width, c.height, px?.data ?? null, own, cv)); // 그림 규격 64×64 (GDD 9-1 v6.574)
  return { bytes, ext: 'png', width: c.width, height: c.height, warnings };
}
/** 그림을 풀어 본다 (못 풀면 null) */
export async function pixels(bytes: Uint8Array, ext: string): Promise<ImageData | null> {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: `image/${ext}` }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth;
    cv.height = img.naturalHeight;
    const cx = cv.getContext('2d');
    if (!cx) return null;
    cx.drawImage(img, 0, 0);
    return cx.getImageData(0, 0, cv.width, cv.height);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
