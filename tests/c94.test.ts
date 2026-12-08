// C.94 (GDD 41장 2번) → 코딩 F (GDD 6-16 v6.445, 레벨 디자인 v3): 탑 세기 = 층 R·A 곡선 (옛 ★ 구간 배율 perFloorByBand·bossScaleByBand·eliteScaleByBand·finalFloorBonus 삭제)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { towerFloor, towerFloorMultiplier, towerReward, towerStar } from '../src/engine/tower';
import { getBoss } from '../src/data/bosses';
import { stageEnemyScale } from '../src/engine/difficulty';
import { stageEquivOf, towerFloorRA } from '../src/engine/contentLevels';

const TX = BALANCE.provisional.tower;
const CT = BALANCE.provisional.adventure.content.tower;

describe('코딩 F 탑 층 R·A', () => {
  it('층 R = 45 × 13.3^((층−1)/49): 1층 45 · 50층 598.5, 층마다 오른다 — 10층 ≈ 2-4 · 20층 ≈ 3-5 · 30층 ≈ 4-4 · 40층 ≈ 6-1 · 50층 ≈ 8-12', () => {
    expect(towerFloorRA(1).R).toBeCloseTo(CT.R1, 9);
    expect(towerFloorRA(50).R).toBeCloseTo(45 * 13.3, 6);
    for (let n = 2; n <= 50; n++) expect(towerFloorRA(n).R).toBeGreaterThan(towerFloorRA(n - 1).R);
    expect([10, 20, 30, 40, 50].map((n) => stageEquivOf(towerFloorRA(n).R))).toEqual(['2-4', '3-5', '4-4', '6-1', '8-12']);
  });
  it('A = 40층까지 1, 50층 3.0 (사이 로그 보간)', () => {
    for (const n of [1, 20, 40]) expect(towerFloorRA(n).A).toBe(1);
    expect(towerFloorRA(50).A).toBeCloseTo(CT.aTop, 9);
    expect(towerFloorRA(45).A).toBeGreaterThan(1);
    expect(towerFloorRA(45).A).toBeLessThan(3);
  });
  it('층 배율 = 강적 층 eliteScale · 보스 층 bossScale(20층 0.7) · 보통 층 1', () => {
    expect(towerFloorMultiplier(3)).toBe(1);
    expect(towerFloorMultiplier(15)).toBe(TX.eliteScale);
    expect(towerFloorMultiplier(20)).toBe(0.7);
    expect(towerFloorMultiplier(30)).toBe(TX.bossScale);
  });
  it('20층 적(canyon-king) 체력·공격 = 바탕 × 층 R·A 배율(보스 = normal 분류) × 층 배율', () => {
    const f = towerFloor(20);
    const k = stageEnemyScale(f.ra.R, f.ra.A, 'normal');
    expect(f.bossId).toBe('canyon-king');
    expect(f.enemy.hpInAttacks).toBeCloseTo(getBoss('canyon-king').enemy.hpInAttacks * k.hp * 0.7);
    expect(towerStar(20)).toBe(4);
  });
  it('10층마다 첫 클리어 영웅 장신구 1개', () => {
    for (let n = 1; n <= 50; n++) expect(towerReward(n).accessory).toBe(n % 10 === 0);
  });
});
