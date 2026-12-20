// C.929 (검수504 3번, GDD 6-8 v6.646): 챕터 보스 스테이지 권장 전투력 = R × (챕터 보스 배율 ÷ 미로 보스 배율)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { stageRecommendedR } from '../src/engine/expedition';
import { stageRA } from '../src/engine/difficulty';
import { recommendedPower } from '../src/engine/combatPower';

describe('C.929 챕터 보스 권장 전투력', () => {
  const ADV = BALANCE.provisional.adventure;
  it('일반 스테이지는 R 그대로', () => {
    expect(stageRecommendedR('1-3')).toBe(stageRA('1-3').R);
    expect(stageRecommendedR('2-5')).toBe(stageRA('2-5').R);
  });
  it('챕터 보스 스테이지는 보스 세기를 곱한다', () => {
    const k = ADV.chapterBossScaleBy[1]! / BALANCE.provisional.maze.bossScale;
    expect(stageRecommendedR('1-4')).toBeCloseTo(stageRA('1-4').R * k, 6);
    // 1-4: 갓 1단계 몸 전투력(약 1,250)보다 권장이 높아야 한다 ('권장보다 높은데 15%' 방지)
    expect(recommendedPower(stageRecommendedR('1-4'))).toBeGreaterThan(1250);
  });
});
