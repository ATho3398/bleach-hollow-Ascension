import { elementLocalRect } from './viewport';
import { icon } from './dom';
// 스크롤 화살표 (GDD 14절 '스크롤', 사용자 2026-12-22 "그냥화살표로 표시해 앞으로"):
// 스크롤 칸에 내용이 더 있는 쪽 끝에 작은 화살표만 보인다. 글자 없음 — 끝까지 가면 그쪽 화살표는 사라진다. 화면마다 따로 만들지 않고 이 부품 하나만 쓴다.
//  · 화살표 띠는 스크롤 칸 밖(host)에 얹어 스크롤 길이를 바꾸지 않고, 바탕은 칸이 놓인 바탕색 그대로라 칸이 그만큼 짧은 것처럼 보인다(글자·버튼 위에 화살표가 겹치지 않음).
//  · 띠는 누름을 받지 않고, 칸에는 띠 폭만큼 scroll-padding 을 줘서 기기 ▲▼ 로 고른 칸이 띠 밑에 숨지 않는다.

export type ArrowSide = 'up' | 'down' | 'left' | 'right';
export interface ScrollArrows {
  (): void;
  axis: 'x' | 'y' | 'xy';
  host: HTMLElement;
  /** 화살표를 떼어 낸다 (말풍선처럼 칸만 먼저 사라지는 경우) */
  dispose(): void;
}

const SIDE_NAME: Record<ArrowSide, string> = { up: '위로 스크롤', down: '아래로 스크롤', left: '왼쪽으로 스크롤', right: '오른쪽으로 스크롤' };
const SIDE_ICON: Record<ArrowSide, string> = { up: 'i-chevron-down', down: 'i-chevron-down', left: 'i-chevron-left', right: 'i-chevron-right' }; // up = CSS 로 뒤집음
/** 끝에서 이만큼(px) 안이면 다 온 것 */
const SLACK = 2;

/** 스크롤 값으로 어느 쪽에 더 있는지 (순수 계산 — tests/scroll-arrows.test.ts) */
export function moreSides(b: { scrollTop: number; scrollLeft: number; clientHeight: number; clientWidth: number; scrollHeight: number; scrollWidth: number }, axis: 'x' | 'y' | 'xy'): Record<ArrowSide, boolean> {
  const y = axis !== 'x' && b.scrollHeight - b.clientHeight > SLACK;
  const x = axis !== 'y' && b.scrollWidth - b.clientWidth > SLACK;
  return {
    up: y && b.scrollTop > SLACK,
    down: y && b.scrollHeight - b.clientHeight - b.scrollTop > SLACK,
    left: x && b.scrollLeft > SLACK,
    right: x && b.scrollWidth - b.clientWidth - b.scrollLeft > SLACK,
  };
}

/** host 안쪽 자리 (transform 을 안 타는 offset 값 — 창이 커지며 열리는 중·세로 폰 90° 회전에서도 같다) */
function offsetIn(box: HTMLElement, host: HTMLElement): { left: number; top: number } {
  let left = 0, top = 0;
  for (let e: HTMLElement | null = box; e && e !== host; ) {
    left += e.offsetLeft;
    top += e.offsetTop;
    const p = e.offsetParent as HTMLElement | null;
    if (!p || p === host || !host.contains(p)) break;
    left += p.clientLeft - p.scrollLeft;
    top += p.clientTop - p.scrollTop;
    e = p;
  }
  return { left, top };
}

/** 칸이 놓인 바탕색: 칸부터 위로 올라가며 처음 만나는 불투명 바탕 */
function groundOf(box: HTMLElement): string {
  for (let p: HTMLElement | null = box; p; p = p.parentElement) {
    const c = getComputedStyle(p).backgroundColor;
    if (c && c !== 'transparent' && !/,\s*0\)$/.test(c)) return c;
  }
  return '';
}

const attached = new WeakMap<HTMLElement, ScrollArrows>();
const boxOf = new WeakMap<Element, HTMLElement>();

/** box = 스크롤하는 칸, host = 화살표를 얹을 칸(스크롤하지 않는 조상). 같은 칸에 다시 부르면 다시 맞추기만 한다 */
export function scrollArrows(box: HTMLElement, host: HTMLElement = box.parentElement ?? box, axis: 'x' | 'y' | 'xy' = 'y'): ScrollArrows {
  const had = attached.get(box);
  if (had?.axis === axis && had.host === host) {
    had();
    return had;
  }
  had?.dispose(); // 방향이 다르면 새로 (공용 격자가 세로로 단 뒤 가로 줄로 쓰는 우라하라 [사기])
  // 같은 host 에서 칸만 새로 그린 경우: 떨어져 나간 옛 칸의 화살표 정리
  for (const old of host.querySelectorAll(':scope > .bha-more')) if (!boxOf.get(old)?.isConnected) old.remove();
  if (getComputedStyle(host).position === 'static') host.classList.add('bha-morehost');
  box.classList.add('bha-morebox');
  if (axis !== 'y') box.classList.add('bha-morebox--x');
  const sides: ArrowSide[] = [...(axis !== 'x' ? (['up', 'down'] as const) : []), ...(axis !== 'y' ? (['left', 'right'] as const) : [])];
  const arrows = sides.map((side) => {
    const a = document.createElement('span');
    a.className = `bha-more bha-more--${side}`;
    a.setAttribute('role', 'img');
    a.setAttribute('aria-label', SIDE_NAME[side]);
    a.append(icon(SIDE_ICON[side], 'sm'));
    a.hidden = true;
    boxOf.set(a, box);
    return { side, a };
  });
  host.append(...arrows.map((x) => x.a));

  let ro: ResizeObserver | null = null;
  let mo: MutationObserver | null = null;
  const dispose = (): void => {
    ro?.disconnect();
    mo?.disconnect();
    box.removeEventListener('scroll', later);
    box.classList.remove('bha-morebox', 'bha-morebox--x');
    attached.delete(box);
    for (const { a } of arrows) a.remove();
  };
  const sync = (): void => {
    if (!box.isConnected) return;
    const more = moreSides(box, axis);
    const any = sides.some((s) => more[s]);
    const at = any ? offsetIn(box, host) : null;
    const ground = any ? groundOf(box) : '';
    for (const { side, a } of arrows) {
      a.hidden = !more[side];
      if (!more[side] || !at) continue;
      const l = at.left + box.clientLeft, t = at.top + box.clientTop;
      const s = a.style;
      s.backgroundColor = ground;
      s.margin = '0'; // 창·판의 '자식 공통 여백'을 받지 않게
      s.height = '';
      s.width = '';
      if (side === 'up' || side === 'down') {
        s.left = `${l}px`;
        s.width = `${box.clientWidth}px`;
        if (side === 'up') s.top = `${t + stickyHead(box)}px`;
        else s.bottom = `${host.clientHeight - (t + box.clientHeight)}px`;
        coverHalfLines(box, a, side);
      } else {
        s.top = `${t}px`;
        s.height = `${box.clientHeight}px`;
        if (side === 'left') s.left = `${l}px`;
        else s.right = `${host.clientWidth - (l + box.clientWidth)}px`;
        coverHalfTab(box, a, side);
      }
    }
  };
  let queued = false;
  function later(): void {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
    });
  }
  box.addEventListener('scroll', later, { passive: true });
  // 칸 크기는 그대로인데 그림·글꼴이 늦게 와서 안쪽 줄이 밀리면 걸친 줄을 다시 가려야 한다 → 바로 아래 자식 크기도 본다
  if (typeof ResizeObserver !== 'undefined') ro = new ResizeObserver(later);
  const watch = (): void => {
    ro?.observe(box);
    if (box.childElementCount <= 40) for (const c of box.children) ro?.observe(c); // 카드 격자(많음)는 카드 높이가 정해져 있다
  };
  watch();
  if (typeof document !== 'undefined') void document.fonts?.ready.then(later);
  // 창이 커지며 열리는 동안 잰 자리는 틀린다 → 끝나면 다시
  for (const a of document.getAnimations?.() ?? []) {
    const t = (a.effect as KeyframeEffect | null)?.target;
    if (t && t.contains(box)) void a.finished.then(later, () => {});
  }
  if (typeof MutationObserver !== 'undefined') (mo = new MutationObserver(() => { watch(); later(); })).observe(box, { childList: true, subtree: true, characterData: true });
  later();
  const out = Object.assign(sync, { dispose, axis, host });
  attached.set(box, out);
  return out;
}

/** 아직 화면에 붙지 않은 칸: 붙은 다음 프레임에 단다 (붙지 않았으면 아무 일 없음) */
export function scrollArrowsSoon(box: HTMLElement, axis: 'x' | 'y' | 'xy' = 'y'): void {
  requestAnimationFrame(() => {
    if (box.isConnected && box.parentElement) scrollArrows(box, box.parentElement, axis);
  });
}

/** 칸 맨 위에 붙박이 머리(data-sticky-head — 칭호 도감 탭 줄)가 있으면 위 화살표는 그 아래에 */
function stickyHead(box: HTMLElement): number {
  return box.querySelector<HTMLElement>('[data-sticky-head]')?.offsetHeight ?? 0;
}

/** 띠 끝(edge)에 걸쳐 반쯤 보이는 글자 줄이 있으면 그 줄 끝까지 옮긴 자리 (순수). 옮긴 자리가 옆 칸의 다른 줄을 새로 자르면 거기까지 또 옮긴다 */
export function clearEdge(texts: readonly { top: number; height: number; line: number }[], edge: number, side: 'up' | 'down'): number {
  for (let pass = 0; pass < 6; pass++) {
    let to = edge;
    for (const r of texts) {
      const bottom = r.top + r.height;
      if (side === 'down' ? r.top >= edge || bottom <= edge + 1 : r.top >= edge - 1 || bottom <= edge) continue;
      // 여러 줄 글이면 띠에 걸친 그 줄만
      if (side === 'down') to = Math.min(to, r.top + Math.floor((edge - r.top) / r.line) * r.line);
      else to = Math.max(to, Math.min(bottom, r.top + Math.ceil((edge - r.top) / r.line) * r.line));
    }
    if (to === edge) break;
    edge = to;
  }
  return edge;
}

/** 가로 분류 탭 줄: 띠에 걸친 탭은 글자가 반만 보이지 않게 띠를 그 탭 끝까지 키운다 (고른 탭은 revealInRow 가 띠 안쪽에 둔다) */
function coverHalfTab(box: HTMLElement, more: HTMLElement, side: 'left' | 'right'): void {
  if (box.getAttribute('role') !== 'tablist') return;
  const band = elementLocalRect(more);
  const edge = side === 'right' ? band.left : band.left + band.width;
  for (const t of box.children) {
    const r = elementLocalRect(t);
    if (r.left >= edge - 1 || r.left + r.width <= edge + 1) continue;
    more.style.width = `${Math.ceil(band.width + (side === 'right' ? edge - r.left : r.left + r.width - edge))}px`;
  }
}

/** 띠 끝에 걸쳐 반쯤 보이는 글자 줄이 있으면 띠를 그 줄 끝까지 키운다 (C.782·C.853 '반쯤 잘린 줄이 보이지 않게').
 *  기기 안 좌표로 잰다 — 회전한 세로 폰에서도 같다. 띠 기본 높이의 4배까지만 */
function coverHalfLines(box: HTMLElement, more: HTMLElement, side: 'up' | 'down'): void {
  const base = more.offsetHeight;
  if (!base) return;
  const band = elementLocalRect(more);
  const edge = side === 'down' ? band.top : band.top + band.height;
  const texts: { top: number; height: number; line: number }[] = [];
  for (const t of box.querySelectorAll<HTMLElement>('*')) {
    if (![...t.childNodes].some((c) => c.nodeType === 3 && c.textContent?.trim())) continue;
    const r = elementLocalRect(t);
    if (r.height <= 0 || r.width <= 0 || r.left >= band.left + band.width || r.left + r.width <= band.left) continue;
    if (r.top > edge + base * 4 || r.top + r.height < edge - base * 4) continue; // 띠가 닿을 수 없는 줄
    const cs = getComputedStyle(t);
    texts.push({ top: r.top, height: r.height, line: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3 || r.height });
  }
  const grow = Math.abs(clearEdge(texts, edge, side) - edge);
  if (grow > 0 && grow <= base * 3) more.style.height = `${Math.ceil(base + grow)}px`;
}
