// C.1011 (GDD 8-9 v6.725, 사용자 2026-12-31 "수련은 그냥 수련권 있을 때 수련시켜놓으면 시간 지나면 알아서 스텟 오르는거로 하자." ·
// "다양한 스텟 중에서 선택해서 분배" · "수련렙 5렙까지 … 풀강 10분" · "연속 수련" · "한 스텟에 몰빵도 가능. 포인트 한 6정도" · "질 때도 소모되게 해"): 맡겨 두는 수련
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS } from '../src/data/factions';
import { STAT_IDS, type StatId } from '../src/data/schema';
import { currentStats, evCapsOf, evGainMultOfTier } from '../src/engine/evolution';
import { allocSum, evPerPoint, openStats, previewTraining, roundMs, sanitizeTraining, TRAINING_MAX_LEVEL, trainingRemainMs, type TrainingAlloc } from '../src/engine/training';
import {
  absenceOf, battleBlock, cancelTraining, careBlock, fastForward, finishTrainingNow, fusionGate, maxTrainingRounds, newSaveData, newTrack, payTrainingUpgrade, performRebirth, recordTraining, settleTraining,
  startTraining, switchTrack, takeTrainingResult, tickIdle, trainingBusy, trainingStartGate, trainingUpgradeCost, trainingUpgradeGate, winTrainingUpgrade, migrateSave, SAVE_FORMAT_VERSION, type SaveData,
} from '../src/game';
import { combatPowerOfSave, trainingPowerOf, trainingPreviewPower } from '../src/home';
import { durationText, remainText, trainingBlockText } from '../src/ui/trainingTimer';

const T = BALANCE.provisional.training.session;
const NOW = Date.UTC(2026, 11, 31, 3);
const HOUR = 3_600_000;
const MIN = 60_000;
const MIX: TrainingAlloc = { hp: 1, atk: 2, spr: 1, bspd: 2 };
const ALL_IN: TrainingAlloc = { atk: 6 };
const total = (ev: Partial<Record<StatId, number>>): number => Object.values(ev).reduce((a, b) => a + b, 0);

let s: SaveData;
function ready(fid = 'hollow', level = 0): SaveData {
  const v = newSaveData(fid, NOW);
  v.evolution.tierIndex = BALANCE.provisional.liberation.minTierIndex;
  v.training.tickets = 5;
  v.training.level = level;
  Object.assign(v.nest, { hunger: 0, condition: 100, lastTickMs: NOW, lastMealAt: NOW });
  v.lastSeenAt = NOW;
  return v;
}
beforeEach(() => { s = ready(); });

describe('배분 · 레벨', () => {
  it('6점을 다 써야 시작하고, 한 능력치에 6점 모두 넣을 수 있다', () => {
    expect(T.allotPoints).toBe(6);
    for (const a of [{}, { atk: 5 }, { atk: 6, hp: 1 }] as TrainingAlloc[]) expect(startTraining(s, a, 1, NOW)).toBe('points');
    expect(s.training.tickets).toBe(5);
    expect(startTraining(s, ALL_IN, 1, NOW)).toBeNull();
    expect(settleTraining(s, NOW + HOUR)).toBe(true);
    expect(Object.keys(s.training.result!.ev)).toEqual(['atk']);
    expect(startTraining(ready('shinigami'), MIX, 1, NOW)).toBeNull();
    expect(allocSum(MIX)).toBe(6);
  });
  it('레벨 0~5 = 60·50·40·30·20·10분, 한 회 합계 = 4단계 흡수 2번분에서 10번분까지 고르게', () => {
    expect(TRAINING_MAX_LEVEL).toBe(5);
    expect([0, 1, 2, 3, 4, 5].map((l) => roundMs(l) / MIN)).toEqual([60, 50, 40, 30, 20, 10]);
    const absorbs = [0, 1, 2, 3, 4, 5].map((l) => (evPerPoint(l) * T.allotPoints) / BALANCE.provisional.stats.evLastTierFill.refEvPerAbsorb);
    expect(absorbs[0]).toBeCloseTo(2, 6);
    expect(absorbs[5]).toBeCloseTo(10, 6);
    for (let l = 1; l <= 5; l++) expect(absorbs[l]! - absorbs[l - 1]!).toBeCloseTo(1.6, 6);
    for (let l = 0; l <= 5; l++) {
      const v = ready('hollow', l);
      startTraining(v, MIX, 1, NOW);
      expect(settleTraining(v, NOW + roundMs(l) - 1)).toBe(false);
      expect(settleTraining(v, NOW + roundMs(l))).toBe(true);
      expect(Math.abs(total(v.evolution.ev) - T.evTotalByLevel[l]! * evGainMultOfTier(3))).toBeLessThan(0.05);
    }
  });
  it('지난 배분을 기억한다 (처음 값)', () => {
    startTraining(s, MIX, 1, NOW);
    settleTraining(s, NOW + HOUR);
    expect(migrateSave(JSON.parse(JSON.stringify(s)))!.training.alloc).toEqual(MIX);
  });
});

describe('시작 조건', () => {
  it('회마다 수련권 1장 · 배부름 20 · 컨디션 20 — 최대 회 수가 그만큼', () => {
    expect(maxTrainingRounds(s)).toBe(5);
    s.training.tickets = 3;
    expect(maxTrainingRounds(s)).toBe(3);
    s.nest.hunger = 41;
    expect(maxTrainingRounds(s)).toBe(2);
    s.nest.condition = 39;
    expect(maxTrainingRounds(s)).toBe(1);
    expect(startTraining(s, MIX, 2, NOW)).toBe('condition');
    expect(startTraining(s, MIX, 1, NOW)).toBeNull();
    expect(s.training.tickets).toBe(2);
    expect(startTraining(s, MIX, 1, NOW)).toBe('busy');
  });
  it('4단계 · 수련권 · 배부름 · 컨디션 · 모험·도전 없음 · 사망·빈사 아님', () => {
    const block = (edit: (v: SaveData) => void): string | null => { const v = ready(); edit(v); const r = startTraining(v, MIX, 1, NOW); expect(trainingBusy(v)).toBe(r === null); return r; };
    expect(block((v) => { v.nest.hunger = 80; v.nest.condition = 20; })).toBeNull();
    expect(block((v) => { v.nest.hunger = 81; })).toBe('fullness');
    expect(block((v) => { v.nest.condition = 19; })).toBe('condition');
    expect(block((v) => { v.nest.collapsed = true; })).toBe('dying');
    expect(block((v) => { v.nest.dead = true; })).toBe('dead');
    expect(block((v) => { v.activeExpedition = {} as never; })).toBe('expedition');
    expect(block((v) => { v.evolution.trial = {} as never; })).toBe('expedition'); // 아란칼화·구상화 도전 중
    expect(block((v) => { v.evolution.tierIndex = 2; })).toBe('tier');
    expect(block((v) => { v.training.tickets = 0; })).toBe('tickets');
  });
  it('이미 상한인 능력치에는 못 넣고, 모두 상한이면 시작할 수 없다', () => {
    const cap = evCapsOf(s.evolution).perStatOf;
    s.evolution.ev.atk = cap.atk;
    expect(openStats(s.evolution)).not.toContain('atk');
    expect(trainingStartGate(s, ALL_IN, 1)).toBe('points');
    expect(trainingStartGate(s, { int: 6 }, 1)).toBeNull();
    let left = evCapsOf(s.evolution).total - cap.atk;
    for (const k of STAT_IDS) if (k !== 'atk') { const v = Math.min(cap[k], left); s.evolution.ev[k] = v; left -= v; }
    expect(trainingStartGate(s, { int: 6 }, 1)).toBe('full');
  });
});

describe('미리보기 = 정산', () => {
  it.each([['hollow', 0, 1, MIX], ['shinigami', 5, 5, ALL_IN], ['hollow', 3, 4, { hp: 1, atk: 1, int: 1, def: 1, spr: 1, aspd: 1 }]] as const)('%s 레벨 %i · %i회: 능력치·노력치·전투력이 똑같다', (fid, level, rounds, alloc) => {
    const v = ready(fid, level);
    const pre = previewTraining(v.evolution, alloc, level, rounds);
    const power = trainingPreviewPower(v, pre.evolution, rounds);
    expect(total(v.evolution.ev)).toBe(0); // 미리보기는 몸을 바꾸지 않는다
    expect(startTraining(v, alloc, rounds, NOW)).toBeNull();
    expect(settleTraining(v, NOW + rounds * roundMs(level))).toBe(true);
    expect(v.evolution.ev).toEqual(pre.evolution.ev);
    expect(v.training.result!.ev).toEqual(pre.ev);
    expect(currentStats(v.evolution, fid)).toEqual(currentStats(pre.evolution, fid));
    expect(combatPowerOfSave(v)).toBe(power.to);
    expect(trainingPowerOf(v, v.training.result!)).toEqual(power);
    expect(power.to).toBeGreaterThan(power.from);
  });
  it('상한에 닿는 배분: 막힌 몫이 미리보기와 결과에 같게 남는다', () => {
    s.evolution.ev.atk = evCapsOf(s.evolution).perStatOf.atk - 5;
    const pre = previewTraining(s.evolution, ALL_IN, 0, 3);
    expect(pre.ev.atk).toBeCloseTo(5, 6);
    expect(pre.blocked.atk).toBeGreaterThan(30);
    startTraining(s, ALL_IN, 3, NOW);
    settleTraining(s, NOW + 3 * HOUR);
    expect(s.training.result).toMatchObject({ ev: pre.ev, blocked: pre.blocked });
    expect(s.evolution.ev).toEqual(pre.evolution.ev);
  });
  it('수련치 60 완료로 오르는 해방 강화까지 미리보기에 들어간다', () => {
    s.training.points = 56;
    s.evolution.ascended = true;
    const power = trainingPreviewPower(s, previewTraining(s.evolution, MIX, 0, 1).evolution, 1);
    startTraining(s, MIX, 1, NOW);
    settleTraining(s, NOW + HOUR);
    expect(combatPowerOfSave(s)).toBe(power.to);
    expect(trainingPowerOf(s, s.training.result!)).toEqual(power);
    expect(s.training.completed).toBe(true);
    expect(s.runLog.trainings[0]!.completedNow).toBe(true);
    expect(JSON.stringify(s.titles).includes('training-complete')).toBe(true);
  });
});

describe('연속 수련 · 정산', () => {
  it('회마다 한 번씩: 노력치 · 수련치 4 · 배부름·컨디션 −20 · 런 로그', () => {
    startTraining(s, MIX, 3, NOW);
    expect(s.training.tickets).toBe(2);
    expect(trainingRemainMs(s.training.active!, NOW)).toBe(3 * HOUR);
    expect(settleTraining(s, NOW + HOUR)).toBe(false);
    const one = total(s.evolution.ev);
    expect(one).toBeGreaterThan(14);
    expect([s.training.active!.done, s.training.points, s.nest.hunger, s.nest.condition, s.runLog.trainings.length]).toEqual([1, 4, 20, 80, 1]);
    settleTraining(s, NOW + HOUR); // 같은 시각에 또 불러도 그대로
    expect(total(s.evolution.ev)).toBe(one);
    expect(trainingRemainMs(s.training.active!, NOW + 1.5 * HOUR)).toBe(1.5 * HOUR);
    expect(settleTraining(s, NOW + 3 * HOUR)).toBe(true);
    expect(total(s.evolution.ev)).toBeCloseTo(one * 3, 1);
    expect([s.training.points, s.nest.hunger, s.nest.condition]).toEqual([12, 60, 40]);
    expect(s.runLog.trainings.map((r) => [r.game, r.level, r.points, r.at])).toEqual([1, 2, 3].map((n) => ['session', 0, 4, NOW + n * HOUR]));
    expect(s.training.result).toMatchObject({ rounds: 3, hunger: 60, condition: -60, points: 12 });
  });
  it('꺼 둔 동안 5회가 이어지고, 배부름이 0 이 돼도 끝까지 가며 빈사·쇠약·사망은 안 걸린다', () => {
    startTraining(s, MIX, 5, NOW);
    absenceOf(s, NOW + 6 * HOUR);
    expect(settleTraining(s, NOW + 6 * HOUR)).toBe(true);
    expect(s.training.result!.rounds).toBe(5);
    expect(s.nest.hunger).toBe(100);
    expect(s.nest).toMatchObject({ tired: true, weakened: false, collapsed: false, dead: false });
    expect(s.runLog.trainings).toHaveLength(5);
  });
  it('저장했다 다시 읽어도 두 번 정산되지 않고 결과는 한 번만 나온다', () => {
    startTraining(s, MIX, 2, NOW);
    settleTraining(s, NOW + HOUR);
    const mid = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(mid.training.active).toEqual(s.training.active);
    settleTraining(mid, NOW + 2 * HOUR);
    const ev = { ...mid.evolution.ev };
    const again = migrateSave(JSON.parse(JSON.stringify(mid)))!;
    expect(settleTraining(again, NOW + 9 * HOUR)).toBe(false);
    expect(again.evolution.ev).toEqual(ev);
    expect(again.runLog.trainings).toHaveLength(2);
    expect(takeTrainingResult(again)!.rounds).toBe(2);
    expect(takeTrainingResult(again)).toBeNull();
  });
  it('켜 둔 동안은 1분 시계가 끝낸다', () => {
    startTraining(s, MIX, 1, NOW);
    for (let m = 1; m < 60; m++) tickIdle(s, NOW + m * MIN);
    expect(trainingBusy(s)).toBe(true);
    tickIdle(s, NOW + HOUR);
    expect(trainingBusy(s)).toBe(false);
  });
  it('시계를 되돌리면 흐르지 않고, 되돌렸다 앞으로 가도 두 번 세지 않는다', () => {
    startTraining(s, MIX, 2, NOW);
    settleTraining(s, NOW + 1.5 * HOUR);
    settleTraining(s, NOW - 10 * HOUR);
    expect(trainingRemainMs(s.training.active!, NOW - 10 * HOUR)).toBe(HOUR / 2);
    settleTraining(s, NOW + 1.5 * HOUR);
    expect(s.runLog.trainings).toHaveLength(1);
    expect(settleTraining(s, NOW + 2 * HOUR)).toBe(true);
  });
  it('많이 앞섰던 시계가 돌아와도 하루 넘게 막히지 않는다 (대기 보상과 같은 24시간)', () => {
    startTraining(s, MIX, 1, NOW + 400 * 24 * HOUR);
    settleTraining(s, NOW);
    expect(trainingBusy(s)).toBe(true);
    expect(settleTraining(s, NOW + 25 * HOUR)).toBe(true);
  });
  it('테스트 모드: 시간 앞당기기·[바로 끝내기]', () => {
    startTraining(s, MIX, 3, NOW);
    fastForward(s, 1.5, NOW);
    expect(s.training.active!.done).toBe(1);
    expect(finishTrainingNow(s, NOW)).toBe(true);
    expect(finishTrainingNow(s, NOW)).toBe(false);
    expect(s.runLog.trainings).toHaveLength(3);
  });
});

describe('그만두기 · 잠금 · 트랙', () => {
  it('끝난 회 몫은 유지, 시작 안 한 회의 수련권은 돌려주고, 진행 중이던 1회분만 버린다', () => {
    startTraining(s, MIX, 5, NOW);
    expect(cancelTraining(s, NOW + 2.5 * HOUR)).toBe(2);
    expect([s.training.tickets, s.training.points, s.nest.hunger, s.runLog.trainings.length]).toEqual([2, 8, 40, 2]);
    expect(s.training.active).toBeNull();
    expect(s.training.result!.rounds).toBe(2);
    const v = ready();
    startTraining(v, MIX, 1, NOW);
    expect(cancelTraining(v, NOW + HOUR / 2)).toBe(0);
    expect([v.training.tickets, v.training.points, v.nest.hunger, v.nest.condition, total(v.evolution.ev), v.training.result]).toEqual([4, 0, 0, 100, 0, null]);
    startTraining(v, MIX, 1, NOW + HOUR);
    expect(cancelTraining(v, NOW + 2 * HOUR)).toBeNull(); // 이미 다 됐으면 완료가 먼저
    expect(v.training.result!.rounds).toBe(1);
  });
  it('수련 중 = 모험·전투·환생·합체 막힘, 방 활동은 그대로. 끝나면 풀린다', () => {
    startTraining(s, MIX, 1, NOW);
    expect(battleBlock(s)).toBe('training');
    expect(careBlock(s)).toBeNull();
    expect(performRebirth(s, NOW)).toEqual({ ok: false, reason: 'training' });
    expect(fusionGate(s).missing).toContain('training');
    settleTraining(s, NOW + HOUR);
    expect(battleBlock(s)).toBeNull();
    expect(fusionGate(s).missing).not.toContain('training');
    const read = (p: string): string => readFileSync(p, 'utf8');
    expect(read('src/ui/app/growth.ts')).toContain('return blocked(battleBlock(s));');
    for (const f of ['adventure', 'special', 'rank', 'ascension', 'battle', 'testArena', 'home']) expect(read(`src/ui/app/${f}.ts`)).toContain('careBlocked(');
  });
  it('트랙마다 따로: 쉬는 트랙의 수련도 시간이 흐르고, 그 트랙으로 돌아올 때 그 캐릭터가 받는다. 레벨도 따로', () => {
    s.hogyoku.tabOpen = true;
    s.training.level = 2;
    s.otherTracks.push({ ...newTrack('shinigami', NOW, 1), parkedAt: NOW });
    startTraining(s, MIX, 2, NOW);
    expect(switchTrack(s, 'shinigami', NOW)).toBe(true);
    expect(s.training.level).toBe(0);
    expect(battleBlock(s)).toBeNull();
    expect(fusionGate(s).missing).toContain('training'); // 쉬는 캐릭터가 수련 중이어도 합체는 막힌다
    expect(settleTraining(s, NOW + 3 * HOUR)).toBe(false);
    expect(switchTrack(s, 'hollow', NOW + 3 * HOUR)).toBe(true);
    expect(s.training.level).toBe(2);
    expect(s.training.result!.rounds).toBe(2);
    expect(s.runLog.trainings[0]!.factionId).toBe('hollow');
  });
});

describe('수련 강화', () => {
  const rich = (level = 0): SaveData => { const v = ready('hollow', level); v.shared.tradeCoins = 20_000; return v; };
  it('시작할 때 골드 + 수련권 3장을 정확히 한 번 쓰고, 이겨야만 한 번 오른다', () => {
    const v = rich();
    const r = payTrainingUpgrade(v, NOW)!;
    expect([v.shared.tradeCoins, v.training.tickets, v.training.level]).toEqual([20_000 - T.upgradeGold[0], 2, 0]);
    const reopened = migrateSave(JSON.parse(JSON.stringify(v)))!; // 도중에 껐다 켜도 돌려주지 않는다
    expect([reopened.shared.tradeCoins, reopened.training.tickets, reopened.training.level]).toEqual([20_000 - T.upgradeGold[0], 2, 0]);
    expect(winTrainingUpgrade(v, r)).toBe(true);
    expect(winTrainingUpgrade(v, r)).toBe(false);
    expect([v.training.level, v.shared.tradeCoins, v.training.tickets]).toEqual([1, 20_000 - T.upgradeGold[0], 2]);
    expect(v.runLog.trainingUpgrades).toEqual([{ at: NOW, factionId: 'hollow', from: 0, gold: T.upgradeGold[0], tickets: 3, won: true }]);
  });
  it('졌으면 그대로, 재도전은 다시 같은 비용', () => {
    const v = rich();
    v.training.tickets = 6;
    payTrainingUpgrade(v, NOW);
    payTrainingUpgrade(v, NOW + 1);
    expect([v.training.level, v.training.tickets, v.shared.tradeCoins]).toEqual([0, 0, 20_000 - 2 * T.upgradeGold[0]]);
  });
  it('모자라면 들어갈 수 없고 아무것도 안 쓴다. 최대 레벨이면 끝', () => {
    const v = rich();
    v.shared.tradeCoins = T.upgradeGold[0] - 1;
    expect(trainingUpgradeGate(v)).toBe('gold');
    expect(payTrainingUpgrade(v, NOW)).toBeNull();
    v.shared.tradeCoins = 20_000;
    v.training.tickets = 2;
    expect(trainingUpgradeGate(v)).toBe('tickets');
    expect(payTrainingUpgrade(v, NOW)).toBeNull();
    expect([v.shared.tradeCoins, v.training.tickets]).toEqual([20_000, 2]);
    expect(trainingUpgradeGate(rich(5))).toBe('max');
    expect(trainingUpgradeCost(5)).toBeNull();
    expect(T.upgradeGold).toHaveLength(TRAINING_MAX_LEVEL);
    for (let l = 1; l < 5; l++) expect(T.upgradeGold[l]!).toBeGreaterThan(T.upgradeGold[l - 1]!);
  });
  it('수련 중에 올라도 이미 시작한 수련은 시작 때 레벨 그대로', () => {
    const v = rich();
    startTraining(v, MIX, 1, NOW);
    winTrainingUpgrade(v, payTrainingUpgrade(v, NOW)!);
    expect(v.training.level).toBe(1);
    expect(v.training.active!.level).toBe(0);
    expect(settleTraining(v, NOW + 50 * MIN)).toBe(false);
    expect(settleTraining(v, NOW + HOUR)).toBe(true);
  });
  it('환생해도 수련 레벨·지난 배분·수련치·수련권·완료가 모두 남는다', () => {
    Object.assign(s.training, { level: 4, alloc: { ...MIX }, points: 60, completed: true, completedAt: 5 });
    s.evolution.ascended = true;
    const r = performRebirth(s, NOW);
    expect(r.ok, JSON.stringify(r)).toBe(true);
    expect(s.training).toMatchObject({ level: 4, alloc: MIX, points: 60, tickets: 5, completed: true, active: null });
  });
});

describe('세이브 · 옛 기록', () => {
  it('160 → 161: 수련치·수련권·완료·종목 승리는 그대로, 레벨·배분·진행·결과 칸만 생긴다 (쉬는 트랙도)', () => {
    s.training = { ...s.training, points: 33, tickets: 7, wins: { duel: 4, dodge: 1, clash: 0, chain: 2 }, completed: true, completedAt: 5 };
    s.otherTracks.push({ ...newTrack('shinigami', NOW, 1), parkedAt: NOW });
    const old = JSON.parse(JSON.stringify(s));
    old.meta.format = 160;
    for (const t of [old, old.otherTracks[0]]) for (const k of ['active', 'result', 'level', 'alloc']) delete t.training[k];
    const m = migrateSave(old)!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.training).toEqual({ points: 33, tickets: 7, wins: { duel: 4, dodge: 1, clash: 0, chain: 2 }, completed: true, completedAt: 5, level: 0, alloc: {}, active: null, result: null });
    expect(m.otherTracks[0]!.training).toMatchObject({ level: 0, active: null, result: null });
  });
  it('깨진 진행 = 없음, 값은 범위 안으로', () => {
    const a = { level: 9, alloc: { atk: 99 }, rounds: 50, done: -1, startedAt: 1, remainMs: 9e12, tickMs: 1 };
    expect(sanitizeTraining({ active: { ...a, alloc: {} } }).active).toBeNull();
    expect(sanitizeTraining({ active: { ...a, remainMs: NaN } }).active).toBeNull();
    expect(sanitizeTraining({ active: a }).active).toMatchObject({ level: 5, alloc: { atk: 6 }, rounds: 5, done: 0, remainMs: roundMs(5) });
    expect(sanitizeTraining({ level: -3 }).level).toBe(0);
  });
  it('옛 미니게임 기록은 그대로 돈다 (테스트 화면)', () => {
    expect(recordTraining(s, 'duel', true, NOW).points).toBe(5);
    expect(s.training.wins.duel).toBe(1);
    expect(readFileSync('src/ui/testModePanel.ts', 'utf8')).toContain('hd.onMiniGame!(g)');
  });
});

describe('화면 글', () => {
  it('남은 시간·걸리는 시간·막힌 이유', () => {
    expect([remainText(HOUR), remainText(HOUR - 1000), remainText(61_000), remainText(0)]).toEqual(['1:00:00', '59:59', '1:01', '0:00']);
    expect([durationText(60), durationText(90), durationText(45)]).toEqual(['1시간', '1시간 30분', '45분']);
    for (const f of FACTIONS) expect(trainingBlockText(f, 'fullness')).toBe(`${f.fullnessName}이 20 이상이어야 합니다.`);
  });
});
