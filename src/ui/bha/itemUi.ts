// 상점·보관함 공용 카드 UI (GDD 86장, C.141 → 183장 리디자인 v2 C.288): 카테고리 탭(v2 .bha-tabs) · 카드 격자 4열(그림·이름·한 줄·가격) ·
// 상세 창(v2 창 틀: 머리 48 = 그림·이름·× / 본문 고정 높이 스크롤 + '▼ 더 있음' / 아래 고정 [닫기][행동] — 173장 2 버튼 자리 고정).
// 판정·구매·사용은 src/shop.ts·src/inventory.ts, 이 파일은 그리기만 한다. 종족 무관 — 이름·설명은 호출하는 화면이 데이터에서 넘긴다.
import { elementLocalRect } from './viewport';
import { applyPlaced, placedBox, readPlace, tagPlace } from './artPlace';
import { button, el, emptyState, icon } from './dom';
import { trapModalFocus } from './modalFocus';
import { getOverlayHost, registerLayer } from './overlayHost';
import { shownName } from '../displayName';

export interface TabSpec {
  id: string;
  label: string;
  /** 탭 옆 작은 수 (보유 수 등). 글자면 그대로 ('판매 9'·'보유 56', GDD 100장 #65) */
  count?: number | string;
  /** 글자 앞 아이콘 (i-* 이름, 리디자인 v2 상점 탭) */
  icon?: string;
}

/** 카테고리 탭 줄 (보관함·상점 공용): 눌린 탭은 aria-selected */
export function categoryTabs(tabs: TabSpec[], current: string, onPick: (id: string) => void, label = '카테고리', sub = false): HTMLElement {
  const root = el('div', sub ? 'bha-tabs bha-itemtabs bha-itemtabs--sub' : 'bha-tabs bha-itemtabs');
  root.setAttribute('role', 'tablist');
  root.setAttribute('aria-label', label);
  for (const t of tabs) {
    const b = el('button', `bha-tab bha-itemtab${t.id === current ? ' is-on' : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(t.id === current));
    b.dataset.tab = t.id;
    if (t.icon) b.append(icon(t.icon));
    b.append(el('span', 'bha-itemtab__label', t.label));
    if (t.count !== undefined) b.append(el('small', 'bha-tab-n bha-itemtab__count', String(t.count)));
    b.onclick = () => onPick(t.id);
    root.append(b);
  }
  return root;
}

export interface ItemCardSpec {
  id: string;
  name: string;
  /** 효과·설명 한 줄 (카드에는 두 줄까지) */
  detail?: string;
  /** 큰 그림 자리 (아이콘·색 견본·스킨 썸네일) */
  art: Node;
  /** 오른쪽 위 작은 표시 (보유 수 ×3 · 착용 중 · 잠김) */
  badge?: string;
  /** 아래 줄: 가격 등 (글자) */
  foot?: string;
  /** 아래 줄이 가격이면 화폐 아이콘 (i-* 이름) + 숫자만 보인다 — 글자 전체는 aria-label·title (리디자인 v2 .bha-card-price) */
  price?: { icon: string; value: number; was?: number }; // was = 깎기 전 값 (줄 긋기, 우라하라 첫 방문 반값 — GDD 5-5 v6.333)
  /** 카드 상태 */
  state?: 'worn' | 'locked' | 'owned';
  /** 등급 (장비, GDD 91장 3번): 테두리 색 = 등급 색 (normal · rare · epic · legendary) */
  grade?: string;
  onClick: () => void;
}

/** 카드 한 장 (카드 전체가 버튼, 리디자인 v2 .bha-card): 오른쪽 위 작은 수(보유·착용) · 그림 · 이름 · 한 줄 · 아래 줄(가격·동작) */
export function itemCard(s: ItemCardSpec): HTMLElement {
  s = { ...s, name: shownName(s.name) }; // 이름 표시 함수 하나 (GDD 100장: 밑줄 → 공백, '(가칭)' 은 테스트 모드만)
  const card = el('button', `bha-card bha-itemcard${s.state ? ` is-${s.state}` : ''}${s.grade ? ` is-grade-${s.grade}` : ''}`);
  card.type = 'button';
  card.dataset.item = s.id;
  card.setAttribute('aria-label', `${s.name}${s.badge ? ` ${s.badge}` : ''}${s.foot ? ` ${s.foot}` : ''}`);
  const art = el('span', 'bha-itemcard__art');
  art.append(s.art);
  card.append(art, el('b', 'bha-card-name bha-itemcard__name', s.name));
  if (s.detail) card.append(el('small', 'bha-card-line bha-itemcard__detail', s.detail));
  if (s.badge) card.append(el('span', 'bha-count bha-itemcard__badge', s.badge));
  if (s.price) {
    const p = el('span', 'bha-card-price bha-itemcard__foot bha-itemcard__price');
    p.append(icon(s.price.icon));
    if (s.price.was !== undefined && s.price.was > s.price.value) p.append(el('s', 'bha-num bha-itemcard__was', String(s.price.was)));
    p.append(el('span', 'bha-num', String(s.price.value)));
    if (s.foot) p.title = s.foot;
    card.append(p);
  } else if (s.foot) card.append(el('span', 'bha-itemcard__foot', s.foot));
  card.onclick = s.onClick;
  return card;
}

/** 그림의 보이는 부분(투명 아닌 픽셀) 테두리 — 그림 파일은 큰 투명 여백이 있어서(608×608 등) 그대로 맞추면 작게 보인다. 주소별로 한 번만 센다 */
const opaqueCache = new Map<string, { x: number; y: number; w: number; h: number } | null>();
function opaqueBox(img: HTMLImageElement): { x: number; y: number; w: number; h: number } | null {
  const key = img.currentSrc || img.src;
  if (opaqueCache.has(key)) return opaqueCache.get(key)!;
  let box: { x: number; y: number; w: number; h: number } | null = null;
  try {
    const nw = img.naturalWidth, nh = img.naturalHeight;
    const cv = document.createElement('canvas');
    cv.width = nw; cv.height = nh;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    if (cx) {
      cx.drawImage(img, 0, 0);
      const d = cx.getImageData(0, 0, nw, nh).data;
      let x0 = nw, y0 = nh, x1 = -1, y1 = -1;
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
        if (d[(y * nw + x) * 4 + 3]! > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      }
      if (x1 >= x0) box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    }
  } catch { box = null; }
  opaqueCache.set(key, box);
  return box;
}

/** 발 중심 x (C.795 GDD 9-3 — 사용자 2026-12-10 "이거 칼 포함된 전체 말고 캐릭터 발 사이를 중앙으로 해서 다시 배치해"): 그림에서 구한다(외형마다 다름, 종족 분기 없음).
 *  몸 기둥 = 세로로 보이는 칸이 가장 긴 기둥의 30% 이상인 열(대각선 칼·이펙트처럼 얇게 뻗은 부분은 빠짐) · 그 열들 중 보이는 부분 맨 아래 12% 줄의 점 평균 x.
 *  몸 기둥을 못 찾으면 null(→ 보이는 상자 가운데). 그림 원래 칸 단위, 주소별 캐시 */
const footCache = new Map<string, number | null>();
export function footCenterX(img: HTMLImageElement): number | null {
  const key = img.currentSrc || img.src;
  if (footCache.has(key)) return footCache.get(key)!;
  let fx: number | null = null;
  try {
    const nw = img.naturalWidth, nh = img.naturalHeight;
    const cv = document.createElement('canvas');
    cv.width = nw; cv.height = nh;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    if (cx) {
      cx.drawImage(img, 0, 0);
      fx = footCenterOf(cx.getImageData(0, 0, nw, nh).data, nw, nh);
    }
  } catch { fx = null; }
  footCache.set(key, fx);
  return fx;
}
/** footCenterX 의 셈 (순수 — 테스트용): rgba 배열 · 폭 · 높이 */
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

/** 64칸 아이템 그림으로 보는 한 변 (GDD 9-1 v6.574) — 이보다 작은 그림(옛 34×32)은 정수 배율 그대로 */
export const ITEM_ART_HI = 64;

/** 그림 칸 테두리 두께 (C.869): 도트 1칸(--bha-px, 픽셀 스킨 2px) — 없으면 1px. 아래 맞춤 그림은 이만큼 위로 띄워 테두리를 안 덮는다 */
function artInset(box: HTMLElement): number {
  const v = parseFloat(getComputedStyle(box).getPropertyValue('--bha-px'));
  return v > 0 ? v : 1;
}

/** 픽셀 그림을 칸 안에 크게 (C.677 스킨 카드·장비 탭 캐릭터): 투명 여백을 빼고 보이는 부분이 칸을 채우게 — 칸보다 작으면 1·2·3…배 중 들어가는 가장 큰 정수 배율,
 *  더 작게 줄여야 하면 비율 그대로. 보이는 부분은 안 잘리고 칸 가운데(아래 맞춤). 칸 = 그림의 부모(position relative · overflow hidden) */
export function pixelFit(root: HTMLElement): void {
  const fit = (img: HTMLImageElement) => {
    const box = img.parentElement;
    if (!box || !img.naturalWidth || !img.naturalHeight) return;
    // 칸 테두리(안쪽 고리 = 도트 1칸) 안에서만 (C.869 — 사용자 2026-12-14 "픽셀 그림들 지금 칸에서 아랫부분 조금씩 다 튀어나오는데": 아래 맞춤이라 그림 맨 아래 줄이 칸 테두리 위에 그려졌다)
    // 배율은 칸 전체로 정하고(그림이 작아지지 않게), 칸 높이에 테두리만큼 남으면 그만큼 위로 띄운다
    const bw = box.clientWidth, full = box.clientHeight;
    const o = opaqueBox(img) ?? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
    const k = Math.min(bw / o.w, full / o.h);
    if (!(k > 0)) return;
    // 64칸 아이템 그림 (GDD 9-1 v6.574 — 장비 외 아이템 = 64×64, 긴 쪽 64칸): 옛 34×32 의 두 배 해상도라 정수 배율이면 옛 그림의 반 크기로 작아진다 →
    // 0.5 단위 배율(2배 화면에서 기기 픽셀 정수)로 옛 그림과 비슷한 크기. 옛 34×32 그림·그 밖 그림은 지금처럼 정수 배율
    const hi = img.matches('.bha-itemart--food, .bha-itemart--item') && Math.max(img.naturalWidth, img.naturalHeight) >= ITEM_ART_HI;
    const z = k >= 1 ? (hi ? Math.max(1, Math.floor(k * 2) / 2) : Math.floor(k)) : k;
    const bh = full - Math.max(0, Math.min(artInset(box), full - o.h * z));
    img.classList.add('is-pixelfit');
    // 그림 배치값(artPlace.json — 배율·각도·위치, C.828)이 있으면 그대로: 자동 배율 × 배율, 칸 가운데 + 칸 비율 위치
    const pl = readPlace(img);
    if (pl) { applyPlaced(img, placedBox(bw, bh, o, img.naturalWidth, img.naturalHeight, z, pl, 'bottom')); return; }
    img.style.width = `${Math.round(img.naturalWidth * z)}px`;
    img.style.height = `${Math.round(img.naturalHeight * z)}px`;
    // 장비 탭 가운데 캐릭터 = 발 중심이 칸 가운데 (C.795 — 칼·이펙트가 뻗은 쪽은 넘치는 대로, 양옆 칸 아래로 깔림). 그 밖 = 보이는 상자 가운데
    // C.875 (사용자 2026-12-15 "스킨창도 뱀형같은거 중간 안맞음"): 가방 스킨 탭 캐릭터 카드 = 발 중심·아래 맞춤 대신 보이는 부분(투명 여백 뺀 상자)의 가로·세로 가운데
    if (img.closest('.bha-skinpick')) {
      // 줄여 넣는 그림(배율 1 미만)은 반올림으로 가장자리가 칸에 반 칸 걸리지 않게 1px 안쪽으로
      const zs = z < 1 ? Math.min(z, (bw - 1) / o.w, (full - 1) / o.h) : z;
      if (zs !== z) { img.style.width = `${Math.round(img.naturalWidth * zs)}px`; img.style.height = `${Math.round(img.naturalHeight * zs)}px`; }
      img.style.left = `${Math.round((bw - o.w * zs) / 2 - o.x * zs)}px`;
      img.style.top = `${Math.round((full - o.h * zs) / 2 - o.y * zs)}px`;
      return;
    }
    const fx = img.classList.contains('bha-eqfigure__img') ? footCenterX(img) : null;
    img.style.left = `${Math.round(fx !== null ? bw / 2 - fx * z : (bw - o.w * z) / 2 - o.x * z)}px`;
    img.style.top = `${Math.round(bh - o.h * z - o.y * z)}px`;
  };
  requestAnimationFrame(() => {
    for (const img of root.querySelectorAll<HTMLImageElement>('img.bha-itemart--img, img.bha-eqfigure__img')) {
      if (img.closest('.bha-itemart--fit')) continue; // fitArt 가 스스로 맞춘다 (C.739)
      if (img.complete) fit(img);
      else img.addEventListener('load', () => fit(img), { once: true });
    }
  });
}

/** 그림이 칸에서 차지할 몫 (C.739 펫 표시, GDD 9-4): 보이는 부분이 칸의 약 80% */
export const FIT_ART_FILL = 0.8;
/** 정수 배율이 칸을 이만큼도 못 채우면 정수 대신 FIT_ART_FILL 비율 (C.739) */
export const FIT_ART_MIN = 0.6; // C.750: C.749 의 0.75 → 0.6 으로 되돌림 (그림 자리 높이도 C.740/742 로)

/**
 * 칸에 맞춰 크기를 스스로 정하는 픽셀 그림 (C.739, 사용자 2026-12-09 "펫 하나도 안보이잖아. 여기선 잘 보이게 크기를 알아서 조절해야지").
 * 그림의 보이는 부분(투명 여백 뺀 상자 — opaqueBox, 주소별 한 번 계산·캐시)이 칸(이 요소 = 부모 크기 100%)의 fill 만큼 차도록
 * 정수 배율(1·2·3…, 칸에 다 들어가는 안에서 fill 에 가장 가까운 것)로 — 정수로는 60% 미만이거나 칸보다 크면 비율 그대로 fill 만큼. 전신이 다 보이고(안 잘림) 칸 가운데.
 * 칸 크기가 바뀌면(화면 회전·창 열림) 다시 맞춘다
 */
export function fitArt(src: string, fill = FIT_ART_FILL, opaque?: { x: number; y: number; w: number; h: number }): HTMLElement {
  const box = el('span', 'bha-itemart bha-itemart--fit');
  box.dataset.fill = String(fill);
  // 보이는 부분 상자를 미리 알면(움직이는 펫 그림 — 모든 장 합집합, C.793) 그것으로 가운데 맞춤. 없으면 지금 장을 읽어 잰다
  if (opaque) box.dataset.box = `${opaque.x},${opaque.y},${opaque.w},${opaque.h}`;
  const img = el('img', 'bha-itemart--img') as HTMLImageElement;
  img.src = src;
  img.alt = '';
  img.draggable = false;
  tagPlace(img); // 그림 배치값 (C.828)
  box.append(img);
  bindFitArt(box);
  return box;
}

/** fitArt 칸에 맞춤을 건다 — cloneNode 로 복사한 칸(상세 창 머리 아이콘)은 리스너가 안 따라오니 root 안 칸마다 다시 건다 */
export function bindFitArt(root: HTMLElement): void {
  const boxes = root.classList.contains('bha-itemart--fit') ? [root] : [...root.querySelectorAll<HTMLElement>('.bha-itemart--fit')];
  for (const box of boxes) {
    const img = box.querySelector<HTMLImageElement>('img');
    if (!img) continue;
    const fill = Number(box.dataset.fill) || FIT_ART_FILL;
    const fit = () => {
      const bw = box.clientWidth, bh = box.clientHeight;
      if (!img.naturalWidth || !img.naturalHeight || !(bw > 0) || !(bh > 0)) return;
      const given = box.dataset.box?.split(',').map(Number);
      const o = given?.length === 4 ? { x: given[0]!, y: given[1]!, w: given[2]!, h: given[3]! } : opaqueBox(img) ?? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
      const k = Math.min(bw / o.w, bh / o.h); // 칸에 꽉 차는 배율
      const n = Math.max(1, Math.min(Math.floor(k), Math.round(k * fill))); // 정수 배율
      const z = k >= 1 && n / k >= FIT_ART_MIN ? n : k * fill; // 정수로는 칸의 60%도 못 채우면 비율 그대로 80%
      img.classList.add('is-pixelfit');
      const pl = readPlace(img); // 그림 배치값 (C.828)
      if (pl) { const b = placedBox(bw, bh, o, img.naturalWidth, img.naturalHeight, z, pl); img.classList.toggle('is-shrunk', b.z < 1); applyPlaced(img, b); return; }
      img.classList.toggle('is-shrunk', z < 1); // 1배보다 줄일 때는 부드럽게 (픽셀 그대로면 점이 빠져 깨져 보임 — C.746 지옥나비)
      img.style.width = `${Math.round(img.naturalWidth * z)}px`;
      img.style.height = `${Math.round(img.naturalHeight * z)}px`;
      img.style.left = `${Math.round((bw - o.w * z) / 2 - o.x * z)}px`;
      img.style.top = `${Math.round((bh - o.h * z) / 2 - o.y * z)}px`;
    };
    img.addEventListener('load', fit);
    (box as HTMLElement & { bhaRefit?: () => void }).bhaRefit = fit; // 배치값을 바꾼 뒤 다시 맞춤 (그림 바꾸기 도구 미리보기, C.828)
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(fit).observe(box);
    else if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(fit);
  }
}

/** 카드 격자: 4열, 세로로 스크롤 (2줄이 한 번에 보이는 높이) + 넘치면 바닥 '▼ 더 있음' (PROMPT 5절 2) */
export function itemGrid(cards: HTMLElement[], empty: string, emptyIcon = 'i-shelf'): HTMLElement {
  const grid = el('div', 'bha-itemgrid');
  if (cards.length === 0) {
    // 빈 상태 (GDD 100장 #60·#87): 공용 빈 상태 컴포넌트(C.170 emptyState) — 가운데 아이콘 + 한 줄
    const e = emptyState(empty, { icon: emptyIcon });
    e.classList.add('bha-itemgrid__empty');
    grid.append(e);
  }
  else grid.append(...cards);
  // 넘치면 바닥 '▼ 더 있음' — 화면에 붙은 뒤 부모 칸 아래에 띠를 단다
  requestAnimationFrame(() => { if (grid.isConnected && grid.parentElement) moreHint(grid, grid.parentElement); });
  pixelFit(grid); // C.814: 카드 그림 = 칸에 들어가는 가장 큰 정수 배율 (사용자 "그림 들어가고 블록형태인건 사진 다 크게 보이게 해")
  return grid;
}

/** 스크롤 칸 바닥의 '▼ 더 있음' 띠 (PROMPT 5절 2): 넘칠 때만 보이고 끝까지 내리면 숨는다. box = 스크롤하는 칸, host = 띠를 붙일 칸(position: relative) */
export function moreHint(box: HTMLElement, host: HTMLElement = box.parentElement ?? box, axis: 'x' | 'y' = 'y'): () => void {
  const more = el('span', 'bha-more bha-itemmore');
  more.setAttribute('aria-hidden', 'true');
  // 가로 목록 (C.720 — 우라하라 [사기] 7칸): 같은 띠에 '더 있음 ▶', 오른쪽 끝까지 넘기면 숨김
  if (axis === 'x') more.append('더 있음', icon('i-chevron-right'));
  else more.append(icon('i-down'), '더 있음');
  host.append(more);
  const sync = () => {
    more.hidden = axis === 'x' ? box.scrollWidth - box.clientWidth - box.scrollLeft <= 2 : box.scrollHeight - box.clientHeight - box.scrollTop <= 2;
    if (axis === 'y') coverHalfLines(box, more);
  };
  box.addEventListener('scroll', sync, { passive: true });
  requestAnimationFrame(sync);
  return sync;
}

/** 띠 위 끝에 걸쳐 반쯤 보이는 글자 줄이 있으면 띠를 그 줄 위까지 키워 통째로 덮는다 (C.782, 마스터 지시 '스크롤 칸 첫 화면은 줄 경계에서 끝난다').
 *  기기 안 좌표(offset)로 잰다 — 회전한 세로 폰에서도 같다. 띠 기본 높이의 3배까지만 */
export function coverHalfLines(box: HTMLElement, more: HTMLElement): void {
  more.style.height = '';
  if (more.hidden) return;
  const base = more.offsetHeight;
  if (!base) return;
  const band = elementLocalRect(more);
  const bandTop = band.top;
  let top = bandTop;
  for (const t of box.querySelectorAll<HTMLElement>('*')) {
    if (![...t.childNodes].some((c) => c.nodeType === 3 && c.textContent?.trim())) continue;
    const r = elementLocalRect(t);
    if (r.height <= 0 || r.width <= 0 || r.top >= bandTop || r.top + r.height <= bandTop + 1) continue;
    if (r.left >= band.left + band.width || r.left + r.width <= band.left) continue;
    // 여러 줄 글이면 띠에 걸친 줄만: 줄 높이 단위로 내린 그 줄의 위 끝
    const cst = getComputedStyle(t);
    const lh = parseFloat(cst.lineHeight) || parseFloat(cst.fontSize) * 1.3 || r.height;
    const lineTop = r.top + Math.floor((bandTop - r.top) / lh) * lh;
    if (lineTop < top) top = lineTop;
  }
  if (top < bandTop && bandTop - top <= base * 2) more.style.height = `${Math.ceil(base + (bandTop - top))}px`;
}

/** 위쪽 '더 있음' 띠 (C.853 — 상태 창 능력치 표를 내리면 맨 윗줄이 칸 위 끝에 반쯤 잘려 보였다): 스크롤을 내리면 칸 위 끝에 붙어
 *  걸친 줄을 통째로 덮는다(coverHalfLines 의 위쪽판). 맨 위면 숨김. 아래 띠(moreHint)와 같은 모양, 화살표만 위로 */
export function moreHintTop(box: HTMLElement, host: HTMLElement = box.parentElement ?? box): () => void {
  const more = el('span', 'bha-more bha-itemmore bha-more--top');
  more.setAttribute('aria-hidden', 'true');
  more.append(icon('i-down'), '더 있음');
  host.append(more);
  const sync = () => {
    more.hidden = box.scrollTop <= 2;
    coverHalfLinesTop(box, more);
  };
  box.addEventListener('scroll', sync, { passive: true });
  requestAnimationFrame(sync);
  return sync;
}

/** 띠 아래 끝에 걸친 글자 줄이 있으면 띠를 그 줄 아래 끝까지 키운다 (coverHalfLines 의 위쪽판, 띠 기본 높이의 3배까지) */
function coverHalfLinesTop(box: HTMLElement, more: HTMLElement): void {
  more.style.height = '';
  if (more.hidden) return;
  const base = more.offsetHeight;
  if (!base) return;
  const band = elementLocalRect(more);
  const edge = band.top + band.height;
  let bottom = edge;
  for (const t of box.querySelectorAll<HTMLElement>('*')) {
    if (![...t.childNodes].some((c) => c.nodeType === 3 && c.textContent?.trim())) continue;
    const r = elementLocalRect(t);
    if (r.height <= 0 || r.width <= 0 || r.top >= edge - 1 || r.top + r.height <= edge) continue;
    if (r.left >= band.left + band.width || r.left + r.width <= band.left) continue;
    const cst = getComputedStyle(t);
    const lh = parseFloat(cst.lineHeight) || parseFloat(cst.fontSize) * 1.3 || r.height;
    const lineBottom = Math.min(r.top + r.height, r.top + Math.ceil((edge - r.top) / lh) * lh);
    if (lineBottom > bottom) bottom = lineBottom;
  }
  if (bottom > edge && bottom - edge <= base * 2) more.style.height = `${Math.ceil(base + (bottom - edge))}px`;
}

export interface ItemDialogSpec {
  /** 창 제목 ("상품 구매" · "물건") */
  heading: string;
  /** 물건 id (data-item-dialog — 튜토리얼 카드가 이 창의 버튼을 가리킨다, GDD 132장 1) */
  id?: string;
  name: string;
  desc: string;
  /** 왼쪽 큰 그림 */
  art: Node;
  /** 그림 아래 한 줄 ("보유: 6") */
  have?: string;
  /** 그림 위 작은 표시 ("미리보기") */
  tag?: string;
  /** 수량 고르기: max 가 1 이하면 숨긴다. unit = 개당 가격(글자 만들기용) */
  qty?: { max: number; /** +10 버튼 (팔기 1·10·전부, GDD 236장 4) */ ten?: boolean; /** '최대' 버튼 글 (팔기 = '전부') */ maxLabel?: string };
  /** 아래 큰 버튼들. label 은 수량을 받아 만든다 (예 "골드 160") */
  actions: { label: (qty: number) => string; variant?: 'primary' | 'danger' | 'ghost'; disabled?: boolean; note?: string; onClick: (qty: number) => void; key?: string }[];
  /** 막힌 이유 한 줄 */
  lock?: string | null;
  /** 설명 글 대신 본문에 넣을 요소들 (도감 상세, GDD 220장 1) — 같은 고정 높이 스크롤 칸 + '▼ 더 있음' */
  content?: Node[];
  /** 꼬리표 없이도 본문 왼쪽에 큰 그림 (도감 상세). 안 주면 그림이 이미지(도트 그림·맞춤 그림)이고 모양 변형(cls)이 없을 때 켜진다 (C.815) */
  hero?: boolean;
  /** 설명 문구 한두 줄 (흐린 글 — src/data/items/descs.json, C.815) */
  flavor?: string;
  /** 효과 목록 — 줄마다 하나 ('·' 로 잇지 않는다, C.815) */
  effects?: readonly string[];
  /** 창 모양 변형 클래스 (예 'bha-dexmodal') */
  cls?: string;
  /** 아래 줄 [닫기] 글 (일괄 강화 = '취소') */
  closeLabel?: string;
  /** 머리 줄 × 앞에 넣을 요소 (전설 장비 ⓘ 도움말 버튼 — C.697 GDD 9-1) */
  headExtra?: Node;
  /** 창이 닫힐 때(닫기·×·Esc·바깥·행동 버튼 모두) 한 번 (C.820 — 펫 강화 창 [취소] → 펫 창) */
  onClose?: () => void;
  /** 같은 창을 새 값으로 다시 열 때 (C.823 — 사용자 2026-12-10 "공통효과 누르면 창 잠깐 꺼졌다가 다시켜지거든? … 거슬려"): 들어오는 애니메이션(바탕 흐려짐·창 떠오름) 없이 그 자리에 바로.
   *  닫기와 열기가 같은 한 번의 실행 안이라 그 사이 화면이 그려지지 않는다 — 애니메이션만 없애면 깜빡임 0 */
  instant?: boolean;
}

/** 상세 창을 연다 (리디자인 v2 창 틀, PROMPT 6절 S04): 머리 48 = 그림·제목(작은 분류 + 이름)·× / 본문 = 설명(고정 높이 안 스크롤 + '▼ 더 있음')·가진 수·수량·막힌 이유 /
 *  아래 고정 줄 = [닫기] + 행동 버튼(설명 길이가 바뀌어도 자리 그대로, 173장 2). 미리보기(tag)가 있으면 본문 왼쪽에 큰 그림. 돌려주는 함수는 창을 닫는다. Esc·바깥 누름은 닫기 */
export function itemDialog(s: ItemDialogSpec): () => void {
  s = { ...s, name: shownName(s.name) };
  const layer = el('div', 'bha-overlay bha-overlay--in-app bha-itemdialog');
  if (s.instant) layer.classList.add('is-instant');
  if (s.id) layer.dataset.itemDialog = s.id;
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', s.name);
  const modal = el('div', `bha-modal bha-win bha-itemmodal${s.cls ? ` ${s.cls}` : ''}`);
  let closed = false;
  let untrap: () => void = () => {};
  let unregister: () => void = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    unregister();
    layer.remove();
    untrap();
    s.onClose?.();
  };
  // ── 머리: 그림 · 분류/이름 · × ──
  const head = el('div', 'bha-win-head bha-itemmodal__headrow');
  const headArt = el('span', 'bha-itemmodal__icon');
  // 그림이 이미지면 코등이 창처럼 '왼쪽 큰 그림 / 오른쪽 설명' (C.815 — 사용자 2026-12-10 "아이템 같은거 설명도, 이미지 있는 얘뜰은 싹다 코등이처럼 왼쪽에 이미지, 오른쪽 설명 일케 해라")
  const imageArt = s.art instanceof Element && (s.art.matches('img, .bha-itemart--fit, .bha-itemart--fiticon') || !!s.art.querySelector('img, canvas'));
  const hero = Boolean(s.tag) || (s.hero ?? (imageArt && !s.cls)); // 모양 변형(cls) 창은 제 배치를 쓴다(펫·전설 장비·일괄 강화·도감 등 — hero 를 직접 정함)
  const big = hero ? el('div', 'bha-itemmodal__art') : null;
  if (hero) modal.classList.add('bha-itemmodal--hero');
  if (big) {
    if (s.tag) big.append(el('span', 'bha-itemmodal__tag', s.tag));
    big.append(s.art);
    const copy = s.art.cloneNode(true) as HTMLElement;
    headArt.append(copy);
    if (copy instanceof HTMLElement) bindFitArt(copy); // 칸 맞춤 그림은 복사본에도 맞춤을 다시 건다 (C.741)
  } else headArt.append(s.art);
  const titles = el('div', 'bha-itemmodal__titles');
  titles.append(el('small', 'bha-itemmodal__heading', s.heading), el('h3', 'bha-itemmodal__name', s.name));
  const x = button({ label: '닫기', iconOnly: true, icon: 'i-close', variant: 'ghost', onClick: close });
  x.classList.add('bha-itemmodal__close');
  // 큰 그림 창: 머리 줄엔 ✕(와 덧붙임)만 — 분류·이름은 오른쪽 칸 맨 위 (그림 겹쳐 보이지 않게 머리 작은 그림 없음)
  if (hero) head.append(...(s.headExtra ? [s.headExtra] : []), x);
  else head.append(headArt, titles, ...(s.headExtra ? [s.headExtra] : []), x);
  // ── 본문 ──
  const body = el('div', 'bha-win-body bha-itemmodal__body');
  const main = el('div', 'bha-itemmodal__right');
  if (hero) main.append(titles);
  const descBox = el('div', 'bha-itemmodal__descbox');
  const rich = s.content ?? (s.flavor || s.effects?.length ? [
    ...(s.flavor ? [el('p', 'bha-itemmodal__flavor', s.flavor)] : []),
    ...(s.desc ? [el('p', 'bha-itemmodal__text', s.desc)] : []),
    ...(s.effects?.length ? [(() => { const ul = el('ul', 'bha-itemmodal__fx'); ul.append(...s.effects!.map((t) => el('li', '', t))); return ul; })()] : []),
  ] : null);
  const desc = rich ? el('div', 'bha-itemmodal__desc bha-itemmodal__rich') : el('p', 'bha-itemmodal__desc', s.desc);
  if (rich) desc.append(...rich);
  desc.tabIndex = -1;
  descBox.append(desc);
  main.append(descBox);
  if (s.have) main.append(el('b', 'bha-itemmodal__have', s.have));
  let qty = 1;
  const max = Math.max(1, s.qty?.max ?? 1);
  const btns: HTMLButtonElement[] = [];
  const refresh = () => {
    qtyLabel.replaceChildren('수량 ', el('span', 'bha-num bha-num--w2', String(qty)));
    minus.disabled = qty <= 1;
    plus.disabled = qty >= max;
    maxBtn.disabled = qty >= max;
    tenBtn.disabled = qty >= max;
    s.actions.forEach((a, i) => { btns[i]!.replaceChildren(a.label(qty)); });
  };
  const qtyLabel = el('b', 'bha-itemmodal__qty');
  qtyLabel.dataset.qty = '';
  const minus = button({ label: '하나 줄이기', iconOnly: true, icon: 'i-minus', size: 'small', onClick: () => { qty = Math.max(1, qty - 1); refresh(); } });
  const plus = button({ label: '하나 늘리기', iconOnly: true, icon: 'i-plus', size: 'small', onClick: () => { qty = Math.min(max, qty + 1); refresh(); } });
  const maxBtn = button({ label: s.qty?.maxLabel ?? '최대', size: 'small', onClick: () => { qty = max; refresh(); } });
  const tenBtn = button({ label: '+10', size: 'small', onClick: () => { qty = Math.min(max, qty === 1 ? 10 : qty + 10); refresh(); } });
  tenBtn.dataset.qtyTen = '';
  minus.dataset.qtyMinus = '';
  plus.dataset.qtyPlus = '';
  maxBtn.dataset.qtyMax = '';
  if (max > 1) {
    const row = el('div', 'bha-itemmodal__qtyrow');
    row.append(qtyLabel, minus, plus, ...(s.qty?.ten && max > 10 ? [tenBtn] : []), maxBtn);
    main.append(row);
  }
  // 막힌 이유 한 줄: 처음부터 있으면 보이고, 흐린 버튼을 누르면 그 버튼의 이유로 바뀐다 (자리 = 본문 안, 버튼은 안 움직임)
  const lockLine = el('p', 'bha-itemmodal__lock', s.lock ?? '');
  lockLine.setAttribute('role', 'status');
  lockLine.hidden = !s.lock;
  main.append(lockLine);
  if (big) {
    const left = el('div', 'bha-itemmodal__left');
    left.append(big);
    body.append(left);
    pixelFit(big); // 도트 그림 = 칸에 들어가는 가장 큰 정수 배율 (C.815)
    for (const t of big.querySelectorAll('.bha-btile--sm, .bha-btile--md')) { t.classList.remove('bha-btile--sm', 'bha-btile--md'); t.classList.add('bha-btile--lg'); } // 블록 그림 = 큰 타일(124)
  }
  body.append(main);
  // ── 아래 고정 줄: [닫기] + 행동 ──
  const acts = el('div', 'bha-win-foot bha-itemmodal__acts');
  const closeBtn = button({ label: s.closeLabel ?? '닫기', onClick: close });
  closeBtn.classList.add('bha-itemmodal__closebtn');
  closeBtn.dataset.act = 'close';
  acts.append(closeBtn);
  s.actions.forEach((a) => {
    // 못 쓰는 행동 = 흐리게 자리 유지(is-disabled·aria-disabled — 기기 ▲▼ 로도 닿는다), 누르면 이유 한 줄 (PROMPT 5절 4)
    // 'ghost'(보조 행동 — 해제·빼기·두고 가기·뒤로)도 아래 줄에서는 [닫기]와 같은 블록 버튼 (C.772, 사용자 2026-12-09 "펫 데리고가기 버튼만 블록형태없어서 안보임") — 글자만 뜨는 버튼 없음
    const b = button({ label: a.label(1), variant: a.variant === 'ghost' ? undefined : a.variant ?? 'primary', onClick: () => {
      if (!a.disabled) return a.onClick(qty);
      lockLine.textContent = a.note ?? s.lock ?? '지금은 할 수 없다';
      lockLine.hidden = false;
    } });
    if (a.disabled) {
      b.classList.add('is-disabled');
      b.setAttribute('aria-disabled', 'true');
    }
    if (a.key) b.dataset.act = a.key;
    btns.push(b);
    acts.append(b);
  });
  acts.dataset.n = String(s.actions.length);
  modal.append(head, body, acts);
  layer.append(modal);
  layer.addEventListener('click', (e) => { if (e.target === layer) close(); });
  getOverlayHost().append(layer);
  moreHint(desc, descBox);
  untrap = trapModalFocus(layer);
  unregister = registerLayer(layer, close);
  refresh();
  return close;
}

/** 카드·상세 창 그림 자리: 아이콘 한 개 (아이콘 id) */
export function iconArt(id: string): HTMLElement {
  const a = el('span', 'bha-itemart');
  a.append(icon(id));
  return a;
}

/** 이미지 그림 (스킨 미리보기·썸네일) */
export function imageArt(src: string): HTMLElement {
  const img = el('img', 'bha-itemart bha-itemart--img');
  img.src = src;
  img.alt = '';
  img.draggable = false;
  return img;
}

/** 색 견본 그림 (꾸밈): --sw 색 변수와 분류 클래스 */
export function swatchArt(category: string, color: string, filter?: string): HTMLElement {
  const a = el('span', `bha-itemart bha-itemart--swatch bha-itemart--${category}`);
  a.style.setProperty('--sw', color);
  if (filter) a.style.setProperty('--sw-filter', filter);
  return a;
}
