// C.885 (GDD 17절 '창 열기 기준', 사용자 2026-12-15 "창 켤때 아직 렉걸림." · "왜 렉걸리는거임???"):
// 누른 프레임 안의 일 줄이기 — 화면 보관·다시 붙이기(상태·책장, 서명이 같을 때만) · 한가할 때 미리 만들기 · 둘째 묶음은 첫 화면 뒤 ·
// 불투명 범위 한 번만 재기 · 미리 디코드 주소 만들기도 한가할 때 · 설정 탭 판 지연 생성 · 가방 탭 카드 쓰는 갈래에서만.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newSaveData } from '../src/game';
import { lateParts, onScreenReattach, ScreenKeep, screenSig, SIG_NEST_STEP, SIG_SKIP_TOP } from '../src/ui/bha/screenKeep';
import { fillChunked, memoChunkItems } from '../src/ui/bha/dexGrid';
import { opaqueBoxCached, opaqueBoxOf } from '../src/ui/bha/room';
import { PRE_DECODE_LAZY_AGAIN_MS, preDecodeIdleLazy } from '../src/ui/bha/preDecode';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

afterEach(() => vi.unstubAllGlobals());

/** 가짜 화면: 그리면 current 가 새 덩어리, attach 는 붙인 덩어리를 기록 */
const host = () => {
  const h = { cur: null as { n: number } | null, made: 0, attached: [] as { n: number }[], current: () => h.cur, attach: (n: { n: number }) => { h.cur = n; h.attached.push(n); }, draw: () => { h.cur = { n: ++h.made }; } };
  return h;
};

describe('화면 보관 ScreenKeep', () => {
  it('서명이 같으면 만들지 않고 보관한 덩어리를 다시 붙인다 — 다시 붙인 직후 할 일도 부른다', () => {
    const h = host();
    const k = new ScreenKeep<{ n: number }>(h);
    const re = vi.fn();
    expect(k.open('care', 'A', () => { h.draw(); onScreenReattach(re); })).toBe(false);
    const first = h.cur;
    h.cur = { n: 99 }; // 다른 화면(방)으로 갔다
    expect(k.open('care', 'A', h.draw)).toBe(true);
    expect(h.cur).toBe(first);
    expect(h.made).toBe(1);
    expect(re).toHaveBeenCalledTimes(1);
    expect(k.stats).toEqual({ reused: 1, drawn: 1, prebuilt: 0 });
  });
  it('오래된 값 표시 금지: 서명이 한 글자라도 다르면 보관분을 버리고 새로 그린다', () => {
    const h = host();
    const k = new ScreenKeep<{ n: number }>(h);
    k.open('care', 'A', h.draw);
    expect(k.open('care', 'B', h.draw)).toBe(false);
    expect(h.made).toBe(2);
    expect(h.attached).toEqual([]);
    // 옛 서명 A 로 돌아와도 옛 덩어리는 이미 없다
    expect(k.open('care', 'A', h.draw)).toBe(false);
    expect(h.made).toBe(3);
  });
  it('서명 null(시간에 따라 바뀌는 글이 있는 상태)이면 보관하지 않는다', () => {
    const h = host();
    const k = new ScreenKeep<{ n: number }>(h);
    k.open('care', 'A', h.draw);
    expect(k.open('care', null, h.draw)).toBe(false);
    expect(k.has('care')).toBe(false);
    expect(k.open('care', 'A', h.draw)).toBe(false);
  });
  it('보관 중인 화면이 아닐 때 건 onScreenReattach 는 아무 일도 없다 · 화면별로 따로 · 한도를 넘으면 오래된 것부터 버린다 · drop', () => {
    expect(() => onScreenReattach(() => { throw new Error('불리면 안 됨'); })).not.toThrow();
    const h = host();
    const k = new ScreenKeep<{ n: number }>(h, 2);
    k.open('a', '1', h.draw);
    k.open('b', '1', h.draw);
    k.open('c', '1', h.draw);
    expect([k.has('a'), k.has('b'), k.has('c')]).toEqual([false, true, true]);
    k.drop('b');
    expect(k.has('b')).toBe(false);
    k.drop();
    expect(k.has('c')).toBe(false);
  });
  it('미리 만들기: 서명이 다를 때만 만들어 보관, 열 때 서명이 같으면 그대로 붙이고 다르면 새로 그린다', () => {
    const h = host();
    const k = new ScreenKeep<{ n: number }>(h);
    const re = vi.fn();
    const pre = { n: -1 };
    expect(k.prebuild('care', 'A', () => { onScreenReattach(re); return pre; })).toBe(true);
    expect(k.prebuild('care', 'A', () => { throw new Error('같은 서명이면 다시 만들지 않는다'); })).toBe(false);
    expect(k.prebuild('care', null, () => pre)).toBe(false);
    expect(k.prebuild('dex', 'A', () => null)).toBe(false); // 못 만들었으면 보관 없음
    expect(k.open('care', 'A', h.draw)).toBe(true);
    expect(h.cur).toBe(pre);
    expect(re).toHaveBeenCalledTimes(1);
    expect(h.made).toBe(0);
    // 미리 만든 뒤 세이브가 바뀌었다
    k.prebuild('dex', 'A', () => ({ n: -2 }));
    expect(k.open('dex', 'B', h.draw)).toBe(false);
    expect(h.made).toBe(1);
  });
});

describe('보관 서명 screenSig', () => {
  const base = () => newSaveData('hollow');
  it('저장할 때마다 바뀌지만 화면이 읽지 않는 것만 뺀다: 마지막 접속 시각 · 대기 보상 · 둥지 마지막 계산 시각', () => {
    expect(SIG_SKIP_TOP).toEqual(['lastSeenAt', 'idlePending']);
    const s = base();
    const a = screenSig('hollow', s);
    s.lastSeenAt += 5000;
    s.nest.lastTickMs += 5000;
    expect(screenSig('hollow', s)).toBe(a);
  });
  it('둥지 수치는 0.1 칸: 칸 안에서 흐르면 같고, 칸을 넘으면(반올림 경계 .5·구간 경계 정수 포함) 다르다', () => {
    expect(SIG_NEST_STEP).toBe(0.1);
    const s = base();
    s.nest.hunger = 20.51;
    const a = screenSig('hollow', s);
    s.nest.hunger = 20.59;
    expect(screenSig('hollow', s)).toBe(a);
    s.nest.hunger = 20.49; // 반올림하면 20 ↔ 21 이 갈리는 경계
    expect(screenSig('hollow', s)).not.toBe(a);
    s.nest.hunger = 20.6;
    expect(screenSig('hollow', s)).not.toBe(a);
    s.nest.condition = 39.99;
    const b = screenSig('hollow', s);
    s.nest.condition = 40; // 경고 구간 경계
    expect(screenSig('hollow', s)).not.toBe(b);
  });
  it('그 밖의 값은 무엇이든 바뀌면 서명이 달라진다 (능력치·노력치·도감·재화·런 로그·상태이상·종족·화면에 보이는 값)', () => {
    const s = base();
    const sig = () => screenSig('hollow', s);
    const changes: Array<[string, () => void]> = [
      ['노력치', () => { s.evolution.ev.atk += 1; }],
      ['진화 단계', () => { s.evolution.tierIndex += 1; }],
      ['진화체 도감', () => { s.formDex.push('x-form'); }],
      ['재화', () => { s.shared.jade += 1; }],
      ['가방', () => { s.shared.items['calm'] = (s.shared.items['calm'] ?? 0) + 1; }],
      ['런 로그', () => { (s.runLog.runs as unknown[]).push({ outcome: 'returned' }); }],
      ['환생', () => { s.rebirth.count += 1; }],
      ['상태이상', () => { s.nest.tired = !s.nest.tired; }],
      ['리스크', () => { s.nest.risk += 1; }],
      ['이름', () => { s.name = '바뀜'; }],
    ];
    for (const [name, change] of changes) {
      const before = sig();
      change();
      expect(sig(), name).not.toBe(before);
    }
    expect(screenSig('shinigami', s)).not.toBe(sig());
    expect(screenSig('hollow', s, [21])).not.toBe(screenSig('hollow', s, [20]));
  });
  it('책장 서명은 둥지 수치를 읽지 않는다(skipTop) — 도감·진화가 바뀌면 달라진다', () => {
    const s = base();
    const sig = () => screenSig('hollow', s, [], ['nest']);
    const a = sig();
    s.nest.hunger += 30;
    s.nest.tired = true;
    expect(sig()).toBe(a);
    s.lookDex = [...(s.lookDex ?? []), 'm:x'];
    expect(sig()).not.toBe(a);
  });
  it('app.ts: 상태·책장만 보관, 세이브 객체가 바뀌면 전부 버림, 빈사(남은 시간 글)면 보관 안 함, 방이 한가할 때 미리 만들기', () => {
    const app = uiSource('app');
    expect(app).toContain("onStatus: () => openKept('care', careSig, drawCare),");
    expect(app).toContain("const openBook = (): void => openKept('dex', bookSig, drawBook);");
    expect(app).toContain('if (keptFor !== s) { kept.drop(); keptFor = s; }');
    expect(app).toContain('keepSig(s, faction, s.nest.collapsed && !s.nest.dead)');
    expect(app).toContain('if (!still() || anyWindowOpen()) return;');
    expect(app).toContain('kept.prebuild(id, sig(), () => mountOffscreen(prebuildBox, draw));');
    // 화면 밖에서 만들 때는 지금 화면·그 리스너를 건드리지 않는다
    expect(read('src/ui/bha/dom.ts')).toMatch(/if \(mountRedirect\) \{\s+mountRedirect\.replaceChildren\(stage\);\s+return app;\s+\}\s+endScreen\(root\);/);
  });
});

describe('늦게 붙는 조각 lateParts (상태 화면 아래쪽)', () => {
  type N = { id: string; parentNode: unknown; nextSibling: unknown };
  const setup = (connected = true) => {
    const paints: (() => void)[] = [];
    const log: string[] = [];
    const st = { connected };
    const a: N = { id: 'a', parentNode: 'P', nextSibling: null }, b: N = { id: 'b', parentNode: 'P', nextSibling: 'x' }, c: N = { id: 'c', parentNode: 'Q', nextSibling: null };
    a.nextSibling = b;
    const lp = lateParts<N>({
      build: () => { log.push('build'); return [a, b, c]; },
      connected: () => st.connected,
      afterPaint: (fn) => paints.push(fn),
      done: () => log.push('done'),
      detach: (n) => log.push(`detach ${n.id}`),
      insert: (n, parent, before) => log.push(`insert ${n.id} → ${String(parent)} before ${before === null ? 'end' : typeof before === 'string' ? before : (before as N).id}`),
    });
    return { lp, paints, log, st };
  };
  it('처음: 첫 화면을 그린 뒤 만든다', () => {
    const { paints, log } = setup();
    expect(log).toEqual([]);
    paints.shift()!();
    expect(log).toEqual(['build', 'done']);
  });
  it('다시 붙을 때: 조각을 잠깐 떼었다가 첫 화면 뒤에 뒤에서부터 제자리로 (다음 형제가 늦은 조각이어도 순서가 같다)', () => {
    const { lp, paints, log } = setup();
    paints.shift()!();
    log.length = 0;
    lp.reattach();
    expect(log).toEqual(['detach a', 'detach b', 'detach c']);
    paints.shift()!();
    expect(log.slice(3)).toEqual(['insert c → Q before end', 'insert b → P before x', 'insert a → P before b', 'done']);
  });
  it('만들기 전에 화면을 떠났으면(또는 화면 밖에서 미리 만들었으면) 다시 붙을 때 만든다 — 한 번만', () => {
    const { lp, paints, log, st } = setup(false);
    paints.shift()!();
    expect(log).toEqual([]);
    st.connected = true;
    lp.reattach();
    lp.reattach();
    expect(paints.length).toBe(1);
    paints.shift()!();
    expect(log).toEqual(['build', 'done']);
  });
  it('상태 화면: 다시 붙을 때 아래쪽을 다시 미루고, 띠는 화면에 붙은 뒤 한 번만 단다', () => {
    const src = uiSource('lcdScreens');
    const body = src.slice(src.indexOf('export function careView'), src.indexOf('function basisPanel'));
    expect(body).toContain('const late = lateParts<ChildNode>({');
    expect(body).toMatch(/onScreenReattach\(\(\) => \{\s+late\.reattach\(\);/);
    expect(body).toContain('if (hinted || !rightScroll.isConnected || !rightScroll.parentElement) return;');
  });
});

describe('책장: 둘째 묶음은 첫 화면을 그린 뒤', () => {
  it('fillChunked 기본 = afterFirstPaint 로 둘째 묶음(rAF 는 첫 프레임을 그리기 전에 돈다), 그 뒤는 프레임마다', async () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => frames.push(cb));
    const after: (() => void)[] = [];
    const kids: unknown[] = [];
    const box = { isConnected: true, replaceChildren: (...n: unknown[]) => kids.splice(0, kids.length, ...n), append: (...n: unknown[]) => kids.push(...n), dispatchEvent: () => true } as unknown as HTMLElement;
    const done = fillChunked(box, [1, 2, 3, 4, 5] as unknown as Node[], 2, 2, (fn) => after.push(fn));
    expect(kids).toEqual([1, 2]);
    expect(frames.length).toBe(0); // 첫 프레임 전에 도는 rAF 를 걸지 않는다
    after.shift()!();
    expect(kids).toEqual([1, 2, 3, 4]);
    frames.shift()!();
    await done;
    expect(kids).toEqual([1, 2, 3, 4, 5]);
    expect(read('src/ui/bha/dexGrid.ts')).toContain('afterPaint: (fn: () => void) => void = afterFirstPaint');
  });
  it('memoChunkItems: 카드는 한 번만 만든다 — 보관한 책장을 다시 붙일 때 같은 카드를 다시 나눠 붙인다', () => {
    let made = 0;
    const node = { fixed: true } as unknown as Node;
    const items = memoChunkItems([node, () => ({ n: ++made }) as unknown as Node]);
    expect(items[0]).toBe(node);
    const f = items[1] as () => Node;
    expect(f()).toBe(f());
    expect(made).toBe(1);
    const dex = read('src/ui/dexView.ts');
    expect(dex).toContain('shownItems = memoChunkItems(nodes);');
    expect(dex).toMatch(/onScreenReattach\(\(\) => \{\s+void fillChunked\(grid, shownItems\);/);
  });
});

describe('누운 모습 자리: 그림 불투명 범위는 주소마다 한 번만 잰다', () => {
  it('opaqueBoxOf: 알파 40 초과 픽셀의 범위, 없으면 null', () => {
    const w = 4, h = 3;
    const d = new Uint8ClampedArray(w * h * 4);
    expect(opaqueBoxOf(d, w, h)).toBeNull();
    d[(1 * w + 1) * 4 + 3] = 255;
    d[(2 * w + 2) * 4 + 3] = 41;
    d[(0 * w + 3) * 4 + 3] = 40; // 40 은 투명 취급
    expect(opaqueBoxOf(d, w, h)).toEqual({ left: 1, top: 1, right: 3, bottom: 3 });
  });
  it('opaqueBoxCached: 같은 주소는 다시 읽지 않는다 · 읽기 실패는 기억하지 않는다', async () => {
    const cache = new Map<string, Promise<number | null>>();
    const readFn = vi.fn(async (src: string) => { if (src === 'bad') throw new Error('x'); return src.length; });
    expect(await opaqueBoxCached('abc', readFn, cache)).toBe(3);
    expect(await opaqueBoxCached('abc', readFn, cache)).toBe(3);
    expect(readFn).toHaveBeenCalledTimes(1);
    expect(await opaqueBoxCached('bad', readFn, cache)).toBeNull();
    expect(await opaqueBoxCached('bad', readFn, cache)).toBeNull();
    expect(readFn).toHaveBeenCalledTimes(3);
  });
});

describe('미리 디코드: 주소 목록 만들기도 한가할 때, 같은 열쇠는 한 번', () => {
  it('preDecodeIdleLazy', () => {
    const runs: (() => void)[] = [];
    let t = 1000;
    const urls = vi.fn(() => [] as string[]);
    const go = (key: string, wanted = true) => preDecodeIdleLazy(key, urls, () => wanted, () => t, (fn) => runs.push(fn));
    go('c885-k1');
    expect(urls).not.toHaveBeenCalled(); // 부른 자리(방이 뜬 1.5초 뒤 타이머)에서는 만들지 않는다
    runs.shift()!();
    expect(urls).toHaveBeenCalledTimes(1);
    go('c885-k1');
    expect(runs.length).toBe(0); // 같은 열쇠 = 건너뜀
    t += PRE_DECODE_LAZY_AGAIN_MS + 1;
    go('c885-k1');
    expect(runs.length).toBe(1);
    runs.shift()!();
    go('c885-k2', false); // 방을 떠났다
    runs.shift()!();
    expect(urls).toHaveBeenCalledTimes(2);
    go('c885-k2');
    expect(runs.length).toBe(1); // 못 했으니 다음 기회에 다시
  });
});

describe('설정 탭 판 지연 생성 · 가방 탭 카드', () => {
  it('설정: 화면 탭 판만 처음에 만들고 소리·전투·기타는 그 탭을 처음 볼 때 — 만든 직후 그 판의 값을 칠한다', () => {
    const s = read('src/ui/settingsView.ts');
    expect(s).toContain('const soundBody = once((): HTMLElement[] => {');
    expect(s).toContain('const battleBody = once((): HTMLElement[] => {');
    expect(s).toContain('const etcBody = once((): HTMLElement[] => {');
    expect(s).toMatch(/const had = paints\.length;\s+grid\.replaceChildren\(\.\.\.TAB_BODY\[tab\]\(\)\);\s+for \(const p of paints\.slice\(had\)\) p\(\);/);
    // 곡 표시 따라가기·로그인 상태 구독은 그 판을 만들 때 건다(화면이 끝나면 풀림)
    expect(s.slice(s.indexOf('const soundBody'), s.indexOf('const battleBody'))).toContain("signal.addEventListener('abort', () => clearInterval(poll));");
    expect(s.slice(s.indexOf('const etcBody'), s.indexOf('const TAB_BODY'))).toContain("screenSignal(root).addEventListener('abort', o.cloud.onChange(cloudNodes.paint));");
  });
  it('가방: 탭 카드는 쓰는 갈래에서만 만든다 (스킨 캐릭터·펫 하위 탭은 제 카드를 그린다)', () => {
    const s = uiSource('lcdScreens');
    expect(s).toContain('const makeCards = (): HTMLElement[] => devices ?? rows.map((e) => itemCard({');
    expect(s).toContain('&& rows.length === 0;');
    expect(s).not.toContain('itemGrid(cards, empty)');
  });
});

describe('측정 도구', () => {
  it('PERF_PROFILE: 누름 → 화면 표시 구간의 함수별 시간', () => {
    const s = read('scripts/perf/open-windows.cjs');
    expect(s).toContain("const PROFILE = !!process.env.PERF_PROFILE;");
    expect(s).toContain('function profileTop(profile, fromUs, toUs, top)');
    expect(s).toContain('bhaTapMark');
  });
});
