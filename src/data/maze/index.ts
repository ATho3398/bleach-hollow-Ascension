// 미로 기척 힌트 문구 (GDD 6-17 v6.313, C.604): 힌트 종류 → 같은 뜻 문구 여러 개. 두 종족 같은 말투(종족 설정 분리 안 함 — 사용자 "말투 그냥 통일해")
import raw from './hints.json';
import { MAZE_HINTS, type MazeHint, type MazeHintKind } from '../../engine/expedition/maze';

const table = raw as unknown as Record<string, unknown>;
export const MAZE_HINT_TEXT: Readonly<Record<MazeHintKind, readonly string[]>> = Object.fromEntries(
  MAZE_HINTS.map((k) => {
    const v = table[k];
    if (!(Array.isArray(v) && v.length >= 2 && v.every((x) => typeof x === 'string' && x.length > 0))) throw new Error(`maze/hints.json: ${k} = 같은 뜻 문구 2개 이상`);
    return [k, v as string[]];
  }),
) as Record<MazeHintKind, string[]>;

/** 카드에 쓸 힌트 한 줄 (없으면 null — 두드러진 것이 없는 갈래) */
export function mazeHintText(h: Pick<MazeHint, 'kind' | 'variant'> | null): string | null {
  if (!h || !h.kind) return null;
  const pool = MAZE_HINT_TEXT[h.kind];
  return pool[h.variant % pool.length]!;
}
