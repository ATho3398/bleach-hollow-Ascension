// 스토리 모험 바퀴별 고정 맵 만들기 (GDD 6-17 v6.476, C.746 — 사용자 2026-12-09 "스토리모험은 맵 그냥 정해두랬지. 선택지가 왜나와"):
// 스테이지·바퀴마다 갈림길 0개인 외길(격자 안에서 꺾인 뱀길)을 한 번 만들어 src/data/adventure/maps/ch<N>.json 에 굳힌다. 옛 C.736 갈림길 맵 대체.
// 실행: npx vite-node scripts/build-story-maps.ts            — 굳힌 맵이 없는 스테이지·바퀴만 채운다(있는 맵은 그대로)
//       npx vite-node scripts/build-story-maps.ts -- --rebuild [--only=1-1,1-2]  — 다시 만든다(맵이 바뀐다 — 마스터 지시 때만)
// 규칙 (balance provisional.adventure.stageMap): 한 바퀴 걸음 = lapSteps[스테이지] · 출발 = 오른쪽 위(짝수 바퀴는 오른쪽 아래 — 바퀴마다 모양이 뒤집힘)에서 왼쪽으로 · 줄 사이 한 칸 이음 ·
//   내용 칸 = 챕터 contentChance 비율로 뽑고(휴식 가중치 = restWeight, 강적·휴식은 stageMap.eliteRestFrom 걸음부터, 바퀴마다 minPerLap — 강적 ≥ 1) 전투+강적 수가 lapFights 에 가장 가까운 시드 ·
//   마지막 바퀴 끝방 = 보스방(앞 칸 휴식 고정 없음 — C.837 v6.552) · 그 전 바퀴 끝방 = 출구(바퀴 끝 창).
//   C.837: 시드 소금 'line' → 'line2' · C.843: → 'line3'(맵이 바뀌어 옛 맵 위 진행 중 판은 시드가 달라 reseatStoryBranch 가 새 맵으로 옮겨 앉힘) ·
//   C.848: elitePerStage 스테이지(1챕터) = 강적 수 고정(첫 바퀴), 바퀴마다 강적 끔, 소금 'line4'
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BALANCE } from '../src/config/balance';
import { CHAPTERS, stageMapSeed, type StageDef } from '../src/data/adventure';
import { encodeStageMap, type EncodedStageMap, type StageMapFile } from '../src/data/adventure/maps';
import { createRng, nextFloat, nextInt } from '../src/engine/rng';
import { MAZE_CONTENT, mazeErrors, mazeForkCount, mazeId, mazeRules, type Maze, type MazeCell, type MazeContent } from '../src/engine/expedition/maze';

const args = process.argv.slice(2).join(' ');
const REBUILD = /--rebuild/.test(args);
const ONLY = /--only=([\d,-]+)/.exec(args)?.[1]?.split(',') ?? null;
const SM = BALANCE.provisional.adventure.stageMap;
const MZ = BALANCE.provisional.maze;
const DIR = resolve(process.cwd(), 'src/data/adventure/maps');

/** 뱀길 칸 좌표 (출발 → 끝방, 칸 수 = 걸음 + 1): 줄 k 개, 줄 너비 w, 줄 사이 이음 한 칸. flip = 아래에서 위로 */
export function snakeCells(steps: number, flip: boolean): { w: number; h: number; path: [number, number][] } {
  const n = steps + 1;
  // 칸 수 ≈ k × w, 높이 2k − 1 ≈ aspect × w → k ≈ √(n × aspect / 2)
  const k = Math.max(1, Math.round(Math.sqrt((n * SM.aspect) / 2)));
  const w = Math.max(2, Math.ceil((n - (k - 1)) / k));
  const raw: [number, number][] = [];
  for (let lane = 0; raw.length < n; lane++) {
    const y = lane * 2;
    const leftward = lane % 2 === 0;
    for (let i = 0; i < w && raw.length < n; i++) raw.push([leftward ? w - 1 - i : i, y]);
    if (raw.length < n) raw.push([leftward ? 0 : w - 1, y + 1]);
  }
  const h = Math.max(...raw.map(([, y]) => y)) + 1;
  const path = raw.map(([x, y]) => [x, flip ? h - 1 - y : y] as [number, number]);
  return { w, h, path };
}

/** 굳힌 외길 맵 검사 규칙 = 미로 규칙 + 바퀴마다 최소 칸 = stageMap.minPerLap (C.837) — elitePerStage 스테이지는 강적 최소 없음 (C.848) */
export const storyMapRules = (stageId?: string) => {
  const fixed = stageId !== undefined && SM.elitePerStage[stageId] !== undefined;
  const { elite: _e, ...rest } = SM.minPerLap;
  return mazeRules({ minPerPath: fixed ? rest : SM.minPerLap });
};

const fightsOf = (m: Maze) => Object.values(m.cells).filter((c) => c.kind === 'battle' || c.kind === 'elite').length;

/** 외길 한 바퀴: 시드로 내용 칸을 뽑는다 (결정적) */
export function lineLap(seed: number, steps: number, chapter: number, lap: number, last: boolean, elites: number | null = null): Maze {
  const { w, h, path } = snakeCells(steps, lap % 2 === 0);
  const rng = createRng(seed);
  const ids = path.map(([x, y]) => mazeId(x, y));
  const cells: Record<string, MazeCell> = {};
  ids.forEach((id, i) => {
    const [x, y] = path[i]!;
    cells[id] = { id, x, y, kind: i === 0 ? 'start' : i === ids.length - 1 ? (last ? 'boss' : 'exit') : 'path', next: i < ids.length - 1 ? [ids[i + 1]!] : [] };
  });
  const chance = SM.contentChance[chapter - 1] ?? MZ.contentChance;
  // elites = 이 바퀴 강적 수 고정 (C.848 elitePerStage): 무작위 강적 칸 없음 → 뽑은 뒤 eliteRestFrom 걸음부터의 전투 칸(없으면 빈 길)을 강적으로
  const W = MAZE_CONTENT.map((k) => [k, k === 'rest' ? SM.restWeight : MZ.weights[k]] as [MazeContent, number]).filter(([k, v]) => v > 0 && !(elites !== null && k === 'elite'));
  for (let i = 1; i < ids.length - 1; i++) {
    if (nextFloat(rng) >= chance) continue;
    const pool = W.filter(([k]) => i >= SM.eliteRestFrom || (k !== 'elite' && k !== 'rest'));
    let r = nextFloat(rng) * pool.reduce((a, [, v]) => a + v, 0);
    for (const [k, v] of pool) {
      r -= v;
      if (r < 0) {
        cells[ids[i]!]!.kind = k;
        break;
      }
    }
  }
  for (let n = 0; elites !== null && n < elites; n++) {
    const late = (k: string) => ids.filter((id, i) => i >= SM.eliteRestFrom && i < ids.length - 1 && cells[id]!.kind === k);
    const spots = late('battle').length ? late('battle') : late('path');
    if (!spots.length) break;
    cells[spots[nextInt(rng, spots.length)]!]!.kind = 'elite';
  }
  // 바퀴마다 minPerLap (빈 길 칸 하나를 그 종류로 — C.837: 강적만, 휴식 ≥ 1 없음 · C.848: elitePerStage 스테이지는 강적 빼고)
  for (const [kind, need] of Object.entries(SM.minPerLap) as [MazeContent, number][]) {
    if (elites !== null && kind === 'elite') continue;
    for (let have = ids.filter((id) => cells[id]!.kind === kind).length; have < need; have++) {
      const spots = ids.filter((id, i) => i >= SM.eliteRestFrom && i < ids.length - 1 && cells[id]!.kind === 'path');
      if (!spots.length) break;
      cells[spots[nextInt(rng, spots.length)]!]!.kind = kind;
    }
  }
  return { seed, usedSeed: seed, width: w, height: h, start: ids[0]!, goal: ids[ids.length - 1]!, goalKind: last ? 'boss' : 'exit', cells };
}

function buildStage(st: StageDef): Maze[] {
  const steps = SM.lapSteps[st.id];
  const want = SM.lapFights[st.id];
  if (!steps || want === undefined) throw new Error(`${st.id}: balance stageMap.lapSteps·lapFights 없음`);
  const out: Maze[] = [];
  for (let lap = 1; lap <= st.laps; lap++) {
    const last = lap === st.laps;
    const fixed = SM.elitePerStage[st.id];
    const elites = fixed === undefined ? null : lap === 1 ? fixed : 0; // 고정 강적은 첫 바퀴에 (보스 바퀴와 떨어지게)
    const base = stageMapSeed(st.id, lap, fixed === undefined ? 'line3' : 'line4');
    let best: Maze | null = null;
    let bestD = Infinity;
    for (let k = 0; k < 20000 && bestD > 0; k++) {
      const m = lineLap((base + Math.imul(k, 0x9e3779b1)) >>> 0, steps, st.chapter, lap, last, elites);
      if (mazeErrors(m, storyMapRules(st.id)).length) continue;
      if (elites !== null && Object.values(m.cells).filter((c) => c.kind === 'elite').length !== elites) continue;
      const d = Math.abs(fightsOf(m) - want);
      if (d < bestD) {
        best = m;
        bestD = d;
      }
    }
    if (!best) throw new Error(`${st.id} ${lap}바퀴 맵을 못 만듦`);
    out.push(best);
  }
  return out;
}

for (const c of CHAPTERS) {
  const path = resolve(DIR, `ch${c.no}.json`);
  let file: StageMapFile;
  try {
    file = JSON.parse(readFileSync(path, 'utf8')) as StageMapFile;
  } catch {
    file = { chapter: c.no, stages: {} };
  }
  const stages: Record<string, EncodedStageMap[]> = {};
  for (const st of c.stages) {
    const have = file.stages[st.id] ?? [];
    const want = REBUILD && (!ONLY || ONLY.includes(st.id));
    if (!want && have.length === st.laps) {
      stages[st.id] = have;
      continue;
    }
    if (!want && have.length > 0) throw new Error(`${st.id}: 굳힌 맵 ${have.length}장 ≠ 바퀴 ${st.laps} — --rebuild --only=${st.id} 로 다시 만든다`);
    const maps = buildStage(st);
    stages[st.id] = maps.map(encodeStageMap);
    console.log(`${st.id} ${st.laps}바퀴 ${maps[0]!.width}×${maps[0]!.height} · 걸음 ${SM.lapSteps[st.id]} · 갈림길 ${maps.map(mazeForkCount).join('/')} · 전투+강적 ${maps.map(fightsOf).join('/')} (목표 ${SM.lapFights[st.id]})`);
  }
  const outFile: StageMapFile = {
    _note: `스토리 모험 ${c.no}챕터 바퀴별 고정 맵 = 갈림길 없는 외길 (GDD 6-17 v6.476, C.746 — provisional 맵, scripts/build-story-maps.ts 로 만듦·손으로 고쳐도 됨). 칸 = [종류][이음 16진수: 위1 오른쪽2 아래4 왼쪽8], 종류 S 출발 . 빈 길 b 전투 E 강적 v 이벤트 r 휴식 t 보물 B 보스 X 출구, -- 빈 격자`,
    chapter: c.no,
    stages,
  };
  writeFileSync(path, `${JSON.stringify(outFile, null, 1)}\n`);
}
console.log('완료');
