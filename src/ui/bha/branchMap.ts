// 갈래 지도 그림 (GDD 6-17 v6.294, C.597 — 사용자 2026-12-01 "길은, 모험 진행방향에 맞게, 우에서 좌로 가도록 맵도 디자인해"):
// 가로 — 오른쪽 끝 출발 → 왼쪽 끝 보스(걷기가 늘 왼쪽으로 가는 것과 같은 방향, 15-5). 층 = 세로 줄(열), 칸 = 아이콘.
// 지나온 길·지금 칸·갈 수 있는 칸을 강조하고, 갈 수 있는 칸만 버튼(기기 ▲▼ 가 DOM 순서 = 위→아래로 훑고 ✓ 로 이동).
// 색·간격은 bha 토큰만(expedition.css .bha-bmap) — 칸 종류 색은 타일 색(--bha-tile-*)·희귀(--bha-rare)·강조(--bha-accent)를 빌린다
import type { BranchMap, NodeKind } from '../../engine/expedition/branchMap';
import { el, icon } from './dom';
import { edgeCue, enableDragScrollX } from './dragScroll';

/** 칸 종류 → 아이콘·이름·색 이름(CSS) */
export const NODE_LOOK: Readonly<Record<NodeKind, { icon: string; name: string; css: string }>> = {
  battle: { icon: 'i-tile-prey', name: '전투', css: 'battle' },
  elite: { icon: 'i-tile-elite', name: '강적', css: 'elite' },
  event: { icon: 'i-tile-env', name: '이벤트', css: 'event' },
  rest: { icon: 'i-tile-rest', name: '휴식', css: 'rest' },
  treasure: { icon: 'i-rare', name: '보물', css: 'treasure' },
  boss: { icon: 'i-flag-win', name: '보스', css: 'boss' },
};

/** 그림 칸 크기 (px): 열 폭·줄 높이 — 844×390 화면에서 12열(출발 + 10층 + 보스)이 가로 끌기로 보이게 */
export const BMAP_COL = 60;
export const BMAP_ROW = 27;

export interface BranchMapViewOpts {
  map: BranchMap;
  /** 지금 칸 (출발 전 = null) */
  at: string | null;
  visited: readonly string[];
  /** 고를 수 있는 칸 (자동이면 빈 목록으로 넘기면 버튼 없음) */
  choices: readonly string[];
  /** 갈 수 있는 칸을 눌렀을 때 */
  onPick: (nodeId: string) => void;
  /** 보스 이름 (보스 칸 이름표) */
  bossName?: string;
}

/** 열 x (오른쪽 끝 = 출발(층 0), 왼쪽 끝 = 보스) */
export function bmapX(map: Pick<BranchMap, 'floors'>, floor: number): number {
  return (map.floors + 1 - floor) * BMAP_COL + BMAP_COL / 2;
}
export function bmapY(row: number): number {
  return row * BMAP_ROW + BMAP_ROW / 2;
}

/** 지도 그림 + 가로 끌기 상자. 처음엔 지금 칸이 보이게 민다 */
export function branchMapView(o: BranchMapViewOpts): HTMLElement {
  const { map } = o;
  const w = (map.floors + 2) * BMAP_COL;
  const h = map.rows * BMAP_ROW;
  const box = el('div', 'bha-bmap');
  box.dataset.branchMap = String(map.seed);
  const field = el('div', 'bha-bmap__field');
  field.style.width = `${w}px`;
  field.style.height = `${h}px`;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'bha-bmap__lines');
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  svg.setAttribute('aria-hidden', 'true');
  const walked = new Set<string>();
  const path = [null, ...o.visited];
  for (let i = 1; i < path.length; i++) walked.add(`${path[i - 1] ?? 'start'}>${path[i]}`);
  const choices = new Set(o.choices);
  const startY = bmapY((map.rows - 1) / 2);
  const line = (x1: number, y1: number, x2: number, y2: number, cls: string): void => {
    const l = document.createElementNS(ns, 'line');
    l.setAttribute('x1', String(x1));
    l.setAttribute('y1', String(y1));
    l.setAttribute('x2', String(x2));
    l.setAttribute('y2', String(y2));
    l.setAttribute('class', cls);
    svg.append(l);
  };
  // 출발 → 1층
  for (const id of map.start) {
    const n = map.nodes[id]!;
    const state = walked.has(`start>${id}`) ? ' is-walked' : o.at === null && choices.has(id) ? ' is-open' : '';
    line(bmapX(map, 0), startY, bmapX(map, n.floor), bmapY(n.row), `bha-bmap__line${state}`);
  }
  for (const n of Object.values(map.nodes)) {
    for (const c of n.next) {
      const ch = map.nodes[c]!;
      const state = walked.has(`${n.id}>${c}`) ? ' is-walked' : o.at === n.id && choices.has(c) ? ' is-open' : '';
      line(bmapX(map, n.floor), bmapY(n.row), bmapX(map, ch.floor), bmapY(ch.row), `bha-bmap__line${state}`);
    }
  }
  field.append(svg);
  // 출발 표시
  const start = el('span', `bha-bmap__node bha-bmap__node--start${o.at === null ? ' is-here' : ' is-visited'}`);
  start.append(icon('i-nest', 'sm'));
  start.title = '출발';
  place(start, bmapX(map, 0), startY);
  field.append(start);
  // 칸 — 위(줄 0)부터 아래로, 층은 출발 쪽(오른쪽)부터: 기기 ▲▼ 가 DOM 순서를 따른다
  const visited = new Set(o.visited);
  const ordered = Object.values(map.nodes).sort((a, b) => a.floor - b.floor || a.row - b.row);
  for (const n of ordered) {
    const look = NODE_LOOK[n.kind];
    const can = choices.has(n.id);
    const node = can ? el('button', '') : el('span', '');
    node.className = `bha-bmap__node bha-bmap__node--${look.css}${can ? ' is-choice' : ''}${visited.has(n.id) ? ' is-visited' : ''}${o.at === n.id ? ' is-here' : ''}`;
    node.dataset.node = n.id;
    node.dataset.kind = n.kind;
    node.append(icon(look.icon, 'sm'));
    const label = n.kind === 'boss' && o.bossName ? `${look.name} · ${o.bossName}` : look.name;
    node.title = `${n.floor > map.floors ? '보스' : `${n.floor}층`} · ${label}`;
    node.setAttribute('aria-label', node.title);
    if (can && node instanceof HTMLButtonElement) {
      node.type = 'button';
      node.onclick = () => o.onPick(n.id);
    }
    place(node, bmapX(map, n.floor), bmapY(n.row));
    field.append(node);
  }
  box.append(field);
  enableDragScrollX(box);
  // 넘친 쪽 끝 흐리게(is-more-left·is-more-right — C.601 마스터AT '오른쪽 끝 칸이 잘려 보임': 잘린 칸이 페이드로 사라짐)
  edgeCue(box);
  // 처음 위치: 지금 칸(없으면 출발)이 가운데 오게 (그리기 뒤, 레이아웃 px = clientWidth — 기기 칸 안 좌표 그대로)
  const focusX = o.at ? bmapX(map, map.nodes[o.at]!.floor) : bmapX(map, 0);
  requestAnimationFrame(() => {
    box.scrollLeft = Math.max(0, focusX - box.clientWidth / 2);
  });
  return box;
}

function place(node: HTMLElement, x: number, y: number): void {
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
}
