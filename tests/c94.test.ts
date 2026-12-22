// C.94 (GDD 41장 2번) → 코딩 F (GDD 6-16 v6.445, 레벨 디자인 v3): 탑 세기 = 층 R·A 곡선 (옛 ★ 구간 배율 perFloorByBand·bossScaleByBand·eliteScaleByBand·finalFloorBonus 삭제)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { towerFloor, towerFloorMultiplier, towerReward, towerStar } from '../src/engine/tower';
import { getBoss } from '../src/data/bosses';
import { stageEnemyScale, stageRA } from '../src/engine/difficulty';
import { stageEquivOf, towerCurveR, towerFloorRA, towerFloorStage, contentStageRA } from '../src/engine/contentLevels';

const TX = BALANCE.provisional.tower;
const CT = BALANCE.provisional.adventure.content.tower;

describe('코딩 F 탑 층 R·A', () => {
  it('층 곡선 R = 45 × 13.3^((층−1)/49) → 가장 가까운 스테이지 — 10층 ≈ 2-4 · 20층 ≈ 3-5 · 30층 ≈ 4-4 · 40층 ≈ 6-1 · 50층 ≈ 8-12 (v6.446)', () => {
    expect(towerCurveR(1)).toBeCloseTo(CT.R1, 9);
    expect(towerCurveR(50)).toBeCloseTo(45 * 13.3, 6);
    expect([10, 20, 30, 40, 50].map(towerFloorStage)).toEqual(['2-4', '3-5', '4-4', '6-1', '8-12']); // C.900 1~3챕터 R 다시(2-1 R77 · 2-6 R121) — 층 곡선은 그대로, 가장 가까운 스테이지만 바뀜
    for (let n = 2; n <= 50; n++) expect(towerFloorRA(n).R).toBeGreaterThanOrEqual(towerFloorRA(n - 1).R);
  });
  it('층 R·A = 그 스테이지(노멀) R·A 그대로 — 50층 = 8-12 A (옛 50층 A 3.0 지정 철회)', () => {
    for (const n of [1, 25, 45, 50]) expect(towerFloorRA(n)).toEqual(contentStageRA(towerFloorStage(n)));
    expect(towerFloorRA(50).A).toBe(contentStageRA('8-12').A);
    expect(stageEquivOf(towerFloorRA(40).R)).toBe('6-1');
  });
  it('층 배율 = 강적·보스 층은 층마다 표(없으면 eliteScale·bossScale) · 보통 층 1', () => {
    expect(towerFloorMultiplier(3)).toBe(1);
    expect(towerFloorMultiplier(15)).toBe(TX.eliteScaleByFloor[15] ?? TX.eliteScale); // C.960 층마다 다시 잼
    expect(towerFloorMultiplier(20)).toBe(TX.bossScaleByFloor[20]);
    expect(towerFloorMultiplier(30)).toBe(TX.bossScaleByFloor[30] ?? TX.bossScale);
    for (const [n, v] of Object.entries(TX.attackByFloor)) { expect(Number(n) % 5).toBe(0); expect(v).toBeGreaterThan(0); }
  });
  it('20층 적(canyon-king) 체력·공격 = 바탕 × 층 R·A 배율(보스 = normal 분류) × 층 배율', () => {
    const f = towerFloor(20);
    const k = stageEnemyScale(f.ra.R, f.ra.A, 'normal');
    expect(f.bossId).toBe('canyon-king');
    expect(f.enemy.hpInAttacks).toBeCloseTo(getBoss('canyon-king').enemy.hpInAttacks * k.hp * TX.bossScaleByFloor[20]!);
    expect(f.enemy.attackInAttacks).toBeCloseTo(getBoss('canyon-king').enemy.attackInAttacks * k.attack * TX.bossScaleByFloor[20]! * (TX.attackByFloor[20] ?? 1));
    expect(towerStar(20)).toBe(4);
  });
  it('10층마다 첫 클리어 영웅 장신구 1개', () => {
    for (let n = 1; n <= 50; n++) expect(towerReward(n).accessory).toBe(n % 10 === 0);
  });
});
