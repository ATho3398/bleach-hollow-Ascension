// C.736 (GDD 6-17 v6.466, 마스터AW 2026-12-09 마스터안 A·B — 사용자 2026-12-09 "모험은 맵이랑 보스 위치까지 고정. 최대 5바퀴까지고, 1챕터 1스테이지 이런건 한 1~2바퀴로 끝내도 돼." ·
// 어려움 = "그 맵대로 어려움도 그대로 가고."): 스테이지 바퀴 수 확정 표 · 바퀴별 고정 맵(maps/ch<N>.json) 검사
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { CHAPTERS, getStage, STAGES } from '../src/data/adventure';
import { decodeStageMap, encodeStageMap, encodedStageMaps, stageLapMaze } from '../src/data/adventure/maps';
import { branchMapOf, chooseContinue, createExpedition, isStageLapEnd, advance, startBattle, finishBattle, chooseRelease, finishRest, botEvent, type ExpeditionState } from '../src/engine/expedition';
import { playCombatBot } from '../src/engine/combat';
import { generateMaze, defaultMazeSpec } from '../src/engine/expedition/maze';
import { newSaveData } from '../src/game';

const LAPS: Record<number, number[]> = {
  1: [2, 2, 2, 2], 2: [2, 2, 2, 3, 2, 3, 3], 3: [2, 3, 3, 3, 3, 3, 4, 3, 4, 4], 4: [3, 3, 4, 3, 4, 4, 5], 5: [3, 4, 4, 4, 4, 5], 6: [4, 4, 4, 5, 5], 7: [4, 4, 5, 5, 5],
  8: [4, 4, 5, 4, 4, 5, 5, 5, 5, 5, 5, 5],
};

function stageExp(id: string, diff: 'normal' | 'hard' = 'normal', seed = 77): ExpeditionState {
  const s = newSaveData('hollow', 0);
  return createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff }, branch: { auto: true } });
}
function walkLap(exp: ExpeditionState): void {
  const run0 = exp.stage?.run ?? 1; // 스토리 바퀴 끝 = 창 없이 다음 바퀴 (C.856) — 바퀴가 바뀌면 멈춤
  for (let g = 0; g < 5000 && exp.phase !== 'ended' && !isStageLapEnd(exp) && (exp.stage?.run ?? 1) === run0; g++) {
    if (exp.phase === 'moving') advance(exp);
    else if (exp.phase === 'battle') {
      exp.hpFraction = 1;
      const b = startBattle(exp);
      playCombatBot(b);
      finishBattle(exp, b);
    } else if (exp.phase === 'absorb') chooseRelease(exp);
    else if (exp.phase === 'rest') finishRest(exp);
    else if (exp.phase === 'event') botEvent(exp);
    else if (exp.phase === 'nest-choice') chooseContinue(exp);
  }
}

describe('C.736 스테이지 바퀴 수 (마스터안 A 확정값)', () => {
  it('챕터별 바퀴 수 표 그대로 · 1~5 · balance 임시 공식 없음', () => {
    for (const c of CHAPTERS) expect(c.stages.map((s) => s.laps)).toEqual(LAPS[c.no]);
    expect(STAGES).toHaveLength(56);
    expect('stageLaps' in BALANCE.provisional.adventure).toBe(false);
  });
});

describe('C.736 바퀴별 고정 맵', () => {
  it('스테이지마다 굳힌 맵 = 바퀴 수 · 시드 = 데이터 maps 시드', () => {
    for (const st of STAGES) {
      const enc = encodedStageMaps(st.id);
      expect(enc, st.id).toHaveLength(st.laps);
      enc.forEach((e, i) => expect(st.maps[i]!.seed, `${st.id} ${i + 1}`).toBe(e.seed));
    }
  });
  // (C.742: 바퀴마다 다른 모양·갈림길 늘림·갈래마다 강적·보스 앞 휴식 검사는 외길 맵 검사 tests/c742-story-line.test.ts 로 옮김)
  it('부호 ↔ 미로 왕복이 같다', () => {
    const m = generateMaze(12345, defaultMazeSpec({ width: 9, height: 6 }));
    const back = decodeStageMap(encodeStageMap(m));
    expect(back.cells).toEqual(Object.fromEntries(Object.entries(m.cells).map(([k, c]) => [k, { ...c }])));
    expect([back.start, back.goal, back.goalKind, back.width, back.height]).toEqual([m.start, m.goal, m.goalKind, m.width, m.height]);
  });
});

describe('C.736 원정 = 굳힌 맵', () => {
  it('1바퀴·다음 바퀴 지도 = 데이터 맵 · 원정 시드와 상관없음', () => {
    const a = stageExp('1-3', 'normal', 1), b = stageExp('1-3', 'normal', 99999);
    expect(branchMapOf(a)).toBe(stageLapMaze('1-3', 1));
    expect(branchMapOf(b)).toBe(stageLapMaze('1-3', 1));
    walkLap(a);
    expect(a.stage!.run).toBe(2); // 창 없이 다음 바퀴 (C.856)
    expect(branchMapOf(a)).toBe(stageLapMaze('1-3', 2));
    expect(a.branch!.at).toBe(stageLapMaze('1-3', 2)!.start);
  });
  it('어려움 = 같은 맵', () => {
    for (const id of ['1-1', '4-7', '8-12']) expect(branchMapOf(stageExp(id, 'hard'))).toBe(branchMapOf(stageExp(id, 'normal')));
    expect(getStage('4-7')!.laps).toBe(5);
  });
});
