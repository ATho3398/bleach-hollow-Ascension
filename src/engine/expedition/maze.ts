// 사각 미로 (GDD 6-17 v6.311·v6.312 — 갈래 지도 개편, 사용자 2026-12-01·12-02): 시드 → 미로 순수 함수. 종족 분기 없음.
// 사용자 "길은 사각형으로 하자. 대각선은 없는거야 그리고. 사방만있게 해. 그리고 맵 크기는 던전에 따라 다르게 … 꼭 격자 사이즈를 제한하진 마. …
//   어떤 길로 가도 목적지로는 갈 수 있게 하는게 낫겠지??"
// - 격자 너비×높이(제한 없음 — 1×2 일렬도 됨), 상하좌우 이웃끼리만 잇는다.
// - 길 = 방향 있는 이음(앞으로만). 순환 없음(DAG) + 목적지 말고는 모든 칸이 나가는 길 ≥ 1 + 모든 칸이 출발에서 닿음
//   → 막다른 길 없음 · 되돌아가기 없음(지나온 칸을 다시 밟지 않고 어디서든 목적지에 닿는다).
// - 큰 길 = 출발 → 목적지 '고리 지운 무작위 걸음'(굽은 미로 길) · 곁길 = 길 위 한 칸에서 빈 칸을 지나 더 앞쪽 칸으로 합쳐지는 길(길이가 다른 갈래).
// - 칸 내용: 대부분 빈 길 칸, 3~4칸에 하나쯤 내용 칸(전투·강적·이벤트·휴식·보물 — 확률 balance provisional.maze). 어느 길이든 휴식·강적 ≥ n 보정.
// - 체크포인트 칸(큰 특별 던전 저장·이어하기): 모든 길이 지나는 큰 길 칸에만(곁길이 그 칸을 건너뛰지 않게).
// - 검사(mazeErrors)를 통과 못 하면 시드 + 1 로 다시(결정적).
import { BALANCE } from '../../config/balance';
import { createRng, nextFloat, nextInt, type Rng } from '../rng';

export type MazeDir = 'up' | 'down' | 'left' | 'right';
export const MAZE_DIRS: Readonly<Record<MazeDir, readonly [number, number]>> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/** 칸 내용: 빈 길 · 내용 5종 · 체크포인트 · 목적지(보스/출구) · 출발 */
export const MAZE_CONTENT = ['battle', 'elite', 'event', 'rest', 'treasure'] as const;
export type MazeContent = (typeof MAZE_CONTENT)[number];
/** supply = 보급 칸 (고정 던전 데이터 supply 를 줍는다 — 튜토리얼 미로의 구급상자·첫 끼니, C.611) */
export type MazeKind = 'start' | 'path' | MazeContent | 'checkpoint' | 'boss' | 'exit' | 'supply';

export interface MazeCell {
  /** 'x,y' */
  id: string;
  x: number;
  y: number;
  kind: MazeKind;
  /** 앞으로 가는 이음(상하좌우 이웃 칸 id) */
  next: string[];
}

/** 던전 하나의 모양 (사냥터·던전 데이터): 크기 제한 없음 */
export interface MazeSpec {
  width: number;
  height: number;
  /** 출발 [x, y] — 없으면 오른쪽 끝 가운데 (걷기 = 왼쪽, 15-5) */
  start?: readonly [number, number];
  /** 목적지 [x, y] — 없으면 왼쪽 끝 가운데 */
  goal?: readonly [number, number];
  /** 목적지 종류: 보스 칸(이기면 클리어) / 출구(밟으면 클리어) */
  goalKind?: 'boss' | 'exit';
  /** 큰 길 n칸마다 체크포인트 칸 (0·없음 = 없음) */
  checkpointEvery?: number;
}

export interface MazeRules {
  /** 빈 길 칸이 내용 칸이 될 확률 (3~4칸에 하나 ≈ 0.28) */
  contentChance: number;
  weights: Readonly<Record<MazeContent, number>>;
  /** 강적·휴식은 출발에서 이 걸음 수 이상인 칸부터 */
  eliteRestFrom: number;
  /** 첫 갈림길 = 출발에서 이 걸음 수 이상인 칸부터 (GDD 6-17 v6.457, 사용자 2026-12-08 "최소한 2칸 넘어 갔을 때만 갈림길 나오게 해." — 3 = 출발 0·1·2번째 칸은 외길. 옛 v6.371 = 1) */
  forkFrom: number;
  /** 갈림길 사이 간격 (GDD 6-18 v6.476, 사용자 2026-12-09 "선택지 나오는거, 2칸 연속 안나오게 해라. 최소한 2칸 이상 지나야 선택지 나오게 해"):
   *  어떤 길로 가든 한 갈림길을 지나 다음 갈림길까지 이 칸 수 이상의 일반 칸(갈림길이 아닌 칸)을 지난다 — 길을 따라 두 갈림길 사이 거리 > 이 값. 0·없음 = 끔 */
  forkGap?: number;
  /** 곁길 시도 수 = 칸 수 × 이 값 (반올림, 최소 0) */
  branchesPerCell: number;
  /** 곁길 하나의 최대 빈 칸 수 */
  branchMaxLen: number;
  /** 큰 길 걸음의 목적지 쪽 쏠림(0 = 순수 무작위 걸음) */
  goalBias: number;
  /** 어느 길이든 이 종류 ≥ n (길이 짧아 못 채우면 그 던전은 규칙에서 뺀다 — 데이터로 0) */
  minPerPath: Readonly<Partial<Record<MazeContent, number>>>;
  /** 시드 재시도 상한 */
  maxAttempts: number;
  /** 갈래마다 강적 (GDD 6-17 v6.430, 사용자 2026-12-08 "어느 갈림길로 가도 강적 만나게 하라니까"): 갈림길에서 나가는 갈래 구간(다음 갈림길·합류·목적지 전까지)이
   *  이 칸 수 이상이면 그 구간에 강적 칸 ≥ 1. 0 = 끔 (작은 던전·스토리) */
  eliteBranchMinLen?: number;
}

export interface Maze {
  /** 요청 시드 */
  seed: number;
  /** 검사를 통과한 시드 (seed + 재시도 수) */
  usedSeed: number;
  width: number;
  height: number;
  start: string;
  goal: string;
  goalKind: 'boss' | 'exit';
  cells: Record<string, MazeCell>;
}

export const mazeId = (x: number, y: number): string => `${x},${y}`;

/** 기본 규칙 (balance provisional.maze) 위에 덮어쓰기 */
export function mazeRules(over: Partial<MazeRules> = {}): MazeRules {
  const M = BALANCE.provisional.maze;
  return {
    contentChance: M.contentChance,
    weights: M.weights,
    eliteRestFrom: M.eliteRestFrom,
    forkFrom: M.forkFrom,
    forkGap: M.forkGap,
    branchesPerCell: M.branchesPerCell,
    branchMaxLen: M.branchMaxLen,
    goalBias: M.goalBias,
    minPerPath: M.minPerPath,
    maxAttempts: M.maxAttempts,
    eliteBranchMinLen: M.eliteBranchMinLen,
    ...over,
  };
}

/** 기본 모양 (balance provisional.maze.size) */
export function defaultMazeSpec(over: Partial<MazeSpec> = {}): MazeSpec {
  const M = BALANCE.provisional.maze;
  return { width: M.size[0], height: M.size[1], goalKind: 'boss', ...over };
}

function endsOf(spec: MazeSpec): { start: readonly [number, number]; goal: readonly [number, number] } {
  const start = spec.start ?? [spec.width - 1, Math.floor((spec.height - 1) / 2)];
  const goal = spec.goal ?? [0, Math.floor(spec.height / 2)];
  return { start, goal };
}

/** 미로 만들기 (결정적): 검사에 걸리면 시드 + 1 */
export function generateMaze(seed: number, spec: MazeSpec, rules: MazeRules = mazeRules()): Maze {
  if (!(spec.width >= 1 && spec.height >= 1 && Number.isInteger(spec.width) && Number.isInteger(spec.height))) throw new Error(`미로 크기가 이상하다 (${spec.width}×${spec.height})`);
  if (spec.width * spec.height < 2) throw new Error('미로는 칸이 2개 이상이어야 한다 (출발·목적지)');
  const { start, goal } = endsOf(spec);
  for (const [x, y] of [start, goal]) if (x < 0 || y < 0 || x >= spec.width || y >= spec.height) throw new Error(`출발·목적지가 격자 밖이다 (${x},${y})`);
  if (start[0] === goal[0] && start[1] === goal[1]) throw new Error('출발과 목적지가 같은 칸이다');
  for (let k = 0; k < rules.maxAttempts; k++) {
    const used = (seed + k) >>> 0;
    const m = tryGenerate(used, spec, rules);
    if (m && mazeErrors(m, rules).length === 0) return { ...m, seed };
  }
  throw new Error(`미로 생성 실패: 시드 ${seed}부터 ${rules.maxAttempts}번 (${spec.width}×${spec.height})`);
}

function neighbors(x: number, y: number, w: number, h: number): [number, number][] {
  const out: [number, number][] = [];
  for (const [dx, dy] of Object.values(MAZE_DIRS)) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < w && ny < h) out.push([nx, ny]);
  }
  return out;
}

function shuffle<T>(rng: Rng, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = nextInt(rng, i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** 큰 길: 출발 → 목적지 고리 지운 무작위 걸음 (goalBias 만큼 목적지 쪽으로 쏠림) */
function mainPath(rng: Rng, spec: MazeSpec, rules: MazeRules): [number, number][] {
  const { start, goal } = endsOf(spec);
  const path: [number, number][] = [[start[0], start[1]]];
  const at = new Map<string, number>([[mazeId(start[0], start[1]), 0]]);
  const cap = Math.max(10000, spec.width * spec.height * 400);
  for (let step = 0; step < cap; step++) {
    const [x, y] = path[path.length - 1]!;
    if (x === goal[0] && y === goal[1]) return path;
    const ns = neighbors(x, y, spec.width, spec.height);
    let pick: [number, number];
    // 오래 헤매면 쏠림을 키운다(큰 격자에서도 끝나게)
    const bias = Math.min(0.9, rules.goalBias + step / cap);
    if (nextFloat(rng) < bias) {
      const d = (p: [number, number]) => Math.abs(p[0] - goal[0]) + Math.abs(p[1] - goal[1]);
      const best = Math.min(...ns.map(d));
      const near = ns.filter((p) => d(p) === best);
      pick = near[nextInt(rng, near.length)]!;
    } else pick = ns[nextInt(rng, ns.length)]!;
    const id = mazeId(pick[0], pick[1]);
    const seen = at.get(id);
    if (seen !== undefined) {
      // 고리 지우기: 그 칸까지 되돌린다
      for (let i = path.length - 1; i > seen; i--) at.delete(mazeId(path[i]![0], path[i]![1]));
      path.length = seen + 1;
    } else {
      at.set(id, path.length);
      path.push(pick);
    }
  }
  // 상한까지 못 닿음(사실상 없음): 곧은 길로 마저 잇는다
  for (;;) {
    const [x, y] = path[path.length - 1]!;
    if (x === goal[0] && y === goal[1]) return path;
    const nx = x + Math.sign(goal[0] - x);
    const ny = nx !== x ? y : y + Math.sign(goal[1] - y);
    const id = mazeId(nx, ny);
    const seen = at.get(id);
    if (seen !== undefined) {
      for (let i = path.length - 1; i > seen; i--) at.delete(mazeId(path[i]![0], path[i]![1]));
      path.length = seen + 1;
    } else {
      at.set(id, path.length);
      path.push([nx, ny]);
    }
  }
}

function tryGenerate(seed: number, spec: MazeSpec, rules: MazeRules): Omit<Maze, 'seed'> & { seed: number } | null {
  const rng = createRng(seed);
  const { start, goal } = endsOf(spec);
  const w = spec.width;
  const h = spec.height;
  const route = mainPath(rng, spec, rules);
  const cells: Record<string, MazeCell> = {};
  /** 위상 순서(실수): 이음은 늘 작은 → 큰 */
  const ord = new Map<string, number>();
  route.forEach(([x, y], i) => {
    const id = mazeId(x, y);
    cells[id] = { id, x, y, kind: 'path', next: [] };
    ord.set(id, i);
    if (i > 0) cells[mazeId(route[i - 1]![0], route[i - 1]![1])]!.next.push(id);
  });
  const startId = mazeId(start[0], start[1]);
  const goalId = mazeId(goal[0], goal[1]);
  // 체크포인트: 큰 길 n칸마다 (출발·목적지 말고)
  const cpOrds: number[] = [];
  const every = spec.checkpointEvery ?? 0;
  if (every > 0) for (let i = every; i < route.length - 1; i += every) {
    cells[mazeId(route[i]![0], route[i]![1])]!.kind = 'checkpoint';
    cpOrds.push(i);
  }
  // 곁길: 길 위 한 칸 A 에서 빈 칸을 지나 더 앞쪽 칸 B 로 합쳐진다 (A < B, 체크포인트를 건너뛰지 않게)
  const tries = Math.max(0, Math.round(w * h * rules.branchesPerCell));
  for (let t = 0; t < tries; t++) {
    // 곁길 시작 칸 = 출발에서 forkFrom 걸음 이상인 칸만 (큰 길 순서 — 곁길 칸은 시작 칸보다 늘 뒤라 같이 지켜진다): 출발하자마자 갈림길 없음 (C.644)
    const ids = Object.keys(cells).filter((id) => id !== goalId && ord.get(id)! >= rules.forkFrom);
    const aId = ids[nextInt(rng, ids.length)]!;
    const a = cells[aId]!;
    const oa = ord.get(aId)!;
    const free = shuffle(rng, neighbors(a.x, a.y, w, h).filter(([x, y]) => !cells[mazeId(x, y)]));
    if (free.length === 0) continue;
    const first = free[0]!;
    // 무작위 깊이 우선으로 빈 칸을 지나며, 앞쪽 칸(B)에 붙을 수 있는 곳을 찾는다
    const trail: [number, number][] = [first];
    const used = new Set<string>([mazeId(first[0], first[1])]);
    let joined: string | null = null;
    for (let guard = 0; guard < rules.branchMaxLen * 6 && trail.length > 0; guard++) {
      const [x, y] = trail[trail.length - 1]!;
      const around = shuffle(rng, neighbors(x, y, w, h));
      const target = around
        .map(([nx, ny]) => mazeId(nx, ny))
        .find((id) => {
          if (!cells[id] || id === aId) return false;
          const ob = ord.get(id)!;
          if (ob <= oa) return false;
          if (cpOrds.some((c) => oa < c && c < ob)) return false;
          // 곧바로 A 의 다음 칸으로 합치는 한 칸 곁길은 고를 맛이 없다 — 두 칸 이상이거나 더 멀리 합칠 때만
          return trail.length >= 2 || ob - oa >= 2;
        });
      if (target && trail.length >= 1) {
        joined = target;
        break;
      }
      if (trail.length >= rules.branchMaxLen) {
        trail.pop();
        continue;
      }
      const go = around.find(([nx, ny]) => !cells[mazeId(nx, ny)] && !used.has(mazeId(nx, ny)));
      if (go) {
        used.add(mazeId(go[0], go[1]));
        trail.push(go);
      } else trail.pop();
    }
    if (!joined || trail.length === 0) continue;
    const ob = ord.get(joined)!;
    let prev = aId;
    const added: string[] = [];
    trail.forEach(([x, y], i) => {
      const id = mazeId(x, y);
      cells[id] = { id, x, y, kind: 'path', next: [] };
      ord.set(id, oa + ((ob - oa) * (i + 1)) / (trail.length + 1));
      cells[prev]!.next.push(id);
      added.push(id);
      prev = id;
    });
    cells[prev]!.next.push(joined);
    // 갈림길 사이 간격 (v6.476): 이 곁길로 갈림길이 가까이 붙으면 곁길을 되돌린다
    if ((rules.forkGap ?? 0) > 0 && forkGapErrors(cells, rules.forkGap!).length > 0) {
      for (const id of added) {
        delete cells[id];
        ord.delete(id);
      }
      a.next.pop();
    }
  }
  cells[startId]!.kind = 'start';
  cells[goalId]!.kind = spec.goalKind ?? 'boss';
  // 이음 순서를 방향 순서로 고정(결정적 · 카드 순서)
  const dirOrder = (from: MazeCell, to: string): number => {
    const c = cells[to]!;
    const d = dirOf(from, c);
    return ['up', 'right', 'down', 'left'].indexOf(d);
  };
  for (const c of Object.values(cells)) c.next.sort((p, q) => dirOrder(c, p) - dirOrder(c, q));
  // 내용 칸
  const dist = stepsFromStart(cells, startId);
  const W = Object.entries(rules.weights) as [MazeContent, number][];
  const sorted = Object.values(cells).sort((p, q) => ord.get(p.id)! - ord.get(q.id)!);
  for (const c of sorted) {
    if (c.kind !== 'path') continue;
    if (nextFloat(rng) >= rules.contentChance) continue;
    const late = (dist.get(c.id) ?? 0) >= rules.eliteRestFrom;
    const pool = W.filter(([k, wt]) => wt > 0 && (late || (k !== 'elite' && k !== 'rest')));
    const total = pool.reduce((s, [, wt]) => s + wt, 0);
    if (total <= 0) continue;
    let r = nextFloat(rng) * total;
    for (const [k, wt] of pool) {
      r -= wt;
      if (r < 0) {
        c.kind = k;
        break;
      }
    }
  }
  // 어느 길이든 종류 ≥ n 보정: 가장 적은 길 위의 빈 칸 하나를 그 종류로, 채워질 때까지
  for (const [kind, need] of Object.entries(rules.minPerPath) as [MazeContent, number][]) {
    for (let guard = 0; guard < 200; guard++) {
      const m = { cells, start: startId, goal: goalId };
      if (mazeKindRange(m, kind).min >= need) break;
      const route2 = minKindRoute(m, kind);
      const late = (id: string) => kind !== 'elite' && kind !== 'rest' || (dist.get(id) ?? 0) >= rules.eliteRestFrom;
      const spots = route2.filter((id) => cells[id]!.kind === 'path' && late(id));
      if (spots.length === 0) break; // 못 채움 — 검사가 잡는다(시드 + 1)
      cells[spots[nextInt(rng, spots.length)]!]!.kind = kind;
    }
  }
  // 갈래마다 강적 (v6.430): 갈림길의 각 갈래 구간에 강적이 없으면 그 구간의 빈 길(없으면 전투) 칸 하나를 강적으로 — 출발 쪽 eliteRestFrom 걸음 안은 빼고
  const minLen = rules.eliteBranchMinLen ?? 0;
  if (minLen > 0) {
    const m = { cells, goal: goalId };
    for (const c of sorted) {
      if (c.next.length < 2) continue;
      for (const n of c.next) {
        const seg = mazeSegment(m, n).filter((id) => id !== goalId);
        if (seg.length < minLen || seg.some((id) => cells[id]!.kind === 'elite')) continue;
        const ok = (k: string) => seg.filter((id) => cells[id]!.kind === k && (dist.get(id) ?? 0) >= rules.eliteRestFrom);
        const spots = ok('path').length ? ok('path') : ok('battle');
        if (spots.length) cells[spots[nextInt(rng, spots.length)]!]!.kind = 'elite';
      }
    }
  }
  return { seed, usedSeed: seed, width: w, height: h, start: startId, goal: goalId, goalKind: spec.goalKind ?? 'boss', cells };
}

/** 두 이웃 칸 사이 방향 */
export function dirOf(from: Pick<MazeCell, 'x' | 'y'>, to: Pick<MazeCell, 'x' | 'y'>): MazeDir {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 1 && dy === 0) return 'right';
  if (dx === -1 && dy === 0) return 'left';
  if (dx === 0 && dy === 1) return 'down';
  if (dx === 0 && dy === -1) return 'up';
  throw new Error(`이웃 칸이 아니다 (${from.x},${from.y} → ${to.x},${to.y})`);
}

/** 출발에서 각 칸까지 가장 짧은 걸음 수 */
function stepsFromStart(cells: Record<string, MazeCell>, start: string): Map<string, number> {
  const d = new Map<string, number>([[start, 0]]);
  const q = [start];
  while (q.length) {
    const id = q.shift()!;
    for (const n of cells[id]!.next) if (!d.has(n)) {
      d.set(n, d.get(id)! + 1);
      q.push(n);
    }
  }
  return d;
}

/** 위상 정렬 (순환이 있으면 null) */
export function mazeTopo(m: Pick<Maze, 'cells'>): string[] | null {
  const indeg = new Map<string, number>();
  for (const id of Object.keys(m.cells)) indeg.set(id, 0);
  for (const c of Object.values(m.cells)) for (const n of c.next) indeg.set(n, (indeg.get(n) ?? 0) + 1);
  const q = [...indeg].filter(([, v]) => v === 0).map(([k]) => k).sort();
  const out: string[] = [];
  while (q.length) {
    const id = q.shift()!;
    out.push(id);
    for (const n of m.cells[id]?.next ?? []) {
      indeg.set(n, indeg.get(n)! - 1);
      if (indeg.get(n) === 0) q.push(n);
    }
  }
  return out.length === indeg.size ? out : null;
}

/** 출발 → 목적지 모든 길 중 그 종류 칸 수의 최소·최대 (목적지 칸 자신 포함) */
export function mazeKindRange(m: Pick<Maze, 'cells' | 'start' | 'goal'>, kind: MazeKind): { min: number; max: number } {
  const topo = mazeTopo(m) ?? [];
  const lo = new Map<string, number>();
  const hi = new Map<string, number>();
  for (const id of [...topo].reverse()) {
    const c = m.cells[id]!;
    const own = c.kind === kind ? 1 : 0;
    if (id === m.goal) {
      lo.set(id, own);
      hi.set(id, own);
      continue;
    }
    const ns = c.next.filter((n) => lo.has(n));
    if (ns.length === 0) {
      lo.set(id, Infinity);
      hi.set(id, -Infinity);
      continue;
    }
    lo.set(id, own + Math.min(...ns.map((n) => lo.get(n)!)));
    hi.set(id, own + Math.max(...ns.map((n) => hi.get(n)!)));
  }
  return { min: lo.get(m.start) ?? 0, max: hi.get(m.start) ?? 0 };
}

/** 그 종류가 가장 적은 길 하나 (보정용) */
function minKindRoute(m: Pick<Maze, 'cells' | 'start' | 'goal'>, kind: MazeKind): string[] {
  const topo = mazeTopo(m) ?? [];
  const lo = new Map<string, number>();
  for (const id of [...topo].reverse()) {
    const c = m.cells[id]!;
    const own = c.kind === kind ? 1 : 0;
    if (id === m.goal) lo.set(id, own);
    else lo.set(id, own + Math.min(...c.next.map((n) => lo.get(n) ?? Infinity)));
  }
  const route = [m.start];
  let at = m.start;
  for (let guard = 0; at !== m.goal && guard < topo.length; guard++) {
    const c = m.cells[at]!;
    at = c.next.reduce((b, n) => ((lo.get(n) ?? Infinity) < (lo.get(b) ?? Infinity) ? n : b), c.next[0]!);
    route.push(at);
  }
  return route;
}

/** 출발 → 목적지 길 길이(걸음 수) 최소·최대 */
export function mazeLengthRange(m: Pick<Maze, 'cells' | 'start' | 'goal'>): { min: number; max: number } {
  const topo = mazeTopo(m) ?? [];
  const lo = new Map<string, number>();
  const hi = new Map<string, number>();
  for (const id of [...topo].reverse()) {
    const c = m.cells[id]!;
    if (id === m.goal) {
      lo.set(id, 0);
      hi.set(id, 0);
      continue;
    }
    lo.set(id, 1 + Math.min(...c.next.map((n) => lo.get(n) ?? Infinity)));
    hi.set(id, 1 + Math.max(...c.next.map((n) => hi.get(n) ?? -Infinity)));
  }
  return { min: lo.get(m.start) ?? 0, max: hi.get(m.start) ?? 0 };
}

/** 검사: 빈 목록 = 통과 */
export function mazeErrors(m: Maze, rules: MazeRules = mazeRules()): string[] {
  const errs: string[] = [];
  const ids = Object.keys(m.cells);
  if (!m.cells[m.start]) errs.push('출발 칸 없음');
  if (!m.cells[m.goal]) errs.push('목적지 칸 없음');
  if (errs.length) return errs;
  for (const c of Object.values(m.cells)) {
    if (c.id !== mazeId(c.x, c.y)) errs.push(`칸 id 어긋남 ${c.id}`);
    if (c.x < 0 || c.y < 0 || c.x >= m.width || c.y >= m.height) errs.push(`격자 밖 ${c.id}`);
    for (const n of c.next) {
      const t = m.cells[n];
      if (!t) {
        errs.push(`없는 칸으로 이음 ${c.id}→${n}`);
        continue;
      }
      if (Math.abs(t.x - c.x) + Math.abs(t.y - c.y) !== 1) errs.push(`사방 이웃이 아닌 이음 ${c.id}→${n}`);
    }
    if (new Set(c.next).size !== c.next.length) errs.push(`겹친 이음 ${c.id}`);
    if (c.id === m.goal && c.next.length > 0) errs.push('목적지에서 나가는 길이 있음');
    if (c.id !== m.goal && c.next.length === 0) errs.push(`막다른 길 ${c.id}`);
  }
  if (!mazeTopo(m)) errs.push('되돌아가는 고리가 있음(순환)');
  const reach = stepsFromStart(m.cells, m.start);
  for (const id of ids) if (!reach.has(id)) errs.push(`출발에서 못 닿는 칸 ${id}`);
  // 첫 갈림길 (GDD 6-17 v6.371·v6.457): 출발에서 forkFrom 걸음 안쪽 칸은 갈림길이 아니다
  for (const c of Object.values(m.cells)) if (c.next.length >= 2 && (reach.get(c.id) ?? 0) < rules.forkFrom) errs.push(`출발 ${reach.get(c.id)}걸음 칸이 갈림길 ${c.id}`);
  // 갈림길 사이 간격 (GDD 6-18 v6.476): 어떤 길로 가든 두 갈림길 사이 일반 칸 ≥ forkGap
  if ((rules.forkGap ?? 0) > 0) errs.push(...forkGapErrors(m.cells, rules.forkGap!));
  if (errs.length) return errs;
  for (const [kind, need] of Object.entries(rules.minPerPath) as [MazeContent, number][]) {
    if (mazeKindRange(m, kind).min < need) errs.push(`어느 길에 ${kind} < ${need}`);
  }
  // 체크포인트는 모든 길이 지나야 한다 (빼면 목적지에 못 닿음)
  for (const c of Object.values(m.cells)) {
    if (c.kind !== 'checkpoint') continue;
    const seen = new Set<string>([m.start]);
    const q = [m.start];
    while (q.length) {
      const id = q.shift()!;
      for (const n of m.cells[id]!.next) if (n !== c.id && !seen.has(n)) {
        seen.add(n);
        q.push(n);
      }
    }
    if (seen.has(m.goal)) errs.push(`체크포인트를 건너뛰는 길이 있음 ${c.id}`);
  }
  return errs;
}

/** 갈림길 사이 간격 검사 (GDD 6-18 v6.476): 갈림길(나가는 길 ≥ 2)에서 길을 따라 gap 걸음 안에 또 갈림길이 있으면 오류 — 사이 일반 칸 < gap. 빈 목록 = 통과 */
export function forkGapErrors(cells: Readonly<Record<string, Pick<MazeCell, 'next'>>>, gap: number): string[] {
  const errs: string[] = [];
  if (gap <= 0) return errs;
  for (const [id, c] of Object.entries(cells)) {
    if (c.next.length < 2) continue;
    let front = [...c.next];
    const seen = new Set<string>(front);
    for (let d = 1; d <= gap && front.length; d++) {
      const hit = front.find((n) => (cells[n]?.next.length ?? 0) >= 2);
      if (hit) {
        errs.push(`갈림길 ${id} → ${hit} 사이 일반 칸 ${d - 1} < ${gap}`);
        break;
      }
      const nx: string[] = [];
      for (const n of front) for (const k of cells[n]?.next ?? []) if (!seen.has(k)) {
        seen.add(k);
        nx.push(k);
      }
      front = nx;
    }
  }
  return errs;
}

/** 길을 따라 두 갈림길 사이 일반 칸 수의 최솟값 (갈림길이 2개 미만이면 Infinity) — 테스트·측정 */
export function mazeMinForkGap(m: Pick<Maze, 'cells'>): number {
  let best = Infinity;
  for (const c of Object.values(m.cells)) {
    if (c.next.length < 2) continue;
    const dist = new Map<string, number>(c.next.map((n) => [n, 1]));
    const q = [...c.next];
    while (q.length) {
      const at = q.shift()!;
      const d = dist.get(at)!;
      if (d - 1 >= best) continue;
      if (m.cells[at]!.next.length >= 2) {
        best = Math.min(best, d - 1);
        continue;
      }
      for (const n of m.cells[at]!.next) if (!dist.has(n)) {
        dist.set(n, d + 1);
        q.push(n);
      }
    }
  }
  return best;
}

/** 지금 칸에서 갈 수 있는 칸 (갈래) */
export function mazeChoices(m: Pick<Maze, 'cells'>, at: string): string[] {
  return [...(m.cells[at]?.next ?? [])];
}

/** 갈래 구간: 그 칸부터 다음 갈림길(나가는 길 ≥ 2)·합류(들어오는 길 ≥ 2) 전까지 또는 목적지까지 */
export function mazeSegment(m: Pick<Maze, 'cells' | 'goal'>, first: string): string[] {
  const indeg = new Map<string, number>();
  for (const c of Object.values(m.cells)) for (const n of c.next) indeg.set(n, (indeg.get(n) ?? 0) + 1);
  const out = [first];
  let at = first;
  for (let guard = 0; guard < 100000; guard++) {
    const c = m.cells[at]!;
    if (at === m.goal || c.next.length !== 1) break;
    const n = c.next[0]!;
    if ((indeg.get(n) ?? 0) >= 2) break;
    out.push(n);
    at = n;
  }
  return out;
}

/** 기척 힌트 종류 (GDD 6-17 v6.313 확정 — 사용자 "길이 긺이랑 빈길만 뺴고 그렇게 넣자. 말투 그냥 통일해"): 강적·전투 많음·보물·휴식 4가지.
 *  힌트는 바로 다음 칸이 아니라 그 갈래 전체(다음 갈림길·합류까지 구간)의 가장 두드러진 것 하나. 두드러진 것이 없으면 힌트 없음. 문구는 data/maze/hints.json */
export const MAZE_HINTS = ['elite', 'battles', 'treasure', 'rest'] as const;
export type MazeHintKind = (typeof MAZE_HINTS)[number];

export interface MazeHint {
  /** 힌트 종류 (없으면 null — 카드에 힌트 줄 없음) */
  kind: MazeHintKind | null;
  /** 같은 뜻 문구 여러 개 중 고를 번호(시드 + 칸 — 결정적) */
  variant: number;
  /** 구간 칸 수 */
  cells: number;
  /** 구간이 목적지에 닿음 (카드 '보스 쪽'과 별개 — 표시는 화면이 정함) */
  reachesGoal: boolean;
}

/** 갈래 하나(지금 칸 → 그 이웃 칸)의 기척. 우선 = 강적 > 보물 > 휴식 > 전투 2개 이상 */
export function mazeHint(m: Pick<Maze, 'cells' | 'goal' | 'usedSeed'>, from: string, to: string): MazeHint {
  const seg = mazeSegment(m, to);
  const kinds = seg.map((id) => m.cells[id]!.kind);
  const n = (k: MazeKind) => kinds.filter((x) => x === k).length;
  const kind: MazeHintKind | null = n('elite') > 0 ? 'elite' : n('treasure') > 0 ? 'treasure' : n('rest') > 0 ? 'rest' : n('battle') >= 2 ? 'battles' : null;
  let hsh = (m.usedSeed ^ 0x9e3779b9) >>> 0;
  for (const ch of `${from}>${to}`) hsh = Math.imul(hsh ^ ch.charCodeAt(0), 16777619) >>> 0;
  return { kind, variant: hsh % 997, cells: seg.length, reachesGoal: seg.includes(m.goal) };
}

/** 그 방향이 목적지에 가까워지나 (맨해튼 거리) — 카드 '보스 쪽' 표시 */
export function towardGoal(m: Pick<Maze, 'cells' | 'goal'>, from: string, to: string): boolean {
  const g = m.cells[m.goal]!;
  const a = m.cells[from]!;
  const b = m.cells[to]!;
  return Math.abs(b.x - g.x) + Math.abs(b.y - g.y) < Math.abs(a.x - g.x) + Math.abs(a.y - g.y);
}

// ── 스토리 모험 고정 맵 검사 도구 (GDD 6-17 v6.466, C.736 — scripts/build-story-maps.ts·테스트) ──

/** 갈림길 수 (나가는 길 ≥ 2 인 칸) */
export function mazeForkCount(m: Pick<Maze, 'cells'>): number {
  return Object.values(m.cells).filter((c) => c.next.length >= 2).length;
}

/** 모든 길이 지나는 칸 (출발·목적지 말고): 그 칸을 빼면 목적지에 못 닿는다 */
export function mazeChokeCells(m: Pick<Maze, 'cells' | 'start' | 'goal'>): string[] {
  const out: string[] = [];
  for (const id of Object.keys(m.cells)) {
    if (id === m.start || id === m.goal) continue;
    const seen = new Set<string>([m.start]);
    const q = [m.start];
    while (q.length) {
      const at = q.shift()!;
      for (const n of m.cells[at]!.next) if (n !== id && !seen.has(n)) {
        seen.add(n);
        q.push(n);
      }
    }
    if (!seen.has(m.goal)) out.push(id);
  }
  return out;
}

/** 그 칸에서 목적지까지 걸음 수 최소·최대 */
export function mazeStepsToGoal(m: Pick<Maze, 'cells' | 'start' | 'goal'>, from: string): { min: number; max: number } {
  return mazeLengthRange({ cells: m.cells, start: from, goal: m.goal });
}

/** 갈래마다 강적 (v6.430) 검사: 갈래 구간이 eliteBranchMinLen 칸 이상인데 강적이 없으면 오류. 빈 목록 = 통과 */
export function mazeBranchEliteErrors(m: Pick<Maze, 'cells' | 'goal'>, rules: MazeRules = mazeRules()): string[] {
  const minLen = rules.eliteBranchMinLen ?? 0;
  const errs: string[] = [];
  if (minLen <= 0) return errs;
  for (const c of Object.values(m.cells)) {
    if (c.next.length < 2) continue;
    for (const n of c.next) {
      const seg = mazeSegment(m, n).filter((id) => id !== m.goal);
      if (seg.length >= minLen && !seg.some((id) => m.cells[id]!.kind === 'elite')) errs.push(`강적 없는 갈래 ${c.id}→${n}`);
    }
  }
  return errs;
}
