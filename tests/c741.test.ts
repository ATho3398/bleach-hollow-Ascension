// C.741 (GDD 4-4): 먹이 그림 = 먹이가 보이는 모든 칸 (마스터 2026-12-09, 사용자 "간편식 이미지 왜 반영안했어")
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { foodArtSrc } from '../src/ui/bha/foodRows';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('먹이 그림 모든 화면', () => {
  it('그림 있는 먹이(간편식 등)는 주소, 없는 먹이(식은 죽)는 null', () => {
    expect(foodArtSrc('instant')).toMatch(/food-instant\.png$/);
    expect(foodArtSrc('scrap', ['food-instant.png'])).toBeNull(); // C.828: 파일 목록으로 (그림 바꾸기 도구로 그림이 생겨도 안 깨진다)
  });
  it('보상 바둑판·가방·상점·팔기가 공용 foodArt/bagArt 를 쓴다', () => {
    expect(read('src/ui/rewardItems.ts')).toContain('art: () => foodArt(s.id)');
    expect(uiSource('lcdScreens')).toContain('return bagArt(e.id, e.category)');
    const shop = read('src/ui/shopView.ts');
    expect(shop).toContain("if (gold?.kind === 'food' && gold.food) return foodArt(gold.food)");
    expect(shop).toContain("if (e.group === 'food') return foodArt(");
    expect(read('src/ui/bha/lootGrid.ts')).toContain('foodArtSrc(food)');
  });
  it('도트 = pixelated 정수 배율(34×32 · 상세 68×64)', () => {
    const css = read('src/ui/bha/shop.css');
    expect(css).toMatch(/\.bha-itemart--food \{ width: 34px; height: 32px;[^}]*image-rendering: pixelated/);
    expect(css).toContain('.bha-itemmodal__art .bha-itemart--food { width: 68px; height: 64px;');
  });
});
