// C.596 (GDD 14-2 v6.300 → v6.305): 여백 = 화면 끝까지 기기 몸체 · 기기마다 다른 자리 없애기('모든 것을 844×390 기기 칸 안 좌표로').
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeFit, computePcFit, toLocal, viewportLocalRect } from '../src/ui/bha/viewport';
import { bandsColor, fillPatch } from '../src/ui/bha/tamagoLogic';

const src = (p: string) => readFileSync(p, 'utf8');
const walk = (d: string, ext: RegExp): string[] =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p, ext) : ext.test(n) ? [p] : [];
  });

describe('여백 몸체 = 브라우저 화면 전체 (viewportLocalRect)', () => {
  const fits = [
    ['태블릿 4:3', computeFit(1024, 768)],
    ['넓은 PC 터치', computeFit(2560, 1080)],
    ['세로 폰(돌림)', computeFit(390, 844)],
    ['20:9 폰', computeFit(915, 412)],
    ['안전 영역 있는 세로 폰', computeFit(390, 844, null, { top: 47, right: 0, bottom: 34, left: 0 })],
    ['PC 1920×1080 1배', computePcFit(1920, 1080, 1, 844, 390)],
    ['PC 1366×768 2배→축소', computePcFit(1366, 768, 1.6, 844, 390)],
  ] as const;
  for (const [name, f] of fits) {
    it(`${name}: 화면 네 모서리가 모두 몸체 칸 안`, () => {
      const r = viewportLocalRect(f, 2);
      for (const [x, y] of [[0, 0], [f.vw, 0], [0, f.vh], [f.vw, f.vh]] as const) {
        const p = toLocal(f, x, y);
        expect(p.x).toBeGreaterThanOrEqual(r.x);
        expect(p.y).toBeGreaterThanOrEqual(r.y);
        expect(p.x).toBeLessThanOrEqual(r.x + r.w);
        expect(p.y).toBeLessThanOrEqual(r.y + r.h);
      }
      // 기기 틀(0,0 ~ w,h)도 그 안
      expect(r.x).toBeLessThanOrEqual(0);
      expect(r.y).toBeLessThanOrEqual(0);
      expect(r.x + r.w).toBeGreaterThanOrEqual(f.w);
      expect(r.y + r.h).toBeGreaterThanOrEqual(f.h);
    });
  }
  it('기기 틀 배율·자리는 그대로 (태블릿 = 가로 꽉, 위아래 여백 같음)', () => {
    const f = computeFit(1024, 768);
    expect(f.scale).toBeCloseTo(1024 / 844, 5);
    expect(f.oy).toBeCloseTo((768 - 390 * f.scale) / 2, 5);
  });
});

describe('기기 디자인 무늬 조각 (fillPatch)', () => {
  const img = (w: number, h: number, at: (x: number, y: number) => [number, number, number, number]) => {
    const px = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set(at(x, y), (y * w + x) * 4);
    return px;
  };
  it('불투명하고 밝기 변화가 가장 적은 정사각형을 고른다 (무늬 표시·글자 칸은 피함)', () => {
    // 왼쪽 반 = 체크무늬(변화 큼), 오른쪽 반 = 고른 나무색, 가장자리 4px 투명
    const px = img(64, 32, (x, y) => (x < 4 || y < 4 || x >= 60 || y >= 28 ? [0, 0, 0, 0] : x < 32 ? ((x + y) % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255]) : [150, 100, 50, 255]));
    const p = fillPatch(px, 64, 32, 12)!;
    expect(p).not.toBeNull();
    expect(p.x * 64).toBeGreaterThanOrEqual(32);
    expect(p.rgb).toEqual([150, 100, 50]);
    expect(p.w).toBeCloseTo(12 / 64, 3);
  });
  it('불투명한 조각이 없으면 null (둘레 색만)', () => {
    expect(fillPatch(img(20, 20, () => [9, 9, 9, 0]), 20, 20, 8)).toBeNull();
    expect(bandsColor([{ y0: 0, y1: 1, x0: 0, x1: 1, rgb: [10, 20, 30] }, { y0: 0, y1: 1, x0: 0, x1: 1, rgb: [30, 40, 50] }])).toEqual([20, 30, 40]);
    expect(bandsColor([])).toBeNull();
  });
});

describe('몸체 층 CSS·배치', () => {
  const css = src('src/ui/bha/tamago.css');
  const dev = src('src/ui/bha/device.css');
  const ts = src('src/ui/bha/tamago.ts');
  it('평소 화면에서 화면 끝까지 몸체(.bha-tama__fill), 다마고치 모드에서는 숨김', () => {
    expect(css).toContain('.bha-tama__fill { position: absolute; z-index: -2; pointer-events: none; background: var(--bha-shell-body); }');
    expect(css).toContain('.bha-dev.is-tama .bha-tama__fill { display: none; }');
    expect(css).toContain(':not(.bha-tama__body):not(.bha-tama__fill) { display: none; }');
    expect(css).toContain('.bha-dev.has-tama-art .bha-tama__fill { background: var(--tama-fill-tile, none) 0 0 / var(--tama-fill-size, auto) repeat, var(--tama-fill-color, var(--bha-shell-body)); }');
    expect(ts).toContain('box(fill, vr);');
    expect(ts).toContain('root.append(fill, cap,');
  });
  it('브라우저 바닥도 몸체 색 — 어두운 바깥 배경 없음', () => {
    expect(dev).toContain('html, body { background: var(--bha-dev-fill, var(--bha-shell-body)); }');
    expect(dev).not.toContain('html, body { background: var(--bha-bg-0); }');
  });
  it('노치·홈 바 아래까지 그린다 (안전 영역은 배율 계산에서만)', () => {
    expect(src('index.html')).toContain('viewport-fit=cover');
  });
});

describe('기기 칸 안 좌표만 (GDD 14-2 ①③)', () => {
  const lcdCss = walk('src/ui', /\.css$/).filter((p) => !/design-system[\\/]base\.css$|device\.css$|tamago\.css$|install\.css$/.test(p));
  it('LCD 안 CSS 에 브라우저 화면 크기 미디어 쿼리 없음 (@container lcd 를 쓴다)', () => {
    for (const p of lcdCss) {
      const bad = src(p).match(/@media[^{]*\b(min-|max-)?(width|height|orientation|aspect-ratio)\b[^{]*\{/g) ?? [];
      expect(bad, p).toEqual([]);
    }
  });
  it('LCD 안 CSS 에 안전 영역(env) 없음 — 기기 바깥 상자·덮어쓰는 옛 규칙만', () => {
    const allow = /components\.css$|battle-c281\.css$/; // .bha-overlay 패딩 = LCD 안에서는 .bha-lcd .bha-overlay 가 덮는다
    for (const p of lcdCss.filter((q) => !allow.test(q))) expect(src(p).includes('env(safe-area'), p).toBe(false);
    const comp = src('src/ui/bha/components/components.css');
    expect(comp.match(/env\(safe-area/g)?.length ?? 0).toBe(4); // .bha-overlay 한 줄의 네 변만
    expect(src('src/ui/bha/device.css')).toContain('.bha-lcd .bha-overlay { overflow-y: auto; padding: var(--bha-sp-4) var(--bha-sp-6);');
  });
  it('LCD 안 글자 크기는 vw 대신 LCD 폭(cqw)', () => {
    expect(src('src/ui/bha/screens/screens.css')).toContain('clamp(40px, 13cqw, 54px)');
    expect(src('src/ui/bha/screens/screens.css').replace(/\/\*[\s\S]*?\*\//g, '')).not.toMatch(/\d+vw\b/);
  });
  it('자리 계산은 화면 px 대신 기기 안 좌표(elementLocalBox)', () => {
    const toast = src('src/ui/bha/toastLow.ts');
    const note = src('src/ui/bha/changeNote.ts');
    expect(toast).not.toContain('getBoundingClientRect');
    expect(toast).toContain('const hr = elementLocalBox(base);');
    expect(note).not.toContain('.getBoundingClientRect()');
    const room = src('src/ui/roomView.ts');
    expect(room).toContain('const br = elementLocalBox(statusBtn);');
    expect(room).toContain('const sceneBox = elementLocalBox(scene);');
    expect(room).toContain('floor: () => elementLocalBox(dock.root).top,');
    expect(src('src/ui/bha/battle.ts')).toContain('const base = elementLocalBox(layer).top - host.top;');
    expect(src('src/ui/bha/wandererPass.ts')).toContain('const wr = elementLocalBox(walker);');
  });
});

describe('게임 글꼴만 (GDD 14-2 ②)', () => {
  const tokens = src('src/ui/bha/design-system/tokens.css');
  it('본문·제목 글꼴 목록에 기기 글꼴 없음 + 글자 크기 자동 조정 끔 + 글꼴 오기 전 기기 글꼴로 안 그림', () => {
    expect(tokens).toContain('--bha-font-body: "Pretendard Variable", sans-serif;');
    expect(tokens).toContain('--bha-font-display: "BHA Display", "Pretendard Variable", serif;');
    for (const p of ['src/ui/bha/v2/bha.css', 'src/ui/bha/battle-c281.css', 'src/ui/bha/design-system/tokens.css']) {
      const s = src(p).replace(/\/\*[\s\S]*?\*\//g, '');
      expect(s, p).not.toMatch(/Apple SD Gothic|Noto Sans KR|Malgun|system-ui|-apple-system|Noto Serif KR/);
    }
    expect(tokens).not.toContain('font-display: swap');
    expect(src('src/ui/bha/design-system/base.css')).toContain('-webkit-text-size-adjust: 100%; text-size-adjust: 100%;');
  });
  it('화면 문구의 글자가 모두 게임 글꼴(Pretendard 서브셋)에 있다', () => {
    const have = new Set([...src('src/ui/bha/fonts/PretendardSubset.chars.txt')]);
    // 서브셋 원본(Pretendard)에도 없는 글자: 기술 이름 괄호 속 한자·종족 문장(이모지)·설치 안내 메뉴 기호 — 기기 글꼴로 그리지만 한 글자 폭(1em)이라 자리는 같다
    const outside = /[一-鿿\u{1F000}-\u{1FFFF}☀-➿️≡⋮]/u;
    const missing = new Set<string>();
    for (const p of walk('src/data', /\.json$/)) {
      const strs = src(p).match(/"(?:[^"\\]|\\.)*"/g) ?? [];
      for (const s of strs) for (const c of s) if (c.charCodeAt(0) > 126 && !have.has(c) && !outside.test(c) && !/\s/.test(c)) missing.add(c);
    }
    expect([...missing].join('')).toBe('');
  });
});
