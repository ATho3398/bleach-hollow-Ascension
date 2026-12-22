// C.908 후반 밸런스 (GDD 6-8·6-16 v6.623): ★별 보스 보정 bossEase · 탑 강적 층 덮어쓰기
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { bossAtDifficulty, difficultyEnemyScale } from '../src/engine/difficulty';
import { enemyScale } from '../src/engine/expedition';
import { getBoss } from '../src/data/bosses';
import { towerFloorMultiplier } from '../src/engine/tower';

const DX = BALANCE.provisional.difficulty;

describe('C.908 ★별 보스 보정', () => {
  it('★4 보스만 bossEase 를 탄다 — 일반·강적·다른 ★ 보스는 그대로', () => {
    const n = difficultyEnemyScale(4, 'normal'), b = difficultyEnemyScale(4, 'boss'), e = DX.bossEase[4]!;
    expect(b.hp).toBeCloseTo(n.hp * e.hp, 9);
    expect(b.attack).toBeCloseTo(n.attack * e.attack, 9);
    expect(difficultyEnemyScale(4)).toEqual(n);
    for (const s of [1, 2, 3]) expect(difficultyEnemyScale(s, 'boss')).toEqual(difficultyEnemyScale(s, 'normal'));
  });
  it('자유 원정 보스·시험 보스가 같은 보정을 쓴다', () => {
    const boss = getBoss('forest-lord').enemy;
    const k = enemyScale(1, 'forest', 4, 0, 'boss');
    expect(k).toEqual(difficultyEnemyScale(4, 'boss'));
    expect(bossAtDifficulty(boss, 4).attackInAttacks).toBeCloseTo(boss.attackInAttacks * k.attack, 9);
    expect(bossAtDifficulty(boss, 4).hpInAttacks).toBeCloseTo(boss.hpInAttacks * k.hp, 9);
  });
  it('탑 강적 층 배율: 덮어쓴 층만 그 값', () => {
    const TX = BALANCE.provisional.tower;
    expect(towerFloorMultiplier(25)).toBe(TX.eliteScaleByFloor[25]);
    for (const n of [5, 15, 35, 45]) expect(towerFloorMultiplier(n)).toBe(TX.eliteScaleByFloor[n] ?? TX.eliteScale); // C.958 층마다 다시 잼
  });
});
