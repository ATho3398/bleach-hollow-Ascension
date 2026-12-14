// C.783 픽셀 스킨(전투) + 정수 칸 배율 + 기기 밖 여백 무늬 (GDD 14-1·14-2 v6.507, 사용자 2026-12-09·10):
// ① 기기 배율은 도트 1칸(논리 2px)이 기기 화소 정수 개가 되게 내린다 — 남는 여백은 몸체 층 무늬
// ② 픽셀 스킨 CSS 는 토큰만 쓴다(새 색 없음) · 쓰는 그림·글꼴 파일이 있다 · 루트에 data-bha-skin="pixel"
// ③ 체력 막대 채움 끝을 도트 칸에 맞추려고 setV2Gauge 가 --pct 를 같이 넣는다
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PIXEL_UNIT, computeFit, computePcFit, snapPixelScale } from '../src/ui/bha/viewport';
import { applySkin, UI_SKIN } from '../src/ui/bha/theme';
import { setV2Gauge } from '../src/ui/bha/v2/components';

const CSS_PATH = 'src/ui/bha/pixel-skin.css';
const css = readFileSync(CSS_PATH, 'utf8');
const isInt = (v: number) => Math.abs(v - Math.round(v)) < 1e-6;

describe('정수 칸 배율 (GDD 14-2 v6.507)', () => {
  it('도트 1칸 = 기기 화소 정수 개가 되게 내린다', () => {
    expect(PIXEL_UNIT).toBe(2);
    // 갤럭시 S23 류 (0.923 × 3 → 1칸 5.54화소 → 5화소)
    expect(snapPixelScale(780 / 844, 3)).toBeCloseTo(5 / 6, 6);
    // 픽셀 7 류 (1.056 × 2.625 → 5.55 → 5)
    expect(snapPixelScale(412 / 390, 2.625)).toBeCloseTo(5 / 5.25, 6);
    // 밀도 1.5 창 (1.185 → 1칸 3.55 → 3 → 배율 1)
    expect(snapPixelScale(1000 / 844, 1.5)).toBeCloseTo(1, 6);
    // 이미 정수면 그대로
    expect(snapPixelScale(1, 3)).toBe(1);
    expect(snapPixelScale(2, 1)).toBe(2);
  });
  it('1칸이 1화소도 안 되거나 밀도를 모르면 그대로', () => {
    expect(snapPixelScale(0.2, 1)).toBe(0.2);
    expect(snapPixelScale(0.9, 0)).toBe(0.9);
    expect(snapPixelScale(0.9, Number.NaN)).toBe(0.9);
  });
  it('터치 맞춤: 밀도를 주면 배율·자리가 기기 화소에 맞고, 기기는 화면 안 가운데', () => {
    for (const [vw, vh, dpr] of [[780, 360, 3], [915, 412, 2.625], [1000, 520, 1.5], [360, 780, 3], [412, 915, 2.625], [844, 390, 3]] as const) {
      const f = computeFit(vw, vh, null, null, dpr);
      expect(isInt(PIXEL_UNIT * f.scale * dpr), `${vw}×${vh}@${dpr}`).toBe(true);
      expect(isInt((f.ox ?? 0) * dpr) && isInt((f.oy ?? 0) * dpr)).toBe(true);
      const long = Math.max(vw, vh), short = Math.min(vw, vh);
      expect(f.w * f.scale).toBeLessThanOrEqual(long + 1e-6);
      expect(f.h * f.scale).toBeLessThanOrEqual(short + 1e-6);
      expect(Math.abs((f.ox ?? 0) * 2 + f.w * f.scale - long)).toBeLessThanOrEqual(1); // 가운데 (기기 화소 반올림 오차 안)
      const old = computeFit(vw, vh, null, null);
      expect(f.scale).toBeLessThanOrEqual(old.scale + 1e-9); // 키우지는 않는다(여백만 늘어남)
    }
  });
  it('밀도 없이 부르면 옛 계산 그대로 (배율 = min(가로 ÷ 844, 세로 ÷ 390))', () => {
    expect(computeFit(780, 360).scale).toBeCloseTo(Math.min(780 / 844, 360 / 390), 9);
  });
  it('PC 고정 모드도 정수 칸 (설정 1배 = 그대로, 자동 축소 배율은 내림)', () => {
    expect(computePcFit(1280, 720, 1, 844, 390, null, 1).scale).toBe(1);
    const f = computePcFit(1000, 500, 0.93, 844, 390, null, 1.25);
    expect(isInt(PIXEL_UNIT * f.scale * 1.25)).toBe(true);
    expect(f.scale).toBeLessThanOrEqual(0.93);
  });
  it('기기 맞춤은 밀도를 넘긴다 (device.ts)', () => {
    const dev = readFileSync('src/ui/bha/device.ts', 'utf8');
    expect(dev).toContain('window.devicePixelRatio');
    expect(dev).toContain('computeFit(vp.w, vp.h, crop, safe, dpr)');
    expect(dev).toContain('computePcFit(vp.w, vp.h, view.scale, BASE_W, BASE_H, crop, dpr)');
  });
});

describe('픽셀 스킨 CSS (GDD 14-1 v6.507)', () => {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, ''); // 주석 빼고
  it('새 색 없음 — #색·rgb()·hsl() 을 쓰지 않고 토큰만', () => {
    expect(body).not.toMatch(/#[0-9a-fA-F]{3,8}\b(?![^(]*\])/); // [href="#i-…"] 선택자는 색이 아니다
    expect(body.replace(/\[href="#[^"]+"\]/g, '')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(body).not.toMatch(/\brgba?\(|\bhsla?\(/);
  });
  it('켜졌을 때만 적용된다 (모든 규칙이 html[data-bha-skin="pixel"] 아래)', () => {
    const selectors = body.replace(/@font-face\s*\{[^}]*\}/g, '').replace(/@supports[^{]*\{/g, '').match(/(^|\})\s*([^{}@]+)\{/g) ?? [];
    expect(selectors.length).toBeGreaterThan(10);
    for (const s of selectors) {
      const sel = s.replace(/^\}?\s*/, '').replace(/\{$/, '').trim();
      if (!sel) continue;
      // 괄호 깊이를 보며 쉼표로 나눈다 (:is(… :not(…, …)) 안 쉼표는 나누지 않음)
      const parts: string[] = [];
      let depth = 0, cur = '';
      for (const ch of sel) {
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
        if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
      }
      parts.push(cur);
      for (const part of parts) expect(part.trim(), part).toMatch(/^(html\[data-bha-skin="pixel"\]|:where\(html\[data-bha-skin="pixel"\])/);
    }
  });
  it('전투 전용 부품은 전투 루트 안에서만 (다른 화면 글자 폭은 그대로)', () => {
    const rules = body.match(/[^{}]+\{/g) ?? [];
    for (const r of rules) {
      // C.842: 버튼·칩 같은 공용 부품은 모든 화면 — 전투 전용 부품만 전투 루트 안에서
      if (/\.bha-(v2role|hgauge|gauge|legend|v2cell|blockbar|skillpanel)\b/.test(r) && !/@font-face/.test(r) && !/:not\(/.test(r)) expect(r, r).toContain('.bha-battle');
    }
  });
  it('쓰는 그림·글꼴 파일이 있다', () => {
    const urls = [...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1] ?? "");
    expect(urls.length).toBeGreaterThanOrEqual(13);
    for (const u of urls) expect(existsSync(resolve(dirname(CSS_PATH), u)), u).toBe(true);
    expect(existsSync('src/ui/bha/fonts/Galmuri-OFL.md')).toBe(true);
  });
  it('main.ts 가 스킨 CSS 를 마지막에 싣고 첫 화면부터 켠다', () => {
    const main = readFileSync('src/main.ts', 'utf8');
    expect(main).toContain("import './ui/bha/pixel-skin.css'");
    const cssImports = [...main.matchAll(/^import '([^']+\.css)'/gm)].map((m) => m[1]);
    expect(cssImports.at(-1)).toBe('./ui/bha/pixel-skin.css');
    expect(cssImports.at(-2)).toBe('./ui/bha/pixel-skin-rings.css'); // C.857 화면 전용 고리는 바로 앞
    expect(cssImports.at(-3)).toBe('./ui/bha/pixel-skin-keep.css'); // C.842 옛 글꼴 유지 목록은 그 앞
    expect(main).toMatch(/^applySkin\(\);/m);
  });
  it('applySkin = 루트 data-bha-skin="pixel" (종족 무관)', () => {
    expect(UI_SKIN).toBe('pixel');
    const doc = { documentElement: { dataset: {} as Record<string, string> } };
    applySkin(doc as unknown as Document);
    expect(doc.documentElement.dataset.bhaSkin).toBe('pixel');
  });
});

describe('막대 채움 --pct (도트 칸 내림용)', () => {
  it('setV2Gauge 가 폭(%)과 --pct 를 같이 넣는다', () => {
    const props: Record<string, string> = {};
    const fill = { style: { width: '', setProperty: (k: string, v: string) => { props[k] = v; }, getPropertyValue: (k: string) => props[k] ?? '' } };
    const g = { querySelector: () => fill, setAttribute: () => {} } as unknown as HTMLElement;
    setV2Gauge(g, 37.5);
    expect(fill.style.width).toBe('37.5%');
    expect(fill.style.getPropertyValue('--pct')).toBe('37.5');
    setV2Gauge(g, 120);
    expect(fill.style.getPropertyValue('--pct')).toBe('100');
  });
});
