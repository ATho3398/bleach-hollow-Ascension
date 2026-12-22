// C.959 (3차 검수 33번, GDD 9-1): 장비가 열리기 전에 깬 첫 보상(탑 10층마다·챕터 보스 어려움 장신구, 보스전 제련석)은 열리는 순간 한 번만 소급해서 준다
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { grantGear, rollGear } from '../src/engine/gear';
import { bossRushEntries, bossRushReward } from '../src/engine/specialDungeon';
import { checkUnlocks, claimIdle, idleClaimable, idleGearOutlook, migrateSave, newSaveData, type SaveData } from '../src/game';

const T = 1_700_000_000_000;
const CAP = BALANCE.provisional.gear.cap;
const boss = bossRushEntries()[0]!;
const clear = (s: SaveData, floor: number, at: number, firstClear = true) =>
  s.runLog.towerBattles.push({ at, factionId: s.factionId, floor, star: 2, enemyId: 'x', bossId: null, won: true, durationSeconds: 1, tierIndex: 1, formId: null, firstClear });
const rush = (s: SaveData, at: number, o: object = {}) =>
  s.runLog.specialRuns.push({ at, factionId: s.factionId, mode: 'boss', target: boss.id, star: 2, won: true, quit: false, battles: [], gold: 0, materials: {}, tierIndex: 1, formId: null, ...o } as never);
/** 탑 10층·11층을 깬 2단계 캐릭터 */
function before(): SaveData {
  const s = newSaveData('hollow', T);
  s.evolution.tierIndex = 1;
  clear(s, 10, T + 1);
  clear(s, 11, T + 2);
  clear(s, 10, T + 3, false);
  return s;
}
const tierOf = (id: 'gear' | 'weapon') => (BALANCE.provisional.unlocks[id] as { tierIndex: number }).tierIndex;
const epics = (s: SaveData) => s.shared.gear.items.filter((i) => i.grade === 'epic' && i.kind === 'accessory');

describe('장비 소급 지급', () => {
  it('잠겨 있는 동안은 없고, 열리는 순간 10층 몫 하나 — 다시 확인해도 그대로', () => {
    const s = before();
    checkUnlocks(s, T + 10);
    expect(epics(s)).toHaveLength(0);
    s.evolution.tierIndex = tierOf('gear');
    checkUnlocks(s, T + 20);
    expect(epics(s)).toHaveLength(1);
    expect(s.runLog.gear.filter((g) => g.source === 'tower')).toHaveLength(1);
    checkUnlocks(s, T + 30);
    const again = migrateSave(structuredClone(s))!;
    expect(epics(s)).toHaveLength(1);
    expect(epics(again)).toHaveLength(1);
  });
  it('챕터 보스 어려움 첫 클리어도 같다 (노멀·보스가 아닌 스테이지는 없음)', () => {
    const s = newSaveData('hollow', T);
    const run = (stage: string, stageDiff: string, first = true) => s.runLog.runs.push({ at: T + 1, stage, stageDiff, stageClear: { first, jade: 1 } } as never);
    run('1-4', 'hard'); run('1-4', 'normal'); run('1-3', 'hard'); run('1-4', 'hard', false);
    s.evolution.tierIndex = tierOf('gear');
    checkUnlocks(s, T + 20);
    expect(epics(s)).toHaveLength(1);
    expect(s.runLog.gear.filter((g) => g.source === 'stage')).toHaveLength(1);
  });
  it('이미 장비가 열린 옛 세이브: 열리기 전에 깬 것만, 열린 뒤 받은 층은 다시 안 준다', () => {
    const s = before();
    s.evolution.tierIndex = tierOf('gear');
    s.shared.unlocks.gear = T + 100;
    clear(s, 20, T + 200);
    const back = migrateSave(structuredClone(s))!;
    expect(epics(back)).toHaveLength(1);
    expect(epics(migrateSave(structuredClone(back))!)).toHaveLength(1);
  });
  it('가방이 차면 팔지 않고 남겨 두었다가 [받기]로 그 장신구를 받는다', () => {
    const s = before();
    s.evolution.tierIndex = tierOf('gear');
    while (s.shared.gear.items.length < CAP) grantGear(s.shared.gear, rollGear({ grade: 'normal', star: 1 }, () => 0.3), T);
    const gold = s.shared.tradeCoins;
    checkUnlocks(s, T + 20);
    expect(epics(s)).toHaveLength(0);
    expect(s.shared.tradeCoins).toBe(gold);
    expect(idleGearOutlook(s)).toMatchObject({ owed: 1, blocked: 1 });
    expect(idleClaimable(s)).toBe(false);
    const back = migrateSave(structuredClone(s))!; // 저장해도 남아 있다
    back.shared.gear.items.splice(0, 1);
    expect(idleClaimable(back)).toBe(true);
    expect(claimIdle(back, T + 30, () => 0.5)!.gear).toBe(1);
    expect(epics(back)).toHaveLength(1);
    expect(idleClaimable(back)).toBe(false);
  });
});

describe('보스전 제련석 소급 = 무기가 열리는 순간', () => {
  it('보스마다 첫 승리 한 번 몫만, 연습·진 판은 제외', () => {
    const s = newSaveData('hollow', T);
    rush(s, T + 1, { practice: true }); rush(s, T + 2, { won: false }); rush(s, T + 3); rush(s, T + 4);
    s.evolution.tierIndex = tierOf('gear');
    checkUnlocks(s, T + 10);
    expect(s.shared.refineStones).toBe(0);
    s.evolution.tierIndex = tierOf('weapon');
    checkUnlocks(s, T + 20);
    const want = bossRushReward(boss, 2).refine;
    expect(want).toBeGreaterThan(0);
    expect(s.shared.refineStones).toBe(want);
    checkUnlocks(s, T + 30);
    expect(s.shared.refineStones).toBe(want);
  });
});
