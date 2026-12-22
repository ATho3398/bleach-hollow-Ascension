// C.644 (사용자 2026-12-04): "모험 시작하자마자 갈림길 나오는거 하지마. 무조건 1칸 걸은 후로 나오게 해.
// 그리고 박스 지나갈 때 박스 레이어는 캐릭터 뒤로 배치하고.
// 튜토 애니 슬로우걸리는건 좋ㅇ는데, 그 뒤에 밀린 평타모션 파바박 나오는거 이상해. 아예 그냥 모션중에 공격대기를 하지 말라니까?걍 그동안 딜로스로 처리하랬잖아"
// ① 미로 첫 갈림길 = 출발 뒤 1칸 이상 (GDD 6-17 v6.371) ② 길 위 소품 칸(상자) = 캐릭터 뒤 ③ 각본(튜토리얼) 전투도 블록 몸동작 동안 평타 타이머 멈춤 (GDD 7-2)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getMazeDungeon, groundMazeSpec } from '../src/data/maze';
import { getGround } from '../src/data/grounds';
import {
  blockMotionOf, drainCombatEvents, scriptAck, scriptPrompt, scriptStep, type CombatState,
} from '../src/engine/combat';
import { advance, branchChoices, branchMapOf, createExpedition, startBattle } from '../src/engine/expedition';
import { generateMaze, mazeErrors, mazeRules, type Maze } from '../src/engine/expedition/maze';
import { newSaveData, nextRunId } from '../src/game';
import { uiSource } from './helpers/uiSource';

/** 출발에서 첫 갈림길(나가는 길 ≥ 2)까지 걸음 수 — 갈림길이 없으면 Infinity */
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

describe('① 미로 첫 갈림길 = 출발 뒤 1칸 이상 (GDD 6-17 v6.371)', () => {
  it('규칙 값 = 3 (사용자 확정 — C.727 v6.457 에서 1 → 3, 자세한 검사는 c725)', () => {
    expect(BALANCE.provisional.maze.forkFrom).toBe(3);
    expect(mazeRules().forkFrom).toBe(3);
  });

  it('사냥터마다 시드 300개: 출발 칸은 갈림길이 아니고 첫 갈림길은 3걸음째 칸부터 (C.727)', () => {
    for (const g of ['outskirts', 'canyon', 'forest']) {
      getGround(g);
      const spec = groundMazeSpec(g);
      let forks = 0;
      for (let i = 0; i < 300; i++) {
        const m = generateMaze((i * 2654435761) >>> 0, spec, mazeRules());
        expect(m.cells[m.start]!.next).toHaveLength(1);
        const f = firstFork(m);
        expect(f).toBeGreaterThanOrEqual(3);
        if (f === 3) forks++;
      }
      // 3걸음째 칸 갈림길도 나온다 (규칙이 너무 멀리 밀지 않음)
      expect(forks).toBeGreaterThan(0);
    }
  });

  it('고정 던전(시드 미로·손 지도 튜토리얼)도 출발 칸은 갈림길이 아니다', () => {
    const vault = getMazeDungeon('test-vault')!;
    const m = generateMaze(vault.seed, vault.spec, mazeRules());
    expect(firstFork(m)).toBeGreaterThanOrEqual(1);
    const tut = getMazeDungeon('tutorial')!.layout!;
    expect(firstFork(tut)).toBeGreaterThanOrEqual(1);
  });

  it('검사: 출발 칸이 갈림길이면 오류 (forkFrom 0 이면 허용)', () => {
    // 2×2: 출발(1,0) → 왼쪽(0,0)·아래(1,1) 두 갈래 → 목적지(0,1)
    const cell = (x: number, y: number, kind: Maze['cells'][string]['kind'], next: string[]) => ({ id: `${x},${y}`, x, y, kind, next });
    const fork: Maze = {
      seed: 0, usedSeed: 0, width: 2, height: 2, start: '1,0', goal: '0,1', goalKind: 'exit',
      cells: { '1,0': cell(1, 0, 'start', ['0,0', '1,1']), '0,0': cell(0, 0, 'path', ['0,1']), '1,1': cell(1, 1, 'path', ['0,1']), '0,1': cell(0, 1, 'exit', []) },
    };
    expect(mazeErrors(fork, mazeRules({ minPerPath: {} })).some((e) => e.includes('갈림길'))).toBe(true);
    expect(mazeErrors(fork, mazeRules({ minPerPath: {}, forkFrom: 0 }))).toEqual([]);
  });

  it('원정(수동·자동): 출발하자마자 갈림길 카드가 뜨지 않는다', () => {
    for (const auto of [false, true]) {
      for (let seed = 1; seed <= 40; seed++) {
        const save = newSaveData('hollow', 1);
        const exp = createExpedition({
          factionId: 'hollow', seed, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition, deck: [], risk: save.nest.risk,
          build: save.build, evolution: save.evolution, branch: { auto },
        });
        const m = branchMapOf(exp)!;
        expect(exp.branch!.at).toBe(m.start);
        expect(branchChoices(exp)).toEqual([]);
        advance(exp);
        expect(exp.branch!.visited.length).toBeGreaterThanOrEqual(2); // 첫 칸으로 걸어 들어감
      }
    }
  });
});

describe('② 길 위 소품(상자) 칸 = 캐릭터 뒤', () => {
  it('앞길 칸(.bha-walk__ahead)은 z-index 0 — 캐릭터(.bha-walker)보다 앞 DOM 이라 캐릭터가 늘 위', () => {
    const css = readFileSync('src/ui/bha/encounter.css', 'utf8');
    const rule = css.match(/\.bha-walk__ahead\s*\{[^}]*\}/)![0];
    expect(rule).toMatch(/z-index:\s*0\b/);
    const view = uiSource('expeditionView');
    expect(view).toContain('walk.el.insertBefore(ahead.el, walk.walker)');
  });
});

describe('③ 각본(튜토리얼) 전투: 블록 몸동작 동안 평타 타이머 멈춤 — 끝난 뒤 몰아치기 없음 (GDD 7-2)', () => {
  const tutorialBattle = (factionId: string): CombatState => {
    const save = newSaveData(factionId, 1);
    const exp = createExpedition({
      factionId, seed: 7, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition, deck: [], risk: save.nest.risk,
      build: save.build, evolution: save.evolution, tutorial: true,
    });
    while (exp.phase === 'moving') advance(exp);
    return startBattle(exp);
  };

  for (const f of ['hollow', 'shinigami']) {
    it(`${f}: 블록을 쓴 틱부터 몸동작 길이 동안 평타 없음 · 다음 평타 간격 ≥ 평소 간격 · 연달아 나오지 않음`, () => {
      const s = tutorialBattle(f);
      expect(s.params.motion).toBeTruthy();
      const attacks: number[] = [];
      const uses: { tick: number; stage: string }[] = [];
      let n = 0;
      while (s.status === 'playing' && n++ < 1e5) {
        const p = scriptPrompt(s);
        if (p?.wait === 'ack') scriptAck(s);
        else if (p?.wait === 'guard') scriptStep(s, { type: 'guard' });
        else if (p?.wait === 'use') {
          uses.push({ tick: s.tick, stage: p.stage });
          scriptStep(s, { type: 'use', cell: 0 });
        } else if (p?.wait === 'liberate') scriptStep(s, { type: 'liberate' });
        else scriptStep(s);
        // 평타 시작 = 휘두름(swing — 피해는 타격 시각에 landed 로) 또는 바로 들어간 평타
        for (const e of drainCombatEvents(s)) if ((e.kind === 'swing' && e.hit.kind === 'player-attack') || (e.kind === 'player-attack' && !e.landed)) attacks.push(s.tick);
      }
      expect(s.status).toBe('won');
      const hurt = uses.find((u) => u.stage === 'hurt')!;
      expect(hurt).toBeTruthy();
      const motion = blockMotionOf(s.params, null, 1)!;
      const motionTicks = Math.ceil(motion.total / s.params.tickSeconds - 1e-6);
      // 블록 몸동작 동안 평타 없음
      expect(attacks.filter((t) => t > hurt.tick && t <= hurt.tick + motionTicks)).toEqual([]);
      // 평타끼리 붙어 나오지 않는다 (몰아치기 없음): 평타 간격 = 평소 간격(해방 중 빠른 간격 포함) 이상
      const minGap = Math.min(...attacks.slice(1).map((t, i) => t - attacks[i]!));
      expect(minGap).toBeGreaterThanOrEqual(3);
      // 블록 뒤 첫 평타 = 블록 전 마지막 평타 + 평소 간격 + 몸동작 길이 언저리 (그동안 = 피해 손실)
      const before = attacks.filter((t) => t <= hurt.tick).pop()!;
      const after = attacks.find((t) => t > hurt.tick)!;
      expect(after - before).toBeGreaterThanOrEqual(motionTicks);
    });
  }
});
