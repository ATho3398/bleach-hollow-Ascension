// C.638 (GDD 7-12·25-9 v6.365): 도트 피해 숫자 — 기본 = 심플, 영옥 꾸밈 '숫자 표시'(num) 3종 = 영압·먹·참격 (크리티컬은 짝 모양)
// 사용자 2026-12-03 "게임에 넣고, 나머지 3개는 스킨 상점에 넣어. 영옥으로 살 수 있게"
import { describe, expect, it } from 'vitest';
import { COSMETIC_ITEMS, WEAR_CATEGORIES, getCosmetic } from '../src/data/shop';
import { BALANCE } from '../src/config/balance';

const SX = BALANCE.shop;
import { PIX_NUM_LOOKS, pixNumText, pixNumFrame, renderPixNumFrame, parseColor, type PixNumSpec } from '../src/ui/bha/pixNum';

const ink = (d: Uint8ClampedArray) => {
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) n++;
  return n;
};

describe('숫자 표시 꾸밈', () => {
  it('영옥 꾸밈 분류 num · 품목 3종(영압·먹·참격) · 가격', () => {
    expect(WEAR_CATEGORIES).toContain('num');
    expect(COSMETIC_ITEMS.filter((c) => c.category === 'num').map((c) => [c.id, c.look])).toEqual([['num-reiatsu', 'reiatsu'], ['num-ink', 'ink'], ['num-slash', 'slash']]);
    for (const c of COSMETIC_ITEMS.filter((x) => x.category === 'num')) expect(PIX_NUM_LOOKS).toContain(c.look);
    expect(getCosmetic('num-ink')?.name).toBe('먹');
    expect(SX.cosmeticPrices.num).toBeGreaterThan(0);
  });
  it('숫자만인 피해 글자만 도트로 (이름이 섞이면 글자 그대로)', () => {
    expect(pixNumText('−128')).toBe('-128');
    expect(pixNumText('1,024')).toBe('1,024');
    expect(pixNumText('콘 −12')).toBeNull();
    expect(pixNumText('막음')).toBeNull();
  });
  it('모양 8가지(데미지 4 · 크리티컬 4) 모두 그려지고, 끝나면 빈 화판', () => {
    for (const look of PIX_NUM_LOOKS)
      for (const crit of [false, true]) {
        const spec: PixNumSpec = { look, crit, text: crit ? '472!' : '-128', size: 'normal', seed: 3 };
        expect(ink(renderPixNumFrame(spec, 0.2).data), `${look} ${crit}`).toBeGreaterThan(50);
        expect(ink(renderPixNumFrame(spec, pixNumFrame(spec).dur + 0.01).data)).toBe(0);
      }
  });
  it('데미지는 짧게(0.6초 이하), 크리티컬은 1초 이하', () => {
    for (const look of PIX_NUM_LOOKS) {
      expect(pixNumFrame({ look, crit: false }).dur).toBeLessThanOrEqual(0.6);
      expect(pixNumFrame({ look, crit: true }).dur).toBeLessThanOrEqual(1.0);
    }
  });
  it('속성 색 글자 읽기', () => {
    expect(parseColor('#ff8800')).toEqual([255, 136, 0]);
    expect(parseColor('rgb(10, 20, 30)')).toEqual([10, 20, 30]);
    expect(parseColor('var(--x)')).toBeNull();
  });
});
