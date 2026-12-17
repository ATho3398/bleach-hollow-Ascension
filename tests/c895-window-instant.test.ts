// C.895 (GDD 17절 v6.607): 창은 누른 다음 프레임에 다 뜬다 — 열기 계단 페이드(4칸 0.28초) 없음 · 전투 창 막 흐림 없음.
// 사용자 2026-12-17 "처음화면으로나 뭐 이런 간단한 텍스트 창도 다 렉걸리는데 이거 어캐 고침??"
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { splitIsListsPlugin } from '../scripts/css/splitIsLists';

const read = (p: string) => readFileSync(p, 'utf8');
const pixel = read('src/ui/bha/pixel-skin.css');
/** 주석 뺀 규칙 목록: [선택자, 선언 글] */
const rules = (css: string): [string, string][] => {
  const out: [string, string][] = [];
  postcss.parse(css).walkRules((r) => { out.push([r.selector.replace(/\s+/g, ' '), r.nodes.map((n) => n.toString()).join('; ')]); });
  return out;
};
const pixelRules = rules(pixel);
const declOf = (needle: string): string[] => pixelRules.filter(([s]) => s.includes(needle)).map(([, d]) => d);

describe('C.895 창 열기 = 바로 다 뜸', () => {
  it('도트 스킨: 창(.bha-modal·.bha-win)·막(.bha-overlay·.bha-sheet__scrim) 열기 애니메이션 없음', () => {
    const hit = pixelRules.find(([s]) => s.includes(':is(.bha-modal, .bha-win)') && s.includes(':is(.bha-overlay, .bha-sheet__scrim)'));
    expect(hit, '창·막 animation: none 규칙').toBeTruthy();
    expect(hit![1]).toBe('animation: none');
    // 모험 창(.bha-lcd .bha-exp .bha-sheet.bha-win 의 bha-popin 계단)은 우선순위가 높아 같은 깊이 선택자로 따로 끈다
    expect(hit![0]).toContain('html[data-bha-skin="pixel"] .bha-lcd .bha-exp .bha-sheet.bha-win');
    expect(read('src/ui/bha/walk-scene.css')).toMatch(/\.bha-lcd \.bha-exp \.bha-sheet\.bha-win \{[^}]*animation: bha-popin/);
  });

  it('옛 4칸 계단(steps(4, end))은 창에 다시 붙이지 않는다 — 첫 칸이 완전히 투명해 글이 0.2초 뒤에야 읽혔다', () => {
    for (const [sel, decl] of pixelRules) {
      if (!/\.bha-(modal|win)\b(?!-|_)/.test(sel)) continue;
      expect(decl, sel).not.toMatch(/steps\(/);
      expect(decl, sel).not.toMatch(/animation(-name)?:\s*bha-(rise|popin|fade-in)/);
    }
  });

  it('전투 창 막: 흐림(backdrop-filter) 없음 — 색·진하기는 옛 값 그대로', () => {
    const d = declOf('.bha-root :is(.bha-overlay, .bha-scrim)');
    expect(d.length).toBe(1);
    expect(d[0]).toContain('backdrop-filter: none');
    expect(d[0]).toContain('-webkit-backdrop-filter: none');
    expect(d[0]).not.toMatch(/background/);
    // 덮는 대상이 그대로 있는가 (생성·보관 파일 — 직접 고치지 않는다)
    expect(read('src/ui/bha/battle-c281.css')).toMatch(/:where\(\.bha-root\) \.bha-overlay\{[^}]*backdrop-filter: blur\(3px\)/);
    expect(read('src/ui/bha/v2/bha.css')).toMatch(/\.bha-root \.bha-scrim\{[^}]*backdrop-filter:blur\(2px\)/);
  });

  it('빌드 변환(갈래 나누기) 뒤에도 규칙이 남는다', async () => {
    const out = (await postcss([splitIsListsPlugin()]).process(pixel, { from: undefined })).css;
    const built = rules(out);
    const none = built.filter(([, d]) => d === 'animation: none').map(([s]) => s).join(' , ');
    for (const cls of ['.bha-modal', '.bha-win', '.bha-overlay', '.bha-sheet__scrim']) expect(none, cls).toContain(cls);
    expect(built.some(([s, d]) => s.includes('.bha-root') && s.includes('.bha-overlay') && d.includes('backdrop-filter: none'))).toBe(true);
  });

  it('pixel-skin.css 는 맨 뒤에 읽는다(전투 CSS 를 덮으려면)', () => {
    const main = read('src/main.ts');
    const at = (f: string) => main.indexOf(`'./ui/bha/${f}'`);
    expect(at('pixel-skin.css')).toBeGreaterThan(at('battle-c281.css'));
    expect(at('pixel-skin.css')).toBeGreaterThan(at('v2/bha.css'));
    expect(at('pixel-skin.css')).toBeGreaterThan(at('walk-scene.css'));
  });

  it('측정 도구: 다 보임(연출 끝)·단계 표·텍스트 창·전투 장면', () => {
    const perf = read('scripts/perf/open-windows.cjs');
    expect(perf).toContain("['처음 화면 확인', tray('처음 화면')]");
    expect(perf).toContain("['전투 일시정지'");
    for (const k of ['PERF_STAGES', 'PERF_GPU', 'PERF_SCENE', 'animEnd', 'VizCompositorThread', 'getAnimations']) expect(perf, k).toContain(k);
  });
});
