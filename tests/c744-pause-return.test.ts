// C.744 (마스터AW 2026-12-09 — 사용자 "왜 모험중에 일시정지 후 마을로 돌아가기 없냐"): 미로 모험(스토리 일반·어려움·무한·고정 던전)에서도
// 걷기·갈림길·휴식 일시정지 창 [귀환하기], 전투 일시정지 창 [귀환] → 중간 귀환(abort). 원인 = C.593 '갈래 지도 귀환 = 휴식 칸에서만'이 스토리·무한 미로에 그대로 남음
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { abortExpedition, advance, botEvent, branchChoices, chooseContinue, finishRest, canAbort, canAbortBattle, createExpedition, startBattle, type ExpeditionState } from '../src/engine/expedition';
import { newSaveData, recordExpedition } from '../src/game';

function stageExp(stage: ExpeditionState['stage'], seed = 7, extra: { tutorial?: boolean; auto?: boolean } = {}): ExpeditionState {
  const s = newSaveData('hollow', 0);
  return createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, ...(stage ? { stage } : {}), branch: { auto: !!extra.auto }, ...(extra.tutorial ? { tutorial: true } : {}) });
}

const MODES: [string, ExpeditionState['stage']][] = [
  ['스토리 일반', { id: '1-1', diff: 'normal' }],
  ['스토리 어려움', { id: '1-1', diff: 'hard' }],
  ['무한 모험', { id: '1-1', diff: 'normal', mode: 'endless', level: 1 }],
];

/** 첫 전투까지 걷기 */
function toBattle(e: ExpeditionState): void {
  e.branch!.auto = true; // 갈림길은 엔진이 고르게
  for (let g = 0; g < 500 && e.phase !== 'battle'; g++) {
    if (e.phase === 'rest') { expect(canAbort(e)).toBe(true); finishRest(e); continue; }
    if (e.phase === 'nest-choice') { chooseContinue(e); continue; }
    if (e.phase === 'event') { botEvent(e); continue; }
    if (e.phase !== 'moving') throw new Error(`예상 밖 단계 ${e.phase}`);
    advance(e);
  }
  e.branch!.auto = false;
  if (e.phase !== 'battle') throw new Error('전투를 못 만남');
}

describe('미로 모험 중간 귀환 (C.744)', () => {
  for (const [name, stage] of MODES) {
    it(`${name}: 출발 직후·걷기 중 canAbort, 전투 중 canAbortBattle`, () => {
      const e = stageExp(stage);
      expect(e.branch).toBeTruthy();
      expect(e.phase).toBe('moving');
      expect(canAbort(e)).toBe(true);
      toBattle(e);
      expect(canAbort(e)).toBe(false);
      expect(canAbortBattle(e)).toBe(true);
    });
  }
  it('갈림길 카드 창(걷기 단계)에서도 귀환 가능', () => {
    // C.746: 스토리 모험은 외길(갈림길 없음) — 갈림길은 무한 모험 미로에서 찾는다
    const e = stageExp({ id: '1-1', diff: 'normal', mode: 'endless', level: 1 }, 11);
    for (let g = 0; g < 500 && !(e.phase === 'moving' && branchChoices(e).length >= 2); g++) {
      if (e.phase === 'battle') { e.phase = 'moving'; continue; } // 전투는 건너뛰고 갈림길만 찾는다
      advance(e);
    }
    expect(branchChoices(e).length).toBeGreaterThanOrEqual(2);
    expect(canAbort(e)).toBe(true);
  });
  it('자동 진행 중에도 엔진은 귀환 허용 (걷기 화면 [일시정지] → 자동 끔 → 창)', () => {
    const e = stageExp({ id: '1-1', diff: 'normal' }, 7, { auto: true });
    expect(canAbort(e)).toBe(true);
  });
  it('튜토리얼은 걷기 귀환 없음, 전투 [귀환]은 있음 (C.826 모든 전투에 복귀)', () => {
    const e = stageExp(undefined, 7, { tutorial: true });
    expect(canAbort(e)).toBe(false);
    e.phase = 'battle';
    expect(canAbortBattle(e)).toBe(true);
  });
  it('스토리: 보스 전 걷기 귀환 = abort, 다음 스테이지 안 열림', () => {
    const save = newSaveData('hollow', 0);
    const e = stageExp({ id: '1-1', diff: 'normal' });
    advance(e);
    if (e.phase !== 'moving') e.phase = 'moving';
    abortExpedition(e);
    expect(e.endReason).toBe('abort');
    recordExpedition(save, e, Date.now());
    expect(save.adventure.cleared['1-1'] ?? 0).toBe(0);
    expect(save.runLog.runs.at(-1)!.endReason).toBe('abort');
  });
  it('스토리: 전투 중 [귀환] = 패배 아님 abort', () => {
    const e = stageExp({ id: '1-1', diff: 'normal' });
    toBattle(e);
    startBattle(e);
    abortExpedition(e);
    expect(e.outcome).toBe('returned');
    expect(e.endReason).toBe('abort');
  });
  it('무한 모험: 중간 귀환도 기록 정산(C.738 규칙)', () => {
    const save = newSaveData('hollow', 0);
    const e = stageExp({ id: '1-1', diff: 'normal', mode: 'endless', level: 1 });
    abortExpedition(e);
    recordExpedition(save, e, Date.now());
    expect(e.endlessSettled).toBeTruthy();
    expect(save.runLog.runs.at(-1)!.endReason).toBe('abort');
  });
  it('화면: 일시정지 창 귀환 = pauseReturnOk(바퀴 끝 창 포함) · 자동 진행 중 [일시정지] = 자동 끄고 창 · 갈림길 창에서도 [일시정지] 보임', () => {
    const src = readFileSync('src/ui/expeditionView.ts', 'utf8');
    expect(src).toContain("canAbort(exp) || (exp.phase === 'nest-choice' && !exp.tutorial)");
    expect(src).toContain('if (pauseReturnOk()) foot.append(abortBtn)');
    expect(src).toMatch(/if \(exp\.branch\?\.auto\) stopAuto\(\);\s*openPause\(\);/);
    const css = readFileSync('src/ui/bha/walk-scene.css', 'utf8');
    expect(src).toContain("sheetPause.dataset.junctionPause = ''");
    expect(css).toContain('.bha-exp.is-auto .bha-exp__cornerrow');
  });
});
