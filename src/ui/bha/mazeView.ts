// 사각 미로 그림 + 갈림길 카드 (GDD 6-17 v6.311~v6.313, C.609 — 옛 갈래 지도 그림 C.597 자리):
// - 지도: 밟은 칸·고정 던전에서 전에 간 칸 = 칸 내용 아이콘, 지금 칸 강조, 지금 칸에서 이어진 다음 칸 = 길 모양만(내용 안 보임), 나머지 = 안개.
//   목적지(보스/출구)는 늘 표시(보스 방향만 늘 보임). 큰 던전은 지금 칸 둘레만 잘라 보여 준다(window).
// - 카드(초안 D — 사용자 "갈림길 2개면 2개 카드, 3개면 3개 카드 떠서 선택하게"): 카드 = 방향 + 기척 힌트(없으면 줄 없음) + 보스 쪽 표시. 칸 내용은 안 적는다.
// 색·간격은 bha 토큰만(expedition.css .bha-maze·.bha-mazecard). 좌표는 기기 칸 안 레이아웃 px(GDD 14-2) — 화면 px 를 재지 않는다
import type { Maze, MazeDir, MazeKind } from '../../engine/expedition/maze';
import { el } from './dom';
import { v2Icon } from './iconMap';

/** 칸 종류 → v2 아이콘·이름·색 이름 (빈 길·출발은 아이콘 없음) */
export const CELL_LOOK: Readonly<Record<MazeKind, { icon: string | null; name: string; css: string }>> = {
  start: { icon: 'home', name: '출발', css: 'start' },
  path: { icon: null, name: '길', css: 'path' },
  battle: { icon: 'battle', name: '전투', css: 'battle' },
  elite: { icon: 'skull', name: '강적', css: 'elite' },
  event: { icon: 'spark', name: '이벤트', css: 'event' },
  rest: { icon: 'campfire', name: '휴식', css: 'rest' },
  treasure: { icon: 'box', name: '보물', css: 'treasure' },
  checkpoint: { icon: 'save', name: '체크포인트', css: 'checkpoint' },
  supply: { icon: 'gift', name: '보급', css: 'supply' },
  boss: { icon: 'boss', name: '보스', css: 'boss' },
  exit: { icon: 'door', name: '출구', css: 'exit' },
};

/** 방향 → v2 아이콘·이름 */
export const DIR_LOOK: Readonly<Record<MazeDir, { icon: string; name: string }>> = {
  up: { icon: 'up', name: '위쪽 길' },
  right: { icon: 'right', name: '오른쪽 길' },
  down: { icon: 'down', name: '아래쪽 길' },
  left: { icon: 'left', name: '왼쪽 길' },
};

export interface MazeViewOpts {
  maze: Maze;
  at: string;
  visited: readonly string[];
  /** 고정 던전에서 전에 간 칸 */
  known?: readonly string[];
  /** 칸 한 변 (px) */
  cell: number;
  /** 지금 칸 둘레만 cols×rows 로 자른다 (없으면 전체) */
  window?: { cols: number; rows: number };
}

/** 미로 지도 (안개). 칸 = div(absolute) · 이음 = 칸 사이 작은 막대 */
export function mazeView(o: MazeViewOpts): HTMLElement {
  const { maze: m, cell } = o;
  const here = m.cells[o.at]!;
  const cols = o.window ? Math.min(o.window.cols, m.width) : m.width;
  const rows = o.window ? Math.min(o.window.rows, m.height) : m.height;
  const x0 = Math.max(0, Math.min(m.width - cols, here.x - Math.floor(cols / 2)));
  const y0 = Math.max(0, Math.min(m.height - rows, here.y - Math.floor(rows / 2)));
  const box = el('div', 'bha-maze');
  box.dataset.maze = String(m.seed);
  box.style.width = `${cols * cell}px`;
  box.style.height = `${rows * cell}px`;
  box.style.setProperty('--maze-cell', `${cell}px`);
  const seen = new Set([...o.visited, ...(o.known ?? [])]);
  const ahead = new Set(m.cells[o.at]?.next ?? []);
  const inWin = (x: number, y: number) => x >= x0 && y >= y0 && x < x0 + cols && y < y0 + rows;
  // 이음 막대: 보이는 두 칸 사이(본 칸 → 본 칸, 지금 칸 → 다음 칸)
  for (const c of Object.values(m.cells)) {
    if (!seen.has(c.id)) continue;
    for (const n of c.next) {
      const t = m.cells[n]!;
      if (!(seen.has(n) || (c.id === o.at && ahead.has(n)))) continue;
      if (!inWin(c.x, c.y) && !inWin(t.x, t.y)) continue;
      const link = el('span', `bha-maze__link${c.id === o.at ? ' is-open' : ''}`);
      const horiz = c.y === t.y;
      const cx = (Math.min(c.x, t.x) - x0 + (horiz ? 1 : 0.5)) * cell;
      const cy = (Math.min(c.y, t.y) - y0 + (horiz ? 0.5 : 1)) * cell;
      link.classList.add(horiz ? 'is-h' : 'is-v');
      link.style.left = `${cx}px`;
      link.style.top = `${cy}px`;
      box.append(link);
    }
  }
  for (let y = y0; y < y0 + rows; y++) {
    for (let x = x0; x < x0 + cols; x++) {
      const id = `${x},${y}`;
      const c = m.cells[id];
      const isGoal = id === m.goal;
      const state = id === o.at ? 'is-here' : c && seen.has(id) ? 'is-seen' : c && ahead.has(id) ? 'is-ahead' : isGoal ? 'is-goal' : 'is-fog';
      const look = c ? CELL_LOOK[c.kind] : null;
      const showKind = c && (state === 'is-seen' || state === 'is-here' || isGoal);
      const sq = el('span', `bha-maze__cell ${state}${showKind && look ? ` bha-maze__cell--${look.css}` : ''}`);
      sq.style.left = `${(x - x0) * cell}px`;
      sq.style.top = `${(y - y0) * cell}px`;
      sq.dataset.cell = id;
      if (showKind && look?.icon) sq.append(v2Icon(look.icon));
      box.append(sq);
    }
  }
  return box;
}

export interface JunctionCard {
  to: string;
  dir: MazeDir;
  /** 기척 한 줄 (없으면 null — 줄 없음) */
  hint: string | null;
  /** 목적지에 가까워지는 방향 */
  toward: boolean;
}

/** 갈림길 카드 줄: 카드 = 버튼(기기 ▲▼ = DOM 순서로 훑고 ✓ 로 이동). 첫 카드 = 기기 시작 칸 */
export function junctionCards(cards: readonly JunctionCard[], goalName: string, onPick: (to: string) => void): HTMLElement {
  const row = el('div', 'bha-mazecards');
  row.dataset.cards = String(cards.length);
  cards.forEach((c, i) => {
    const b = el('button', 'bha-mazecard');
    b.type = 'button';
    b.dataset.to = c.to;
    b.dataset.dir = c.dir;
    if (i === 0) b.dataset.devStart = 'maze-card';
    const d = DIR_LOOK[c.dir];
    const ic = el('span', 'bha-mazecard__dir');
    ic.append(v2Icon(d.icon, 'lg'));
    b.append(ic, el('b', 'bha-mazecard__name', d.name));
    if (c.hint) b.append(el('span', 'bha-mazecard__hint', c.hint));
    if (c.toward) {
      const t = el('span', 'bha-mazecard__goal');
      t.append(v2Icon('flag', 'sm'), `${goalName} 쪽`);
      b.append(t);
    }
    b.setAttribute('aria-label', `${d.name}${c.hint ? ` — ${c.hint}` : ''}${c.toward ? ` · ${goalName} 쪽` : ''}`);
    b.onclick = () => onPick(c.to);
    row.append(b);
  });
  return row;
}
