// 그림 바꾸기 도구 — 배치 편집 (C.828, GDD 17절 — 사용자 2026-12-10 "배율이랑 각도, 위치 조절하는 기능은 당연히 넣었지?")
// 배율·각도·위치(x·y)를 슬라이더·숫자 칸·끌기·휠·핀치로 바꾸고, 게임과 같은 맞춤 코드(pixelFit / fitArt + artPlace.ts)로 여러 칸을 동시에 보여 준다.
import { button, el } from '../ui/bha/dom';
import { fitArt, iconArt, pixelFit } from '../ui/bha/itemUi';
import { blockTileEl, blockTilePic } from '../ui/bha/blockTile';
import { isDefaultPlace, PLACE_DEFAULT, tagPlace, type ArtPlace } from '../ui/bha/artPlace';
import { FACTIONS } from '../data/factions';
import type { StudioItem } from './catalog';

/** 미리보기 칸 = 게임 844×390 에서 잰 크기 (C.828 측정 — 가방 소모품 카드 그림 칸 · 상세 창 큰 그림 칸). 작은 칸은 장비·보상 칸 크기 provisional */
export const PREVIEW_BOXES = [
  { key: 'card', w: 132, h: 96, label: '가방 목록 카드' },
  { key: 'big', w: 208, h: 216, label: '상세 창 큰 그림' },
  { key: 'slot', w: 56, h: 56, label: '장비·보상 작은 칸' },
] as const;

export const PLACE_RANGES = {
  scale: { min: 0.25, max: 4, step: 0.05, label: '배율' },
  rot: { min: -180, max: 180, step: 1, label: '각도(°)' },
  x: { min: -0.5, max: 0.5, step: 0.01, label: '가로 위치' },
  y: { min: -0.5, max: 0.5, step: 0.01, label: '세로 위치' },
} as const;
type Field = keyof typeof PLACE_RANGES;

/** 블록 안 그림: 블록 상세 · 전투 블록 바 · 장착 칸 크기 */
const TILE_BOXES = [
  { key: 'lg', w: 124, h: 124, label: '블록 상세' },
  { key: 'md', w: 62, h: 62, label: '전투 블록 바' },
  { key: 'sm', w: 31, h: 31, label: '장착 칸' },
] as const;

const h = (tag: string, cls?: string, text?: string) => el(tag as 'div', cls, text);
const clamp = (f: Field, v: number) => Math.min(PLACE_RANGES[f].max, Math.max(PLACE_RANGES[f].min, v));
/** 각도는 -180~180 으로 접는다 */
export const normRot = (r: number) => ((((Math.round(r) + 180) % 360) + 360) % 360) - 180;

interface Cell { box: HTMLElement; refit: (p: ArtPlace | null) => void }

/** 칸 하나: 게임과 같은 맞춤 — 장비(아이콘 항목) = fitArt, 그 밖 = pixelFit 그림 */
function cell(it: StudioItem, src: string | null, w: number, hgt: number, place: ArtPlace | null): Cell {
  const box = h('span', 'bha-studio-fit');
  box.style.width = `${w}px`;
  box.style.height = `${hgt}px`;
  if (!src) {
    box.append(iconArt(it.fallbackIcon));
    return { box, refit: () => undefined };
  }
  if (it.tile) {
    const t = blockTileEl(it.tile, null, w >= 124 ? 'lg' : w >= 62 ? 'md' : 'sm');
    let pic = blockTilePic(src, place);
    t.prepend(pic);
    box.append(t);
    return { box, refit: (p) => { const next = blockTilePic(src, p); pic.replaceWith(next); pic = next; } };
  }
  if (it.iconId) {
    const a = fitArt(src) as HTMLElement & { bhaRefit?: () => void };
    a.classList.add('bha-itemart--gear');
    const img = a.querySelector('img')!;
    tagPlace(img, place);
    box.append(a);
    return { box, refit: (p) => { tagPlace(img, p); img.classList.remove('is-placed'); img.style.transform = ''; a.bhaRefit?.(); } };
  }
  const img = el('img', 'bha-itemart bha-itemart--img bha-itemart--item') as HTMLImageElement;
  img.src = src;
  img.alt = '';
  img.draggable = false;
  tagPlace(img, place);
  box.append(img);
  pixelFit(box);
  return { box, refit: (p) => { tagPlace(img, p); img.classList.remove('is-placed'); img.style.transform = ''; pixelFit(box); } };
}

/** 배치 편집기: 위 = 조절 칸, 아래 = 종족 테마 × 칸 크기 × (지금 | 바꾼 뒤) 미리보기. 바꾼 뒤 칸은 끌기·휠·핀치 */
export function placeEditor(o: { item: StudioItem; nowSrc: string | null; nowPlace: ArtPlace | null; newSrc: string | null; start: ArtPlace; onChange: (p: ArtPlace) => void }): HTMLElement {
  const root = h('div', 'bha-studio-place');
  root.dataset.placeEditor = '';
  let p: ArtPlace = { ...PLACE_DEFAULT, ...o.start };
  const after: Cell[] = [];
  const inputs: Partial<Record<Field, [HTMLInputElement, HTMLInputElement]>> = {};
  let snapBox: HTMLInputElement;
  const shown = () => (isDefaultPlace(p) ? null : p); // 기본값 = 게임 자동 맞춤 그대로
  const sync = (from?: Field) => {
    for (const f of Object.keys(PLACE_RANGES) as Field[]) {
      const [r, n] = inputs[f]!;
      if (from !== f || document.activeElement !== n) n.value = String(Math.round(p[f] * 100) / 100);
      r.value = String(p[f]);
    }
    snapBox.checked = p.snap !== false;
    for (const c of after) c.refit(shown());
    o.onChange(p);
  };
  const set = (f: Field, v: number) => {
    if (!Number.isFinite(v)) return;
    p = { ...p, [f]: f === 'rot' ? normRot(v) : clamp(f, v) };
    sync(f);
  };
  // ── 조절 칸 ──
  const ctl = h('div', 'bha-studio-ctl');
  for (const f of Object.keys(PLACE_RANGES) as Field[]) {
    const R = PLACE_RANGES[f];
    const row = h('label', 'bha-studio-ctl__row');
    const r = el('input', 'bha-studio-range') as HTMLInputElement;
    r.type = 'range';
    Object.assign(r, { min: String(R.min), max: String(R.max), step: String(R.step) });
    r.dataset.place = f;
    const n = el('input', 'bha-studio-input bha-studio-num') as HTMLInputElement;
    n.type = 'number';
    Object.assign(n, { min: String(R.min), max: String(R.max), step: String(R.step) });
    n.dataset.placeNum = f;
    r.oninput = () => set(f, Number(r.value));
    n.oninput = () => set(f, Number(n.value));
    inputs[f] = [r, n];
    row.append(h('span', 'bha-studio-ctl__label', R.label), r, n);
    ctl.append(row);
  }
  const quick = h('div', 'bha-studio-row');
  for (const d of [0, 90, 180, 270]) {
    const b = button({ label: `${d}°`, size: 'small', onClick: () => set('rot', d) });
    b.dataset.rot = String(d);
    quick.append(b);
  }
  const snapRow = el('label', 'bha-studio-ctl__snap');
  snapBox = el('input') as HTMLInputElement;
  snapBox.type = 'checkbox';
  snapBox.dataset.snap = '';
  snapBox.onchange = () => { p = { ...p, snap: snapBox.checked }; sync(); };
  snapRow.append(snapBox, '정수 배율로 맞춤 (도트가 흐려지지 않게)');
  const reset = button({ label: '초기화 (자동 맞춤)', size: 'small', onClick: () => { p = { ...PLACE_DEFAULT }; sync(); } });
  reset.dataset.placeReset = '';
  quick.append(snapRow, reset);
  ctl.append(quick, h('p', 'bha-faint', '바꾼 뒤 칸을 끌면 위치, 휠·두 손가락으로 배율. 배율 1 = 게임 자동 맞춤. 위치는 칸 크기 비율이라 칸이 달라도 같은 자리.'));
  // ── 미리보기 ──
  const prev = h('div', 'bha-studio-preview');
  prev.dataset.preview = '';
  const themes = [...new Set(FACTIONS.map((f) => f.theme))];
  for (const theme of themes) {
    const col = h('div', 'bha-studio-theme');
    col.dataset.bhaTheme = theme;
    col.append(h('b', 'bha-studio-theme__name', FACTIONS.filter((f) => f.theme === theme).map((f) => f.name).join('·')));
    for (const B of o.item.tile ? TILE_BOXES : PREVIEW_BOXES) {
      const row = h('div', 'bha-studio-prow');
      row.dataset.box = B.key;
      const now = h('figure', 'bha-studio-pcell');
      now.append(cell(o.item, o.nowSrc, B.w, B.h, o.nowPlace).box, h('figcaption', 'bha-faint', '지금'));
      const c = cell(o.item, o.newSrc ?? o.nowSrc, B.w, B.h, shown());
      c.box.classList.add('is-edit');
      c.box.dataset.drag = B.key;
      bindGestures(c.box, B.w, B.h, () => p, (np) => { p = np; sync(); });
      after.push(c);
      const next = h('figure', 'bha-studio-pcell');
      next.append(c.box, h('figcaption', 'bha-faint', o.newSrc ? '새 그림' : '바꾼 뒤'));
      row.append(now, next);
      col.append(h('small', 'bha-faint bha-studio-prow__label', `${B.label} ${B.w}×${B.h}`), row);
    }
    prev.append(col);
  }
  root.append(ctl, prev);
  sync();
  return root;
}

/** 끌기(위치) · 휠·핀치(배율) */
function bindGestures(box: HTMLElement, w: number, hgt: number, get: () => ArtPlace, put: (p: ArtPlace) => void): void {
  const pts = new Map<number, { x: number; y: number }>();
  let pinch0 = 0, scale0 = 1;
  box.style.touchAction = 'none';
  box.onpointerdown = (e) => {
    box.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a!.x - b!.x, a!.y - b!.y); scale0 = get().scale; }
  };
  box.onpointermove = (e) => {
    const last = pts.get(e.pointerId);
    if (!last) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = get();
    if (pts.size >= 2 && pinch0 > 0) {
      const [a, b] = [...pts.values()];
      put({ ...p, scale: clamp('scale', scale0 * (Math.hypot(a!.x - b!.x, a!.y - b!.y) / pinch0)) });
      return;
    }
    put({ ...p, x: clamp('x', p.x + (e.clientX - last.x) / w), y: clamp('y', p.y + (e.clientY - last.y) / hgt) });
  };
  const up = (e: PointerEvent) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
  box.onpointerup = up;
  box.onpointercancel = up;
  box.onwheel = (e) => {
    e.preventDefault();
    const p = get();
    put({ ...p, scale: clamp('scale', Math.round(p.scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1) * 100) / 100) });
  };
}
