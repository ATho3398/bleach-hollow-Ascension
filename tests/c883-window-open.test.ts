// C.883 (GDD 17절 '창 열기 성능', 사용자 2026-12-15 "창 켤때 아직 렉걸림." → "ㅇㅇ4,5번 수정 적용 해줘"):
// ④ 창(모달·패널)이 열린 동안 방 종이인형 캐릭터 대기 동작 멈춤 · ⑤ 속성 로고 광택 = 전역 시계 하나 · 4차 책장 카드 붙일 때 만들기 · 그림 미리 디코드
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { anyWindowOpen, noteWindowChange, onceWindowChange, OPEN_WINDOW_SELECTOR } from '../src/ui/bha/windowState';
import { RIG_FREEZE_SCOPE, rigFrozenByWindow } from '../src/ui/bha/rigAnim';
import { msToNextShine, resetShineClockForTest, SHINE_ATTR, SHINE_CYCLE_MS, SHINE_SWEEP_MS, startShineClock } from '../src/ui/bha/shineClock';
import { fillChunked } from '../src/ui/bha/dexGrid';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('④ 창이 열린 동안 방 캐릭터 대기 멈춤', () => {
  const docWith = (open: boolean) => ({ querySelector: (q: string) => (q === OPEN_WINDOW_SELECTOR && open ? {} : null) }) as unknown as Document;
  const elIn = (inRoom: boolean, open: boolean) => ({ closest: (q: string) => (q === RIG_FREEZE_SCOPE && inRoom ? {} : null), ownerDocument: docWith(open) }) as unknown as Element;

  it('창 = 기기 덮개 층(입력 막기 층 제외) + 펼친 독 줄', () => {
    expect(OPEN_WINDOW_SELECTOR).toBe('[data-dev-layer]:not([data-input-gate]), .bha-homedock__tray:not([hidden])');
    expect(anyWindowOpen(docWith(true))).toBe(true);
    expect(anyWindowOpen(docWith(false))).toBe(false);
    expect(anyWindowOpen(null)).toBe(false);
  });
  it('방(홈) 안의 그림이고 창이 열려 있을 때만 멈춘다 — 전투 등 다른 화면은 그대로', () => {
    expect(RIG_FREEZE_SCOPE).toBe('.bha-room--home');
    expect(rigFrozenByWindow(elIn(true, true))).toBe(true);
    expect(rigFrozenByWindow(elIn(true, false))).toBe(false);
    expect(rigFrozenByWindow(elIn(false, true))).toBe(false);
  });
  it('창을 열고 닫을 때 알림 — 듣는 쪽은 한 번 받고 풀린다', () => {
    const a = vi.fn();
    const b = vi.fn();
    onceWindowChange(a);
    const offB = onceWindowChange(b);
    offB();
    noteWindowChange();
    noteWindowChange();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
  });
  it('대기(반복 동작)만 멈추고, 기기 덮개 층 등록·해제와 독 줄 열기·닫기가 알린다', () => {
    const rig = read('src/ui/bha/rigAnim.ts');
    expect(rig).toContain('if (player.looping && typeof setTimeout !== \'undefined\' && rigFrozenByWindow(canvas.isConnected ? canvas : img)) {');
    const dev = read('src/ui/bha/device.ts');
    expect(dev.match(/noteWindowChange\(\)/g)?.length).toBe(2);
    expect(read('src/ui/bha/dock.ts')).toContain('if ((was === CLOSED) !== (panel === CLOSED)) noteWindowChange();');
  });
});

describe('⑤ 속성 로고 광택 = 전역 시계 하나', () => {
  it('로고마다 도는 애니메이션은 없고, html[data-bha-shine] 동안만 22장 빛줄기', () => {
    const css = read('src/ui/bha/components/components.css');
    const rule = css.split('\n').find((l) => l.startsWith('.bha-eldot--logo {'))!;
    expect(rule).not.toContain('animation');
    expect(css).toContain('html[data-bha-shine] .bha-eldot--logo { animation: bha-eldot-shine 733.333ms steps(22) forwards; }');
    expect(css).toContain('  html[data-bha-shine] .bha-eldot--logo { animation: none; }'); // 동작 줄이기
    expect(SHINE_SWEEP_MS).toBeCloseTo(733.333, 2);
    expect(SHINE_ATTR).toBe('data-bha-shine');
  });
  it('박자 = 3초 눈금 (어느 화면이든 같은 때)', () => {
    expect(msToNextShine(0)).toBe(0);
    expect(msToNextShine(1000)).toBe(2000);
    expect(msToNextShine(SHINE_CYCLE_MS * 7 + 2999)).toBe(1);
  });
  it('3초마다 로고가 있을 때만 표지를 켜고 빛줄기 뒤에 걷는다', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    resetShineClockForTest();
    const attrs = new Set<string>();
    let logos = true;
    const doc = { hidden: false, querySelector: () => (logos ? {} : null), documentElement: { setAttribute: (k: string) => attrs.add(k), removeAttribute: (k: string) => attrs.delete(k) } } as unknown as Document;
    startShineClock(doc);
    startShineClock(doc); // 두 번 켜도 시계 하나
    vi.advanceTimersByTime(msToNextShine(performance.now()));
    expect(attrs.has(SHINE_ATTR)).toBe(true);
    vi.advanceTimersByTime(SHINE_SWEEP_MS + 100);
    expect(attrs.has(SHINE_ATTR)).toBe(false);
    logos = false;
    vi.advanceTimersByTime(SHINE_CYCLE_MS);
    expect(attrs.has(SHINE_ATTR)).toBe(false);
    logos = true;
    vi.advanceTimersByTime(SHINE_CYCLE_MS - SHINE_SWEEP_MS - 100 + 10); // 다음 박자 10ms 뒤
    expect(attrs.has(SHINE_ATTR)).toBe(true);
    resetShineClockForTest();
  });
});

describe('4차: 책장 카드는 붙일 때 만든다 · 그림 미리 디코드', () => {
  it('fillChunked 는 함수 칸을 붙일 프레임에만 만든다(순서 그대로)', async () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: () => void) => frames.push(cb));
    const kids: unknown[] = [];
    const box = { isConnected: true, replaceChildren: (...n: unknown[]) => kids.splice(0, kids.length, ...n), append: (...n: unknown[]) => kids.push(...n), dispatchEvent: () => true } as unknown as HTMLElement;
    const built: number[] = [];
    const items = Array.from({ length: 5 }, (_, i) => () => (built.push(i), i as unknown as Node));
    const done = fillChunked(box, items, 2, 2, (fn) => void requestAnimationFrame(fn)); // 둘째 묶음 기다리기 = 프레임 큐로 (C.885 기본은 첫 화면 뒤)
    expect(built).toEqual([0, 1]);
    frames.shift()!();
    expect(built).toEqual([0, 1, 2, 3]);
    frames.shift()!();
    await done;
    expect(kids).toEqual([0, 1, 2, 3, 4]);
  });
  it('진화체·적 도감이 카드를 함수로 넘기고, 방에서 책장·스킨 그림을 미리 디코드', () => {
    expect(read('src/ui/dexView.ts')).toContain('nodes.push(() => (e.kind === \'form\'');
    expect(read('src/ui/enemyDexView.ts')).toContain('nodes.push(() => cardOf(faction, c, dex, persist));');
    expect(uiSource('app')).toContain('const urls = [...dexArtUrls(faction, s), ...skinArtUrls(faction, s)];'); // C.885: 주소 목록 만들기도 한가할 때(preDecodeIdleLazy)
  });
});
