// C.777 (GDD 3-8 v6.505): 대기 보상 효율 = 교감 0 60% → 최대 100% 직선 · 가방이 차면 넘치는 장비는 팔지 않고 남김(가방을 비우면 받음)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { grantGear, rollGear } from '../src/engine/gear';
import { idleRateOf, idleYield } from '../src/engine/idle';
import { bondIdleRate } from '../src/engine/nest';
import { claimIdle, idleClaimable, idleGearOutlook, migrateSave, newSaveData, SAVE_MIGRATIONS, type SaveData } from '../src/game';
import { idleGearBlockedLine, idleRateLine } from '../src/ui/idleView';

const IX = BALANCE.provisional.idle;
const BMAX = BALANCE.provisional.nest.bond.max;
const CAP = BALANCE.provisional.gear.cap;
const T = 1_000_000;

function played(bond = 0): SaveData {
  const s = newSaveData('hollow', T);
  s.help.guides = {};
  s.lastSeenAt = T;
  s.nest.hunger = 0;
  s.nest.weakened = false;
  s.nest.bond = bond;
  s.shared.unlocks.gear = 0; // C.837: 장비 해금 뒤 (해금 전 대기 보상 장비 0)
  return s;
}
function fillBag(s: SaveData, leave: number): void {
  while (s.shared.gear.items.length < CAP - leave) grantGear(s.shared.gear, rollGear({ grade: 'normal', star: 1 }, () => 0.3), T);
}

describe('효율 = 교감 직선 (교감 0 60% → 최대 100%)', () => {
  it('끝값·중간·넘침', () => {
    expect([IX.rateMin, IX.rateMax]).toEqual([0.6, 1]);
    expect(bondIdleRate(0)).toBeCloseTo(0.6, 9);
    expect(bondIdleRate(BMAX)).toBeCloseTo(1, 9);
    expect(bondIdleRate(BMAX / 2)).toBeCloseTo(0.8, 9);
    expect(bondIdleRate(BMAX / 4)).toBeCloseTo(0.7, 9);
    expect(bondIdleRate(BMAX * 3)).toBeCloseTo(1, 9); // 100% 넘지 않음
    expect(idleRateOf({ bond: 0 })).toBeCloseTo(0.6, 9);
  });
  it('지급량 = 기준량 × 시간 × 효율 (쇠약 ×0.5 는 따로)', () => {
    expect(idleYield(24, 0.6).gold).toBe(Math.floor(IX.fullHour.gold * 24 * 0.6));
    expect(idleYield(24, 1).gold).toBe(IX.fullHour.gold * 24);
    expect(IX.weakenedRate).toBe(0.5);
  });
  it('창 문구: 효율 % + 교감을 올리면 최대 100%', () => {
    expect(idleRateLine({ bond: 0 })).toBe('효율 60% · 교감을 올리면 최대 100%');
    expect(idleRateLine({ bond: BMAX })).toBe('효율 100%');
  });
});

describe('가방이 차면 장비는 남긴다 (자동 판매 없음)', () => {
  it('빈 칸만큼만 받고 나머지 남김 — 골드·걸음 등은 다 받음, 판매 골드 없음', () => {
    const s = played(BMAX);
    fillBag(s, 2);
    s.idlePending = { from: T, hours: 6, activeHours: 6 };
    const y = idleYield(6, 1);
    const gold0 = s.shared.tradeCoins;
    const r = claimIdle(s, T + 6 * 3_600_000, () => 0)!;
    const owed = y.gear + (y.gearChance > 0 ? 1 : 0);
    expect(r.gear).toBe(2);
    expect(s.shared.gear.items.length).toBe(CAP);
    expect(s.idleGearHeld).toBe(owed - 2);
    expect(r.gearHeld).toBe(owed - 2);
    expect(s.shared.tradeCoins - gold0).toBe(y.gold); // 자동 판매 골드 없음
    expect(s.runLog.gear.some((g) => g.kind === 'autoSell')).toBe(false);
    expect(s.idlePending).toBeNull();
    // 가방이 차 있으면 남긴 장비만으로는 못 받음 + 창 줄
    expect(idleClaimable(s)).toBe(false);
    expect(idleGearOutlook(s).blocked).toBe(owed - 2);
    expect(idleGearBlockedLine(s)).toBe(`장비 ${owed - 2}개 — 가방이 차서 못 받음, 가방을 비우면 받을 수 있습니다`);
  });
  it('가방을 비우면 남긴 장비만 있어도 [받기] — 시간 몫이 쌓이는 것도 막지 않음', () => {
    const s = played(0);
    fillBag(s, 0);
    s.idleGearHeld = 5;
    expect(idleClaimable(s)).toBe(false);
    s.shared.gear.items.splice(0, 3); // 3칸 비움
    expect(idleClaimable(s)).toBe(true);
    const r = claimIdle(s, T, () => 0.5)!;
    expect(r.gear).toBe(3);
    expect(r.laps).toBe(0);
    expect(s.idleGearHeld).toBe(2);
    s.idlePending = { from: T, hours: 1, activeHours: 1 }; // 새 시간 몫은 따로 쌓이고 받힌다
    s.shared.gear.items.splice(0, 10);
    const r2 = claimIdle(s, T + 3_600_000, () => 0)!;
    expect(r2.laps).toBeGreaterThan(0);
    expect(s.idleGearHeld).toBe(0);
  });
  it('세이브: 새 게임 0 · 형식 130 → 131 마이그레이션 = 0', () => {
    expect(newSaveData('hollow', T).idleGearHeld).toBe(0);
    const s = played() as unknown as Record<string, unknown>;
    delete s.idleGearHeld;
    SAVE_MIGRATIONS[130]!(s as unknown as SaveData);
    expect(s.idleGearHeld).toBe(0);
    expect(typeof migrateSave).toBe('function');
  });
});
