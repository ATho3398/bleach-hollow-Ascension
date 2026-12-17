// C.857 픽셀 스킨 3차 (GDD 14-1): 화면 전용 1px 고리 → 도트 1칸 — 자동 생성 파일이 최신 · 자리 그대로 · 새 색 없음
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const rings = readFileSync('src/ui/bha/pixel-skin-rings.css', 'utf8');
const body = rings.replace(/\/\*[\s\S]*?\*\//g, '');

describe('C.857 픽셀 스킨 3차 — 화면 전용 고리', () => {
  it('생성 파일이 최신 (화면 CSS 를 고치면 npm run pixel:rings)', () => {
    const { build } = require('../scripts/pixel-skin/gen-rings.cjs');
    expect(rings).toBe(build());
  });
  it('걷기·챕터 맵·결과·상점·시장·도감·탑 화면 클래스가 들어 있다', () => {
    for (const c of ['.bha-road__cell', '.bha-chmap__chrow', '.bha-tslots__slot', '.bha-resultv2 .bha-result__story', '.bha-lgline', '.bha-tower__card', '.bha-exp__banner'])
      expect(rings).toContain(c);
  });
  it('box-shadow 만 바꾼다 — 폭·테두리·여백(자리)은 안 건드림, 1px 딱딱한 고리 없음', () => {
    const decls = [...body.matchAll(/\{\s*([a-z-]+)\s*:/g)].map((m) => m[1]);
    expect(new Set(decls)).toEqual(new Set(['box-shadow']));
    expect(body).not.toMatch(/(?:^|[\s,(])-?1px\b/m);
  });
  it('새 색 없음(토큰만) · 전투·블록 칸 제외 · 우선순위 그대로(:where)', () => {
    expect(body).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
    expect(body).not.toMatch(/battle|bha-blk|btile|v2chain|v2cell/);
    for (const line of body.split('\n').filter((l) => /^[:.]/.test(l))) expect(line).toMatch(/^(:where\(html\[data-bha-skin="pixel"\]\) |html:where|:root:where)/);
  });
  it('숨긴 테두리(다른 규칙이 border 0)는 고리로 되살리지 않는다 — 결과 화면 .bha-growth', () => {
    expect(rings).not.toMatch(/\.bha-growth \{/);
  });
  it('pixel-skin.css 바로 앞에 싣는다 (2차 손 규칙이 이기는 관계 그대로)', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main.indexOf("pixel-skin-rings.css")).toBeGreaterThan(main.indexOf("block-tile.css"));
    expect(main.indexOf("pixel-skin-rings.css")).toBeLessThan(main.indexOf("'./ui/bha/pixel-skin.css'"));
  });
});
