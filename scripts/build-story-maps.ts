// 스토리 모험 바퀴별 고정 맵 만들기 (GDD 6-17 v6.466, C.736 — 마스터AW 2026-12-09 마스터안 B): 스테이지·바퀴마다 미로를 한 번 만들어 src/data/adventure/maps/ch<N>.json 에 굳힌다.
// 실행: npx vite-node scripts/build-story-maps.ts            — 굳힌 맵이 없는 스테이지·바퀴만 채운다(있는 맵은 그대로 — 생성기가 바뀌어도 맵 고정)
//       npx vite-node scripts/build-story-maps.ts -- --rebuild [--only=1-1,1-2]  — 다시 만든다(맵이 바뀐다 — 마스터 지시 때만)
// 규칙 (balance provisional.adventure.stageMap): 챕터별 격자 · 바퀴마다 다른 모양(같은 시드 금지) · 뒤 바퀴 갈림길 = 앞 바퀴 + 1~2 ·
//   마지막 바퀴 끝방 = 보스방, 보스방 2~3칸 앞 모든 길이 지나는 큰 길 칸 = 휴식 칸 · 그 전 바퀴 끝방 = 출구(바퀴 끝 창) ·
//   미로 규칙(갈래마다 강적·어느 길이든 강적/휴식·첫 갈림길 = 출발 뒤 2칸)은 생성기 그대로 + 검사(mazeErrors·mazeBranchEliteErrors) 통과.
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BALANCE } from '../src/config/balance';
import { CHAPTERS, stageMapSeed, type StageDef } from '../src/data/adventure';
import { encodeStageMap, type EncodedStageMap, type StageMapFile } from '../src/data/adventure/maps';
import {
  generateMaze, mazeBranchEliteErrors, mazeLengthRange, mazeChokeCells, mazeErrors, mazeForkCount, mazeRules, mazeStepsToGoal, type Maze, type MazeRules, type MazeSpec,
} from '../src/engine/expedition/maze';

const args = process.argv.slice(2).join(' ');
const REBUILD = /--rebuild/.test(args);
const ONLY = /--only=([\d,-]+)/.exec(args)?.[1]?.split(',') ?? null;
const SM = BALANCE.provisional.adventure.stageMap;
const DIR = resolve(process.cwd(), 'src/data/adventure/maps');

/** 길 모양 서명 (종류 빼고 이음만) — 바퀴끼리 같은 모양 금지 */
export function shapeKey(m: Maze): string {
  return Object.values(m.cells).map((c) => `${c.id}>${c.next.join('|')}`).sort().join(';');
}

function rulesFor(chapter: number, lap: number): MazeRules {
  const base = mazeRules();
  return mazeRules({
    contentChance: SM.contentChance[chapter - 1] ?? base.contentChance,
    branchesPerCell: base.branchesPerCell * (1 + SM.branchesPerLap * (lap - 1)),
  });
}

/** 마지막 바퀴: 보스방 [a, b]칸 앞 모든 길이 지나는 칸 하나를 휴식 칸으로 (없으면 null — 다음 시드) */
function placeBossRest(m: Maze): string | null {
  const [a, b] = SM.bossRestAhead;
  const cands = mazeChokeCells(m)
    .map((id) => ({ id, d: mazeStepsToGoal(m, id) }))
    .filter(({ d }) => d.min >= a && d.max <= b)
    .sort((p, q) => p.d.min - q.d.min || (p.id < q.id ? -1 : 1));
  const pick = cands[0];
  if (!pick) return null;
  m.cells[pick.id]!.kind = 'rest';
  return pick.id;
}

/** 한 바퀴 걸음 목표: 챕터 목표 분 가운데 × 분당 걸음 ÷ 바퀴 수 (바퀴가 적은 스테이지 = 한 바퀴가 길다) */
export function stageLapSteps(st: Pick<StageDef, 'chapter' | 'laps'>): number {
  const [lo, hi] = SM.minutes[Math.min(SM.minutes.length, st.chapter) - 1]!;
  return (((lo + hi) / 2) * SM.stepsPerMinute) / st.laps;
}

/** 스테이지 격자: 걸음 목표 × gridPerStep 칸 */
export function stageGrid(st: Pick<StageDef, 'chapter' | 'laps'>): [number, number] {
  const area = stageLapSteps(st) * SM.gridPerStep;
  const h = Math.max(SM.minHeight, Math.round(Math.sqrt(area * SM.aspect)));
  return [Math.max(h + 1, Math.round(area / h)), h];
}

function buildStage(st: StageDef): Maze[] {
  const [w, h] = stageGrid(st);
  const out: Maze[] = [];
  const shapes = new Set<string>();
  let prevForks = -1;
  for (let lap = 1; lap <= st.laps; lap++) {
    const last = lap === st.laps;
    const spec: MazeSpec = { width: w, height: h, goalKind: last ? 'boss' : 'exit' };
    const rules = rulesFor(st.chapter, lap);
    const base = stageMapSeed(st.id, lap, 'story');
    const steps = stageLapSteps(st);
    let got: Maze | null = null;
    // 갈림길 목표: 1바퀴 = 1개 이상, 뒤 바퀴 = 앞 + forkMore (안 되면 범위를 넓혀 다시 — 큰 격자에도 끝나게)
    for (let widen = 0; widen < 4 && !got; widen++) {
      const lo = prevForks < 0 ? 1 : prevForks + Math.max(1, SM.forkMore[0] - widen);
      const hi = prevForks < 0 ? 99 : prevForks + SM.forkMore[1] + widen;
      for (let k = 0; k < 3000 && !got; k++) {
        const seed = (base + Math.imul(k, 0x9e3779b1)) >>> 0;
        let m: Maze;
        try {
          m = generateMaze(seed, spec, rules);
        } catch {
          continue;
        }
        m = { ...m, seed: m.usedSeed };
        const len = mazeLengthRange(m);
        const avgLen = (len.min + len.max) / 2;
        const tol = SM.stepTolerance * (1 + widen);
        if (Math.abs(avgLen - steps) > steps * tol) continue;
        const f = mazeForkCount(m);
        if (f < lo || f > hi) continue;
        if (shapes.has(shapeKey(m))) continue;
        if (last && !placeBossRest(m)) continue;
        if (mazeErrors(m, rules).length || mazeBranchEliteErrors(m, rules).length) continue;
        got = m;
      }
      if (!got && widen === 3) throw new Error(`${st.id} ${lap}바퀴 맵을 못 만듦 (갈림길 ${lo}~${hi})`);
    }
    shapes.add(shapeKey(got!));
    prevForks = mazeForkCount(got!);
    out.push(got!);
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
    console.log(`${st.id} ${st.laps}바퀴 ${stageGrid(st).join('×')} · 갈림길 ${maps.map(mazeForkCount).join('→')} · 칸 ${maps.map((m) => Object.keys(m.cells).length).join('/')} · 걸음 ${maps.map((m) => { const r = mazeLengthRange(m); return `${r.min}~${r.max}`; }).join('/')} (목표 ${stageLapSteps(st).toFixed(0)})`);
  }
  const outFile: StageMapFile = {
    _note: `스토리 모험 ${c.no}챕터 바퀴별 고정 맵 (GDD 6-17 v6.466, C.736 — provisional 맵, scripts/build-story-maps.ts 로 만듦·손으로 고쳐도 됨). 칸 = [종류][이음 16진수: 위1 오른쪽2 아래4 왼쪽8], 종류 S 출발 . 빈 길 b 전투 E 강적 v 이벤트 r 휴식 t 보물 B 보스 X 출구, -- 빈 격자`,
    chapter: c.no,
    stages,
  };
  writeFileSync(path, `${JSON.stringify(outFile, null, 1)}\n`);
}
console.log('완료');
