// C.908 후반 밸런스 (GDD 6-8·6-16 v6.623): ★별 보스 보정 bossEase · 탑 강적 층 덮어쓰기
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { bossAtDifficulty, difficultyEnemyScale } from '../src/engine/difficulty';
import { enemyScale } from '../src/engine/expedition';
import { getBoss } from '../src/data/bosses';
import { towerFloorMultiplier } from '../src/engine/tower';

const DX = BALANCE.provisional.difficulty;

describe('C.908 ★별 보스 보정', () => {
  it('보스만 bossEase 를 탄다(★2·★4) — 일반·강적·다른 ★ 보스는 그대로', () => {
    expect(Object.keys(DX.bossEase)).toEqual(['2', '4']); // ★2 = C.980
    for (const s of [2, 4]) {
      const n = difficultyEnemyScale(s, 'normal'), b = difficultyEnemyScale(s, 'boss'), e = DX.bossEase[s]!;
      expect(b.hp).toBeCloseTo(n.hp * e.hp, 9);
      expect(b.attack).toBeCloseTo(n.attack * e.attack, 9);
      expect(difficultyEnemyScale(s)).toEqual(n);
    }
    expect(difficultyEnemyScale(3, 'boss')).toEqual(difficultyEnemyScale(3, 'normal'));
    // C.996 normalEase = ★1 일반 적만 (보스는 안 탄다)
    expect(Object.keys(DX.normalEase)).toEqual(['1']);
    expect(difficultyEnemyScale(1, 'boss')).toEqual({ hp: 1, attack: 1 });
    expect(difficultyEnemyScale(1, 'normal')).toEqual(DX.normalEase[1]);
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
    for (const n of [5, 15, 35, 45]) expect(towerFloorMultiplier(n)).toBe(TX.eliteScaleByFloor[n] ?? TX.eliteScale); // C.960 층마다 다시 잼
  });
});
