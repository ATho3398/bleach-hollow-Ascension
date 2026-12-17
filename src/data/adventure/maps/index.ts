// 스토리 모험 고정 맵·고정 적 (GDD 6-17 v6.613, C.900 — 사용자 2026-12-17 "스토리 모험 바퀴 삭제하라니까 … 전체가 1바퀴라니까." · "스토리 모험에 나오는 적 전부 지정해서 고정시켜.", provisional 데이터).
// 한 스테이지 = 출발 → 보스방 외길 한 번(바퀴 없음). 일반·어려움 같은 맵·같은 적(세기만 R·A). 종족 무관 데이터 — 손으로 고친다(만드는 도구 없음).
// 파일 형식: 스테이지 id → { cells, enemies, roomEnemies? }
//   cells = 출발 다음 칸부터 순서대로 한 글자씩(아래 STAGE_MAP_KIND_CHAR), 맨 끝 = 보스방 B
//   enemies = 전투(b)·강적(E) 칸에 나오는 적 id(순서대로 — b = 일반 적, E = 강적)
//   roomEnemies = 이벤트 칸(v)의 방이 전투일 때 나오는 적(일반·강적) — 이벤트 칸이 있는 스테이지만
//   boss = 보스방(B)에 챕터 사냥터 보스 대신 나오는 강적 id (C.909 검수490 10번 — 화별로 다른 보스방 적, 그림 있는 강적. 없으면 챕터 사냥터 보스)
// 화면용 격자(뱀길)는 불러올 때 칸 수로 만든다: 오른쪽 위에서 왼쪽으로 출발, 줄 끝에서 한 칸 내려가 반대로.
// 챕터 파일 8개(ch1~ch8.json)를 정적으로 싣는다 — 맵 고르기(branchMapOf)가 동기 함수이고 이어하기도 바로 맵이 있어야 해서.
import type { Maze, MazeCell, MazeKind } from '../../../engine/expedition/maze';
import ch1 from './ch1.json';
import ch2 from './ch2.json';
import ch3 from './ch3.json';
import ch4 from './ch4.json';
import ch5 from './ch5.json';
import ch6 from './ch6.json';
import ch7 from './ch7.json';
import ch8 from './ch8.json';

/** 스테이지 한 줄 (파일 형식) */
export interface StageMapData {
  cells: string;
  enemies: string[];
  roomEnemies?: { normal: string; elite: string };
  /** 보스방 적 (강적 id) — 없으면 챕터 사냥터 보스 (C.909) */
  boss?: string;
}

export interface StageMapFile {
  _note?: string;
  chapter: number;
  stages: Record<string, StageMapData>;
}

/** 종류 ↔ 글자 */
export const STAGE_MAP_KIND_CHAR: Readonly<Record<MazeKind, string>> = {
  start: 'S', path: '.', battle: 'b', elite: 'E', event: 'v', rest: 'r', treasure: 't', checkpoint: 'c', boss: 'B', exit: 'X', supply: 'u',
};
const CHAR_KIND: Readonly<Record<string, MazeKind>> = Object.fromEntries(Object.entries(STAGE_MAP_KIND_CHAR).map(([k, c]) => [c, k as MazeKind]));
/** cells 에 쓸 수 있는 칸 (출발·출구·체크포인트·보급은 스토리 외길에 없다) */
const LINE_KINDS: readonly MazeKind[] = ['path', 'battle', 'elite', 'event', 'rest', 'treasure', 'boss'];
/** 한 줄 최대 칸 수 (이보다 길면 뱀길로 꺾는다) · 뱀길 격자 높이 ÷ 너비 어림 */
const LINE_MAX = 7;
const ASPECT = 0.6;

function fnv(s: string): number {
  let h = 0x811c9dc5;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h >>> 0;
}

/** 스테이지 맵 시드: id + 칸 줄 (맵을 고치면 시드가 바뀌어 옛 맵 위 진행 중 판이 새 맵으로 옮겨 앉는다 — reseatStoryBranch) */
export function stageMapSeedOf(id: string, cells: string): number {
  return fnv(`one:${id}:${cells}`);
}

/** 칸 줄 → 미로 (잘못된 글자는 예외). 칸 id 'x,y' — 길 순서 = lineOf */
export function buildStageMaze(id: string, cells: string): Maze {
  const kinds: MazeKind[] = ['start'];
  for (const ch of cells) {
    const k = CHAR_KIND[ch];
    if (!k || !LINE_KINDS.includes(k)) throw new Error(`스토리 맵 ${id}: 칸 '${ch}'`);
    kinds.push(k);
  }
  if (kinds.length < 2 || kinds[kinds.length - 1] !== 'boss' || kinds.indexOf('boss') !== kinds.length - 1) throw new Error(`스토리 맵 ${id}: 맨 끝 한 칸만 보스방(B)`);
  const n = kinds.length;
  const w = n <= LINE_MAX ? n : Math.max(2, Math.ceil(Math.sqrt(n / ASPECT)));
  const h = Math.ceil(n / w);
  const pos = (i: number): [number, number] => {
    const y = Math.floor(i / w);
    const k = i % w;
    return [y % 2 === 0 ? w - 1 - k : k, y];
  };
  const idOf = (i: number): string => pos(i).join(',');
  const out: Record<string, MazeCell> = {};
  kinds.forEach((kind, i) => {
    const [x, y] = pos(i);
    out[`${x},${y}`] = { id: `${x},${y}`, x, y, kind, next: i + 1 < n ? [idOf(i + 1)] : [] };
  });
  const seed = stageMapSeedOf(id, cells);
  return { seed, usedSeed: seed, width: w, height: h, start: idOf(0), goal: idOf(n - 1), goalKind: 'boss', cells: out };
}

const FILES: readonly StageMapFile[] = [ch1, ch2, ch3, ch4, ch5, ch6, ch7, ch8] as unknown as StageMapFile[];

/** 스테이지 id → 파일 한 줄 (없으면 null — 데이터 검사는 chapters 불러오기·테스트가 한다) */
export function stageMapData(id: string): StageMapData | null {
  for (const f of FILES) {
    const s = f.stages[id];
    if (s) return s;
  }
  return null;
}

interface Built { maze: Maze; line: string[]; foeAt: Record<string, string> }
const cache = new Map<string, Built | null>();
function built(id: string): Built | null {
  if (cache.has(id)) return cache.get(id)!;
  const d = stageMapData(id);
  let b: Built | null = null;
  if (d) {
    const maze = buildStageMaze(id, d.cells);
    const line: string[] = [maze.start];
    while (line[line.length - 1] !== maze.goal) line.push(maze.cells[line[line.length - 1]!]!.next[0]!);
    const foeAt: Record<string, string> = {};
    let k = 0;
    for (const c of line) {
      const kind = maze.cells[c]!.kind;
      if (kind === 'battle' || kind === 'elite') foeAt[c] = d.enemies[k++] ?? '';
    }
    if (d.boss) foeAt[maze.goal] = d.boss; // 보스방 강적 (C.909)
    b = { maze, line, foeAt };
  }
  cache.set(id, b);
  return b;
}

/** 스테이지 고정 맵 (없으면 null) */
export function stageMaze(id: string): Maze | null {
  return built(id)?.maze ?? null;
}

/** 스테이지 길: 출발 칸부터 보스방까지 칸 id 순서 */
export function stageLine(id: string): readonly string[] {
  return built(id)?.line ?? [];
}

/** 그 칸(전투·강적 칸)에 나오는 고정 적 id (없으면 null) */
export function stageFoeAt(id: string, cellId: string): string | null {
  return built(id)?.foeAt[cellId] || null;
}

/** 보스방에 챕터 보스 대신 나오는 강적 id (없으면 null — 챕터 사냥터 보스, C.909) */
export function stageBossFoe(id: string): string | null {
  return stageMapData(id)?.boss ?? null;
}

/** 이벤트 칸 방 전투의 고정 적 id (없으면 null) */
export function stageRoomFoe(id: string, cls: 'normal' | 'elite'): string | null {
  return stageMapData(id)?.roomEnemies?.[cls] ?? null;
}

/** 스테이지에 나오는 고정 적 id (칸 순서대로 — 이벤트 칸 방 적 제외, 보스 제외) */
export function stageFoes(id: string): readonly string[] {
  return stageMapData(id)?.enemies ?? [];
}

/** 이 스테이지 맵에 그 종류 칸이 몇 개인가 */
export function stageCellCount(id: string, kind: MazeKind): number {
  const b = built(id);
  return b ? b.line.filter((c) => b.maze.cells[c]!.kind === kind).length : 0;
}
