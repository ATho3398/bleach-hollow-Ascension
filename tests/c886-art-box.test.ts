// C.886 (GDD 17절 '창 열기 기준', 사용자 2026-12-15 "아직도 이미지 있는 창 열땐 렉걸려. 스킨이라던가. 최적화 어캐시킬 수 있음?"):
// 카드 그림의 보이는 부분 상자·발 중심 = 한 번 잰 값은 기기에 저장(빌드가 바뀌면 버림) · 방이 한가할 때 Worker 가 미리 잼 · 없으면 옛 방식 그대로(값 같음).
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { artBoxKey, footCenterOf, opaqueBoxOfPixels, parseArtBoxStore } from '../src/ui/bha/artBoxCore';
import { ART_BOX_STORAGE_KEY, knownArtBox, knownFoot, precomputeArtBoxes, rememberArtBox, rememberFoot, resetArtBoxesForTest } from '../src/ui/bha/artBox';
import { footCenterOf as footFromItemUi } from '../src/ui/bha/itemUi';
import { BUILD_COMMIT } from '../src/version';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

/** w×h 투명 그림에 사각형들을 칠한다 (알파 a) */
const pixels = (w: number, h: number, rects: Array<[number, number, number, number, number?]>) => {
  const d = new Uint8ClampedArray(w * h * 4);
  for (const [x0, y0, rw, rh, a = 255] of rects) for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) d[(y * w + x) * 4 + 3] = a;
  return d;
};

describe('순수 셈 (화면 스레드·Worker 공용)', () => {
  it('opaqueBoxOfPixels: 알파 8 초과 픽셀의 테두리, 없으면 null — 옛 opaqueBox 와 같은 기준', () => {
    expect(opaqueBoxOfPixels(pixels(8, 6, []), 8, 6)).toBeNull();
    expect(opaqueBoxOfPixels(pixels(8, 6, [[2, 1, 3, 2]]), 8, 6)).toEqual({ x: 2, y: 1, w: 3, h: 2 });
    expect(opaqueBoxOfPixels(pixels(8, 6, [[2, 1, 3, 2], [7, 5, 1, 1, 8]]), 8, 6)).toEqual({ x: 2, y: 1, w: 3, h: 2 }); // 알파 8 = 투명 취급
    expect(opaqueBoxOfPixels(pixels(8, 6, [[2, 1, 3, 2], [7, 5, 1, 1, 9]]), 8, 6)).toEqual({ x: 2, y: 1, w: 6, h: 5 });
  });
  it('footCenterOf 는 한 곳(artBoxCore)에 있고 itemUi 가 그대로 내보낸다', () => {
    expect(footFromItemUi).toBe(footCenterOf);
    expect(footCenterOf(pixels(16, 16, [[6, 2, 4, 12]]), 16, 16)).toBe(8);
  });
  it('artBoxKey: 출처·쿼리를 뗀 경로 — 화면 주소와 Worker 가 받은 절대 주소가 같은 열쇠', () => {
    expect(artBoxKey('https://x.io/game/art/char-a.png?v=3')).toBe('/game/art/char-a.png');
    expect(artBoxKey('/game/art/char-a.png')).toBe('/game/art/char-a.png');
    expect(artBoxKey('art/char-a.png#x')).toBe('art/char-a.png');
  });
  it('parseArtBoxStore: 빌드 표지가 다르면 통째로 버린다(같은 이름의 그림이 바뀌었을 수 있다) · 틀린 값은 거른다', () => {
    const raw = JSON.stringify({ build: 'b1', o: { '/a.png': [1, 2, 3, 4], '/bad.png': [1, 2, 0, 4], '/bad2.png': 'x' }, f: { '/a.png': 5.5, '/n.png': null, '/bad.png': 'x' } });
    expect(parseArtBoxStore(raw, 'b1')).toEqual({ build: 'b1', o: { '/a.png': [1, 2, 3, 4] }, f: { '/a.png': 5.5, '/n.png': null } });
    expect(parseArtBoxStore(raw, 'b2')).toEqual({ build: 'b2', o: {}, f: {} });
    expect(parseArtBoxStore('{깨짐', 'b1')).toEqual({ build: 'b1', o: {}, f: {} });
    expect(parseArtBoxStore(null, 'b1')).toEqual({ build: 'b1', o: {}, f: {} });
  });
});

describe('기억·저장 artBox', () => {
  const fakeStorage = () => {
    const m = new Map<string, string>();
    return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  };
  beforeEach(() => { vi.useFakeTimers(); resetArtBoxesForTest(); });
  afterEach(() => { vi.runOnlyPendingTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); resetArtBoxesForTest(); });

  it('잰 값은 잠시 뒤 기기에 저장되고, 다시 켜면(기억을 비워도) 그 값을 바로 쓴다', () => {
    const st = fakeStorage();
    vi.stubGlobal('localStorage', st);
    expect(knownArtBox('http://h/art/a.png')).toBeUndefined();
    rememberArtBox('http://h/art/a.png', { x: 1, y: 2, w: 3, h: 4 });
    rememberFoot('http://h/art/a.png', 7.5);
    expect(st.m.has(ART_BOX_STORAGE_KEY)).toBe(false);
    vi.advanceTimersByTime(2100);
    expect(JSON.parse(st.m.get(ART_BOX_STORAGE_KEY)!)).toEqual({ build: BUILD_COMMIT, o: { '/art/a.png': [1, 2, 3, 4] }, f: { '/art/a.png': 7.5 } });
    resetArtBoxesForTest(); // 앱을 다시 켬
    expect(knownArtBox('/art/a.png')).toEqual({ x: 1, y: 2, w: 3, h: 4 });
    expect(knownFoot('/art/a.png?x=1')).toBe(7.5);
  });
  it("'보이는 픽셀 없음'(null)은 기억만 하고 저장하지 않는다 · 다른 빌드의 저장분은 쓰지 않는다", () => {
    const st = fakeStorage();
    vi.stubGlobal('localStorage', st);
    rememberArtBox('/art/blank.png', null);
    expect(knownArtBox('/art/blank.png')).toBeNull();
    vi.advanceTimersByTime(2100);
    expect(st.m.has(ART_BOX_STORAGE_KEY)).toBe(false);
    st.m.set(ART_BOX_STORAGE_KEY, JSON.stringify({ build: 'old-build', o: { '/art/b.png': [0, 0, 9, 9] }, f: {} }));
    resetArtBoxesForTest();
    expect(knownArtBox('/art/b.png')).toBeUndefined();
  });
  it('저장소를 못 써도(없음·예외) 기억으로 동작한다 · Worker 가 없으면 미리 재기는 아무 일도 안 한다', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('막힘'); }, setItem: () => { throw new Error('가득'); } });
    rememberArtBox('/art/c.png', { x: 0, y: 0, w: 1, h: 1 });
    expect(() => vi.advanceTimersByTime(2100)).not.toThrow();
    expect(knownArtBox('/art/c.png')).toEqual({ x: 0, y: 0, w: 1, h: 1 });
    expect(precomputeArtBoxes(['/art/d.png', null])).toBe(0);
  });
});

describe('연결', () => {
  it('pixelFit 의 상자·발 중심 = 기억한 값 먼저, 없으면 옛 방식으로 재서 기억(발 중심도 같은 픽셀로)', () => {
    const s = read('src/ui/bha/itemUi.ts');
    const body = s.slice(s.indexOf('function opaqueBox(img'), s.indexOf('export const ITEM_ART_HI'));
    expect(body).toMatch(/const known = knownArtBox\(key\);[^\n]*\n\s+if \(known !== undefined\) return known;/);
    expect(body).toContain('box = opaqueBoxOfPixels(d, nw, nh);');
    expect(body).toContain('if (knownFoot(key) === undefined) rememberFoot(key, footCenterOf(d, nw, nh));');
    expect(body).toMatch(/const known = knownFoot\(key\);\s+if \(known !== undefined\) return known;/);
  });
  it("Worker: 받아서 풀고 훑기까지 화면 밖 · '없음' 답은 믿지 않는다(빈 그림을 돌려주는 기기, C.847)", () => {
    const w = read('src/ui/bha/artBox.worker.ts');
    expect(w).toContain("createImageBitmap(await res.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })");
    expect(w).toContain('box: opaqueBoxOfPixels(d, w, h), foot: footCenterOf(d, w, h), ok: true');
    expect(read('src/ui/bha/artBox.ts')).toContain('if (r.ok && r.box && knownArtBox(r.url) === undefined) {');
  });
  it('방이 한가할 때: 도감·스킨 카드·캐릭터 스킨 미리보기 전부·기기 그림의 상자를 미리 잰다', () => {
    const app = uiSource('app');
    expect(app).toContain('precomputeArtBoxes([...urls, ...skinPreviewUrls(faction, s, testOn), ...deviceCardUrls(s, faction)]);');
    expect(read('src/ui/bha/skinPick.ts')).toContain('export function skinPreviewUrls(faction: FactionConfig, save: SaveData, test: boolean): string[] {');
  });
  it('측정 도구: 그림 통계(장 수·원본 화소·보이는 화소)와 래스터 시간, 처음 열기 프로파일', () => {
    const s = read('scripts/perf/open-windows.cjs');
    expect(s).toContain('natMP');
    expect(s).toContain('rasterMs');
    expect(s).toContain('PERF_PROFILE_FIRST');
  });
});
