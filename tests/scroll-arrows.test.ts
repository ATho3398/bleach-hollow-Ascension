// C.951 (사용자 2026-12-22 "줄바꿈 제대로 하고. 더있음 이거 존나 싫음. 더 있으면 그냥화살표로 표시해 앞으로. 그리고 우라하라상점 좌우로 드래그가 안되네 컴기준")
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clearEdge, moreSides } from '../src/ui/bha/scrollArrows';

const read = (p: string): string => readFileSync(p, 'utf8');
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

describe("'더 있음' 글자 금지 — 화살표만 (GDD 14절)", () => {
  it("src 전체(문구 데이터 포함)와 index.html 에 '더 있음' 글자가 없다", () => {
    const bad = [...walk('src').filter((p) => /\.(ts|css|json|html|svg)$/.test(p)), 'index.html'].filter((p) => /더\s*있음/.test(read(p)));
    expect(bad, "넘치는 칸은 scrollArrows(scrollArrows.ts) — 글자를 쓰지 않는다").toEqual([]);
  });
  it('화살표 부품은 글자를 넣지 않고, 보조 기술용 이름은 있다', () => {
    const s = read('src/ui/bha/scrollArrows.ts');
    expect(s).toContain("a.setAttribute('role', 'img');");
    expect(s).toContain("a.setAttribute('aria-label', SIDE_NAME[side]);");
    expect(s).not.toMatch(/textContent = /);
    expect(read('src/ui/bha/components/v2-shared.css')).toMatch(/\.bha-more:where\([^{]*\{[^}]*pointer-events: none;/);
  });
});

describe('moreSides — 더 있는 쪽에만', () => {
  const box = (o: Partial<Parameters<typeof moreSides>[0]>) => ({ scrollTop: 0, scrollLeft: 0, clientHeight: 100, clientWidth: 100, scrollHeight: 100, scrollWidth: 100, ...o });
  it('세로: 처음 = 아래, 가운데 = 둘 다, 끝 = 위, 안 넘침 = 없음', () => {
    expect(moreSides(box({ scrollHeight: 300 }), 'y')).toEqual({ up: false, down: true, left: false, right: false });
    expect(moreSides(box({ scrollHeight: 300, scrollTop: 100 }), 'y')).toEqual({ up: true, down: true, left: false, right: false });
    expect(moreSides(box({ scrollHeight: 300, scrollTop: 199 }), 'y')).toEqual({ up: true, down: false, left: false, right: false });
    expect(moreSides(box({ scrollHeight: 101 }), 'y')).toEqual({ up: false, down: false, left: false, right: false });
  });
  it('가로: 처음 = 오른쪽, 끝 = 왼쪽 · 세로 칸은 가로 넘침을 안 본다', () => {
    expect(moreSides(box({ scrollWidth: 300 }), 'x')).toEqual({ up: false, down: false, left: false, right: true });
    expect(moreSides(box({ scrollWidth: 300, scrollLeft: 200 }), 'x')).toEqual({ up: false, down: false, left: true, right: false });
    expect(moreSides(box({ scrollWidth: 300 }), 'y').right).toBe(false);
  });
});

describe('끌어서 넘기기', () => {
  it('마우스 끌기는 게임 전체에 한 번 단다 (화면마다 달지 않음)', () => {
    expect(read('src/ui/app/core.ts')).toContain('installMouseDragScroll();');
    expect(read('src/ui/bha/dragdrop.ts')).toContain('isDragScrolling()');
  });
  it('회전한 세로 폰에서 손가락 스크롤을 막는 overflow-x/y: hidden + 반대 축 auto 조합이 없다', () => {
    for (const p of walk('src/ui').filter((f) => f.endsWith('.css'))) {
      const css = read(p).replace(/\/\*[\s\S]*?\*\//g, '');
      expect(css.match(/overflow-x: ?hidden; ?overflow-y: ?auto|overflow-x: ?auto; ?overflow-y: ?hidden/g), p).toBeNull();
    }
  });
});

describe('짧은 수치는 한 줄', () => {
  it("챕터 목록 'n/m' 은 줄바꿈 없음 + 두 자리가 들어가는 고정 폭", () => {
    const css = read('src/ui/bha/chapterMap.css');
    expect(css).toMatch(/\.bha-chmap__chcount \{ white-space: nowrap;/);
    expect(css).toMatch(/\.bha-chmap__chrow \{ display: grid; grid-template-columns: minmax\(0, 1fr\) auto var\(--bha-sp-10\) var\(--bha-sp-6\);/);
  });
  it("전수조사 도구가 '짧은 수치 줄바꿈'을 센다", () => {
    expect(read('scripts/ui-audit/layout-checks.cjs')).toContain("push('짧은 수치 줄바꿈'");
  });
});

describe('화살표 띠가 걸친 글자 줄을 가린다', () => {
  // 원정 결과 '이번 모험 타일 | 2장 / 이번 모험만' 실측값: 오른쪽 줄을 가리려 올린 띠가 왼쪽 이름 줄을 새로 잘랐다
  it('한 줄을 가리려 옮긴 자리가 옆 줄을 자르면 그 줄까지 가린다', () => {
    const rows = [{ top: 279.5, height: 17.4, line: 17.4 }, { top: 284.1, height: 30, line: 15 }];
    expect(clearEdge(rows, 296, 'down')).toBe(279.5);
  });
  it('걸친 줄이 없으면 그대로, 여러 줄 글은 걸친 줄만', () => {
    expect(clearEdge([{ top: 10, height: 20, line: 20 }], 30, 'down')).toBe(30);
    expect(clearEdge([{ top: 0, height: 60, line: 20 }], 45, 'down')).toBe(40);
    expect(clearEdge([{ top: 0, height: 60, line: 20 }], 25, 'up')).toBe(40);
  });
});

describe('다른 세션이 만든 새 화면 훑기', () => {
  it('고르기 창 목록에 화살표가 달린다 · 펫 특성 카드의 가진 수는 꺾이지 않는다', () => {
    const read = (f: string): string => readFileSync(f, 'utf8');
    expect(read('src/ui/pickDialog.ts')).toContain('scrollArrowsSoon(list)');
    expect(read('src/ui/bha/screens-lcd.css')).toMatch(/\.bha-ptpick__nums \{[^}]*white-space: nowrap/);
  });
});
