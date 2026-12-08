// C.727 (사용자 2026-12-08 확정): "모험 시작하고 바로 갈림길 나오지 말라고 했는데 아직 나와. 최소한 2칸 넘어 갔을 때만 갈림길 나오게 해."
// GDD 6-17 v6.457: 첫 갈림길 = 출발에서 3걸음째 칸부터 (forkFrom 1 → 3) — 출발 0 → 1 → 2 칸은 외길.
// 원인: 옛 forkFrom 1 은 '출발 칸만' 갈림길이 아니라서, 한 칸 걷자마자(1걸음째 칸) 갈림길 카드가 떴다.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import chapters from '../src/data/adventure/chapters.json';
import { groundMazeSpec } from '../src/data/maze';
import { advance, branchChoices, branchMapOf, createExpedition } from '../src/engine/expedition';
import { generateMaze, mazeErrors, mazeRules, mazeSegment, type Maze } from '../src/engine/expedition/maze';
import { newSaveData, nextRunId } from '../src/game';

const CH = (chapters as { chapters: { no: number; groundId: string; stages: { id: string }[] }[] }).chapters;
const GROUNDS = [...new Set(CH.map((c) => c.groundId))];

/** 출발에서 첫 갈림길까지 걸음 수 (외길 따라) — 없으면 Infinity */
const firstFork = (m: Maze): number => {
  let at = m.start;
  for (let n = 0; n < 10000; n++) {
    const c = m.cells[at]!;
    if (c.next.length >= 2) return n;
    if (c.next.length === 0) return Infinity;
    at = c.next[0]!;
  }
  return Infinity;
};

describe('C.727 첫 갈림길 = 출발 뒤 2칸을 다 걸은 뒤 (GDD 6-17 v6.457)', () => {
  it('규칙 값 = 3', () => {
    expect(BALANCE.provisional.maze.forkFrom).toBe(3);
    expect(mazeRules().forkFrom).toBe(3);
  });

  it('모든 챕터 사냥터 × 끝방(출구·보스) × 시드 1200개: 0·1·2번째 칸 갈림길 0 · 갈림길 있는 미로 비율 그대로 · 검사 통과 · 갈래마다 강적', () => {
    const N = 1200;
    for (const g of GROUNDS) {
      for (const goalKind of ['exit', 'boss'] as const) {
        const spec = { ...groundMazeSpec(g), goalKind };
        let withFork = 0;
        let withForkOld = 0;
        for (let i = 0; i < N; i++) {
          const seed = (i * 2654435761 + 17) >>> 0;
          const m = generateMaze(seed, spec, mazeRules());
          expect(m.cells[m.start]!.next).toHaveLength(1); // 출발 칸도 이어진 길 하나
          const f = firstFork(m);
          expect(f).toBeGreaterThanOrEqual(3);
          if (f < Infinity) withFork++;
          expect(mazeErrors(m, mazeRules())).toEqual([]);
          // 끝방까지 길 + 갈래마다 강적 (v6.430) — 강적 칸이 들어갈 자리(빈 길·전투, 강적 거리 밖)가 있는 갈래는 강적 ≥ 1
          expect(m.cells[m.goal]!.kind).toBe(goalKind);
          for (const c of Object.values(m.cells)) {
            if (c.next.length < 2) continue;
            for (const n of c.next) {
              const seg = mazeSegment(m, n).filter((id) => id !== m.goal);
              if (seg.length < (BALANCE.provisional.maze.eliteBranchMinLen ?? 0)) continue;
              if (!seg.some((id) => m.cells[id]!.kind === 'elite')) expect(seg.every((id) => !['path', 'battle'].includes(m.cells[id]!.kind)) || seg.length < 4).toBe(true);
            }
          }
          if (i < 300 && firstFork(generateMaze(seed, spec, mazeRules({ forkFrom: 1 }))) < Infinity) withForkOld++;
        }
        // 갈림길 있는 미로 비율: 옛 규칙(forkFrom 1)과 같은 수준 (지금 둘 다 100%)
        expect(withFork / N).toBeGreaterThanOrEqual(withForkOld / 300 - 0.01);
        expect(withFork / N).toBeGreaterThan(0.99);
      }
    }
  });

  it('실제 원정 흐름: 모든 스테이지 × 일반·어려움 × 수동·자동 — 출발·1걸음·2걸음째에 갈림길 카드 없음', () => {
    for (const ch of CH) {
      for (const st of ch.stages) {
        for (const diff of ['normal', 'hard'] as const) {
          for (const auto of [false, true]) {
            for (const seed of [1, 7, 42]) {
              const save = newSaveData('hollow', 1);
              const exp = createExpedition({
                factionId: 'hollow', seed: seed * 1009 + ch.no, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition, deck: [], risk: save.nest.risk,
                build: save.build, evolution: save.evolution, branch: { auto }, stage: { id: st.id, diff },
              });
              const m = branchMapOf(exp)!;
              expect(exp.branch!.at).toBe(m.start);
              expect(firstFork(m)).toBeGreaterThanOrEqual(3);
              // 외길 0·1·2번째 칸: 그 칸에 서 있을 때 고를 카드가 없다
              let at = m.start;
              for (let step = 0; step <= 2; step++) {
                expect(m.cells[at]!.next).toHaveLength(1);
                at = m.cells[at]!.next[0]!;
              }
              expect(branchChoices(exp)).toEqual([]);
            }
          }
        }
      }
    }
  });

  it('바퀴 걸음: 출발 직후 세 칸을 걸어도 갈림길 카드가 안 뜬다 (수동)', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const save = newSaveData('shinigami', 1);
      const exp = createExpedition({
        factionId: 'shinigami', seed, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition, deck: [], risk: save.nest.risk,
        build: save.build, evolution: save.evolution, branch: { auto: false }, stage: { id: '4-1', diff: 'normal' },
      });
      for (let guard = 0; guard < 5000 && exp.branch!.visited.length < 3; guard++) {
        if (exp.phase !== 'moving') break;
        expect(branchChoices(exp)).toEqual([]);
        advance(exp);
      }
    }
  });
});
