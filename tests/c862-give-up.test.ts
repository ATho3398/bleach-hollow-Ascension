// C.862 (마스터AX 2026-12-14 — 사용자 "아니 시발 자꾸 모험에 모험 포기 사라지냐 왜. 이거 왜사라지는데 대체."):
// C.856 은 "귀환말고 끝까지 밀게" = 바퀴 끝·휴식 칸 [계속/귀환] 창만 지울 일이었는데 걷기·전투 일시정지 [귀환]까지 지웠다(오독).
// 스토리·튜토리얼 = 그 자리에 [포기] — 정산은 옛 중간 귀환(abortExpedition)과 같음: 사망 없음 · 스테이지 클리어 아님 · 튜토리얼 완료 아님
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { abortExpedition, advance, botEvent, canAbort, canAbortBattle, canGiveUpMidway, chooseContinue, createExpedition, finishRest, startBattle, type ExpeditionState } from '../src/engine/expedition';
import { ADVENTURE_MODES } from '../src/data/adventure';
import { firstRunPending, newSaveData, recordExpedition } from '../src/game';

const mk = (extra: { stage?: ExpeditionState['stage']; tutorial?: boolean }): ExpeditionState => {
  const s = newSaveData('hollow', 0);
  return createExpedition({ factionId: 'hollow', seed: 7, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, ...(extra.stage ? { stage: extra.stage, branch: { auto: false } } : { groundId: 'forest', difficulty: 1 }), ...(extra.tutorial ? { tutorial: true } : {}) });
};
const toBattle = (e: ExpeditionState): ExpeditionState => {
  if (e.branch) e.branch.auto = true;
  for (let g = 0; g < 500 && e.phase !== 'battle'; g++) {
    if (e.phase === 'rest') { finishRest(e); continue; }
    if (e.phase === 'nest-choice') { chooseContinue(e); continue; }
    if (e.phase === 'event') { botEvent(e); continue; }
    if (e.phase !== 'moving') e.phase = 'moving';
    advance(e);
  }
  if (e.branch) e.branch.auto = false;
  expect(e.phase).toBe('battle');
  return e;
};

describe('모험 종류 데이터 canGiveUp (modes.json)', () => {
  it('스토리·튜토리얼 = [포기] · 무한·토벌전·고정 던전 = [귀환]([포기] 없음)', () => {
    expect(ADVENTURE_MODES.story).toEqual({ laps: false, midReturn: false, canGiveUp: true, giveUpPenalty: true });
    expect(ADVENTURE_MODES.tutorial).toEqual({ laps: false, midReturn: false, canGiveUp: true, giveUpPenalty: false });
    for (const k of ['endless', 'raid', 'free'] as const) expect(ADVENTURE_MODES[k]).toEqual({ laps: true, midReturn: true, canGiveUp: false, giveUpPenalty: false });
  });
});

describe('스토리 [포기] = 옛 중간 귀환 정산', () => {
  for (const where of ['걷기', '전투'] as const) {
    it(`${where} 중 [포기]: 사망 없음(빈사여도) · 스테이지 클리어 아님 · 런 로그 abort`, () => {
      const save = newSaveData('hollow', 0);
      save.nest.collapsed = true; // 빈사
      const e = mk({ stage: { id: '1-1', diff: 'normal' } });
      expect(canGiveUpMidway(e)).toBe(true);
      if (where === '전투') { toBattle(e); startBattle(e); expect(canAbortBattle(e)).toBe(true); }
      else expect(canAbort(e)).toBe(true);
      abortExpedition(e);
      expect(e.outcome).toBe('returned');
      expect(e.endReason).toBe('abort');
      recordExpedition(save, e, 1);
      expect(save.nest.dead).toBeFalsy();
      const run = save.runLog.runs.at(-1)!;
      expect(run.endReason).toBe('abort');
      expect(run.stageClear).toBeUndefined();
    });
  }
});

describe('튜토리얼 [포기] = 튜토리얼 완료 아님 (C.835 규칙)', () => {
  it('걷기 중 [포기] → firstRunPending 그대로 · 사망 없음', () => {
    const save = newSaveData('hollow', 0);
    const e = mk({ tutorial: true });
    expect(canAbort(e)).toBe(true);
    abortExpedition(e);
    recordExpedition(save, e, 1);
    expect(firstRunPending(save)).toBe(true);
    expect(save.nest.dead).toBeFalsy();
  });
});

describe('화면: 일시정지 세 번째 칸 = [포기] (자리 고정)', () => {
  it('걷기 일시정지: 스토리·튜토리얼은 [포기] 라벨·확인 창 · 전투 일시정지: onGiveUp', () => {
    const ev = readFileSync('src/ui/expeditionView.ts', 'utf8');
    expect(ev).toContain("button(giveUpMode ? { label: '포기', icon: 'i-quit', variant: 'ghost' } : { label: '귀환하기', icon: 'i-return', variant: 'ghost' })");
    expect(ev).toContain('title: GIVE_UP_TEXT.title'); // C.874: 문구 = 데이터 giveUp.json
    const bv = readFileSync('src/ui/battleView.ts', 'utf8');
    expect(bv).toContain('title: GIVE_UP_TEXT.title');
    const app = readFileSync('src/ui/app.ts', 'utf8');
    expect(app).toContain(': { onGiveUp: () => {');
  });
});
