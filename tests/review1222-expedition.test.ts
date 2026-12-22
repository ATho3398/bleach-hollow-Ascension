// 코드 점검 2026-12-22 (docs/qa/code-review-1222.md) A·E 항목: 무한 모험 바퀴 수(A3·E1)·중간 저장(A1)·타일 굴림(A11)·보스 수(A12·A13)·토벌전 탈진(A9)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { playCombatBot } from '../src/engine/combat';
import {
  advance, botEvent, branchMapOf, buildRunRecord, chooseContinue, chooseRelease, chooseReturn, createExpedition, finishBattle, finishRest, isStageLapEnd, startBattle, summarize,
  type ExpeditionState,
} from '../src/engine/expedition';
import { restoreExpedition, serializeExpedition } from '../src/engine/expedition/snapshot';
import { lapGainLine } from '../src/ui/bha/lapEnd';
import { newSaveData } from '../src/game';

const EX = BALANCE.provisional.endless as { lapGrowth: number };
function noGrowth<T>(fn: () => T): T {
  const g = EX.lapGrowth;
  EX.lapGrowth = 0;
  try { return fn(); } finally { EX.lapGrowth = g; }
}
function endlessExp(seed: number, deck: string[] = []): ExpeditionState {
  const s = newSaveData('hollow', 0);
  return createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck, build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 }, branch: { auto: true } });
}
function step(exp: ExpeditionState): void {
  exp.hunger = 0;
  if (exp.phase === 'moving') advance(exp);
  else if (exp.phase === 'battle') {
    exp.hpFraction = 1;
    const b = startBattle(exp);
    playCombatBot(b);
    b.status = 'won';
    finishBattle(exp, b);
  } else if (exp.phase === 'absorb') chooseRelease(exp);
  else if (exp.phase === 'rest') finishRest(exp);
  else if (exp.phase === 'event') botEvent(exp);
  else if (exp.phase === 'nest-choice') chooseContinue(exp);
}
/** run 바퀴 끝 창까지 */
function toLapEnd(exp: ExpeditionState, run: number): void {
  for (let g = 0; g < 9000 && exp.phase !== 'ended'; g++) {
    if (isStageLapEnd(exp) && (exp.stage!.run ?? 1) >= run) return;
    step(exp);
  }
}
function lose(exp: ExpeditionState): void {
  for (let g = 0; g < 500 && exp.phase !== 'battle'; g++) step(exp);
  const b = startBattle(exp);
  b.status = 'lost';
  finishBattle(exp, b);
}

describe('무한 모험 바퀴 (A3·E1)', () => {
  it('3바퀴째에 지면 1·2바퀴에서 번 것은 지킨다 (GDD 6-11)', () => noGrowth(() => {
    const exp = endlessExp(4242);
    toLapEnd(exp, 2);
    const before = exp.goldLoot.reduce((a, g) => a + g.amount, 0);
    expect(before).toBeGreaterThan(0);
    chooseContinue(exp);
    lose(exp);
    expect(exp.stage!.run).toBe(3);
    expect(exp.outcome).toBe('defeated');
    const s = summarize(exp);
    expect(s.keptGold).toBeGreaterThanOrEqual(before);
    expect(s.laps).toBe(3);
  }));
  it('지면 슬롯·특성도 이번 바퀴 것만 되돌린다', () => noGrowth(() => {
    const exp = endlessExp(4242);
    toLapEnd(exp, 1);
    exp.build.owned.push('t-normal-b');
    exp.acquiredTraits.push({ traitId: 't-normal-b', lap: 1 });
    exp.build.slots[1] = 't-normal-b';
    chooseContinue(exp);
    exp.build.owned.push('t-water-a');
    exp.acquiredTraits.push({ traitId: 't-water-a', lap: 2 });
    exp.build.slots[2] = 't-water-a';
    lose(exp);
    expect(exp.build.owned).toContain('t-normal-b');
    expect(exp.build.owned).not.toContain('t-water-a');
    expect(exp.build.slots[1]).toBe('t-normal-b');
    expect(exp.build.slots[2]).toBeNull();
  }));
  it('전투 기록의 바퀴 = 지금 바퀴 (사냥꾼형 조건, GDD 8-8) · 적 배율 바퀴(exp.lap)는 그대로 1', () => noGrowth(() => {
    const exp = endlessExp(4242);
    toLapEnd(exp, 5);
    expect(Math.max(...exp.battles.map((b) => b.lap))).toBe(5);
    expect(exp.battles[0]!.lap).toBe(1);
    expect(exp.lap).toBe(1);
  }));
  it('귀환 기록의 바퀴 수 = 마친 바퀴 (끝방 창 = 지금 바퀴)', () => noGrowth(() => {
    const exp = endlessExp(4242);
    toLapEnd(exp, 2);
    chooseReturn(exp);
    expect(buildRunRecord(exp).laps).toBe(2);
  }));
  it('바퀴 끝 줄 = 이번 바퀴에 얻은 것만', () => noGrowth(() => {
    const exp = endlessExp(4242);
    toLapEnd(exp, 2);
    const wins = exp.battles.filter((b) => b.won && b.lap === 2).length;
    const gold = exp.goldLoot.filter((g) => g.lap === 2 && g.amount > 0).reduce((a, g) => a + g.amount, 0);
    const line = lapGainLine(exp, '먹이', '골드', '포식');
    expect(line).toContain(`이번 바퀴: 승리 ${wins}`);
    expect(line).toContain(`골드 +${gold}`);
  }));
});

describe('중간 저장 (A1)', () => {
  it('미로에서 12걸음째 이후에 만난 우라하라가 있어도 이어 할 수 있다', () => {
    const exp = endlessExp(4242);
    exp.wandererMeets = [{ lap: 1, cell: 17, at: 123 }];
    const r = restoreExpedition(JSON.parse(JSON.stringify(serializeExpedition(exp, 1, 0)!)));
    expect(r.ok && r.exp.wandererMeets).toEqual([{ lap: 1, cell: 17, at: 123 }]);
  });
  it('지난 바퀴 보스 결과(past)도 저장·복원한다', () => noGrowth(() => {
    const exp = endlessExp(7919);
    for (let k = 1; k < 14 && !(exp.stage!.bossKills ?? 0); k++) toLapEnd(exp, k);
    chooseContinue(exp);
    const r = restoreExpedition(JSON.parse(JSON.stringify(serializeExpedition(exp, 1, 0)!)));
    expect(r.ok && r.exp.freeBoss!.past!.length).toBe(1);
  }));
});

describe('영구 타일 굴림 (A11)', () => {
  it('3바퀴째 첫 칸에서 귀환해도 지난 바퀴 걸음으로 굴린다 (GDD 6-5)', () => noGrowth(() => {
    let hits = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const exp = endlessExp(seed * 101, ['prey-nest-a']);
      exp.deck = ['prey-nest-a'];
      exp.tilesLocked = false;
      toLapEnd(exp, 2);
      chooseContinue(exp);
      advance(exp);
      while (exp.phase !== 'moving' && exp.phase !== 'nest-choice' && exp.phase !== 'ended') step(exp);
      exp.phase = 'nest-choice';
      chooseReturn(exp);
      if (exp.permTile) hits++;
    }
    expect(hits).toBeGreaterThan(5);
  }));
});

describe('무한 모험 보스 수 (A12·A13)', () => {
  it('보스를 이긴 순간 센다 — 다음 걸음 전에 귀환해도 빠지지 않는다', () => noGrowth(() => {
    const exp = endlessExp(7919);
    for (let g = 0; g < 9000 && exp.phase !== 'ended' && !exp.freeBoss!.result; g++) step(exp);
    expect(exp.freeBoss!.result!.won).toBe(true);
    expect(exp.branch!.at).toBe(branchMapOf(exp)!.goal);
    expect(exp.stage!.bossKills).toBe(1);
    toLapEnd(exp, exp.stage!.run!);
    expect(exp.stage!.bossKills).toBe(1);
  }));
});

describe('토벌전 (A9)', () => {
  it('배고픔이 높아도 탈진으로 실패하지 않는다 (GDD 6-16)', () => {
    const s = newSaveData('hollow', 0);
    const exp = createExpedition({
      factionId: 'hollow', seed: 5, hunger: 97, condition: 100, deck: [], build: s.build, evolution: s.evolution,
      raid: { road: { 3: 'normal' }, bossId: 'br-byakuya', ra: { R: 50, A: 1 } },
    } as never);
    for (let g = 0; g < 200 && exp.phase !== 'ended'; g++) {
      if (exp.phase === 'moving') advance(exp);
      else if (exp.phase === 'battle') { const b = startBattle(exp); b.status = 'won'; finishBattle(exp, b); }
      else break;
    }
    expect(exp.endReason).toBe('raid-clear');
  });
});
