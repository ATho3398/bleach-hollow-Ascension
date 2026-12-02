// 미로 기척 힌트 문구 (GDD 6-17 v6.313, C.604 → C.608): 힌트 종류 → 문구 목록(지금은 사용자 승인 문구 1줄씩 — 더 받으면 무작위 하나). 두 종족 같은 말투(사용자 "말투 그냥 통일해")
import raw from './hints.json';
import dungeonsRaw from './dungeons.json';
import { MAZE_HINTS, defaultMazeSpec, type MazeHint, type MazeHintKind, type MazeSpec } from '../../engine/expedition/maze';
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

/** 고정 던전 (GDD 6-17 ⑪·⑫): 시드 고정 미로 — 간 칸 기억·체크포인트 이어하기 */
export interface MazeDungeon {
  id: string;
  name: string;
  /** 고정 시드 (같은 시드 = 같은 미로) */
  seed: number;
  spec: MazeSpec;
  /** 시험용 (화면 목록에 안 나옴) */
  test?: boolean;
}

function readDungeons(): MazeDungeon[] {
  const list = (dungeonsRaw as unknown as { dungeons: unknown }).dungeons;
  if (!Array.isArray(list)) throw new Error('maze/dungeons.json: dungeons 목록');
  return list.map((d, i) => {
    const r = d as Record<string, unknown>;
    const sp = (r.spec ?? {}) as Record<string, unknown>;
    if (typeof r.id !== 'string' || typeof r.name !== 'string' || !Number.isInteger(r.seed)) throw new Error(`maze/dungeons.json ${i}: id·name·seed`);
    if (!(Number.isInteger(sp.width) && Number.isInteger(sp.height) && (sp.width as number) >= 1 && (sp.height as number) >= 1)) throw new Error(`maze/dungeons.json ${r.id}: spec 너비·높이`);
    return { id: r.id, name: r.name, seed: r.seed as number, spec: sp as unknown as MazeSpec, ...(r.test === true ? { test: true } : {}) };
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
