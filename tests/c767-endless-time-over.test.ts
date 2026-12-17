// C.767 (GDD 6-18·7-15 v6.498 — 사용자 2026-12-09 "그리고 전투 시간제한하자. 모험 말고 전투 한번에 2분 미만. 일단 모험이라 무한모드만. 만약 넘어가면 그냥 모험 실패.(빈사는 아니고 그 피대로 끝) 보상 하나도 못받고."):
// 무한 모험 전투(일반·강적·보스) 120초 넘기면 그 순간 모험 실패 — 빈사 아님·체력 그대로 · 보상 전부 없음 · 무한 기록 갱신 없음 · 런 로그 endReason 'time-over'.
// 120초 안 승리는 그대로 · 스토리(스테이지) 모험은 그대로(시간 초과 = 기존 패배)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { playCombatBot, step, type CombatState } from '../src/engine/combat';
import {
  advance, battleTimeFailOf, botEvent, chooseContinue, chooseRelease, createExpedition, finishBattle, finishRest, isStageLapEnd, isTimeOver, startBattle, summarize,
  type ExpeditionState,
} from '../src/engine/expedition';
import { migrateSave, newSaveData, recordExpedition, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { expeditionRewardSpecs } from '../src/ui/rewardItems';
import { endReasonText } from '../src/ui/labels';
import { getFaction } from '../src/data/factions';

const TF = BALANCE.provisional.battleTimeFail;
const EX = BALANCE.provisional.endless;

function noGrowth(fn: () => void): void {
  const w = EX as { lapGrowth: number };
  const g = w.lapGrowth;
  w.lapGrowth = 0;
  try { fn(); } finally { w.lapGrowth = g; }
}

function expOf(save: SaveData, seed: number, mode: 'endless' | 'stage'): ExpeditionState {
  return createExpedition({
    factionId: save.factionId, seed, hunger: 0, condition: 100, deck: [], build: save.build, evolution: save.evolution,
    stage: mode === 'endless' ? { id: '1-1', diff: 'normal', mode: 'endless', level: 1 } : { id: '1-1', diff: 'normal' }, branch: { auto: true },
  });
}

/** 다음 전투까지 걷는다 (그 사이 전투는 이기며 보상을 쌓는다 — 체력 가득) */
function walkToBattle(exp: ExpeditionState, winFirst: number): void {
  let won = 0;
  for (let g = 0; g < 5000 && exp.phase !== 'ended'; g++) {
    if (isStageLapEnd(exp)) chooseContinue(exp);
    else if (exp.phase === 'moving') advance(exp);
    else if (exp.phase === 'battle') {
      if (won >= winFirst) return;
      exp.hpFraction = 1;
      const b = startBattle(exp);
      playCombatBot(b);
      finishBattle(exp, b);
      if (b.status === 'won') won++;
    } else if (exp.phase === 'absorb') chooseRelease(exp);
    else if (exp.phase === 'rest') finishRest(exp);
    else if (exp.phase === 'event') botEvent(exp);
    else if (exp.phase === 'nest-choice') chooseContinue(exp);
  }
}

/** 아무도 쓰러지지 않게 만들고 시간 제한까지 돌린다 — 끝 체력 비율 hpFrac */
function runToTimeout(b: CombatState, hpFrac: number): void {
  b.enemy.maxHp = 1e15;
  b.enemy.hp = 1e15;
  b.player.maxHp = 1e15;
  b.player.hp = 1e15 * hpFrac;
  for (let i = 0; i < 1e6 && b.status === 'playing'; i++) step(b);
}

describe('C.767 설정', () => {
  it('balance battleTimeFail: 무한 모험만 · 120초(사용자 확정) · 경고 30초', () => {
    expect(TF.modes).toEqual(['endless']);
    expect(TF.seconds).toBe(120);
    expect(TF.warnSeconds).toBe(30);
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(130);
  });
  it('battleTimeFailOf: 무한 = 켜짐, 스토리 모험·자유 원정 = 꺼짐', () => {
    expect(battleTimeFailOf({ stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 } as ExpeditionState['stage'] })).toEqual({ seconds: 120, warnSeconds: 30 });
    expect(battleTimeFailOf({ stage: { id: '1-1', diff: 'normal' } as ExpeditionState['stage'] })).toBeNull();
    expect(battleTimeFailOf({})).toBeNull();
  });
});

describe('C.767 무한 모험 전투 시간 초과 = 모험 실패', () => {
  for (const fid of ['hollow', 'shinigami'] as const) {
    it(`${fid}: 120초 넘기면 실패 · 빈사 아님 · 체력 그대로 · 보상 0 · 무한 기록 없음 · 런 로그 time-over`, () => noGrowth(() => {
      const save = newSaveData(fid, 0);
      save.rebirth.count = 1;
      const exp = expOf(save, 7611, 'endless');
      walkToBattle(exp, 3); // 3번 이겨 골드·먹이·노력치·걸음이 쌓인 뒤 다음 전투
      expect(exp.phase).toBe('battle');
      expect(exp.battles.filter((x) => x.won).length).toBe(3);
      // 잃을 것이 실제로 쌓였다 (골드·걸음)
      expect((exp.goldLoot ?? []).some((g) => g.amount > 0)).toBe(true);
      expect(exp.evolution.steps).toBeGreaterThan(save.evolution.steps);
      const b = startBattle(exp);
      expect(b.params.timeLimitSeconds).toBe(120);
      runToTimeout(b, 0.42);
      expect(b.lossReason).toBe('timeout');
      expect(b.tick * b.params.tickSeconds).toBeCloseTo(120, 5);
      finishBattle(exp, b);
      expect(exp.phase).toBe('ended');
      expect(exp.outcome).toBe('defeated');
      expect(exp.endReason).toBe('time-over');
      expect(isTimeOver(exp)).toBe(true);
      expect(exp.hpFraction).toBeCloseTo(0.42, 5);
      const sum = summarize(exp);
      expect(sum.keptGold).toBeLessThanOrEqual(0);
      expect(sum.keptFood).toEqual([]);
      expect(sum.keptTraits).toEqual([]);
      expect(sum.kept).toEqual([]);

      const before = JSON.stringify({ ev: save.evolution.ev, steps: save.evolution.steps, build: save.build, endless: save.endless, hog: save.shared.hogyokuShards });
      const gold = save.shared.tradeCoins, jade = save.shared.jade, food = { ...save.shared.food }, gear = save.shared.gear.items.length, tickets = JSON.stringify(save.training);
      recordExpedition(save, exp, Date.now());
      // 빈사 아님 · 체력 그대로
      expect(save.nest.collapsed).toBeFalsy();
      expect(save.nest.dead).toBeFalsy();
      expect(save.nest.hpFraction).toBeCloseTo(0.42, 5);
      // 보상 0 · 기록 미갱신
      expect(JSON.stringify({ ev: save.evolution.ev, steps: save.evolution.steps, build: save.build, endless: save.endless, hog: save.shared.hogyokuShards })).toBe(before);
      expect(save.shared.tradeCoins).toBeLessThanOrEqual(gold);
      expect(save.shared.jade).toBe(jade);
      if (Object.values(food).some((n) => (n ?? 0) > 0)) expect(save.shared.food).toEqual(food); // 막힘 방지 간식은 가방이 비었을 때만
      expect(save.shared.gear.items.length).toBe(gear);
      expect(JSON.stringify(save.training)).toBe(tickets);
      expect(exp.endlessSettled).toBeUndefined();
      expect(save.endless.levels['1']).toBeUndefined();
      // 런 로그: 실패 사유 · 시간 초과 전투
      const r = save.runLog.runs[save.runLog.runs.length - 1]!;
      expect(r.endReason).toBe('time-over');
      expect(r.outcome).toBe('defeated');
      expect(save.runLog.battles[save.runLog.battles.length - 1]!.lossReason).toBe('timeout');
      // 결과 창: 얻은 것 칸 없음(간식 막힘 방지만) · 이유 글
      expect(expeditionRewardSpecs(exp, getFaction(fid)).filter((x) => !(x.kind === 'food' && x.id === 'snack'))).toEqual([]);
      expect(endReasonText('time-over', getFaction(fid), false)).toContain('보상은 하나도');
    }));
  }

  it('120초 안에 이기면 그대로 (흡수 화면 · 모험 계속)', () => noGrowth(() => {
    const save = newSaveData('hollow', 0);
    const exp = expOf(save, 7612, 'endless');
    walkToBattle(exp, 0);
    exp.hpFraction = 1;
    const b = startBattle(exp);
    expect(b.params.timeLimitSeconds).toBe(120);
    playCombatBot(b);
    expect(b.status).toBe('won');
    expect(b.tick * b.params.tickSeconds).toBeLessThan(120);
    finishBattle(exp, b);
    expect(exp.phase).toBe('absorb');
    expect(exp.endReason).toBeNull();
  }));

  it('스토리(스테이지) 모험은 그대로: 시간 제한 기존 값 · 시간 초과 = 기존 패배(빈사)', () => {
    const save = newSaveData('hollow', 0);
    const exp = expOf(save, 7613, 'stage');
    walkToBattle(exp, 0);
    const b = startBattle(exp);
    expect(b.params.timeLimitSeconds).toBe(BALANCE.provisional.combat.timeLimitSeconds);
    runToTimeout(b, 0.5);
    expect(b.lossReason).toBe('timeout');
    finishBattle(exp, b);
    expect(exp.endReason).toBe('battle-lost');
    expect(exp.hpFraction).toBe(0);
    recordExpedition(save, exp, Date.now());
    expect(save.nest.collapsed).toBe(true);
  });

  it('129 → 130 변환: 구조 그대로 이어 쓴다', () => {
    const old = JSON.parse(JSON.stringify(newSaveData('hollow', 0)));
    old.meta.format = 129;
    const m = migrateSave(old)!;
    expect(m).not.toBeNull();
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
  });
});
