// 그림 바꾸기 도구 — 올린 파일 검사 (C.828, GDD 17절). 순수 함수: 파일을 다시 도트화하거나 크기를 바꾸지 않는다(받은 그대로 넣는다)
export const PNG_MIN = 16;
export const PNG_MAX = 256;
/** 용량 제한 (바이트) — 256×256 도트 PNG 는 보통 수십 KB */
export const PNG_MAX_BYTES = 512 * 1024;

export interface PngCheck {
  ok: boolean;
  width: number;
  height: number;
  /** 막는 이유 (ok=false) */
  errors: string[];
  /** 경고 (올릴 수는 있다) */
  warnings: string[];
}

const SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** PNG 머리(IHDR)만 읽어 크기·색 형식을 검사한다. 투명 여부는 hasTransparency 로 따로 (그림을 풀어야 해서) */
export function checkPng(bytes: Uint8Array, name = ''): PngCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  const isPng = bytes.length >= 33 && SIG.every((b, i) => bytes[i] === b) && String.fromCharCode(...bytes.slice(12, 16)) === 'IHDR';
  if (!isPng) return { ok: false, width: 0, height: 0, errors: [`PNG 파일이 아니다${name ? ` (${name})` : ''}`], warnings };
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = dv.getUint32(16);
  const height = dv.getUint32(20);
  if (width < PNG_MIN || height < PNG_MIN || width > PNG_MAX || height > PNG_MAX) errors.push(`크기 ${width}×${height} — 가로·세로 ${PNG_MIN}~${PNG_MAX}px 만 된다`);
  if (bytes.length > PNG_MAX_BYTES) errors.push(`용량 ${Math.ceil(bytes.length / 1024)}KB — ${PNG_MAX_BYTES / 1024}KB 이하만 된다`);
  const colorType = bytes[25];
  const hasTrns = findChunk(bytes, 'tRNS');
  if (colorType !== 4 && colorType !== 6 && !hasTrns) warnings.push('투명 배경이 없다 (불투명 PNG) — 카드 바탕이 네모로 보일 수 있다');
  return { ok: errors.length === 0, width, height, errors, warnings };
}

function findChunk(bytes: Uint8Array, type: string): boolean {
  let p = 8;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  while (p + 8 <= bytes.length) {
    const len = dv.getUint32(p);
    const t = String.fromCharCode(...bytes.slice(p + 4, p + 8));
    if (t === type) return true;
    if (t === 'IDAT' || t === 'IEND') return false;
    p += 12 + len;
  }
  return false;
}

/** 풀린 RGBA 에 투명(알파 < 255) 픽셀이 있나 */
export function hasTransparency(rgba: ArrayLike<number>): boolean {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i]! < 255) return true;
  return false;
}

/** 그림 규격 (GDD 9-1 v6.574 — 사용자 2026-12-14 "ㄴㄴ 아이템은 이제 64픽셀로 뽑을거임" · "그 가로든 세로든, 긴 쪽이 64칸을 꽉채워서 쓰도록"):
 *  모든 그림 = 64×64 투명 캔버스(장비 v6.572 와 같음). 장비 외 아이템은 그림(보이는 부분)의 긴 쪽이 64칸을 꽉 채운다 */
export const ART_CANVAS = 64;

/** 규격 경고 (순수 — 올릴 수는 있다): 캔버스가 규격(아이템 64×64, 탑 층 144×40)이 아님 · (장비 외) 보이는 부분 긴 쪽이 64칸이 아님. rgba 가 없으면 캔버스만 본다 */
export function artSpecWarnings(width: number, height: number, rgba: ArrayLike<number> | null, gear: boolean, canvas: { w: number; h: number } = { w: ART_CANVAS, h: ART_CANVAS }): string[] {
  const out: string[] = [];
  if (width !== canvas.w || height !== canvas.h) out.push(`규격 ${canvas.w}×${canvas.h} 아님 (${width}×${height}) — 올릴 수는 있지만 새 그림은 ${canvas.w}×${canvas.h} 캔버스로`);
  else if (!gear && rgba) {
    let x0 = width, y0 = height, x1 = -1, y1 = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (rgba[(y * width + x) * 4 + 3]! > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const long = x1 < 0 ? 0 : Math.max(x1 - x0 + 1, y1 - y0 + 1);
    if (long > 0 && long < ART_CANVAS) out.push(`그림 긴 쪽 ${long}칸 — 아이템은 가로든 세로든 긴 쪽이 ${ART_CANVAS}칸을 꽉 채워야 한다`);
  }
  return out;
}

/** 바이트 → base64 (GitHub blob 업로드) */
export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** base64 → 바이트 (GitHub contents·blob 읽기 — 줄바꿈 섞인 base64 도 된다) */
export function fromBase64(b64: string): Uint8Array {
  const s = atob(b64.replace(/\s+/g, ''));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
