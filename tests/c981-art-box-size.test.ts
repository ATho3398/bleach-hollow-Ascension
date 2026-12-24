// C.981 (GDD 17절 '카드 그림 맞춤', 사용자 2026-12-25 "이런 버그가 왜나오는거임?"): 같은 이름의 옛 그림으로 잰 상자를 새 그림에 쓰지 않는다.
// 전투식량 옛 34×32 상자 (1,0,32,32) 가 새 74×74 그림에 쓰여 3배로 커지고 이름·가격을 덮었다
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ART_FILES, artMark } from '../src/data/art/files';
import { ART_BOX_OLD_KEY, ART_BOX_STORAGE_KEY, knownArt, rememberArt, resetArtBoxesForTest } from '../src/ui/bha/artBox';
import { checkArtBytes } from '../src/ui/bha/artBoxCore';
import { BUILD_COMMIT } from '../src/version';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url));
const URL_ = 'http://h/game/art/food-instant.png', KEY = '/game/art/food-instant.png';
const OLD = { w: 34, h: 32, box: { x: 1, y: 0, w: 32, h: 32 }, foot: 18 };
const NEW = { w: 74, h: 74, box: { x: 2, y: 5, w: 70, h: 64 }, foot: 37 };
const row = (mark: string, m: typeof OLD) => [mark, m.w, m.h, m.box.x, m.box.y, m.box.w, m.box.h, m.foot];

const mem = new Map<string, string>();
const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
const saved = () => { vi.advanceTimersByTime(2100); return JSON.parse(mem.get(ART_BOX_STORAGE_KEY) ?? '{}'); };
beforeEach(() => { vi.useFakeTimers(); mem.clear(); vi.stubGlobal('localStorage', st); });
afterEach(() => { vi.runOnlyPendingTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('Worker 없는 기기 (화면 스레드가 재고 바로 저장)', () => {
  beforeEach(resetArtBoxesForTest);
  it('크기가 다른 옛 상자 → 안 쓴다(다시 잼) · 같은 크기 → 그대로 · 발 중심도 같이', () => {
    mem.set(ART_BOX_STORAGE_KEY, JSON.stringify({ [KEY]: row(`b:${BUILD_COMMIT}`, OLD) }));
    expect(knownArt(URL_, 34, 32)).toMatchObject(OLD);
    expect(knownArt(URL_, 74, 74)).toBeUndefined();
    rememberArt(URL_, NEW);
    expect(knownArt(URL_, 74, 74)).toMatchObject(NEW);
    expect(saved()[KEY].slice(1)).toEqual(row('', NEW).slice(1));
  });
  it('옛 저장 형식(bha-artbox-v1)은 읽지 않고 지운다', () => {
    mem.set(ART_BOX_OLD_KEY, JSON.stringify({ build: BUILD_COMMIT, o: { [KEY]: [1, 0, 32, 32] }, f: { [KEY]: 18 } }));
    expect(knownArt(URL_, 74, 74)).toBeUndefined();
    expect(mem.has(ART_BOX_OLD_KEY)).toBe(false);
  });
  it('내용 표지: 지금 파일의 표지면 쓰고(빌드가 바뀌어도), 크기가 같아도 표지가 다르면 버린다', () => {
    mem.set(ART_BOX_STORAGE_KEY, JSON.stringify({ [KEY]: row(artMark('food-instant.png')!, NEW), '/game/art/food-snack.png': row('000000', NEW) }));
    expect(knownArt(URL_, 74, 74)).toMatchObject(NEW);
    expect(knownArt('/game/art/food-snack.png', 74, 74)).toBeUndefined();
    rememberArt('/game/art/food-scrap.png', NEW); // 다시 저장해도 읽어 온 표지가 그대로
    expect(saved()[KEY]).toEqual(row(artMark('food-instant.png')!, NEW));
  });
});

describe('Worker 가 내용을 확인한 그림만 저장', () => {
  /** 가짜 Worker: 부탁받은 것을 모아 두고 답을 시험이 정한다 */
  class FakeWorker {
    static last: FakeWorker;
    asks: Array<{ url: string; sha1: string | null }> = [];
    onmessage: ((e: { data: unknown }) => void) | null = null;
    onerror: (() => void) | null = null;
    constructor() { FakeWorker.last = this; }
    postMessage(m: { url: string; sha1: string | null }) { this.asks.push(m); }
    reply(same: boolean | null, m: unknown) { this.onmessage!({ data: { url: this.asks.at(-1)!.url, same, m } }); }
  }
  /** 새로 켠 앱 (Worker 는 모듈에서 한 번만 만든다) */
  const boot = async () => {
    vi.resetModules();
    for (const [k, v] of Object.entries({ Worker: FakeWorker, OffscreenCanvas: class {}, createImageBitmap: () => null })) vi.stubGlobal(k, v);
    vi.stubGlobal('location', { href: 'http://h/game/' });
    return import('../src/ui/bha/artBox');
  };
  it('옛 서비스 워커가 옛 그림을 준 첫 실행: 화면이 잰 값은 그때만 쓰고 저장하지 않는다', async () => {
    const A = await boot();
    A.rememberArt(URL_, OLD);
    expect(A.knownArt(URL_, 34, 32)).toMatchObject(OLD);
    expect(FakeWorker.last.asks).toEqual([{ url: URL_, sha1: artMark('food-instant.png') }]);
    FakeWorker.last.reply(false, null);
    expect(saved()).toEqual({});
  });
  it('확인된 그림 = 내용 표지로 저장 · Worker 가 못 재면 화면이 잰 값을 저장', async () => {
    const A = await boot();
    A.precomputeArtBoxes([URL_]);
    FakeWorker.last.reply(true, NEW);
    A.rememberArt('/game/art/food-snack.png', NEW);
    FakeWorker.last.reply(true, { ...NEW, box: null });
    const mark = (f: string) => artMark(f)!;
    expect(saved()).toEqual({ [KEY]: row(mark('food-instant.png'), NEW), '/game/art/food-snack.png': row(mark('food-snack.png'), NEW) });
    await A.artBoxesSettled();
  });
  it('Worker 가 켜지지 않는 기기: 화면이 잰 값을 빌드 표지로 저장', async () => {
    const A = await boot();
    A.rememberArt(URL_, NEW);
    FakeWorker.last.onerror!();
    expect(saved()).toEqual({ [KEY]: row(`b:${BUILD_COMMIT}`, NEW) });
  });
});

describe('내용 표지와 칸', () => {
  it('artMark = 파일 SHA-1 앞 6자리, 목록 전부에 있음 · checkArtBytes 가 같은 방식', async () => {
    const buf = read('public/art/food-instant.png');
    expect(artMark('food-instant.png')).toBe(createHash('sha1').update(buf).digest('hex').slice(0, 6));
    expect(ART_FILES.every((f) => /^[0-9a-f]{6}$/.test(artMark(f) ?? ''))).toBe(true);
    expect(artMark('없는-그림.png')).toBeNull();
    const bytes = new Uint8Array(buf).buffer;
    expect(await checkArtBytes(bytes, artMark('food-instant.png'))).toBe(true);
    expect(await checkArtBytes(bytes, artMark('food-snack.png'))).toBe(false);
    expect(await checkArtBytes(bytes, null)).toBeNull();
  });
  it('맞춤 그림이 든 카드 칸은 넘치는 부분을 자른다', () => {
    expect(read('src/ui/bha/shop.css').toString()).toContain('.bha-itemcard__art:has(> img.is-pixelfit) { clip-path: inset(calc(var(--bha-px, 1px) * -1)); }');
  });
});
