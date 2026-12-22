// C.960 (GDD 6-8, 옛 C.929): 스토리 권장 전투력 = 측정 표 adventure.recPower — 뒤 스테이지일수록 안 낮아짐 (챕터 보스 → 다음 챕터도)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { STAGES } from '../src/data/adventure';
import { stageRecommendedPower } from '../src/engine/expedition';
import { readFileSync } from 'node:fs';

describe('스토리 권장 전투력', () => {
  const T = BALANCE.provisional.adventure.recPower;
  for (const diff of ['normal', 'hard'] as const) {
    it(`${diff}: 56개 모두 표에 있고 순서대로 오른다`, () => {
      expect(Object.keys(T[diff])).toEqual(STAGES.map((s) => s.id));
      for (let i = 1; i < STAGES.length; i++) expect(stageRecommendedPower(STAGES[i]!.id, diff)).toBeGreaterThan(stageRecommendedPower(STAGES[i - 1]!.id, diff));
    });
  }
  it('어려움 권장 > 같은 스테이지 일반 권장', () => {
    for (const s of STAGES) expect(stageRecommendedPower(s.id, 'hard')).toBeGreaterThan(stageRecommendedPower(s.id, 'normal'));
  });
  it('1-4: 갓 1단계 몸(약 1,250)보다 권장이 높다 (C.929)', () => {
    expect(stageRecommendedPower('1-4')).toBeGreaterThan(1250);
  });
  it('챕터 맵 스테이지 창이 이 값을 쓴다', () => {
    expect(readFileSync('src/ui/chapterMapView.ts', 'utf8')).toMatch(/recPowerLineOf\(combatPowerOfSave\(save\), stageRecommendedPower\(sel\.id, mode\)\)/);
  });
});
