// 갈래 지도 생성 규칙 (GDD 6-17 v6.294, 일반 모험 B형 — 마스터안 provisional): 시드 → 지도 순수 함수.
// 교차 없음 · 층당 2~4 · 고정 층(1층 전투·5층 보물·마지막 층 휴식) · 강적·휴식 4층부터·연속 금지 · 한 칸의 선택지끼리 종류 다름 ·
// 어느 길이든 강적 ≥ 1·휴식 ≥ 1 · 길마다 전투 수 범위 · 검사 실패면 시드 + 1(결정적)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { GROUNDS } from '../src/data/grounds';
import {
  BOSS_NODE_ID, branchMapErrors, branchRules, fixedKindOf, groundBranchRules, generateBranchMap, nextChoices, pathKindRange, type BranchMap, type BranchNode,
} from '../src/engine/expedition/branchMap';

const R = branchRules();
const SEEDS = Array.from({ length: 120 }, (_, i) => 1 + i * 7919);
const MAPS: BranchMap[] = SEEDS.map((s) => generateBranchMap(s, R));
const nodesOf = (m: BranchMap): BranchNode[] => Object.values(m.nodes);

describe('규칙 값 (balance provisional.branchMap)', () => {
  it('10층 + 보스 · 7줄 · 길 6 · 층당 2~4 · 확률 전투 45·이벤트 22·강적 12·휴식 12·보물 9 · 강적·휴식 4층부터', () => {
    expect(BALANCE.provisional.branchMap).toMatchObject({ floors: 10, rows: 7, paths: 6, perFloor: [2, 4], eliteRestFrom: 4 });
    expect(BALANCE.provisional.branchMap.weights).toEqual({ battle: 45, event: 22, elite: 12, rest: 12, treasure: 9 });
    expect(fixedKindOf(R, 1)).toBe('battle');
    expect(fixedKindOf(R, 5)).toBe('treasure');
    expect(fixedKindOf(R, R.floors)).toBe('rest');
    expect(fixedKindOf(R, 3)).toBeNull();
  });
  it('사냥터 덮어쓰기 = 기본 위에 칸만 바꿈 · 지금 사냥터 3곳은 덮어쓰기 없음(기본값)', () => {
    expect(branchRules({ floors: 8 })).toMatchObject({ floors: 8, rows: 7, paths: 6 });
    for (const g of GROUNDS) expect(groundBranchRules(g.id)).toEqual(R);
    expect(groundBranchRules('없는-사냥터')).toEqual(R);
  });
});

describe('생성 결과 (시드 120개)', () => {
  it('검사 통과 · 같은 시드 = 같은 지도(결정적)', () => {
    for (const m of MAPS) expect(branchMapErrors(m, R), String(m.seed)).toEqual([]);
    expect(generateBranchMap(SEEDS[3]!, R)).toEqual(MAPS[3]);
    expect(JSON.stringify(generateBranchMap(42, R))).toBe(JSON.stringify(generateBranchMap(42, R)));
  });
  it('층마다 2~4칸 · 보스 1칸(마지막 층 모든 칸이 보스로)', () => {
    for (const m of MAPS) {
      for (let f = 1; f <= m.floors; f++) {
        const n = nodesOf(m).filter((x) => x.floor === f).length;
        expect(n, `${m.seed} ${f}층`).toBeGreaterThanOrEqual(2);
        expect(n).toBeLessThanOrEqual(4);
      }
      expect(m.nodes[BOSS_NODE_ID]!.kind).toBe('boss');
      for (const x of nodesOf(m).filter((y) => y.floor === m.floors)) expect(x.next).toEqual([BOSS_NODE_ID]);
      expect(m.start.every((id) => m.nodes[id]!.floor === 1)).toBe(true);
    }
  });
  it('이음 = 바로 다음 층의 위·같은·아래 줄, X자 교차 없음', () => {
    for (const m of MAPS) for (let f = 1; f < m.floors; f++) {
      const es = nodesOf(m).filter((x) => x.floor === f).flatMap((x) => x.next.map((c) => [x.row, m.nodes[c]!.row] as const));
      for (const [a, b] of es) {
        expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
        for (const [c, d] of es) expect((a < c && b > d) || (a > c && b < d), `${m.seed} ${f}층`).toBe(false);
      }
    }
  });
  it('고정 층 · 강적·휴식은 4층부터 · 한 길에 강적·휴식 연속 없음', () => {
    for (const m of MAPS) for (const n of nodesOf(m)) {
      const fixed = n.id === BOSS_NODE_ID ? 'boss' : fixedKindOf(R, n.floor);
      if (fixed) expect(n.kind).toBe(fixed);
      if (n.kind === 'elite' || n.kind === 'rest') {
        expect(n.floor).toBeGreaterThanOrEqual(R.eliteRestFrom);
        for (const c of n.next) expect(m.nodes[c]!.kind, `${m.seed} ${n.id}→${c}`).not.toBe(n.kind);
      }
    }
  });
  it('한 칸의 다음 선택지끼리 종류가 다름 (고정 층으로 가는 선택지는 예외)', () => {
    let multi = 0;
    for (const m of MAPS) for (const n of nodesOf(m)) {
      const kids = n.next.map((c) => m.nodes[c]!).filter((x) => x.id !== BOSS_NODE_ID && !fixedKindOf(R, x.floor));
      if (kids.length >= 2) multi++;
      expect(new Set(kids.map((x) => x.kind)).size, `${m.seed} ${n.id}`).toBe(kids.length);
    }
    expect(multi).toBeGreaterThan(100); // 실제로 갈림길이 있다
  });
  it('어느 길이든 강적 ≥ 1 · 휴식 ≥ 1 · 전투 수 범위', () => {
    for (const m of MAPS) {
      expect(pathKindRange(m, 'elite').min).toBeGreaterThanOrEqual(1);
      expect(pathKindRange(m, 'rest').min).toBeGreaterThanOrEqual(1);
      const b = pathKindRange(m, 'battle');
      expect(b.min).toBeGreaterThanOrEqual(R.battlesPerPath[0]);
      expect(b.max).toBeLessThanOrEqual(R.battlesPerPath[1]);
    }
  });
  it('모든 칸이 출발에서 닿고 보스로 이어짐 · 다음 칸 고르기', () => {
    const m = MAPS[0]!;
    expect(nextChoices(m, null)).toEqual(m.start);
    const first = m.start[0]!;
    expect(nextChoices(m, first)).toEqual(m.nodes[first]!.next);
    expect(nextChoices(m, BOSS_NODE_ID)).toEqual([]);
  });
});

describe('검사 실패 → 시드 + 1 (결정적)', () => {
  it('통과한 시드는 usedSeed, 원래 시드는 seed 로 남는다 · 몇몇 시드는 다시 굴림', () => {
    const retried = MAPS.filter((m) => m.usedSeed !== m.seed);
    expect(retried.length).toBeGreaterThan(0);
    for (const m of retried) {
      expect(m.usedSeed).toBeGreaterThan(m.seed);
      // usedSeed 로 바로 만들면 같은 지도 (seed 칸만 다름)
      expect({ ...generateBranchMap(m.usedSeed, R), seed: m.seed }).toEqual(m);
    }
  });
  it('검사가 잡는 것: 층 칸 수 · 교차 · 고정 층 · 연속 · 선택지 겹침', () => {
    const m = structuredClone(MAPS[0]!);
    const f1 = nodesOf(m).filter((x) => x.floor === 1);
    f1[0]!.kind = 'event';
    expect(branchMapErrors(m, R).join()).toMatch(/고정 층/);
    const m2 = structuredClone(MAPS[0]!);
    const e = nodesOf(m2).find((x) => x.kind === 'elite')!;
    m2.nodes[e.next[0]!]!.kind = 'elite';
    expect(branchMapErrors(m2, R).join()).toMatch(/연속|고정 층/);
    expect(() => generateBranchMap(1, { ...R, perFloor: [6, 6], maxAttempts: 5 })).toThrow(/생성 실패/);
  });
});
