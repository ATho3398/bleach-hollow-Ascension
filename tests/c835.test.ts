// C.835 (GDD 7절·6절 v6.551, 마스터AW — 사용자 규칙 '게임에 지장 생기면 안 돼'): 복귀(C.826) 보정
//  ① [그만두기](번호 쟁탈전·아란칼화)는 패배로 치되 사망 판정 없음 — 빈사여도 죽지 않고 체력 그대로. 모험 [귀환]도 같은 원칙(패배 아님 → 사망 없음)
//  ② 첫 모험 튜토리얼 전투 [귀환] = 튜토리얼 완료로 치지 않음 — C.856 부터 튜토리얼 도중 귀환 자체가 없어 옛 기록 읽기만 남음
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { abortExpedition, advance, createExpedition, type ExpeditionState } from '../src/engine/expedition';
import { createCombat, forfeitCombat } from '../src/engine/combat';
import { RANK_HOLDERS } from '../src/data/ranks';
import { firstRunPending, isTutorialAbort, newSaveData, recordAscension, recordExpedition, recordRankBattle } from '../src/game';
import { guidePending } from '../src/engine/tutorial';

const toBattle = (e: ExpeditionState): ExpeditionState => {
  for (let i = 0; i < 400 && e.phase !== 'battle'; i++) {
    if (e.phase !== 'moving') e.phase = 'moving';
    advance(e);
  }
  return e;
};
const dyingSave = () => {
  const save = newSaveData('hollow', 0);
  Object.assign(save.evolution, { tierIndex: 3, formId: 't4:fire:physical' });
  save.nest.collapsed = true; // 빈사
  return save;
};
const quitBattle = () => {
  const s = createCombat(42, { enemy: RANK_HOLDERS[9]! });
  forfeitCombat(s);
  return s;
};

describe('① 그만두기 = 사망 판정 없음', () => {
  it('번호 쟁탈전: 빈사에서 그만둬도 죽지 않는다 (진짜 패배는 지금 규칙대로 사망)', () => {
    const a = dyingSave();
    const hp = a.nest.hpFraction;
    recordRankBattle(a, quitBattle(), 1, true);
    expect(a.nest.dead).toBeFalsy();
    expect(a.nest.hpFraction).toBe(hp);
    expect(a.runLog.rankBattles.at(-1)).toMatchObject({ won: false }); // 패배로는 친다(도전 소모)
    const b = dyingSave();
    recordRankBattle(b, quitBattle(), 1);
    expect(b.nest.dead).toBe(true);
  });
  it('아란칼화: 빈사에서 그만둬도 죽지 않는다', () => {
    const a = dyingSave();
    const hp = a.nest.hpFraction;
    recordAscension(a, quitBattle(), 1, true);
    expect(a.nest.dead).toBeFalsy();
    expect(a.nest.hpFraction).toBe(hp);
  });
  it('화면: 그만두기 길만 quit = true', () => {
    const app = readFileSync('src/ui/app.ts', 'utf8');
    expect(app).toContain('onQuit: () => { forfeitCombat(s); onRankEnd(s, true); },');
    expect(app).toContain('onEnd: (done) => onRankEnd(done, false),');
    expect(app).toContain('onQuit: () => { forfeitCombat(s); onAscensionEnd(s, true); },');
    expect(app).toContain('onEnd: (done) => onAscensionEnd(done, false),');
  });
  it('모험 [귀환]도 같은 원칙: 빈사에서 전투 중 귀환해도 패배 아님 → 사망 없음', () => {
    const save = newSaveData('hollow', 0);
    const e = toBattle(createExpedition({ factionId: 'hollow', seed: 7, hunger: 10, condition: 100, deck: [], difficulty: 1, groundId: 'forest' }));
    save.nest.collapsed = true;
    abortExpedition(e);
    recordExpedition(save, e, 1);
    expect(e.outcome).toBe('returned');
    expect(save.nest.dead).toBeFalsy();
  });
});

describe('② (C.856 로 바뀜) 첫 모험 튜토리얼은 도중 귀환 없음 — 옛 \'튜토리얼 귀환 = 완료 아님\' 기록만 읽는다', () => {
  it('튜토리얼 전투에서 귀환할 수 없다 (끝 = 클리어 또는 패배)', () => {
    const e = toBattle(createExpedition({ factionId: 'hollow', seed: 7, hunger: 10, condition: 100, deck: [], difficulty: 1, groundId: 'forest', tutorial: true }));
    expect(() => abortExpedition(e)).toThrow();
  });
  it('옛 세이브(C.835~C.855)의 튜토리얼 귀환 기록은 여전히 완료로 치지 않는다 · 끝까지 하면 그때 완료', () => {
    const save = newSaveData('hollow', 0);
    expect(firstRunPending(save)).toBe(true);
    save.runLog.runs.push({ tutorial: true, endReason: 'abort' } as never);
    expect(isTutorialAbort(save.runLog.runs[0]!)).toBe(true);
    expect(firstRunPending(save)).toBe(true);
    save.runLog.runs.push({ tutorial: true, endReason: 'tutorial-clear' } as never);
    expect(firstRunPending(save)).toBe(false);
  });
});
