// 스토리 모험 바퀴별 고정 맵 (GDD 6-17 v6.466, C.736 — 마스터AW 2026-12-09 마스터안 B, 맵 데이터는 provisional): 스테이지·바퀴마다 한 번 만든 미로를 굳혀 둔 것.
// 사용자 "모험은 맵이랑 보스 위치까지 고정." · 어려움 = "그 맵대로 어려움도 그대로 가고." — 일반·어려움 같은 맵. 종족 무관 데이터.
// 만드는 도구 = scripts/build-story-maps.ts (생성기가 바뀌어도 여기 맵은 안 바뀐다 — 도구는 빠진 바퀴만 채우고, 다시 만들려면 --rebuild).
// 칸 부호 = 행(row)마다 칸 하나에 2글자: [종류 1글자][앞으로 가는 이음 16진수 1글자(위 1·오른쪽 2·아래 4·왼쪽 8)], 빈 격자 = '--'.
// 챕터 파일 8개(ch1~ch8.json)를 정적으로 싣는다 — 맵 고르기(branchMapOf)가 동기 함수이고 이어하기도 바로 맵이 있어야 해서(압축 부호라 8챕터 합쳐도 작다, dev-log C.736).
import type { Maze, MazeCell, MazeKind } from '../../../engine/expedition/maze';
import ch1 from './ch1.json';
import ch2 from './ch2.json';
import ch3 from './ch3.json';
import ch4 from './ch4.json';
import ch5 from './ch5.json';
import ch6 from './ch6.json';
import ch7 from './ch7.json';
import ch8 from './ch8.json';

/** 굳힌 맵 한 장 (파일 형식) */
export interface EncodedStageMap {
  /** 이 맵의 시드 (원정 branch.seed 에 실린다 — 만들 때 쓴 생성기 시드) */
  seed: number;
  w: number;
  h: number;
  /** 출발·목적지 칸 'x,y' */
  start: string;
  goal: string;
  goalKind: 'boss' | 'exit';
  /** 행마다 w×2 글자 */
  rows: string[];
}

export interface StageMapFile {
  _note?: string;
  chapter: number;
  /** 스테이지 id → 바퀴별 맵 ([n-1] = n바퀴) */
  stages: Record<string, EncodedStageMap[]>;
}

/** 종류 ↔ 글자 */
export const STAGE_MAP_KIND_CHAR: Readonly<Record<MazeKind, string>> = {
  start: 'S', path: '.', battle: 'b', elite: 'E', event: 'v', rest: 'r', treasure: 't', checkpoint: 'c', boss: 'B', exit: 'X', supply: 'u',
};
const CHAR_KIND: Readonly<Record<string, MazeKind>> = Object.fromEntries(Object.entries(STAGE_MAP_KIND_CHAR).map(([k, c]) => [c, k as MazeKind]));
/** 이음 비트 (방향 순서 = 생성기 카드 순서 위·오른쪽·아래·왼쪽) */
const DIR_BITS: readonly (readonly [number, number, number])[] = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]];

/** 미로 → 파일 형식 */
export function encodeStageMap(m: Maze): EncodedStageMap {
  const rows: string[] = [];
  for (let y = 0; y < m.height; y++) {
    let row = '';
    for (let x = 0; x < m.width; x++) {
      const c = m.cells[`${x},${y}`];
      if (!c) {
        row += '--';
        continue;
      }
      let bits = 0;
      for (const n of c.next) {
        const t = m.cells[n]!;
        const d = DIR_BITS.find(([, dx, dy]) => t.x - c.x === dx && t.y - c.y === dy);
        if (!d) throw new Error(`이웃 칸이 아닌 이음 ${c.id}→${n}`);
        bits |= d[0];
      }
      row += STAGE_MAP_KIND_CHAR[c.kind] + bits.toString(16);
    }
    rows.push(row);
  }
  return { seed: m.usedSeed >>> 0, w: m.width, h: m.height, start: m.start, goal: m.goal, goalKind: m.goalKind, rows };
}

/** 파일 형식 → 미로 (잘못된 부호는 예외) */
export function decodeStageMap(e: EncodedStageMap, where = ''): Maze {
  if (!(Number.isInteger(e.w) && Number.isInteger(e.h) && e.w >= 1 && e.h >= 1) || e.rows.length !== e.h) throw new Error(`스토리 맵 ${where}: 크기`);
  const cells: Record<string, MazeCell> = {};
  e.rows.forEach((row, y) => {
    if (row.length !== e.w * 2) throw new Error(`스토리 맵 ${where}: ${y}행 길이`);
    for (let x = 0; x < e.w; x++) {
      const k = row[x * 2]!;
      const b = row[x * 2 + 1]!;
      if (k === '-') continue;
      const kind = CHAR_KIND[k];
      const bits = parseInt(b, 16);
      if (!kind || Number.isNaN(bits)) throw new Error(`스토리 맵 ${where}: 칸 ${x},${y} '${k}${b}'`);
      const next = DIR_BITS.filter(([bit]) => bits & bit).map(([, dx, dy]) => `${x + dx},${y + dy}`);
      cells[`${x},${y}`] = { id: `${x},${y}`, x, y, kind, next };
    }
  });
  return { seed: e.seed >>> 0, usedSeed: e.seed >>> 0, width: e.w, height: e.h, start: e.start, goal: e.goal, goalKind: e.goalKind, cells };
}

const FILES: readonly StageMapFile[] = [ch1, ch2, ch3, ch4, ch5, ch6, ch7, ch8] as unknown as StageMapFile[];

/** 스테이지 id → 바퀴별 굳힌 맵 (없으면 빈 목록 — 데이터 검사는 chapters 불러오기·테스트가 한다) */
export function encodedStageMaps(id: string): readonly EncodedStageMap[] {
  for (const f of FILES) {
    const l = f.stages[id];
    if (l) return l;
  }
  return [];
}

const cache = new Map<string, Maze>();

/** 스테이지 n바퀴 고정 맵 (없으면 null) */
export function stageLapMaze(id: string, lap: number): Maze | null {
  const key = `${id}:${lap}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const e = encodedStageMaps(id)[lap - 1];
  if (!e) return null;
  const m = decodeStageMap(e, key);
  cache.set(key, m);
  return m;
}
