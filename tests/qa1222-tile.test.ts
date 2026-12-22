// 3차 검수 39 (docs/qa/qa-1222.md, GDD 6-17): 가져간 타일 중 하나는 어느 길로 가도 반드시 나온다
import { describe, expect, it } from 'vitest';
import { playCombatBot } from '../src/engine/combat';
import {
  advance, botEvent, branchMapOf, chooseContinue, chooseRelease, createExpedition, finishBattle, finishRest, isStageLapEnd, pickBranchTiles, setBranchAuto, startBattle, sureSpot, type ExpeditionState,
} from '../src/engine/expedition';
import { restoreExpedition, serializeExpedition } from '../src/engine/expedition/snapshot';
import { CHAPTERS } from '../src/data/adventure';
import { stageCellCount } from '../src/data/adventure/maps';
import { newSaveData } from '../src/game';
import { TILE_SURE_TEXT } from '../src/ui/tilePickView';

const DECK = ['rest-spring', 'env-fog', 'elite-den-a', 'prey-nest-a', 'event-altar'];
function exp(id: string, seed: number, endless = false, deck: string[] = DECK): ExpeditionState {
  const s = newSaveData('hollow', 0);
  const e = createExpedition({
    factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [...deck], build: s.build, evolution: s.evolution,
    stage: endless ? { id: '1-1', diff: 'normal', mode: 'endless', level: 1 } : { id, diff: 'normal' }, branch: {},
  } as unknown as Parameters<typeof createExpedition>[0]);
  expect(pickBranchTiles(e, deck).ok).toBe(true);
  setBranchAuto(e, true);
  return e;
}
/** 첫 바퀴 끝(또는 모험 끝)까지. 방에 들어선 순간 멈출 수 있다 */
function walk(e: ExpeditionState, stop?: () => boolean): void {
  for (let g = 0; g < 5000 && e.phase !== 'ended' && !isStageLapEnd(e) && !stop?.(); g++) {
    if (e.phase === 'moving') { e.hunger = 0; if (advance(e) === null && e.phase === 'moving') break; }
    else if (e.phase === 'battle') { e.hpFraction = 1; const b = startBattle(e); b.enemy.hp = 1; b.player.hp = b.player.maxHp = 1e9; playCombatBot(b); expect(b.status).toBe('won'); finishBattle(e, b); }
    else if (e.phase === 'absorb') chooseRelease(e);
    else if (e.phase === 'rest') finishRest(e);
    else if (e.phase === 'event') botEvent(e);
    else if (e.phase === 'nest-choice') chooseContinue(e);
  }
}
const base = (id: string): string => id.replace(/-plus$/, '');

describe('39 가져간 타일 하나 확정', () => {
  const stages = CHAPTERS.flatMap((c) => c.stages).filter((s) => stageCellCount(s.id, 'event') > 0);
  it('스토리: 이벤트 칸이 있는 모든 스테이지에서 첫 특수 방 = 가져간 타일', () => {
    expect(stages.length).toBeGreaterThan(10);
    for (const st of stages) {
      const e = exp(st.id, 11);
      walk(e, () => !!e.branch!.sure);
      expect(DECK, st.id).toContain(e.branch!.sure);
      expect(base(e.branch!.rooms![0]!), st.id).toBe(base(e.branch!.sure!));
    }
  });
  it('무한 모험 미로 300개: 확정 자리를 비켜 끝방까지 가는 길이 없다', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const m = branchMapOf(exp('1-1', seed, true))!;
      const seen = new Set<string>();
      const q = [m.start];
      while (q.length > 0) {
        const at = q.pop()!;
        if (seen.has(at)) continue;
        seen.add(at);
        for (const n of m.cells[at]!.next) if (n === m.goal || !sureSpot(m, n)) q.push(n);
      }
      expect(seen.has(m.goal), `시드 ${seed}`).toBe(false);
    }
  });
  it('무한 모험 자동 진행: 첫 바퀴 안에 정확히 한 번, 두 번째 바퀴에는 다시 확정하지 않는다', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const e = exp('1-1', seed, true);
      walk(e);
      expect(DECK, `시드 ${seed}`).toContain(e.branch!.sure);
      const first = e.branch!.sure;
      if (e.phase === 'ended') continue;
      chooseContinue(e);
      walk(e);
      expect(e.branch!.sure).toBe(first);
    }
  });
  it('여러 장이면 시드마다 다른 것이 나오고, 같은 시드는 같다 · 저장했다 이어도 다시 나오지 않는다 · 안 가져가면 그대로', () => {
    const got = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const a = exp(stages[0]!.id, seed); walk(a, () => !!a.branch!.sure); got.add(a.branch!.sure!);
      const b = exp(stages[0]!.id, seed); walk(b, () => !!b.branch!.sure);
      expect(b.branch!.sure).toBe(a.branch!.sure);
      expect(b.branch!.rooms).toEqual(a.branch!.rooms);
    }
    expect(got.size).toBe(DECK.length);
    const e = exp(stages[0]!.id, 3); walk(e, () => !!e.branch!.sure);
    const back = restoreExpedition(serializeExpedition(e, 1)!) as { exp?: ExpeditionState } | null;
    expect((back?.exp ?? (back as unknown as ExpeditionState)).branch!.sure).toBe(e.branch!.sure);
    const none = exp(stages[0]!.id, 3, false, []); walk(none);
    expect(none.branch!.sure).toBeUndefined();
  });
  it('고르기 창 한 줄', () => { expect(TILE_SURE_TEXT).toBe('가져간 타일 중 하나는 반드시 나옵니다'); });
});
