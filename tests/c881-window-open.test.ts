// C.881 (GDD 17절 '창 열기 성능', 사용자 2026-12-15 "창 켤때 아직 렉걸림."):
// ① 선택자 변환(맨 끝이 여러 갈래 :is()/:where() 뿐인 규칙을 갈래마다 나눔 — 뜻·우선순위 그대로) ② 재화 칩을 화면의 첫 스타일 계산 전에 붙임(ScreenStack.onRendered)
// ③ 도감 목록 나눠 그리기(fillChunked) ④ 측정 도구(scripts/perf/open-windows.cjs)
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { complexSpec, PAD_NAME, splitIsLists, splitTop } from '../scripts/css/splitIsLists';
import { ScreenStack } from '../src/ui/bha/select';
import { DEX_FILL_STEP, DEX_FIRST_FILL, fillChunked } from '../src/ui/bha/dexGrid';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const PX = 'html[data-bha-skin="pixel"]';

/** 선택자 목록의 가장 센 우선순위 */
const specOfList = (list: string) => splitTop(list, ',').map((s) => complexSpec(s.trim())!).reduce((a, b) => (a[0] !== b[0] ? (a[0] > b[0] ? a : b) : a[1] !== b[1] ? (a[1] > b[1] ? a : b) : a[2] >= b[2] ? a : b));

describe('선택자 변환 splitIsLists', () => {
  it('맨 끝 묶음에 id·클래스·태그가 있으면 그대로', () => {
    for (const s of ['.q:is(.a, .b)', `${PX} :is(.bha-btn, .bha-tab) b`, ':is(.a, .b) > .c', 'button:is(:hover, :focus)', '.bha-lcd .bha-x', `${PX} .bha-lcd :where(*):not(.a, .b)`, '0%', 'from']) expect(splitIsLists(s), s).toBe(s);
  });
  it('갈래 하나짜리 :is(a) · 중첩 & 는 그대로', () => {
    expect(splitIsLists(`${PX} :is(.a .b)`)).toBe(`${PX} :is(.a .b)`);
    expect(splitIsLists('& :is(.a, .b)')).toBe('& :is(.a, .b)');
  });
  it('우선순위가 같은 갈래들: :is(a), :is(b) 로 나눈다 (뒤 조각은 갈래마다 그대로 붙는다)', () => {
    expect(splitIsLists(`${PX} :is(.a, .b .c):not(.d)::before`)).toBe(`${PX} :where(.a):not(.${PAD_NAME}.${PAD_NAME}):not(.d)::before, ${PX} :is(.b .c):not(.d)::before`);
    expect(splitIsLists(`${PX} :is(.a, .b)`)).toBe(`${PX} :is(.a), ${PX} :is(.b)`);
  });
  it('약한 갈래는 :where(a) + 가장 센 갈래만큼 채움 — 갈래마다 우선순위가 원래와 같다', () => {
    const cases = [`.bha-lcd :is(p, li, .bha-mddetail__body)`, `${PX} :is(.bha-btn, .bha-card .x, #a b)`, `:is(input:not([type="range"], [type="checkbox"]), select, .bha-chip)`, `${PX} :is(.a.b, .c):hover`];
    for (const c of cases) {
      const out = splitIsLists(c);
      expect(out, c).not.toBe(c);
      const want = complexSpec(c)!;
      for (const one of splitTop(out, ',')) expect(complexSpec(one.trim()), `${c} → ${one}`).toEqual(want);
      // 갈래 수 = 원래 :is 안 갈래 수, 갈래마다 한 갈래짜리 :is/:where
      expect(splitTop(out, ',').length).toBe(c === cases[0] ? 3 : c === cases[1] ? 3 : c === cases[2] ? 3 : 2);
    }
    expect(splitIsLists('.bha-lcd :is(p, li, .bha-mddetail__body)')).toBe(`.bha-lcd :where(p):not(.${PAD_NAME}), .bha-lcd :where(li):not(.${PAD_NAME}), .bha-lcd :is(.bha-mddetail__body)`);
  });
  it(':where(…) 는 우선순위 0 그대로 나눈다 — 통째로 감싼 :where(html … :is(a, b)) 도 안쪽 갈래마다', () => {
    expect(splitIsLists(':where(.x, .y):hover')).toBe(':where(.x):hover, :where(.y):hover');
    const src = `:where(${PX} :is(.a .b, .c, p)):not(svg)`;
    const out = splitIsLists(src);
    expect(out).toBe(`:where(${PX} :is(.a .b)):not(svg), :where(${PX} :is(.c)):not(svg), :where(${PX} :is(p)):not(svg)`);
    for (const one of splitTop(out, ',')) expect(complexSpec(one.trim())).toEqual(complexSpec(src));
  });
  it('목록의 다른 선택자는 건드리지 않고, 따옴표·괄호 안 쉼표로 나누지 않는다', () => {
    expect(splitIsLists(`.a, ${PX} :is(.b, .c), .d`)).toBe(`.a, ${PX} :is(.b), ${PX} :is(.c), .d`);
    expect(splitIsLists(':is([data-x="a,b"], .c)')).toBe(':is([data-x="a,b"]), :is(.c)');
  });
  it('우선순위 계산: id·클래스(속성·가상 클래스)·태그(가상 요소), :is/:not = 가장 센 갈래, :where = 0', () => {
    expect(complexSpec('html[data-x="a b"] .c > d::before')).toEqual([0, 2, 3]);
    expect(complexSpec(':is(.a, #b c):not(.d):where(#z)')).toEqual([1, 1, 1]);
    expect(complexSpec('*')).toEqual([0, 0, 0]);
    expect(complexSpec(':nth-child(2 of .a)')).toBeNull();
  });
  it('실제 CSS: 픽셀 스킨 규칙이 나뉘고(모든 요소 통에서 빠짐), 나눈 뒤에도 규칙마다 가장 센 우선순위가 같다', () => {
    let changed = 0;
    for (const f of ['src/ui/bha/pixel-skin.css', 'src/ui/bha/pixel-skin-keep.css', 'src/ui/bha/components/v2-shared.css', 'src/ui/bha/lcd.css']) {
      const css = read(f).replace(/\/\*[^]*?\*\//g, '');
      for (const m of css.matchAll(/(?:^|[{}])\s*([^{}@]+?)\s*\{/g)) {
        const sel = m[1]!.trim();
        if (!sel || /^\d|^from$|^to$/.test(sel)) continue;
        const out = splitIsLists(sel);
        if (out === sel) continue;
        changed++;
        const a = specOfList(sel), b = specOfList(out);
        expect(b, `${f}: ${sel.slice(0, 80)}`).toEqual(a);
        expect(splitTop(out, ',').length).toBeGreaterThan(splitTop(sel, ',').length);
      }
    }
    expect(changed).toBeGreaterThan(10);
  });
  it('빌드에 걸려 있다 (vite.config css.postcss)', () => {
    expect(read('vite.config.ts')).toMatch(/css: \{ postcss: \{ plugins: \[splitIsListsPlugin\(\)\] \} \}/);
  });
});

describe('재화 칩을 첫 스타일 계산 전에 (ScreenStack.onRendered)', () => {
  it('화면을 그릴 때마다(쌓기·바꾸기·뒤로) 그린 바로 뒤에 부른다', () => {
    const log: string[] = [];
    const st = new ScreenStack();
    st.onRendered = () => log.push('after');
    const entry = (id: string) => ({ id, render: () => log.push(id) });
    st.push(entry('room'));
    st.push(entry('care'));
    st.replace(entry('dex'));
    st.back();
    expect(log).toEqual(['room', 'after', 'care', 'after', 'dex', 'after', 'room', 'after']);
  });
  it('app 이 그 자리에서 재화 칩을 붙이고(창 열기 = scrollTop 앞), 잰 폭은 칩 글로 기억한다', () => {
    const app = uiSource('app');
    expect(app).toMatch(/nav\.onRendered = \(\) => tickCorner\(\)/);
    expect(app).toMatch(/setMountHook\(\(_app, mounted\) => \{ if \(mounted === root\) tickCorner\(\); \}\)/);
    expect(read('src/ui/bha/dom.ts')).toMatch(/root\.replaceChildren\(stage\);\s+mountHook\?\.\(app, root\);/);
    expect(app).toMatch(/render\(\); tickCorner\(\); root\.scrollTop = 0;/);
    const corner = read('src/ui/bha/corner.ts');
    expect(corner).toContain('spanMemo');
    expect(corner).toMatch(/if \(known !== undefined\) write\(known\);\s+else measure\(\);/);
  });
});

describe('도감 목록 나눠 그리기 fillChunked', () => {
  afterEach(() => vi.unstubAllGlobals());
  /** 가짜 칸 */
  const box = () => {
    const kids: unknown[] = [];
    const b = { kids, isConnected: true, scrolls: 0, replaceChildren: (...n: unknown[]) => { kids.length = 0; kids.push(...n); }, append: (...n: unknown[]) => { kids.push(...n); }, dispatchEvent: () => { b.scrolls++; return true; } };
    return b;
  };
  const frames = () => {
    const q: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (fn: () => void) => q.push(fn));
    return { run: () => { const fn = q.shift(); fn?.(); return !!fn; }, left: () => q.length };
  };
  const nodes = (n: number) => Array.from({ length: n }, (_, i) => ({ i })) as unknown as Node[];
  /** 둘째 묶음을 기다리는 방식 (C.885 부터 기본 = 첫 화면을 그린 뒤 afterFirstPaint — 여기선 프레임 큐 하나로 센다) */
  const nextFrame = (fn: () => void): void => void requestAnimationFrame(fn);

  it('처음엔 첫 화면 몫만, 프레임마다 조금씩 — 끝나면 순서·개수가 한꺼번에 붙인 것과 같다', async () => {
    const f = frames();
    const b = box();
    const all = nodes(DEX_FIRST_FILL + DEX_FILL_STEP * 2 + 3);
    const done = fillChunked(b as unknown as HTMLElement, all, DEX_FIRST_FILL, DEX_FILL_STEP, nextFrame);
    expect(b.kids.length).toBe(DEX_FIRST_FILL);
    f.run();
    expect(b.kids.length).toBe(DEX_FIRST_FILL + DEX_FILL_STEP);
    while (f.run());
    await done;
    expect(b.kids).toEqual(all);
    expect(b.scrolls).toBe(1); // '더 있음' 띠 다시 맞춤
  });
  it('짧은 목록·requestAnimationFrame 없는 곳은 한꺼번에', async () => {
    const b = box();
    await fillChunked(b as unknown as HTMLElement, nodes(DEX_FIRST_FILL + 50)); // rAF 없음(테스트 환경)
    expect(b.kids.length).toBe(DEX_FIRST_FILL + 50);
    const f = frames();
    const c = box();
    await fillChunked(c as unknown as HTMLElement, nodes(DEX_FIRST_FILL));
    expect(c.kids.length).toBe(DEX_FIRST_FILL);
    expect(f.left()).toBe(0);
  });
  it('다시 채우면(정렬) 앞 작업은 그만 — 섞이지 않는다. 화면을 떠나면 남은 것을 붙이지 않는다', async () => {
    const f = frames();
    const b = box();
    const first = nodes(60), second = nodes(40);
    void fillChunked(b as unknown as HTMLElement, first, DEX_FIRST_FILL, DEX_FILL_STEP, nextFrame);
    const done = fillChunked(b as unknown as HTMLElement, second, DEX_FIRST_FILL, DEX_FILL_STEP, nextFrame);
    while (f.run());
    await done;
    expect(b.kids).toEqual(second);
    const c = box();
    const p = fillChunked(c as unknown as HTMLElement, nodes(80), DEX_FIRST_FILL, DEX_FILL_STEP, nextFrame);
    f.run();
    c.isConnected = false;
    while (f.run());
    await p;
    expect(c.kids.length).toBe(DEX_FIRST_FILL + DEX_FILL_STEP);
  });
});

describe('측정 도구', () => {
  it('scripts/perf/open-windows.cjs: 폰 796×384 터치 · CPU 6배 · Event Timing 으로 누름 → 화면 표시', () => {
    const s = read('scripts/perf/open-windows.cjs');
    expect(s).toContain("viewport: { width: 796, height: 384 }");
    expect(s).toMatch(/PERF_RATE \|\| 6/);
    expect(s).toContain("type: 'event'");
    for (const w of ['더보기', '상태', '가방', '책장', '수련장', '붕옥', '월드맵', '설정', '도움말', '장터 상점']) expect(s).toContain(`'${w}'`);
  });
});

describe('속성 로고 광택: 그림이 바뀌는 구간에서만 다시 그린다', () => {
  it('빛줄기 = 앞 22장만 한 장씩 넘기고 멈춘 그림에서 선다 (한 장 = 1/90, 16px) — C.883 부터 전역 시계가 켠 동안만', () => {
    const css = read('src/ui/bha/components/components.css');
    expect(css).toMatch(/html\[data-bha-shine\] \.bha-eldot--logo \{ animation: bha-eldot-shine 733\.333ms steps\(22\) forwards; \}/);
    const kf = /@keyframes bha-eldot-shine \{([^]*?)\n\}/.exec(css)![1]!;
    expect(kf).toMatch(/from \{ background-position: 0 0; \}/);
    expect(kf).toMatch(/to \{ background-position: -352px 0; \}/);
    expect((22 / 90) * 3000).toBeCloseTo(733.333, 2);
    expect(22 * 16).toBe(352);
    const py = read('scripts/icons/element-logo.py');
    const m = /SWEEP_FRAMES, CYCLE = (\d+), (\d+)/.exec(py)!;
    expect(Number(m[1])).toBeLessThanOrEqual(22);
    expect(Number(m[2])).toBe(90);
  });
});
