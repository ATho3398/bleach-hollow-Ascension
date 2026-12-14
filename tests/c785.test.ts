// C.785 (GDD 9-1 v6.509, 사용자 2026-12-10 "일괄강화 누르면 저 화살표 저렇게 하지 말고, >버튼이랑 10>, >>버튼 만들어서, 10> 누르면 한번에 10씩, >>누르면 한도 하에 최대치로 되게 해줘"):
// 일괄 강화 창 목표 버튼 [<<][<10][<] +n [>][10>][>>] (내리는 쪽 대칭 = 마스터 결정) · 길게 누르기 가속 삭제
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BULK_STEPS, bulkStepTarget } from '../src/ui/bha/bulkEnhance';

describe('일괄 강화 목표 버튼', () => {
  it('순서 = << <10 < · > 10> >>', () => {
    expect(BULK_STEPS.map((d) => d.label)).toEqual(['<<', '<10', '<', '>', '10>', '>>']);
  });
  it('> = +1 · 10> = +10(한도 넘으면 한도) · >> = 한도 · 반대쪽 대칭 · 범위 밖으로 안 나감', () => {
    const t = (cur: number, k: Parameters<typeof bulkStepTarget>[3]) => bulkStepTarget(cur, 1, 9, k);
    expect([t(1, 'inc'), t(1, 'inc10'), t(1, 'max'), t(9, 'inc'), t(9, 'inc10')]).toEqual([2, 9, 9, 9, 9]);
    expect(bulkStepTarget(5, 1, 100, 'inc10')).toBe(15);
    expect(bulkStepTarget(95, 1, 100, 'inc10')).toBe(100);
    expect([t(9, 'dec'), t(9, 'dec10'), t(9, 'min'), t(1, 'dec'), t(1, 'dec10')]).toEqual([8, 1, 1, 1, 1]);
    expect(bulkStepTarget(55, 41, 100, 'dec10')).toBe(45);
  });
  it('누르고 있기 가속 삭제 · 한도 쪽 흐림 · CSS 토큰만', () => {
    const c = readFileSync('src/ui/bha/bulkEnhance.ts', 'utf8');
    expect(c).not.toMatch(/holdRepeat|setTimeout|pointerdown/);
    expect(c).toContain('b.disabled = side < 0 ? target <= o.min : target >= o.max'); // C.836 공용 bulkPick
    const css = readFileSync('src/ui/bha/screens-lcd.css', 'utf8').split('\n').filter((l) => l.includes('.bha-bulk')).join('\n');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });
});
