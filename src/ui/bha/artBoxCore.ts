// 그림의 보이는 부분 재기 — 순수 셈 (C.886, GDD 17절 '창 열기 기준'): 화면 스레드(itemUi.ts)와 Worker(artBox.worker.ts)가 같은 함수를 쓴다. DOM·다른 모듈에 기대지 않는다.

export interface ArtBox { x: number; y: number; w: number; h: number }

/** 투명 아닌 픽셀(알파 > 8)의 테두리. 하나도 없으면 null. d = rgba 배열 */
export function opaqueBoxOfPixels(d: ArrayLike<number>, nw: number, nh: number): ArtBox | null {
  let x0 = nw, y0 = nh, x1 = -1, y1 = -1;
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    if (d[(y * nw + x) * 4 + 3]! > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return x1 >= x0 ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : null;
}

/** 발 중심 x 의 셈 (C.795): rgba 배열 · 폭 · 높이. 몸 기둥을 못 찾으면 null */
export function footCenterOf(d: ArrayLike<number>, nw: number, nh: number): number | null {
  const col = new Array<number>(nw).fill(0);
  let y0 = nh, y1 = -1;
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) if (d[(y * nw + x) * 4 + 3]! > 8) { col[x]!++; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (y1 < 0) return null;
  const tall = Math.max(...col) * 0.3;
  const from = y1 - Math.max(1, Math.round((y1 - y0 + 1) * 0.12)) + 1;
  let sx = 0, n = 0;
  for (let y = from; y <= y1; y++) for (let x = 0; x < nw; x++) if (col[x]! >= tall && d[(y * nw + x) * 4 + 3]! > 8) { sx += x; n++; }
  return n > 0 ? sx / n + 0.5 : null;
}

/** 그림 한 장에서 잰 것: w·h = 잰 그림의 원본 크기 — 화면 그림의 크기와 다르면 다른 그림이라 쓰지 않는다 (C.981), box = 보이는 상자, foot = 발 중심 x */
export interface ArtMeasure { w: number; h: number; box: ArtBox | null; foot: number | null }

/** 저장해 두는 모양 (localStorage, C.981): 주소별 [표지, 원본 폭, 높이, 상자 x, y, w, h, 발 중심(없으면 null)] */
export type ArtBoxRow = [string, number, number, number, number, number, number, number | null];
/** 기억하는 값 + 저장 표지 */
export type MarkedMeasure = ArtMeasure & { mark: string };
export type ArtBoxStore = Record<string, ArtBoxRow>;

/** 저장된 글을 읽는다: 표지가 지금 빌드의 것이 아니거나(isNow) 모양이 틀리거나 상자가 그림 밖이면 버린다 */
export function parseArtBoxStore(raw: string | null, isNow: (key: string, mark: string) => boolean): Map<string, MarkedMeasure> {
  const out = new Map<string, MarkedMeasure>();
  if (!raw) return out;
  try {
    for (const [k, v] of Object.entries(JSON.parse(raw) as Record<string, unknown>)) {
      if (volatileArtUrl(k) || !Array.isArray(v) || v.length !== 8 || typeof v[0] !== 'string' || !isNow(k, v[0])) continue;
      const n = v.slice(1, 7) as number[], foot = v[7] as unknown;
      if (!n.every((x) => typeof x === 'number' && Number.isFinite(x))) continue;
      const [w, h, bx, by, bw, bh] = n as [number, number, number, number, number, number];
      if (bx < 0 || by < 0 || !(bw > 0) || !(bh > 0) || bx + bw > w || by + bh > h) continue;
      out.set(k, { mark: v[0], w, h, box: { x: bx, y: by, w: bw, h: bh }, foot: typeof foot === 'number' && Number.isFinite(foot) ? foot : null });
    }
  } catch { /* 깨진 글 = 빈 것 */ }
  return out;
}

/** 내용 확인 결과: true = 이 빌드의 그림, false = 다른(옛) 그림, null = 확인할 수 없음(표지 없는 그림·암호 기능 없는 환경) */
export async function checkArtBytes(buf: ArrayBuffer, sha1: string | null): Promise<boolean | null> {
  const sub = globalThis.crypto?.subtle;
  if (!sha1 || !sub) return null;
  try {
    const d = new Uint8Array(await sub.digest('SHA-1', buf));
    return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('').startsWith(sha1);
  } catch { return null; }
}

/** 저장하지 않는 주소 (C.887): data:·blob: = 그때그때 만든 그림(조각 모델은 0.15~0.4초마다 새 주소, data: 는 한 개 10KB 넘음) — 저장소가 차서 다른 값까지 못 남기던 것 */
export function volatileArtUrl(src: string): boolean {
  return /^(data|blob):/i.test(src);
}

/** 캐시 열쇠: 주소에서 출처(origin)·쿼리를 뗀 경로 — 같은 그림이면 어디서 불러도 같다 */
export function artBoxKey(src: string): string {
  const noQuery = src.split(/[?#]/)[0]!;
  const m = noQuery.match(/^[a-z][a-z0-9+.-]*:\/\/[^/]+(\/.*)$/i);
  return m ? m[1]! : noQuery;
}
