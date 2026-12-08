// 사각 미로 생성 (GDD 6-17 v6.311·v6.312 갈래 지도 개편, C.604 1단계): 사방 이음만 · 막다른 길 없음 · 되돌아가기 없음(순환 없음) ·
// 크기 제한 없음(1×2 일렬 ~ 큰 격자) · 결정성 · 내용 칸 3~4칸에 하나쯤 · 어느 길이든 강적·휴식 ≥ 1 · 체크포인트는 모든 길이 지남 · 기척 힌트 4종(v6.313)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { MAZE_HINT_TEXT, mazeHintText } from '../src/data/maze';
import {
  MAZE_HINTS, defaultMazeSpec, generateMaze, mazeChoices, mazeErrors, mazeHint, mazeKindRange, mazeLengthRange, mazeRules, mazeSegment, mazeTopo, towardGoal,
  type Maze, type MazeSpec,
} from '../src/engine/expedition/maze';
import { createRng, nextInt } from '../src/engine/rng';

const R = mazeRules();
const TINY = mazeRules({ minPerPath: {} }); // 작은 던전은 강적·휴식 보장 없이 (데이터로 0)
const SEEDS = Array.from({ length: 150 }, (_, i) => 1 + i * 7919);
const MAZES: Maze[] = SEEDS.map((s) => generateMaze(s, defaultMazeSpec()));

/** 무작위로 갈래를 골라 끝까지 걷기: 지나온 칸을 다시 밟지 않고 목적지에 닿아야 한다 */
function walk(m: Maze, seed: number): string[] {
  const rng = createRng(seed);
  const seen = new Set([m.start]);
  const route = [m.start];
  let at = m.start;
  for (let i = 0; i <= Object.keys(m.cells).length && at !== m.goal; i++) {
    const ch = mazeChoices(m, at);
    expect(ch.length, `막다른 길 ${at}`).toBeGreaterThan(0);
    at = ch[nextInt(rng, ch.length)]!;
    expect(seen.has(at), `되돌아감 ${at}`).toBe(false);
    seen.add(at);
    route.push(at);
  }
  expect(at).toBe(m.goal);
  return route;
}

describe('규칙 값 (balance provisional.maze)', () => {
  it('기본 16×10 · 내용 칸 35% · 확률 전투 62·이벤트 12·강적 8·휴식 14·보물 4 · 어느 길이든 강적·휴식 ≥ 1 (C.609 2단계 봇 측정 — C.604 1단계 9×6·30%·50/18/10/10/12)', () => {
    expect(BALANCE.provisional.maze).toMatchObject({ size: [16, 10], contentChance: 0.35, eliteRestFrom: 4, minPerPath: { elite: 1, rest: 1 } });
    expect(BALANCE.provisional.maze.weights).toEqual({ battle: 68, event: 12, elite: 4, rest: 14, treasure: 2 }); // C.702 갈래마다 강적이 강적을 채워 무작위 강적 8 → 4·보물 4 → 2(미로 가드 골드 1.88 → 1.7x배)
    expect(defaultMazeSpec()).toMatchObject({ width: 16, height: 10, goalKind: 'boss' });
  });
});

describe('생성 결과 (기본 크기, 시드 150개)', () => {
  it('검사 통과 · 같은 시드 = 같은 미로', () => {
    for (const m of MAZES) expect(mazeErrors(m, R), String(m.seed)).toEqual([]);
    expect(generateMaze(SEEDS[5]!, defaultMazeSpec())).toEqual(MAZES[5]);
    expect(JSON.stringify(generateMaze(42, defaultMazeSpec()))).toBe(JSON.stringify(generateMaze(42, defaultMazeSpec())));
    expect(generateMaze(43, defaultMazeSpec())).not.toEqual(generateMaze(42, defaultMazeSpec()));
  });
  it('사방 이음만 · 막다른 길 없음 · 순환 없음 · 어떤 갈래로 가도 지나온 칸을 안 밟고 목적지', () => {
    for (const m of MAZES.slice(0, 60)) {
      expect(mazeTopo(m)).not.toBeNull();
      for (const c of Object.values(m.cells)) {
        if (c.id !== m.goal) expect(c.next.length).toBeGreaterThan(0);
        for (const n of c.next) expect(Math.abs(m.cells[n]!.x - c.x) + Math.abs(m.cells[n]!.y - c.y)).toBe(1);
      }
      for (let k = 0; k < 5; k++) walk(m, m.seed + k);
    }
  });
  it('미로답게: 갈림길이 있고 · 길마다 길이가 다르고 · 굽은 길(가로·세로 둘 다 움직임)', () => {
    let junctions = 0;
    let varied = 0;
    for (const m of MAZES) {
      junctions += Object.values(m.cells).filter((c) => c.next.length >= 2).length;
      const L = mazeLengthRange(m);
      if (L.max > L.min) varied++;
      const r = walk(m, 7);
      const xs = new Set(r.map((id) => m.cells[id]!.x));
      const ys = new Set(r.map((id) => m.cells[id]!.y));
      expect(xs.size > 1 && ys.size > 1, `일자 길 ${m.seed}`).toBe(true);
    }
    expect(junctions / MAZES.length).toBeGreaterThan(2);
    expect(varied / MAZES.length).toBeGreaterThan(0.8);
  });
  it('내용 칸 = 3~4칸에 하나쯤 · 어느 길이든 강적 ≥ 1·휴식 ≥ 1 · 강적·휴식은 출발 가까이에 없음', () => {
    let content = 0;
    let all = 0;
    for (const m of MAZES) {
      const inner = Object.values(m.cells).filter((c) => c.id !== m.start && c.id !== m.goal);
      all += inner.length;
      content += inner.filter((c) => c.kind !== 'path').length;
      expect(mazeKindRange(m, 'elite').min).toBeGreaterThanOrEqual(1);
      expect(mazeKindRange(m, 'rest').min).toBeGreaterThanOrEqual(1);
      expect(m.cells[m.start]!.kind).toBe('start');
      expect(m.cells[m.goal]!.kind).toBe('boss');
      for (const id of mazeChoices(m, m.start)) expect(['elite', 'rest']).not.toContain(m.cells[id]!.kind);
    }
    const rate = content / all;
    expect(rate).toBeGreaterThan(0.22);
    expect(rate).toBeLessThan(0.5); // C.702 갈래마다 강적(eliteBranchMinLen) 으로 강적 칸이 늘어 약 46% (옛 상한 0.45)
  });
});

describe('크기 제한 없음', () => {
  it('1×2 · 2×1 일렬 = 한 걸음, 갈림길 없음', () => {
    const a = generateMaze(1, { width: 2, height: 1 }, TINY);
    expect(Object.keys(a.cells)).toHaveLength(2);
    expect(mazeChoices(a, a.start)).toEqual([a.goal]);
    const b = generateMaze(1, { width: 1, height: 2, start: [0, 1], goal: [0, 0], goalKind: 'exit' }, TINY);
    expect(b.cells[b.goal]!.kind).toBe('exit');
    expect(mazeErrors(b, TINY)).toEqual([]);
  });
  it('1×12 일렬 · 큰 격자 60×40 도 검사 통과', () => {
    const line = generateMaze(3, { width: 12, height: 1 }, R);
    expect(mazeLengthRange(line)).toEqual({ min: 11, max: 11 });
    expect(mazeErrors(line, R)).toEqual([]);
    const big = generateMaze(5, { width: 60, height: 40 });
    expect(mazeErrors(big, R)).toEqual([]);
    expect(Object.values(big.cells).filter((c) => c.next.length >= 2).length).toBeGreaterThan(20);
    walk(big, 1);
  });
  it('잘못된 크기·같은 칸·못 채우는 규칙은 오류', () => {
    expect(() => generateMaze(1, { width: 1, height: 1 })).toThrow(/2개 이상/);
    expect(() => generateMaze(1, { width: 0, height: 3 })).toThrow(/크기/);
    expect(() => generateMaze(1, { width: 3, height: 3, start: [1, 1], goal: [1, 1] })).toThrow(/같은 칸/);
    expect(() => generateMaze(1, { width: 2, height: 1 }, { ...R, maxAttempts: 5 })).toThrow(/생성 실패/); // 2칸에 강적·휴식은 못 넣음
  });
});

describe('체크포인트 (큰 특별 던전 저장·이어하기 장치)', () => {
  it('큰 길 n칸마다 · 어느 길도 건너뛰지 못함', () => {
    const spec: MazeSpec = { width: 30, height: 20, checkpointEvery: 12 };
    for (const s of [1, 2, 3]) {
      const m = generateMaze(s, spec);
      const cps = Object.values(m.cells).filter((c) => c.kind === 'checkpoint');
      expect(cps.length).toBeGreaterThan(0);
      expect(mazeErrors(m, R)).toEqual([]);
      for (let k = 0; k < 4; k++) {
        const r = walk(m, k);
        for (const c of cps) expect(r).toContain(c.id);
      }
    }
  });
});

describe('검사가 잡는 것', () => {
  it('막다른 길 · 순환 · 사방 이웃 아닌 이음 · 체크포인트 건너뛰기', () => {
    const base = MAZES[0]!;
    const deadEnd = structuredClone(base);
    const mid = Object.values(deadEnd.cells).find((c) => c.id !== deadEnd.start && c.id !== deadEnd.goal)!;
    mid.next = [];
    expect(mazeErrors(deadEnd, R).join()).toMatch(/막다른 길/);
    const loop = structuredClone(base);
    const route = walk(loop, 1);
    const [p, q] = [route[2]!, route[3]!];
    loop.cells[q]!.next.push(p);
    expect(mazeErrors(loop, R).join()).toMatch(/순환/);
    const far = structuredClone(base);
    far.cells[far.start]!.next.push(far.goal);
    expect(mazeErrors(far, R).join()).toMatch(/사방 이웃|순환|막다른/);
  });
});

describe('기척 힌트 (갈래 카드)', () => {
  it('카드 수 = 갈래 수 · 같은 미로·칸 = 같은 힌트 · 구간 = 다음 갈림길·합류 전까지', () => {
    let cards2 = 0;
    let cards3 = 0;
    for (const m of MAZES) for (const c of Object.values(m.cells)) {
      const ch = mazeChoices(m, c.id);
      if (ch.length === 2) cards2++;
      if (ch.length === 3) cards3++;
      for (const to of ch) {
        const h = mazeHint(m, c.id, to);
        if (h.kind !== null) expect(MAZE_HINTS).toContain(h.kind);
        expect(h).toEqual(mazeHint(m, c.id, to));
        const seg = mazeSegment(m, to);
        expect(seg[0]).toBe(to);
        expect(h.cells).toBe(seg.length);
        expect(h.reachesGoal).toBe(seg.includes(m.goal));
        const kinds = seg.map((id) => m.cells[id]!.kind);
        // 우선 = 강적 > 보물 > 휴식 > 전투 2개 이상, 두드러진 것이 없으면 힌트 없음
        const want = kinds.includes('elite') ? 'elite' : kinds.includes('treasure') ? 'treasure' : kinds.includes('rest') ? 'rest' : kinds.filter((k) => k === 'battle').length >= 2 ? 'battles' : null;
        expect(h.kind).toBe(want);
      }
    }
    expect(cards2).toBeGreaterThan(100);
    expect(cards3).toBeGreaterThan(0);
  });
  it('보스 쪽 표시 = 목적지에 가까워지는 방향', () => {
    const m = MAZES[0]!;
    const g = m.cells[m.goal]!;
    for (const c of Object.values(m.cells)) for (const to of c.next) {
      const t = m.cells[to]!;
      expect(towardGoal(m, c.id, to)).toBe(Math.abs(t.x - g.x) + Math.abs(t.y - g.y) < Math.abs(c.x - g.x) + Math.abs(c.y - g.y));
    }
  });
  it('힌트 4종(강적·전투 많음·보물·휴식) · 문구 = data/maze/hints.json 사용자 승인 문구(C.609 — 옛 같은 뜻 3줄 중 2줄은 지음 문구라 뺌) · 두 종족 같은 말투 · 힌트 없으면 줄 없음', () => {
    expect([...MAZE_HINTS]).toEqual(['elite', 'battles', 'treasure', 'rest']);
    expect(MAZE_HINT_TEXT).toEqual({ elite: ['숨이 막힐 듯한 영압이 눌러온다.'], battles: ['피 냄새가 짙다.'], treasure: ['어딘가 희미하게 반짝인다.'], rest: ['바람이 따뜻하다.'] });
    expect(mazeHintText({ kind: null, variant: 3 })).toBeNull();
    expect(mazeHintText({ kind: 'rest', variant: 4 })).toBe(MAZE_HINT_TEXT.rest[4 % MAZE_HINT_TEXT.rest.length]);
    let none = 0;
    let some = 0;
    for (const m of MAZES) for (const c of Object.values(m.cells)) for (const to of c.next) (mazeHint(m, c.id, to).kind ? some++ : none++);
    expect(some).toBeGreaterThan(0);
    expect(none).toBeGreaterThan(0);
  });
});
