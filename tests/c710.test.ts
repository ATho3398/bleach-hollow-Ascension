// C.710 (GDD 4-4 v6.440): 먹이 도트 — public/art/food-<id>.png, 그림 없는 먹이는 null
import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { FOOD_IDS } from '../src/engine/faction';
import { foodArtKey, foodArtSrc } from '../src/ui/bha/foodRows';

const files = readdirSync('public/art').slice();

describe('C.710 먹이 도트', () => {
  it('그림 파일 이름은 모두 실제 먹이 id', () => {
    const ids = files.filter((f) => /^food-/.test(f)).map((f) => f.replace(/^food-|\.\w+$/g, ''));
    expect(ids.length).toBeGreaterThanOrEqual(14); // C.711: 전투식량 봉투 그림 = 간편식(instant). C.828: 그림 바꾸기 도구로 늘 수 있다 — 수가 아니라 id 만 본다
    for (const id of ids) expect(FOOD_IDS as readonly string[]).toContain(id);
  });
  it('그림 있는 먹이는 주소, 없는 먹이(식은 죽)는 null', () => {
    expect(foodArtKey('basic')).toBe('food.basic');
    expect(foodArtSrc('basic', files)).toMatch(/art\/food-basic\.png$/);
    expect(foodArtSrc('tutorial', files)).toMatch(/art\/food-tutorial\.png$/);
    expect(foodArtSrc('scrap', ['food-basic.png'])).toBeNull(); // 그림 없는 먹이 = null (C.828: 실제 파일 유무가 아니라 목록으로 — 도구로 그림이 생겨도 안 깨진다)
    expect(foodArtSrc('snack', files)).toEqual(files.includes('food-snack.png') ? expect.stringMatching(/food-snack\.png$/) : null);
    expect(foodArtSrc('instant', files)).toMatch(/food-instant\.png$/);
  });
});
