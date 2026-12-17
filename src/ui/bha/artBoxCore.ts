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

/** 저장해 두는 모양 (localStorage): build = 빌드 표지(배포가 바뀌면 통째로 버림 — 같은 이름의 그림이 바뀌었을 수 있다), o = 주소별 상자 [x,y,w,h], f = 주소별 발 중심(없으면 null) */
export interface ArtBoxStore { build: string; o: Record<string, [number, number, number, number]>; f: Record<string, number | null> }

/** 저장된 글을 읽는다: 빌드 표지가 다르거나 모양이 틀리면 빈 것 */
export function parseArtBoxStore(raw: string | null, build: string): ArtBoxStore {
  const empty: ArtBoxStore = { build, o: {}, f: {} };
  if (!raw) return empty;
  try {
    const v = JSON.parse(raw) as Partial<ArtBoxStore>;
    if (v.build !== build || typeof v.o !== 'object' || v.o === null || typeof v.f !== 'object' || v.f === null) return empty;
    const o: ArtBoxStore['o'] = {};
    for (const [k, b] of Object.entries(v.o)) if (!volatileArtUrl(k) && Array.isArray(b) && b.length === 4 && b.every((n) => Number.isFinite(n)) && b[2] > 0 && b[3] > 0) o[k] = b as [number, number, number, number];
    const f: ArtBoxStore['f'] = {};
    for (const [k, n] of Object.entries(v.f)) if (!volatileArtUrl(k) && (n === null || Number.isFinite(n))) f[k] = n;
    return { build, o, f };
  } catch {
    return empty;
  }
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
