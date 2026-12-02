// 미로 기척 힌트 문구 (GDD 6-17 v6.313, C.604 → C.609): 힌트 종류 → 문구 목록(지금은 사용자 승인 문구 1줄씩 — 더 받으면 무작위 하나). 두 종족 같은 말투(사용자 "말투 그냥 통일해")
import raw from './hints.json';
import dungeonsRaw from './dungeons.json';
import { MAZE_HINTS, defaultMazeSpec, mazeErrors, mazeId, mazeRules, type Maze, type MazeCell, type MazeHint, type MazeHintKind, type MazeKind, type MazeSpec } from '../../engine/expedition/maze';
import { getGround } from '../grounds';

const table = raw as unknown as Record<string, unknown>;
export const MAZE_HINT_TEXT: Readonly<Record<MazeHintKind, readonly string[]>> = Object.fromEntries(
  MAZE_HINTS.map((k) => {
    const v = table[k];
    if (!(Array.isArray(v) && v.length >= 1 && v.every((x) => typeof x === 'string' && x.length > 0))) throw new Error(`maze/hints.json: ${k} = 문구 1개 이상`);
    return [k, v as string[]];
  }),
) as Record<MazeHintKind, string[]>;

/** 카드에 쓸 힌트 한 줄 (없으면 null — 두드러진 것이 없는 갈래) */
export function mazeHintText(h: Pick<MazeHint, 'kind' | 'variant'> | null): string | null {
  if (!h || !h.kind) return null;
  const pool = MAZE_HINT_TEXT[h.kind];
  return pool[h.variant % pool.length]!;
}

/** 고정 던전 (GDD 6-17 11·12번): 시드 고정 미로 — 간 칸 기억·체크포인트 이어하기. layout 이 있으면 생성기 대신 손으로 짠 길(튜토리얼 미로, C.611) */
export interface MazeDungeon {
  id: string;
  name: string;
  /** 고정 시드 (같은 시드 = 같은 미로) */
  seed: number;
  spec: MazeSpec;
  /** 시험용·전용 (화면 목록에 안 나옴) */
  test?: boolean;
  /** 손으로 짠 길: 칸마다 [x, y]·종류·앞으로 가는 이웃 칸들 (C.611) */
  layout?: Maze;
  /** 이 던전 보물 방에서 나오는 것 (C.617 v6.333 — 튜토리얼 구급상자·첫 끼니. 옛 보급 칸 C.611): 물건 id → 개수, 먹이 id → 개수. 이미 그만큼 가졌으면 안 준다 */
  supply?: { items: Record<string, number>; food: Record<string, number> };
}

const LAYOUT_KINDS: readonly MazeKind[] = ['start', 'path', 'battle', 'elite', 'event', 'rest', 'treasure', 'checkpoint', 'boss', 'exit', 'supply'];

function readLayout(id: string, seed: number, spec: MazeSpec, raw: unknown): Maze {
  if (!Array.isArray(raw)) throw new Error(`maze/dungeons.json ${id}: layout 목록`);
  const xy = (v: unknown): [number, number] => {
    if (!(Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n)))) throw new Error(`maze/dungeons.json ${id}: 칸 [x, y]`);
    return [v[0] as number, v[1] as number];
  };
  const cells: Record<string, MazeCell> = {};
  for (const c of raw as Record<string, unknown>[]) {
    const [x, y] = xy(c.at);
    if (!LAYOUT_KINDS.includes(c.kind as MazeKind)) throw new Error(`maze/dungeons.json ${id}: 칸 종류 ${String(c.kind)}`);
    cells[mazeId(x, y)] = { id: mazeId(x, y), x, y, kind: c.kind as MazeKind, next: (Array.isArray(c.next) ? c.next : []).map((n) => mazeId(...xy(n))) };
  }
  const [sx, sy] = spec.start ?? [spec.width - 1, 0];
  const [gx, gy] = spec.goal ?? [0, 0];
  const m: Maze = { seed, usedSeed: seed, width: spec.width, height: spec.height, start: mazeId(sx, sy), goal: mazeId(gx, gy), goalKind: spec.goalKind ?? 'exit', cells };
  const errs = mazeErrors(m, mazeRules({ minPerPath: {} }));
  if (errs.length) throw new Error(`maze/dungeons.json ${id}: 길 검사 ${errs.join(', ')}`);
  return m;
}

function readDungeons(): MazeDungeon[] {
  const list = (dungeonsRaw as unknown as { dungeons: unknown }).dungeons;
  if (!Array.isArray(list)) throw new Error('maze/dungeons.json: dungeons 목록');
  return list.map((d, i) => {
    const r = d as Record<string, unknown>;
    const sp = (r.spec ?? {}) as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.name !== 'string' || !Number.isInteger(r.seed)) throw new Error(`maze/dungeons.json ${i}: id·name·seed`);
    if (!(Number.isInteger(sp.width) && Number.isInteger(sp.height) && (sp.width as number) >= 1 && (sp.height as number) >= 1)) throw new Error(`maze/dungeons.json ${r.id}: spec 너비·높이`);
    const spec = sp as unknown as MazeSpec;
    const sup = r.supply as Record<string, unknown> | undefined;
    const num = (o: unknown): Record<string, number> => Object.fromEntries(Object.entries((o ?? {}) as Record<string, unknown>).filter(([, v]) => Number.isInteger(v) && (v as number) > 0)) as Record<string, number>;
    return {
      id: r.id, name: r.name, seed: r.seed as number, spec,
      ...(r.test === true ? { test: true } : {}),
      ...(r.layout !== undefined ? { layout: readLayout(r.id, r.seed as number, spec, r.layout) } : {}),
      ...(sup ? { supply: { items: num(sup.items), food: num(sup.food) } } : {}),
    };
  });
}
export const MAZE_DUNGEONS: readonly MazeDungeon[] = readDungeons();

export function getMazeDungeon(id: string): MazeDungeon | null {
  return MAZE_DUNGEONS.find((d) => d.id === id) ?? null;
}

/** 사냥터의 미로 모양: grounds.json maze(부분 덮어쓰기) 위에 기본값 (balance provisional.maze.size) */
export function groundMazeSpec(groundId: string): MazeSpec {
  let over: Partial<MazeSpec> = {};
  try {
    over = (getGround(groundId).maze ?? {}) as Partial<MazeSpec>;
  } catch {
    over = {};
  }
  return defaultMazeSpec(over);
}
