// C.737 (GDD 6-17 v6.467, 마스터AW 2026-12-09): 스토리 모험 자동 진행 갈림길 = 맵 시드 + 원정 시드 — 고정 맵에서도 판마다 다른 길, 같은 원정 시드 = 같은 길
import { describe, expect, it } from 'vitest';
import { advance, botEvent, chooseRelease, createExpedition, finishBattle, finishRest, isStageLapEnd, startBattle, chooseContinue, type ExpeditionState } from '../src/engine/expedition';
import { playCombatBot } from '../src/engine/combat';
import { newSaveData } from '../src/game';

function route(seed: number): string {
  const s = newSaveData('hollow', 0);
  const exp: ExpeditionState = createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal' }, branch: { auto: true } });
  // 1바퀴 끝까지 (전투 전 체력 가득·흡수 놓아줌) — 밟은 칸 순서 = 길
  for (let g = 0; g < 5000 && exp.phase !== 'ended' && !isStageLapEnd(exp); g++) {
    if (exp.phase === 'moving') advance(exp);
    else if (exp.phase === 'battle') { exp.hpFraction = 1; const b = startBattle(exp); playCombatBot(b); finishBattle(exp, b); }
    else if (exp.phase === 'absorb') chooseRelease(exp);
    else if (exp.phase === 'rest') finishRest(exp);
    else if (exp.phase === 'event') botEvent(exp);
    else if (exp.phase === 'nest-choice') chooseContinue(exp);
  }
  return exp.branch!.visited.join(' ');
}

describe('C.737 자동 진행 길 = 원정마다 다름', () => {
  it('같은 원정 시드 = 같은 길 · 원정 시드가 다르면 첫 갈림길 고르기가 갈린다', () => {
    expect(route(11)).toBe(route(11));
    const seen = new Set(Array.from({ length: 12 }, (_, i) => route(1000 + i * 37)));
    expect(seen.size).toBeGreaterThan(1);
  });
});
