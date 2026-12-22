// 카드가 많은 격자 (GDD 9-1 v6.657 — 장비 보관 1,000칸, 사용자 2026-12-22 "가방 칸 한 1000개로 늘려"): 보이는 줄과 위아래 몇 줄만 그린다.
// 카드 1,000장을 다 그리면 폰(CPU 4배 느림)에서 가방 여는 데 2초, 정렬 한 번에 2.5초가 걸렸다. 적으면(LAZY_FROM 이하) 지금까지의 itemGrid 그대로.
// 방식: 카드마다 자리(grid-row·grid-column)를 직접 주고, 줄 높이를 px 로 고정한 뒤 마지막 줄에 빈 받침 하나를 둬 스크롤 길이를 지킨다.
// 이미 그린 카드는 창 안에 있는 동안 같은 노드를 쓴다 — 기기 선택(.bha-sel)·초점이 안 끊긴다. 선택한 카드는 창 밖으로 나가도 남긴다.
import { el } from './dom';
import { itemGrid, pixelFit } from './itemUi';

/** 이보다 많으면 보이는 카드만 */
export const LAZY_FROM = 60;
/** 보이는 줄 위아래로 더 그려 두는 줄 수 */
const EXTRA_ROWS = 3;

export interface LazyCard { key: string; make: () => HTMLElement }
export interface LazyGrid {
  grid: HTMLElement;
  /** 화면에 붙인 뒤: 줄 높이를 재고 그 자리로 스크롤 */
  scrollTo(top: number): void;
  /** 그 카드를 그려서 보이게 하고 돌려준다 (없으면 null) */
  reveal(key: string): HTMLElement | null;
}

/** 그릴 줄 범위 [처음, 끝) — 보이는 줄 + 위아래 EXTRA_ROWS (순수) */
export function rowWindow(top: number, height: number, step: number, rows: number): [number, number] {
  if (step <= 0) return [0, Math.min(rows, EXTRA_ROWS * 2)];
  const first = Math.min(Math.max(0, Math.floor(top / step) - EXTRA_ROWS), Math.max(0, rows - 1));
  return [first, Math.min(rows, Math.ceil((top + height) / step) + EXTRA_ROWS)];
}

export function lazyGrid(cards: readonly LazyCard[], empty: string): LazyGrid {
  if (cards.length <= LAZY_FROM) {
    const els = cards.map((c) => c.make());
    const grid = itemGrid(els, empty);
    return {
      grid,
      scrollTo: (top) => { grid.scrollTop = top; },
      reveal: (key) => els[cards.findIndex((c) => c.key === key)] ?? null,
    };
  }
  const live = new Map<number, HTMLElement>();
  const foot = el('span', 'bha-itemgrid__foot'); // 마지막 줄 받침 (안 보임)
  foot.setAttribute('aria-hidden', 'true');
  let cols = 4, rowH = 0, gap = 0;
  const rowsOf = () => Math.ceil(cards.length / cols);
  const place = (n: HTMLElement, i: number) => { n.style.gridRow = String(Math.floor(i / cols) + 1); n.style.gridColumn = String((i % cols) + 1); };

  /** 창 안 카드를 채우고 창 밖 카드를 뺀다. 새로 그린 카드 */
  const fill = (from: number, to: number, keep?: number): HTMLElement[] => {
    const a = from * cols, b = Math.min(cards.length, to * cols);
    for (const [i, n] of live) {
      if ((i >= a && i < b) || i === keep || n.classList.contains('bha-sel') || n === document.activeElement) continue;
      n.remove();
      live.delete(i);
    }
    const made: HTMLElement[] = [];
    const want = keep !== undefined && (keep < a || keep >= b) ? [keep] : [];
    for (let i = a; i < b; i++) want.push(i);
    for (const i of want) {
      if (live.has(i)) continue;
      const n = cards[i]!.make();
      n.dataset.at = String(i);
      place(n, i);
      live.set(i, n);
      made.push(n);
      // DOM 순서 = 목록 순서 (기기 ▲▼ 순서). 새 카드는 자기보다 뒤인 첫 카드 앞에
      const next = [...grid.querySelectorAll<HTMLElement>(':scope > [data-at]')].find((c) => Number(c.dataset.at) > i);
      grid.insertBefore(n, next ?? foot);
    }
    for (const n of made) pixelFit(n);
    return made;
  };
  /** 줄 높이 재기: 붙은 뒤 한 번, 그 뒤엔 더 긴 카드가 나오면 늘린다(글자가 안 잘리게) */
  const measure = (made: readonly HTMLElement[]) => {
    if (!grid.isConnected || !grid.clientHeight) return;
    if (rowH === 0) {
      const cs = getComputedStyle(grid);
      cols = Math.max(1, cs.gridTemplateColumns.split(' ').length);
      gap = parseFloat(cs.rowGap) || 0;
      for (const [i, n] of live) place(n, i);
      rowH = Math.max(1, ...[...live.values()].map((n) => n.offsetHeight));
    } else {
      const over = Math.max(0, ...made.map((n) => n.scrollHeight - n.clientHeight));
      if (over <= 1 || grid.classList.contains('bha-itemgrid--equip')) return; // 장비 탭 격자 = 줄 높이가 정해진 화면
      rowH += over;
    }
    grid.style.gridAutoRows = `${rowH}px`;
    foot.style.gridRow = String(rowsOf());
  };
  const sync = (keep?: number) => {
    if (rowH === 0) measure([...live.values()]);
    if (rowH === 0) return;
    const [a, b] = rowWindow(grid.scrollTop, grid.clientHeight, rowH + gap, rowsOf());
    measure(fill(a, b, keep));
  };

  const grid = itemGrid([foot], empty);
  grid.dataset.lazy = String(cards.length);
  fill(0, EXTRA_ROWS * 2);
  grid.addEventListener('scroll', () => sync(), { passive: true });
  requestAnimationFrame(() => sync());
  return {
    grid,
    scrollTo: (top) => { sync(); grid.scrollTop = top; sync(); },
    reveal: (key) => {
      const i = cards.findIndex((c) => c.key === key);
      if (i < 0) return null;
      sync();
      const row = Math.floor(i / cols), step = rowH + gap;
      if (step > 0 && (row * step < grid.scrollTop || (row + 1) * step > grid.scrollTop + grid.clientHeight)) grid.scrollTop = Math.max(0, row * step - (grid.clientHeight - step) / 2);
      sync(i);
      return live.get(i) ?? null;
    },
  };
}
