// C.842 픽셀 스킨 2차 — 공용 부품·모든 화면 (GDD 14-1, 사용자 2026-12-10 "도트 다 만들었다고 한거 아님? … 전투쪽만 반영된거?"):
// ① 글꼴 토큰: 본문 = 갈무리11, 13·14px 토큰 → 12px(갈무리가 또렷한 크기) — 그 밖 크기를 쓰는 상자는 자동 생성 목록이 옛 글꼴로
// ② 자리 그대로: 계단 모서리(clip-path)는 바깥까지 누르는 자리를 넓힌 작은 버튼·작은 세그·초점 커서·단축키 배지에 안 건다
// ③ 모서리 반경 0 은 전투·블록 칸·동그라미가 뜻인 것 밖에서만
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const css = readFileSync('src/ui/bha/pixel-skin.css', 'utf8');
const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
const keepCss = readFileSync('src/ui/bha/pixel-skin-keep.css', 'utf8');

describe('픽셀 스킨 글꼴 (C.842)', () => {
  it('본문 글꼴 토큰 = 갈무리11, 작은 크기 토큰 = 12px (전투 루트는 빼고)', () => {
    const tok = body.match(/html\[data-bha-skin="pixel"\],\s*html\[data-bha-skin="pixel"\] \.bha-root:not\(\.bha-battle\)\s*\{([^}]*)\}/);
    expect(tok).not.toBeNull();
    expect(tok![1]).toMatch(/--bha-font-body:\s*"Galmuri11"/);
    expect(tok![1]).toMatch(/--bha-fs-sm:\s*12px/);
    expect(tok![1]).toMatch(/--bha-fs-md:\s*12px/);
  });
  it('버튼·탭·칩·배지 = 갈무리 12px', () => {
    expect(body).toMatch(/:is\(\.bha-btn, \.bha-tab, \.bha-seg__item, \.bha-chip, \.bha-badge[^)]*\)\s*\{[^}]*font-family: var\(--bha-px-font\);[^}]*font-size: var\(--bha-px-fs\)/);
  });
  it('옛 글꼴 유지 목록이 최신 (화면 CSS 를 고치면 npm run pixel:keepfont)', () => {
    const { build } = require('../scripts/pixel-skin/gen-keepfont.cjs');
    expect(keepCss).toBe(build());
  });
  it('유지 목록은 우선순위 (0,0,1) — :where 로 감싸고 옛 글꼴, 색 없음', () => {
    expect(keepCss).toMatch(/^:where\(html\[data-bha-skin="pixel"\] :is\(/m);
    expect(keepCss).toContain(')):not(svg) {');
    expect(keepCss).toContain('"Pretendard Variable"');
    expect(keepCss.replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    expect(keepCss).not.toMatch(/\.bha-battle(?![\w-])/); // 전투 루트 안은 1차 규칙 몫
  });
  it('유지 목록: 18px 제목 같은 크기는 들어가고, 12px·xs 크기 규칙은 안 들어간다', () => {
    const { collect } = require('../scripts/pixel-skin/gen-keepfont.cjs');
    const sels: string[] = collect();
    expect(sels).toContain('.bha-itemmodal__name'); // font-size: var(--bha-fs-lg)
    expect(sels).not.toContain('.bha-prop__tag'); // font-size: var(--bha-fs-xs)
  });
});

describe('픽셀 스킨 모양 — 자리 그대로 (C.842)', () => {
  it('계단 모서리는 누르는 자리를 바깥까지 넓힌 부품·초점 커서·단축키 배지에 안 건다', () => {
    const rule = body.match(/:is\(\.bha-btn, \.bha-iconbtn, \.bha-tab, \.bha-seg__item[^{]*\{\s*clip-path: var\(--bha-px-notch\);/);
    expect(rule).not.toBeNull();
    for (const k of ['.bha-btn--small', '.bha-btn--sm', '.bha-seg--sm .bha-seg__item', '.is-focus', ':has(> .bha-keycap)']) expect(rule![0]).toContain(k);
  });
  it('모서리 반경 0 은 전투·블록 칸·동그라미 밖에서만', () => {
    const rule = body.match(/\.bha-lcd :where\(\*\):not\(([^{]*)\)\s*\{\s*border-radius: 0 !important;/);
    expect(rule).not.toBeNull();
    for (const k of ['.bha-battle', '.bha-battle *', '.bha-eldot', '.bha-chmap__node', '.bha-info', '[class*="btile"]', '[class*="v2cell"]', 'svg']) expect(rule![1]).toContain(k);
  });
  it('테두리 두께는 도트 칸(--bha-px) — px 숫자를 따로 쓰지 않는다', () => {
    for (const m of body.matchAll(/border(?:-top)?-width:\s*([^;]+);/g)) expect(m[1]).toBe('var(--bha-px)');
  });
  it('막대 자리는 그대로 — 스크롤 막대는 색만(폭을 바꾸는 scrollbar-width·::-webkit-scrollbar 없음)', () => {
    expect(body).toContain('scrollbar-color:');
    expect(body).not.toMatch(/scrollbar-width|::-webkit-scrollbar/);
  });
});
