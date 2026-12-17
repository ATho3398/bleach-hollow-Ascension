// C.815 (GDD 5절·14절 v6.534, 사용자 2026-12-10 "아이템 같은거 설명도, 이미지 있는 얘뜰은 싹다 코등이처럼 왼쪽에 이미지, 오른쪽 설명 일케 해라" ·
// 음식 설명 = 사용자 확정본): 그림 있는 상세 창 = 왼쪽 큰 그림 / 오른쪽 분류·이름 → 설명 문구 → 효과 목록(줄마다 하나) → 보유 n · 간편식 → 전투식량 · 첫 끼니 설명 없음
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import descs from '../src/data/items/descs.json';
import names from '../src/data/foods/names.json';
import { itemFlavor } from '../src/itemDescs';
import { FOOD_IDS } from '../src/engine/faction';

describe('아이템 설명 문구', () => {
  it('음식 = 사용자 확정본 그대로 (글자·문장부호)', () => {
    expect(itemFlavor('food-sushi')).toBe('싱싱한 생선을 저며 올렸다');
    expect(itemFlavor('food-hearty')).toBe('겨울에 먹으면 끝장!');
    expect(itemFlavor('food-instant')).toBe('좋아하는 사람이 있다는 무서운 소문이 있다..');
    expect(itemFlavor('food-flesh')).toBe('규칙2. 어디서 구한 지 절대 묻지 말 것');
    expect(itemFlavor('food-purify')).toBe('긴 시간 공들여 고아낸, 귀한 약탕');
  });
  it('첫 끼니(tutorial)는 설명 없음 · 그 밖 먹이는 전부 있음', () => {
    expect(itemFlavor('food-tutorial')).toBeUndefined();
    for (const f of FOOD_IDS) if (f !== 'tutorial') expect(itemFlavor(`food-${f}`), f).toBeTruthy();
  });
  it('간편식 → 전투식량 (이름 데이터)', () => {
    expect(names.common.instant).toBe('전투식량');
    expect(JSON.stringify(names)).not.toContain('간편식');
  });
  it('소모품·기타 설명 = 데이터 한 곳(item), 짧게(25자 이내), 마침표·종족 이름 없음', () => {
    for (const [id, t] of Object.entries(descs.item)) {
      expect(itemFlavor(id), id).toBe(t);
      expect(t.length, id).toBeLessThanOrEqual(25);
      expect(t, id).not.toMatch(/호로|사신|광기|호로화/);
    }
  });
});

describe('그림 있는 상세 창 (itemDialog)', () => {
  const ui = readFileSync('src/ui/bha/itemUi.ts', 'utf8');
  const css = readFileSync('src/ui/bha/shop.css', 'utf8');
  it('그림이 이미지이고 모양 변형(cls)이 없으면 큰 그림 창 · 분류·이름은 오른쪽 칸 · 효과는 줄마다 li', () => {
    expect(ui).toContain("const hero = Boolean(s.tag) || (s.hero ?? (imageArt && !s.cls))");
    expect(ui).toContain('if (hero) main.append(titles);');
    expect(ui).toContain("el('ul', 'bha-itemmodal__fx')");
    expect(ui).toContain('pixelFit(big)');
  });
  it('CSS 토큰만 (hex·rgb 없음)', () => {
    const block = css.slice(css.indexOf('C.815 그림 있는 상세 창'));
    expect(block).not.toMatch(/#[0-9a-f]{3,6}\b|rgba?\(/i);
  });
});
