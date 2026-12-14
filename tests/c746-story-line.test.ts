// C.746 (GDD 6-17·6-18 v6.476, 사용자 2026-12-09 "모험도, 내가 분명 스토리모험은 맵 그냥 정해두랬지. 선택지가 왜나와. 그리고 선택지 나오는거, 2칸 연속 안나오게 해라.
// 최소한 2칸 이상 지나야 선택지 나오게 해"): ① 스토리 모험 = 바퀴마다 갈림길 0개인 외길 고정 맵 · 옛 맵 위 진행 중 원정은 외길로 옮겨 앉아 끝까지 ·
// ② 무한 모험·사냥터·던전 미로 = 갈림길 사이 일반 칸 ≥ forkGap(2)
import { describe, expect, it } from 'vitest';
import { BALANCE, BALANCE_VERSION } from '../src/config/balance';
import { ADVENTURE_MODES, STAGES } from '../src/data/adventure';
import { stageLapMaze } from '../src/data/adventure/maps';
import { MAZE_DUNGEONS } from '../src/data/maze';
import {
  advance, branchChoices, branchMapOf, chooseContinue, chooseRelease, createExpedition, finishBattle, finishRest, botEvent, isStageLapEnd, reseatStoryBranch,
  serializeExpedition, startBattle, stageLapSeedOf, storyGrowthScale, type ExpeditionState,
} from '../src/engine/expedition';
import { defaultMazeSpec, forkGapErrors, generateMaze, mazeErrors, mazeForkCount, mazeLengthRange, mazeMinForkGap, mazeRules } from '../src/engine/expedition/maze';
import { newSaveData, readActiveExpedition } from '../src/game';

const SM = BALANCE.provisional.adventure.stageMap;
const GAP = BALANCE.provisional.maze.forkGap;

function stageExp(id: string, seed = 7, auto = false): ExpeditionState {
  const s = newSaveData('hollow', 0);
  return createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto } });
}
/** 전투는 이긴 것으로 · 휴식·이벤트·흡수 넘김 · 바퀴 끝 창 = 계속. 걷는 동안 선택 창(갈림길)이 뜨면 센다 */
function walkAll(exp: ExpeditionState): { choices: number; stuck: number; laps: number } {
  let choices = 0;
  let stuck = 0;
  for (let g = 0; g < 20000 && exp.phase !== 'ended'; g++) {
    if (exp.phase === 'moving') {
      if (branchChoices(exp).length) choices++;
      if (advance(exp) === null && exp.phase === 'moving') {
        stuck++;
        break;
      }
    } else if (exp.phase === 'battle') {
      exp.hpFraction = 1;
      const b = startBattle(exp);
      b.enemy.hp = 0;
      b.status = 'won';
      finishBattle(exp, b);
    } else if (exp.phase === 'absorb') chooseRelease(exp);
    else if (exp.phase === 'rest') finishRest(exp);
    else if (exp.phase === 'event') botEvent(exp);
    else if (exp.phase === 'nest-choice') chooseContinue(exp);
  }
  return { choices, stuck, laps: exp.stage?.run ?? 1 };
}

describe('C.746 스토리 모험 = 외길 고정 맵', () => {
  it('모든 스테이지·바퀴: 갈림길 0 · 미로 검사 0 · 걸음 = lapSteps · 강적 ≥ 1 · 마지막 바퀴만 보스방 (C.837: 휴식 ≥ 1·보스방 앞 휴식 고정 없음)', () => {
    const { elite: _e, ...noElite } = SM.minPerLap;
    for (const st of STAGES) {
      const fixed = SM.elitePerStage[st.id];
      const rules = mazeRules({ minPerPath: fixed === undefined ? SM.minPerLap : noElite });
      for (let lap = 1; lap <= st.laps; lap++) {
        const m = stageLapMaze(st.id, lap)!;
        const tag = `${st.id} ${lap}바퀴`;
        expect(mazeForkCount(m), tag).toBe(0);
        expect(mazeErrors(m, rules), tag).toEqual([]);
        expect(mazeLengthRange(m), tag).toEqual({ min: SM.lapSteps[st.id], max: SM.lapSteps[st.id] });
        const kinds = Object.values(m.cells).map((c) => c.kind);
        if (fixed === undefined) expect(kinds.includes('elite'), tag).toBe(true); // C.848: elitePerStage 스테이지는 c847 테스트가 센다
        const last = lap === st.laps;
        expect(m.cells[m.goal]!.kind, tag).toBe(last ? 'boss' : 'exit');
        expect(kinds.filter((k) => k === 'boss').length, tag).toBe(last ? 1 : 0);
      }
    }
  });
  it('C.843 걸음 수 = 모험 전체(바퀴 × 바퀴 걸음): 1-1 = 2바퀴 ≤ 8 · 1챕터 8~12 늘어남 · 2챕터부터 15~20 · 휴식 칸 걸음당 ≤ 3.5%', () => {
    const total = (id: string) => STAGES.find((s) => s.id === id)!.laps * SM.lapSteps[id]!;
    expect(STAGES.find((s) => s.id === '1-1')!.laps).toBe(2);
    expect(total('1-1')).toBeLessThanOrEqual(8);
    let prev = 0, steps = 0, rest = 0;
    for (const st of STAGES) {
      const t = total(st.id);
      if (st.chapter === 1) {
        expect(t >= 8 && t <= 12 && t >= prev, st.id).toBe(true);
        prev = t;
      } else expect(t >= 15 && t <= 20, st.id).toBe(true);
      for (let lap = 1; lap <= st.laps; lap++) {
        steps += SM.lapSteps[st.id]!;
        rest += Object.values(stageLapMaze(st.id, lap)!.cells).filter((c) => c.kind === 'rest').length;
      }
    }
    expect(rest / steps).toBeLessThan(0.035);
    expect('bossRestAhead' in SM).toBe(false);
  });
  it('C.843 외길 강적·휴식 = 바퀴 출발에서 eliteRestFrom 걸음부터', () => {
    for (const st of STAGES) for (let lap = 1; lap <= st.laps; lap++) {
      const m = stageLapMaze(st.id, lap)!;
      const line = [m.start];
      while (line[line.length - 1] !== m.goal) line.push(m.cells[line[line.length - 1]!]!.next[0]!);
      line.slice(0, SM.eliteRestFrom).forEach((id) => expect(['elite', 'rest'], `${st.id} ${lap} ${id}`).not.toContain(m.cells[id]!.kind));
    }
  });
  it('C.843 성장 보정: 스토리 스테이지 = evoStepScale 진화 걸음 · fightRewardScale · 무한 모드 1', () => {
    const e = stageExp('2-1');
    const s0 = e.evolution.steps;
    advance(e);
    expect(e.evolution.steps - s0).toBe(SM.evoStepScale['2-1']);
    expect(storyGrowthScale(e, 'fight')).toBe(SM.fightRewardScale['2-1']);
    expect(storyGrowthScale(e, 'ev')).toBeCloseTo(Math.max(1, SM.fightRewardScale['2-1']! * SM.evScaleShare[1]!));
    for (const st of STAGES) expect(SM.evoStepScale[st.id]! >= 1 && SM.fightRewardScale[st.id]! >= 1, st.id).toBe(true);
    const en = stageExp('2-1');
    en.stage!.mode = 'endless';
    expect(storyGrowthScale(en, 'steps')).toBe(1);
    expect(storyGrowthScale(en, 'fight')).toBe(1);
  });
  it('외길 전투 수 = 옛 갈림길 맵 자동 진행 평균(lapFights)', () => {
    for (const st of STAGES) for (let lap = 1; lap <= st.laps; lap++) {
      const m = stageLapMaze(st.id, lap)!;
      expect(Object.values(m.cells).filter((c) => c.kind === 'battle' || c.kind === 'elite').length, `${st.id} ${lap}`).toBe(SM.lapFights[st.id]);
    }
  });
  it('balance: 곁길·갈림길 키 없음', () => {
    for (const k of ['forkMore', 'branchesPerLap', 'stepTolerance', 'gridPerStep', 'minHeight', 'minutes', 'stepsPerMinute']) expect(k in SM, k).toBe(false);
  });
  it('1-1 · 3-4 · 4-7 수동으로 끝까지: 선택 창 0번 · 막힘 0 · 마지막 바퀴 보스 처치로 끝', () => {
    for (const id of ['1-1', '3-4', '4-7']) {
      const e = stageExp(id);
      const r = walkAll(e);
      expect(r, id).toMatchObject({ choices: 0, stuck: 0, laps: STAGES.find((s) => s.id === id)!.laps });
      expect(e.phase, id).toBe('ended');
      expect(e.endReason, id).toBe('map-clear');
    }
  });
});

describe('C.746 옛 스토리 맵 위 진행 중 원정', () => {
  /** 옛(C.736) 갈림길 맵 위 판처럼: 미로 시드·칸이 지금 굳힌 맵과 다르다 */
  function oldRun(): ExpeditionState {
    const e = stageExp('1-3', 5);
    for (let g = 0; g < 4; g++) {
      while (e.phase !== 'moving' && e.phase !== 'ended') walkStepOther(e);
      advance(e);
    }
    while (e.phase !== 'moving') walkStepOther(e);
    e.branch!.seed = 2718219263; // 옛 1-3 1바퀴 맵 시드
    e.branch!.at = '3,1';
    e.branch!.visited = ['6,2', '5,2', '4,2', '4,1', '3,1'];
    e.branch!.cards = ['left'];
    return e;
  }
  function walkStepOther(e: ExpeditionState): void {
    if (e.phase === 'battle') {
      const b = startBattle(e);
      b.enemy.hp = 0;
      b.status = 'won';
      finishBattle(e, b);
    } else if (e.phase === 'absorb') chooseRelease(e);
    else if (e.phase === 'rest') finishRest(e);
    else if (e.phase === 'event') botEvent(e);
    else if (e.phase === 'nest-choice') chooseContinue(e);
  }

  it('옮겨 앉히기: 지금 외길 맵 · 걸은 4걸음째 칸 · 끝까지 걸을 수 있다', () => {
    const e = oldRun();
    expect(reseatStoryBranch(e)).toBe(true);
    const m = branchMapOf(e)!;
    expect(m).toBe(stageLapMaze('1-3', 1));
    expect(e.branch!.seed).toBe(stageLapSeedOf(e, 1));
    expect(e.branch!.visited).toHaveLength(5);
    expect(m.cells[e.branch!.at]).toBeDefined();
    expect(reseatStoryBranch(e)).toBe(false);
    const r = walkAll(e);
    expect(r).toMatchObject({ choices: 0, stuck: 0, laps: 2 });
    expect(e.endReason).toBe('map-clear');
  });
  it('바퀴 끝 창에서 저장된 옛 판 = 새 맵 끝방 → [계속] 다음 바퀴', () => {
    const rule = ADVENTURE_MODES.story as { midReturn: boolean };
    rule.midReturn = true; // C.855 까지의 규칙(바퀴 끝 창)으로 옛 판을 세운다 — 지금은 settleNoReturnChoice 가 불러올 때 이어 감
    const e = stageExp('1-3', 5);
    for (let g = 0; g < 2000 && !isStageLapEnd(e); g++) {
      if (e.phase === 'moving') advance(e);
      else if (e.phase === 'nest-choice') chooseContinue(e); // 휴식 칸 귀환/계속 창
      else walkStepOther(e);
    }
    expect(isStageLapEnd(e)).toBe(true);
    e.branch!.seed = 2718219263;
    e.branch!.at = '0,2';
    expect(reseatStoryBranch(e)).toBe(true);
    expect(isStageLapEnd(e)).toBe(true);
    chooseContinue(e);
    rule.midReturn = false;
    expect(e.stage!.run).toBe(2);
    expect(branchMapOf(e)).toBe(stageLapMaze('1-3', 2));
  });
  it('세이브 이어하기(같은 밸런스 버전) = 옮겨 앉혀 이어 함 · 옛 밸런스 버전 = 깨지지 않고 실패 정산', () => {
    const now = 1_900_000_000_000;
    const s = newSaveData('hollow', 0);
    s.activeExpedition = serializeExpedition(oldRun(), 1, now);
    const r = readActiveExpedition(s, now + 1000);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(branchMapOf(r.exp)).toBe(stageLapMaze('1-3', 1));
      expect(walkAll(r.exp)).toMatchObject({ choices: 0, stuck: 0 });
      expect(r.exp.endReason).toBe('map-clear');
    }
    const s2 = newSaveData('hollow', 0);
    s2.activeExpedition = { ...serializeExpedition(oldRun(), 1, now)!, balanceVersion: BALANCE_VERSION - 1 };
    const r2 = readActiveExpedition(s2, now + 1000);
    expect(r2).toMatchObject({ ok: false, reason: 'version', settled: true });
    expect(s2.activeExpedition).toBeNull();
  });
});

describe('C.746 미로 갈림길 사이 ≥ forkGap 일반 칸', () => {
  it('forkGap = 2 · 검사 도구', () => {
    expect(GAP).toBe(2);
    expect(mazeRules().forkGap).toBe(2);
    // 갈림길 A → 일반 1칸 → 갈림길 B : 오류
    const cells = { a: { next: ['b', 'x'] }, b: { next: ['c'] }, c: { next: ['d', 'y'] }, d: { next: [] }, x: { next: ['d'] }, y: { next: ['d'] } };
    expect(forkGapErrors(cells, 2).length).toBeGreaterThan(0);
    expect(forkGapErrors(cells, 1)).toEqual([]);
  });
  it('여러 크기 × 시드 600개: 생성 미로 갈림길 사이 일반 칸 ≥ 2 · 검사 통과 · 갈림길 있는 미로 대부분', () => {
    let withFork = 0;
    let n = 0;
    for (const [w, h] of [[9, 6], [16, 10], [12, 7], [7, 5]] as const) {
      for (let seed = 1; seed <= 150; seed++) {
        const m = generateMaze(seed * 7919, defaultMazeSpec({ width: w, height: h }));
        n++;
        expect(mazeErrors(m), `${w}×${h} ${seed}`).toEqual([]);
        expect(mazeMinForkGap(m), `${w}×${h} ${seed}`).toBeGreaterThanOrEqual(GAP);
        if (mazeForkCount(m) > 0) withFork++;
      }
    }
    expect(withFork / n).toBeGreaterThan(0.7);
  });
  it('무한 모험 9×6 미로(바퀴마다 새) · 고정 던전(손으로 짠 길 빼고) 갈림길 사이 ≥ 2', () => {
    const s = newSaveData('hollow', 0);
    const e = createExpedition({ factionId: 'hollow', seed: 4242, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 }, branch: { auto: true } });
    expect(mazeMinForkGap(branchMapOf(e)!)).toBeGreaterThanOrEqual(GAP);
    for (const d of MAZE_DUNGEONS) {
      if (d.layout) continue;
      const m = generateMaze(d.seed, d.spec);
      expect(mazeMinForkGap(m), d.id).toBeGreaterThanOrEqual(GAP);
    }
  });
});
