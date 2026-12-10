// C.795 (GDD 9-3 v6.519): 가방 장비 탭 가운데 캐릭터 = 발 중심이 양옆 칸 사이 가운데 — 칼·이펙트처럼 얇게 뻗은 부분은 기준에서 뺀다
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { footCenterOf } from '../src/ui/bha/itemUi';

/** w×h 투명 그림에 사각형(불투명)을 찍는다 */
function canvas(w: number, h: number, rects: [number, number, number, number][]): Uint8ClampedArray {
  const d = new Uint8ClampedArray(w * h * 4);
  for (const [x0, y0, x1, y1] of rects) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) d[(y * w + x) * 4 + 3] = 255;
  return d;
}

describe('C.795 발 중심', () => {
  it('몸 + 왼쪽 아래로 길게 뻗은 얇은 칼 → 발 중심 = 두 발 사이 (칼 무시)', () => {
    const w = 100, h = 100;
    const rects: [number, number, number, number][] = [[50, 10, 70, 80], [50, 80, 56, 100], [64, 80, 70, 100]]; // 몸통 50~70, 두 발 50~56 · 64~70
    for (let i = 0; i < 40; i++) rects.push([10 + i, 95 - i, 12 + i, 96 - i]); // 대각선 칼(아래 끝이 발 높이 가까이)
    const fx = footCenterOf(canvas(w, h, rects), w, h)!;
    expect(fx).toBeGreaterThan(58);
    expect(fx).toBeLessThan(62); // 두 발 가운데 60
  });
  it('보이는 것이 없으면 null', () => {
    expect(footCenterOf(new Uint8ClampedArray(16 * 16 * 4), 16, 16)).toBeNull();
  });
  it('장비 탭 그림만 발 중심 맞춤, 칼은 넘쳐 양옆 칸 아래로 (토큰·종족 분기 없음)', () => {
    const u = readFileSync('src/ui/bha/itemUi.ts', 'utf8');
    expect(u).toContain("img.classList.contains('bha-eqfigure__img') || img.closest('.bha-skinpick') ? footCenterX(img) : null"); // C.799 스킨 카드도
    expect(u).not.toMatch(/hollow|shinigami/);
    const css = readFileSync('src/ui/bha/shop.css', 'utf8');
    expect(css).toContain('.bha-equip-page .bha-eqfigure__art { position: relative; flex: 1 1 0; width: 100%; min-height: 0; overflow: visible; }');
    expect(css).toContain('.bha-equip-page .bha-eqcol { position: relative; z-index: 1; }');
  });
});
