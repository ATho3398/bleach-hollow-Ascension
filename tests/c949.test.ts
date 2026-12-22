// C.949 큰 수 쉼표 · 뽑기 전 멈춘 가라퐁 · 우라하라 각인석 이름과 식량 상자 그림
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GACHA_LOOKS, WANDERER_ITEMS } from '../src/data/shop';
import { getFaction } from '../src/data/factions';
import { numText } from '../src/numText';
import { wandererItemName } from '../src/shop';

const read = (f: string): string => readFileSync(f, 'utf8');

describe('C.949', () => {
  it('숫자 표시: 세 자리마다 쉼표, 1000 아래는 그대로', () => {
    expect([0, 999, 1200, 3000000, -45000].map(numText)).toEqual(['0', '999', '1,200', '3,000,000', '-45,000']);
  });

  it('뽑기 전 가운데 그림 = 종류와 상관없이 멈춘 가라퐁 (종류별 그림 데이터 없음)', () => {
    expect(read('src/ui/gachaView.ts')).toContain('const art = gachaIdleScene();');
    for (const l of Object.values(GACHA_LOOKS)) expect(Object.keys(l)).not.toContain('art');
    // 도트 그림의 z-index 가 이름·버튼을 덮지 않게 장면을 따로 묶는다
    expect(read('src/ui/bha/shop.css')).toContain('.bha-gacha__idle { isolation: isolate; }');
  });

  it('우라하라 각인석 이름에 효과가 들어 있다 (두 종족)', () => {
    const stones = WANDERER_ITEMS.filter((w) => w.kind === 'engrave');
    expect(stones.length).toBeGreaterThan(0);
    for (const id of ['hollow', 'shinigami']) for (const w of stones) expect(wandererItemName(w, getFaction(id))).toMatch(/^각인석 · .+ \+\d/);
  });

  it('작은 식량 상자 = 음식 그림', () => {
    expect(WANDERER_ITEMS.find((w) => w.id === 'w-snack-crate')?.kind).toBe('food');
    expect(read('src/ui/shopView.ts')).toContain('foodArt(wi.food)');
  });
});
