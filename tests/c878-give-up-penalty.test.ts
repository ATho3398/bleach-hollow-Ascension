// C.878 (사용자 2026-12-15 "포기할 때 설명 바꿔라. 모험을 포기하고 돌아갈까? 이런식으로. 포기하면 컨디션 -n 패널티 ㄱㄱ"):
// [포기] 확인 창 문구 = 데이터 giveUp.json · 포기 = 컨디션 −giveUpCondition(provisional 15, 튜토리얼 없음 — 마스터 결정) · 런 로그 giveUp
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { abortExpedition, createExpedition, giveUpConditionLoss, type ExpeditionState } from '../src/engine/expedition';
import { expeditionEndVitals } from '../src/engine/nest';
import { GIVE_UP_TEXT, giveUpPenaltyText } from '../src/data/adventure';
import { newSaveData, recordExpedition } from '../src/game';

const N = BALANCE.provisional.expedition.giveUpCondition;
const mk = (extra: { stage?: ExpeditionState['stage']; tutorial?: boolean }, condition = 80): ExpeditionState => {
  const s = newSaveData('hollow', 0);
  return createExpedition({ factionId: 'hollow', seed: 7, hunger: 0, condition, deck: [], build: s.build, evolution: s.evolution, ...(extra.stage ? { stage: extra.stage, branch: { auto: false } } : { groundId: 'forest', difficulty: 1 }), ...(extra.tutorial ? { tutorial: true } : {}) });
};

describe('문구·수치', () => {
  it('확인 창 본문 = "모험을 포기하고 돌아갈까?" · 패널티 줄 = 컨디션 −n', () => {
    expect(GIVE_UP_TEXT.body).toBe('모험을 포기하고 돌아갈까?');
    expect(GIVE_UP_TEXT.yes).toBe('포기');
    expect(giveUpPenaltyText(15)).toBe('컨디션 −15');
    expect(giveUpPenaltyText(0)).toBeNull();
  });
  it('n = 척도의 15~20% · 패배(15 까지 급락)보다 가볍고 귀환(0)보다 무겁다', () => {
    const max = BALANCE.provisional.expedition.conditionMax;
    expect(N).toBeGreaterThanOrEqual(max * 0.15);
    expect(N).toBeLessThanOrEqual(max * 0.2);
  });
});

describe('정산', () => {
  it('스토리 [포기] = 컨디션 −n · 런 로그 giveUp', () => {
    const e = mk({ stage: { id: '1-1', diff: 'normal' } });
    expect(giveUpConditionLoss(e)).toBe(N);
    const before = e.condition;
    abortExpedition(e);
    expect(e.gaveUp).toBe(true);
    expect(expeditionEndVitals(e).condition).toBe(Math.max(0, before - N));
    const save = newSaveData('hollow', 0);
    recordExpedition(save, e, 1);
    expect(save.nest.condition).toBe(Math.max(0, before - N));
    const run = save.runLog.runs.at(-1)!;
    expect(run.endReason).toBe('abort');
    expect(run.giveUp).toEqual({ condition: N });
  });
  it('튜토리얼 [포기] = 패널티 없음 (기록은 남김, condition 0)', () => {
    const e = mk({ tutorial: true });
    expect(giveUpConditionLoss(e)).toBe(0);
    const before = e.condition;
    abortExpedition(e);
    expect(expeditionEndVitals(e).condition).toBe(before);
    const save = newSaveData('hollow', 0);
    recordExpedition(save, e, 1);
    expect(save.runLog.runs.at(-1)!.giveUp).toEqual({ condition: 0 });
  });
  it('무한 모험 [귀환] = 포기 아님 · 패널티 없음', () => {
    const e = mk({ stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 } as ExpeditionState['stage'] });
    const before = e.condition;
    abortExpedition(e);
    expect(e.gaveUp).toBeUndefined();
    expect(expeditionEndVitals(e).condition).toBe(before);
  });
  it('컨디션은 0 아래로 안 내려가고, 패널티만으로 피곤이 걸리지 않는다', () => {
    const e = mk({ stage: { id: '1-1', diff: 'normal' } }, 35);
    abortExpedition(e);
    const save = newSaveData('hollow', 0);
    save.nest.tired = false;
    recordExpedition(save, e, 1);
    expect(save.nest.condition).toBe(35 - N);
    expect(save.nest.tired).toBe(false);
    const z = mk({ stage: { id: '1-1', diff: 'normal' } }, 5);
    abortExpedition(z);
    expect(expeditionEndVitals(z).condition).toBe(0);
  });
});
