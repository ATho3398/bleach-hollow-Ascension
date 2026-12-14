// C.848 (GDD 6-17·8-1 v6.563, 사용자 2026-12-14 "1-1에 강적2마리 보스 1마리 너무 빡셈. 강적 없애고, 1-3에 강적 처음 나오게.. 1챕터엔 한 스테이지에 강적 2마리 이상 나오게 하지마" ·
// "적어도 1챕은 다 밀어야 진화하게 하자. 지금 너무빨리 진화함. 1-1깻는데 진화함;"): ① 1챕터 강적 = 1-1·1-2 0 · 1-3·1-4 1(바퀴마다 강적 끔) · 옛(C.843) 맵 위 판 옮겨 앉힘
// ② 첫 진화 = 1챕터 보스 스테이지 클리어 뒤 (걸음을 채워도 그 전엔 진화 없음) · 이미 진화한 몸은 그대로
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { STAGES } from '../src/data/adventure';
import { stageLapMaze } from '../src/data/adventure/maps';
import {
  advance, branchMapOf, chooseContinue, chooseRelease, createExpedition, finishBattle, finishRest, botEvent, reseatStoryBranch, startBattle, type ExpeditionState,
} from '../src/engine/expedition';
import { gainTrait } from '../src/engine/absorb';
import { DIFF_BIT } from '../src/engine/adventure';
import { evolutionReady, evolutionWaitsForChapter, firstEvolutionGated, newSaveData, recordExpedition, type SaveData } from '../src/game';

const SM = BALANCE.provisional.adventure.stageMap;
const EV = BALANCE.provisional.evolution;
/** C.843 1챕터 맵 시드 (소금 line3 — 바퀴마다 강적 ≥ 1 이던 맵) */
const OLD_SEEDS: Record<string, number[]> = { '1-1': [3244355506, 1587046352], '1-2': [975416360, 2006098205], '1-3': [397370876, 447703733], '1-4': [3721386551, 1016617933] };

const elitesOf = (id: string, lap: number) => Object.values(stageLapMaze(id, lap)!.cells).filter((c) => c.kind === 'elite').length;
function stageExp(id: string, s: SaveData = newSaveData('hollow', 0)): ExpeditionState {
  return createExpedition({ factionId: 'hollow', seed: 11, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto: false } });
}
function other(e: ExpeditionState): void {
  if (e.phase === 'battle') {
    e.hpFraction = 1;
    const b = startBattle(e);
    b.enemy.hp = 0;
    b.status = 'won';
    finishBattle(e, b);
  } else if (e.phase === 'absorb') chooseRelease(e);
  else if (e.phase === 'rest') finishRest(e);
  else if (e.phase === 'event') botEvent(e);
  else if (e.phase === 'nest-choice') chooseContinue(e);
}
function walkAll(e: ExpeditionState): void {
  for (let g = 0; g < 20000 && e.phase !== 'ended'; g++) {
    if (e.phase === 'moving') {
      if (advance(e) === null && e.phase === 'moving') break;
    } else other(e);
  }
}

describe('C.848 1챕터 강적', () => {
  it('스테이지별 강적 수 = elitePerStage (1-1·1-2 0 · 1-3·1-4 1) · 1챕터 스테이지당 ≤ 1 · 강적은 바퀴 출발 eliteRestFrom 걸음부터', () => {
    expect(SM.elitePerStage).toEqual({ '1-1': 0, '1-2': 0, '1-3': 1, '1-4': 1 });
    for (const st of STAGES.filter((s) => s.chapter === 1)) {
      let n = 0;
      for (let lap = 1; lap <= st.laps; lap++) {
        n += elitesOf(st.id, lap);
        const m = stageLapMaze(st.id, lap)!;
        const line = [m.start];
        while (line[line.length - 1] !== m.goal) line.push(m.cells[line[line.length - 1]!]!.next[0]!);
        line.slice(0, SM.eliteRestFrom).forEach((id) => expect(m.cells[id]!.kind).not.toBe('elite'));
      }
      expect(n, st.id).toBe(SM.elitePerStage[st.id]);
      expect(n, st.id).toBeLessThanOrEqual(1);
    }
    // 2챕터부터는 그대로 바퀴마다 강적 ≥ 1
    for (const st of STAGES.filter((s) => s.chapter >= 2)) for (let lap = 1; lap <= st.laps; lap++) expect(elitesOf(st.id, lap), `${st.id} ${lap}`).toBeGreaterThanOrEqual(1);
  });
  it('옛(C.843) 1챕터 맵 위 진행 중 판: 어느 바퀴·걸음이든 새 맵으로 옮겨 앉아 끝까지 클리어', () => {
    let n = 0;
    for (const id of Object.keys(OLD_SEEDS)) {
      const st = STAGES.find((s) => s.id === id)!;
      for (let lap = 1; lap <= st.laps; lap++) {
        for (let k = 0; k < SM.lapSteps[id]!; k++) {
          const e = stageExp(id);
          for (let g = 0; g < 5000; g++) {
            if (e.phase === 'moving' && (e.stage!.run ?? 1) === lap && e.branch!.visited.length - 1 >= k) break;
            if (e.phase === 'moving') advance(e);
            else other(e);
          }
          e.branch!.seed = OLD_SEEDS[id]![lap - 1]!;
          expect(reseatStoryBranch(e), `${id} ${lap} ${k}`).toBe(true);
          expect(branchMapOf(e)).toBe(stageLapMaze(id, lap));
          walkAll(e);
          expect(e.endReason, `${id} ${lap} ${k}`).toBe('map-clear');
          n++;
        }
      }
    }
    expect(n).toBe(2 * (4 + 5 + 5 + 6));
  });
});

describe('C.848 첫 진화 = 1챕터 클리어 뒤', () => {
  const ended = (e: ExpeditionState, steps: number) => {
    e.evolution.steps = steps;
    Object.assign(e, { phase: 'ended', outcome: 'returned', endReason: 'map-clear', lapsCompleted: 2 });
    return e;
  };
  it('1-1 클리어로 걸음을 채워도 진화 없음 · 안내 대상 · 1-4(보스) 클리어 귀환에서 진화', () => {
    expect(EV.firstGateChapter).toBe(1);
    const s = newSaveData('hollow', 0);
    gainTrait(s.build, 't-fire-a');
    expect(recordExpedition(s, ended(stageExp('1-1', s), EV.stepsNeeded[0]! + 30), 5)).toBeNull();
    expect(s.evolution.tierIndex).toBe(0);
    expect(firstEvolutionGated(s)).toBe(true);
    expect(evolutionWaitsForChapter(s)).toBe(true);
    expect(evolutionReady(s)).toBe(false);
    for (const id of ['1-2', '1-3']) expect(recordExpedition(s, ended(stageExp(id, s), s.evolution.steps + 10), 6), id).toBeNull();
    expect(s.evolution.tierIndex).toBe(0);
    const r = recordExpedition(s, ended(stageExp('1-4', s), s.evolution.steps + 10), 7);
    expect(r?.ok).toBe(true);
    expect(s.evolution.tierIndex).toBe(1);
    expect(firstEvolutionGated(s)).toBe(false);
  });
  it('1챕터 보스 클리어 뒤 걸음이 모자라면 아직 진화 없음 · 안내 없음', () => {
    const s = newSaveData('hollow', 0);
    s.adventure.cleared['1-4'] = DIFF_BIT.normal;
    expect(firstEvolutionGated(s)).toBe(false);
    expect(evolutionWaitsForChapter(s)).toBe(false);
    expect(recordExpedition(s, ended(stageExp('1-1', s), EV.stepsNeeded[0]! - 1), 5)).toBeNull();
  });
  it('이미 진화한 몸(2단계 이상)은 관문 없음 — 1챕터를 안 깼어도 다음 진화', () => {
    const s = newSaveData('hollow', 0);
    s.evolution.tierIndex = 1;
    s.evolution.formId = 't2:base';
    expect(firstEvolutionGated(s)).toBe(false);
  });
  it('1챕터 클리어 시점 걸음 ≥ 첫 진화 걸음 (1-1~1-4 걸음 × evoStepScale)', () => {
    const total = STAGES.filter((s) => s.chapter === 1).reduce((a, st) => a + st.laps * SM.lapSteps[st.id]! * SM.evoStepScale[st.id]!, 0);
    expect(total).toBeGreaterThanOrEqual(EV.stepsNeeded[0]!);
  });
});
