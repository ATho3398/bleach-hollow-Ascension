import { elementLocalRect, pointerLocal } from './viewport';
// 끌어서 넘기기 공용 (GDD 14절 '스크롤'). 두 가지:
//  ① installMouseDragScroll — 게임 전체에 한 번. PC 에서 스크롤되는 칸은 어디를 잡고 끌어도(카드 위 포함) 넘어간다 + 휠로 가로 줄 넘김.
//     (사용자 2026-12-22 "우라하라상점 좌우로 드래그가 안되네 컴기준" — 끌기를 화면마다 따로 달아서 빠진 화면이 생겼다)
//  ② enableDragScroll* — 손가락까지 직접 받아야 하는 칸(세로 폰 90° 회전 가로 줄 등). 단 칸은 ①이 건드리지 않는다.
// 좌표는 모두 기기 안 좌표(pointerLocal)라 PC 배율·세로 회전에서도 손끝을 그대로 따라온다. 5~6px 넘게 끌면 그 뒤 클릭을 한 번 먹는다 — 끄는 것과 누르는 것을 가린다.

type Axis = 'x' | 'y';
/** 제 끌기 처리를 가진 칸 — 전역 끌기가 비켜 간다 */
const owned = new WeakSet<Element>();
/** 화면이 제 방식으로 끌기를 처리하는 칸 (타일 배치 길·손 목록) */
export function ownDragScroll(box: Element): void {
  owned.add(box);
}

/** 한 칸에 직접 다는 끌기. touch = 손가락도 여기서 받는다(브라우저 기본 스크롤 끔) */
function attach(root: HTMLElement, axis: Axis, touch: boolean, slop: number, signal?: AbortSignal): void {
  owned.add(root);
  if (touch) root.style.touchAction = 'none';
  const pos = (e: PointerEvent): number => pointerLocal(e)[axis];
  const prop = axis === 'x' ? 'scrollLeft' : 'scrollTop';
  let start: { at: number; from: number; id: number } | null = null;
  let moved = false;
  root.addEventListener('pointerdown', (e) => {
    if (!touch && e.pointerType === 'touch') return;
    if (e.pointerType !== 'touch' && e.button !== 0) return;
    start = { at: pos(e), from: root[prop], id: e.pointerId };
    moved = false;
  }, { signal });
  root.addEventListener('pointermove', (e) => {
    if (!start || e.pointerId !== start.id) return;
    const d = pos(e) - start.at;
    if (!moved && Math.abs(d) < slop) return;
    if (!moved) {
      try {
        root.setPointerCapture?.(e.pointerId);
      } catch {
        /* 잡기 실패해도 move 는 온다 */
      }
    }
    moved = true;
    root[prop] = start.from - d;
  }, { signal });
  const end = (e: PointerEvent) => {
    if (start && e.pointerId === start.id) start = null;
  };
  root.addEventListener('pointerup', end, { signal });
  root.addEventListener('pointercancel', end, { signal });
  root.addEventListener('click', (e) => {
    if (!moved) return;
    moved = false;
    e.stopPropagation();
    e.preventDefault();
  }, { capture: true, signal });
}

/** 가로 끌어서 넘기기 (GDD 241-D 3 장비 분류 탭): 손가락은 브라우저 기본 가로 스크롤, 마우스·펜은 여기서 끈다 */
export function enableDragScroll(root: HTMLElement, signal?: AbortSignal): void {
  attach(root, 'x', false, 5, signal);
}

/** 세로 끌어서 넘기기 (GDD 6-16 v6.017 특수던전 왼쪽 버튼 목록, C.427): 손가락·마우스·펜 모두 여기서 끈다 — 세로 폰은 화면을 90° 돌려 보여 주므로(GDD 14절)
 *  브라우저 기본 스크롤 축이 어긋난다 */
export function enableDragScrollY(root: HTMLElement, signal?: AbortSignal): void {
  attach(root, 'y', true, 6, signal);
}

/** 가로 끌어서 넘기기 — 모든 포인터 (C.498 캐릭터 변경 카드 줄, GDD 12-1): enableDragScrollY 의 가로판. 휠은 전역(installMouseDragScroll)이 맡는다 */
export function enableDragScrollX(root: HTMLElement, signal?: AbortSignal): void {
  attach(root, 'x', true, 6, signal);
}

const SCROLLS = /auto|scroll/;
/** 이 축으로 실제로 넘칠 때만 스크롤 칸 */
function scrollsOn(e: Element, axis: Axis): boolean {
  if (axis === 'x' ? e.scrollWidth <= e.clientWidth + 1 : e.scrollHeight <= e.clientHeight + 1) return false;
  const s = getComputedStyle(e);
  return SCROLLS.test(axis === 'x' ? s.overflowX : s.overflowY);
}

/** 스냅 줄(카드 단위로 멈춤)은 끄는 동안 스냅을 풀고, 놓으면 가장 가까운 카드로 부드럽게 붙인다 — 안 풀면 끄는 동안 카드 단위로 튄다 */
function releaseSnap(box: HTMLElement): void {
  box.style.scrollSnapType = 'none';
}
const settling = new WeakMap<HTMLElement, number>();
function settleSnap(box: HTMLElement): void {
  const from = { left: box.scrollLeft, top: box.scrollTop };
  box.style.scrollSnapType = '';
  if (getComputedStyle(box).scrollSnapType === 'none') return;
  const to = { left: box.scrollLeft, top: box.scrollTop }; // 브라우저가 붙인 자리
  if (Math.abs(to.left - from.left) < 2 && Math.abs(to.top - from.top) < 2) return;
  releaseSnap(box);
  box.scrollTo({ ...from, behavior: 'instant' });
  box.scrollTo({ ...to, behavior: 'smooth' });
  window.clearTimeout(settling.get(box));
  settling.set(box, window.setTimeout(() => { box.style.scrollSnapType = ''; }, 350));
}

/** 지금 전역 끌기로 스크롤 중인가 (끌어다 놓기가 비켜 주는 신호) */
let dragging = false;
export const isDragScrolling = (): boolean => dragging;
/** 누른 채 이만큼(ms) 머물렀다 끌면 카드 집기([data-drag])가 먼저 — 손가락 200ms 길게 누르기와 같다 (dragdrop.ts) */
export const HOLD_TO_PICK_MS = 200;
const SLOP = 5;

/** 게임 전체 마우스 끌기 스크롤 (한 번만). 손가락은 브라우저 기본 스크롤 그대로 */
export function installMouseDragScroll(doc: Document = document): void {
  const win = doc.defaultView ?? window;
  const off = (): boolean => doc.documentElement.classList.contains('bha-tama-on'); // 기기 보기(확대·축소)는 끌기·휠을 따로 쓴다
  let press: { id: number; x: number; y: number; cx: number; cy: number; t: number; target: Element; pick: Element | null; path: HTMLElement[] } | null = null;
  let run: { box: HTMLElement; axis: Axis; at: number; from: number } | null = null;
  let eat = false;
  const stop = (): void => {
    if (run) settleSnap(run.box);
    press = null;
    run = null;
    dragging = false;
  };

  doc.addEventListener('pointerdown', (e) => {
    stop();
    eat = false;
    const t = e.target as Element | null;
    if (e.pointerType !== 'mouse' || e.button !== 0 || off() || !t?.closest) return;
    if (t.closest('input, textarea, select, [contenteditable="true"]')) return;
    const at = pointerLocal(e);
    const path: HTMLElement[] = [];
    for (let p: Element | null = t; p && p !== doc.documentElement; p = p.parentElement) {
      if (owned.has(p)) return;
      if (!(p instanceof HTMLElement)) continue;
      const scrolls = scrollsOn(p, 'x') || scrollsOn(p, 'y');
      // 스크롤 막대를 잡았으면 브라우저에 맡긴다
      if (scrolls && p === t) {
        const r = elementLocalRect(p); // 기기 안 좌표 — PC 2배·회전에서도 막대 자리를 맞게 잰다
        if (at.x - r.left - p.clientLeft >= p.clientWidth || at.y - r.top - p.clientTop >= p.clientHeight) return;
      }
      if (scrolls) path.push(p);
      // 끄는 동작을 직접 받는 것(전투 블록·배치 편집 소품)
      else if (path.length === 0 && getComputedStyle(p).touchAction === 'none') return;
    }
    if (!path.length) return;
    press = { id: e.pointerId, x: at.x, y: at.y, cx: e.clientX, cy: e.clientY, t: e.timeStamp, target: t, pick: t.closest('[data-drag]:not([data-drag=""])'), path };
  }, true);

  doc.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (!(e.buttons & 1)) return stop(); // 창 밖에서 놓았다
    const at = pointerLocal(e);
    if (!run) {
      const dx = at.x - press.x, dy = at.y - press.y;
      if (Math.hypot(e.clientX - press.cx, e.clientY - press.cy) < SLOP) return; // 화면 px — 끌어다 놓기(dragdrop.ts)와 같은 문턱
      if (press.pick && (press.pick.classList.contains('is-dragging') || e.timeStamp - press.t >= HOLD_TO_PICK_MS)) return stop();
      const axis: Axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      const box = press.path.find((b) => scrollsOn(b, axis));
      if (!box) {
        if (press.pick) stop();
        return;
      }
      run = { box, axis, at: press[axis], from: axis === 'x' ? box.scrollLeft : box.scrollTop };
      dragging = true;
      window.clearTimeout(settling.get(box));
      releaseSnap(box);
      try {
        box.setPointerCapture(e.pointerId);
      } catch {
        /* 잡기 실패해도 문서에서 move 를 받는다 */
      }
    }
    const to = run.from - (at[run.axis] - run.at);
    if (run.axis === 'x') run.box.scrollLeft = to;
    else run.box.scrollTop = to;
  }, true);

  const lift = (e: PointerEvent): void => {
    if (!press || e.pointerId !== press.id) return;
    if (run) {
      eat = true;
      win.setTimeout(() => { eat = false; }, 0); // 클릭이 안 오면 다음 누름을 먹지 않게
    }
    stop();
  };
  doc.addEventListener('pointerup', lift, true);
  doc.addEventListener('pointercancel', lift, true);
  win.addEventListener('click', (e) => {
    if (!eat) return;
    eat = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  // 끄는 동안 그림 끌기·글자 선택이 끼어들면 포인터가 끊긴다
  doc.addEventListener('dragstart', (e) => { if (press) e.preventDefault(); }, true);
  doc.addEventListener('selectstart', (e) => { if (press) e.preventDefault(); }, true);

  // 휠: 가로로만 넘치는 줄 위에서 굴리면 옆으로 (세로로 넘치는 칸이 먼저면 브라우저 기본)
  doc.addEventListener('wheel', (e) => {
    if (e.defaultPrevented || e.ctrlKey || off() || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    for (let p = e.target as Element | null; p && p !== doc.documentElement; p = p.parentElement) {
      if (!(p instanceof HTMLElement)) continue;
      if (scrollsOn(p, 'y')) return;
      if (!scrollsOn(p, 'x')) continue;
      const box = p;
      window.clearTimeout(settling.get(box));
      releaseSnap(box);
      box.scrollLeft += e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      settling.set(box, window.setTimeout(() => settleSnap(box), 150));
      e.preventDefault();
      return;
    }
  }, { passive: false });
}

/** ←→ 키로 옆으로 넘기기: 고른 칸이 든 가로 줄, 없으면 맨 위 창(scope)에서 보이는 첫 가로 줄 (탭 줄은 제 좌우 키가 따로 있다). 넘겼으면 true */
export function scrollRowByKey(scope: ParentNode, from: Element | null, dir: 1 | -1): boolean {
  const row = '.bha-morebox--x:not([role="tablist"])';
  const near = from?.closest<HTMLElement>(row);
  const box = [near, ...scope.querySelectorAll<HTMLElement>(row)].find((b): b is HTMLElement => !!b && b.getClientRects().length > 0 && scrollsOn(b, 'x'));
  if (!box) return false;
  const first = box.firstElementChild as HTMLElement | null;
  const next = first?.nextElementSibling as HTMLElement | null;
  const step = first && next && next.offsetLeft > first.offsetLeft ? next.offsetLeft - first.offsetLeft : box.clientWidth / 2;
  box.scrollBy({ left: dir * step, behavior: 'smooth' });
  return true;
}

/** 고른 칸이 다 보이게 가로 스크롤만 민다 (C.501 — 기기 안 좌표라 세로 폰 90° 돌림에도 맞음. scrollIntoView 는 기기 틀까지 밀 수 있어 쓰지 않는다).
 *  양 끝 화살표 띠(scroll-padding) 안쪽에 들어오게 */
export function revealInRow(row: HTMLElement, item: HTMLElement): void {
  const r = elementLocalRect(item);
  const box = elementLocalRect(row);
  const pad = typeof getComputedStyle === 'function' ? parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0 : 0;
  if (r.left + r.width > box.left + box.width - pad) row.scrollLeft += r.left + r.width - (box.left + box.width - pad);
  else if (r.left < box.left + pad) row.scrollLeft -= box.left + pad - r.left;
}
