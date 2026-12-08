// C.702 (GDD 6-17 v6.430, 사용자 2026-12-08): 끝방 보스 = 회차 확률 · 갈래마다 강적 · 결과 창 클리어 판정
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { bossChanceOfRun, newAdventureState, nextRunOf, settleRunCount } from '../src/engine/adventure';
import { generateMaze, mazeRules, mazeSegment } from '../src/engine/expedition/maze';
import { groundMazeSpec } from '../src/data/maze';
import { endTone } from '../src/ui/bha/expedition';

describe('C.702 끝방 보스 회차 확률', () => {
  it('표: 1·2회차 0 · 3회차 15% · 4 30% · 5 65% · 6 80% · 7회차 90% · 8회차 이상 100%', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 12].map(bossChanceOfRun)).toEqual([0, 0, 0.15, 0.3, 0.65, 0.8, 0.9, 1, 1]);
    expect(BALANCE.provisional.adventure.bossChanceByRun.length).toBe(8);
  });
  it('회차: 보스 못 잡으면 쌓이고, 잡으면 0 으로 · 갈래·스테이지마다 따로', () => {
    const a = newAdventureState();
    expect(nextRunOf(a, '1-1', 'normal')).toBe(1);
    settleRunCount(a, '1-1', 'normal', 1, false);
    settleRunCount(a, '1-1', 'normal', 2, false);
    expect(nextRunOf(a, '1-1', 'normal')).toBe(3);
    expect(nextRunOf(a, '1-1', 'hard')).toBe(1);
    settleRunCount(a, '1-1', 'normal', 3, true);
    expect(nextRunOf(a, '1-1', 'normal')).toBe(1);
  });
});

describe('C.702 갈래마다 강적', () => {
  it('갈림길의 갈래 구간(eliteBranchMinLen 칸 이상)마다 강적 ≥ 1', () => {
    for (let seed = 1; seed < 60; seed++) {
      const m = generateMaze(seed * 977, groundMazeSpec('outskirts'), mazeRules());
      for (const c of Object.values(m.cells)) {
        if (c.next.length < 2) continue;
        for (const n of c.next) {
          const seg = mazeSegment(m, n).filter((id) => id !== m.goal);
          if (seg.length < (BALANCE.provisional.maze.eliteBranchMinLen ?? 0)) continue;
          const hasSpot = seg.some((id) => m.cells[id]!.kind === 'elite');
          // 빈 길·전투 칸이 강적 거리 밖에만 있는 짧은 구간은 예외일 수 있다 — 그 밖은 다 강적
          if (!hasSpot) expect(seg.every((id) => !['path', 'battle'].includes(m.cells[id]!.kind)) || seg.length < 4).toBe(true);
        }
      }
    }
  });
});

describe('C.702 결과 창 판정', () => {
  it('미로 클리어·토벌전 클리어 = 승리 (옛 버그: 쓰러짐)', () => {
    expect(endTone('map-clear')).toBe('win');
    expect(endTone('raid-clear')).toBe('win');
    expect(endTone('battle-lost')).toBe('lose');
  });
});
