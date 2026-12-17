// 그림 배치 (GDD 17절 그림 바꾸기 도구, C.828 — 사용자 2026-12-10 "배율이랑 각도, 위치 조절하는 기능은 당연히 넣었지?"):
// 그림 파일은 그대로 두고 배치값(src/data/art/artPlace.json)으로 배율·각도·위치를 바꾼다. 그 그림이 나오는 모든 칸에 같은 값.
// 배율 = 자동 맞춤(pixelFit 정수 배율)에 곱하는 값 · 위치 = 칸 크기 비율 → 칸 크기가 달라도 같아 보인다. 넘치는 부분은 칸이 자른다(overflow hidden)
import raw from '../../data/art/artPlace.json';

export interface ArtPlace {
  scale: number;
  rot: number;
  x: number;
  y: number;
  /** 정수 배율로 맞춤 (기본 true — 도트가 흐려지지 않게) */
  snap?: boolean;
}
export const PLACE_DEFAULT: ArtPlace = { scale: 1, rot: 0, x: 0, y: 0, snap: true };

const TABLE = (raw as { place: Record<string, ArtPlace> }).place;

/** 그림 주소 → 파일 이름(확장자·쿼리 뺌). 예 './art/item-heal-patch.png?v=1' → 'item-heal-patch' */
export function artStemOfSrc(src: string): string | null {
  const m = /\/art\/([^?#]+?)\.(png|webp)(?:[?#]|$)/i.exec(src);
  return m ? m[1]! : null;
}

/** 배치값 (없으면 null) */
export function placeOf(stem: string | null, table: Readonly<Record<string, ArtPlace>> = TABLE): ArtPlace | null {
  return stem ? table[stem] ?? null : null;
}

/** 기본값과 같은 배치인가 (저장할 필요 없음) */
export function isDefaultPlace(p: ArtPlace): boolean {
  return p.scale === 1 && p.rot === 0 && p.x === 0 && p.y === 0 && p.snap !== false;
}

/** 그림 요소에 배치값을 단다 — 주소에서 찾거나(given 없음) 주어진 값(도구 미리보기). 맞춤 함수(pixelFit·fitArt)가 읽는다 */
export function tagPlace<T extends Element>(img: T, given?: ArtPlace | null): T {
  const src = img.getAttribute('src') ?? img.getAttribute('href') ?? '';
  const p = given === undefined ? placeOf(artStemOfSrc(src)) : given;
  const e = img as unknown as HTMLElement;
  if (!p) {
    delete e.dataset?.place;
    return img;
  }
  e.dataset.place = JSON.stringify(p);
  // 맞춤 함수를 안 거치는 작은 칸(방 줄 등)은 CSS 변수로 (bha-v2-shared.css [data-place])
  e.style?.setProperty('--bha-place-scale', String(p.scale));
  e.style?.setProperty('--bha-place-rot', `${p.rot}deg`);
  e.style?.setProperty('--bha-place-x', String(p.x));
  e.style?.setProperty('--bha-place-y', String(p.y));
  return img;
}

/** 요소에 단 배치값 */
export function readPlace(img: Element): ArtPlace | null {
  const s = (img as HTMLElement).dataset?.place;
  if (!s) return null;
  try { return { ...PLACE_DEFAULT, ...(JSON.parse(s) as Partial<ArtPlace>) }; } catch { return null; }
}

export interface PlacedBox { z: number; w: number; h: number; left: number; top: number; originX: number; originY: number; rot: number }

/** 배치 셈 (순수): 칸 bw×bh · 보이는 상자 o · 원본 nw×nh · 자동 배율 auto · 배치 p → 그림 크기·자리·회전 중심.
 *  z = auto × scale (snap 이면 1 이상일 때 정수로 반올림). 자리 = 자동 맞춤 자리(anchor — pixelFit 은 아래 맞춤, fitArt 는 가운데) + (x·bw, y·bh).
 *  그래서 기본값(1·0·0·0)은 자동 맞춤과 똑같다 */
export function placedBox(bw: number, bh: number, o: { x: number; y: number; w: number; h: number }, nw: number, nh: number, auto: number, p: ArtPlace, anchor: 'bottom' | 'center' = 'center'): PlacedBox {
  let z = auto * p.scale;
  if (p.snap !== false && z >= 1) z = Math.max(1, Math.round(z));
  const cx = (o.x + o.w / 2) * z;
  const cy = (o.y + o.h / 2) * z;
  return {
    z, w: Math.round(nw * z), h: Math.round(nh * z),
    left: Math.round(bw / 2 + p.x * bw - cx),
    top: Math.round((anchor === 'bottom' ? bh - o.h * z / 2 : bh / 2) + p.y * bh - cy),
    originX: Math.round(cx), originY: Math.round(cy), rot: p.rot,
  };
}

/** 셈 결과를 그림 요소에 */
export function applyPlaced(img: HTMLElement, b: PlacedBox): void {
  img.style.width = `${b.w}px`;
  img.style.height = `${b.h}px`;
  img.style.left = `${b.left}px`;
  img.style.top = `${b.top}px`;
  img.style.transformOrigin = `${b.originX}px ${b.originY}px`;
  img.style.transform = b.rot ? `rotate(${b.rot}deg)` : '';
  img.classList.add('is-placed');
}

/** SVG 아이콘 그림(<image>, 칸 = viewBox S×S)에 배치: 가운데 기준 옮김·회전·배율 */
export function svgPlaceTransform(size: number, p: ArtPlace): string {
  const c = size / 2;
  return `translate(${p.x * size} ${p.y * size}) rotate(${p.rot} ${c} ${c}) translate(${c} ${c}) scale(${p.scale}) translate(${-c} ${-c})`;
}
