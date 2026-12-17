// C.887 (GDD 17절 '그림 썸네일'·'창 열기 기준', 사용자 2026-12-15 "아직도 이미지 있는 창 열땐 렉걸려. 스킨이라던가. 최적화 어캐시킬 수 있음?"):
// ① 카드용 작은 그림 = 빌드 전에 구워 커밋(scripts/art/thumbs.cjs), 원본이 바뀌면 이 시험이 실패해 다시 굽게 한다 · 기기 스킨 카드는 작은 그림
// ② 조각 모델(Unknown;03398) 카드 = 그림 상자를 훑지 않고 · data:/blob: 주소는 그림 상자 저장소에 남기지 않음 · 조각 원본은 화면 스레드 밖에서 디코드
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ART_THUMBS, thumbOf } from '../src/data/art/thumbs';
import { parseArtBoxStore, volatileArtUrl } from '../src/ui/bha/artBoxCore';
import { ART_BOX_STORAGE_KEY, knownArtBox, knownFoot, rememberArtBox, rememberFoot, resetArtBoxesForTest } from '../src/ui/bha/artBox';
import { bakedTileSolid, mosaicSourceFiles, mosaicTileSolid } from '../src/ui/bha/glitchMosaic';
import SOLID from '../src/data/art/mosaicSolid.json';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const req = createRequire(import.meta.url);
const thumbs = req('../scripts/art/bake.cjs') as { stale: () => string[]; targets: () => string[]; mosaicSources: () => string[]; THUMB_MAX: number; TARGET: RegExp };

/** PNG 머리에서 가로·세로 */
const pngSize = (p: string): [number, number] => {
  const b = readFileSync(new URL(`../public/${p}`, import.meta.url));
  expect(b.subarray(1, 4).toString()).toBe('PNG');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('카드용 작은 그림 (구워서 커밋)', () => {
  it('원본이 바뀌었거나 새 대상이 있으면 실패(썸네일·조각표) — node scripts/art/bake.cjs 로 다시 굽는다', () => {
    expect(thumbs.stale()).toEqual([]);
  });
  it('대상 = 기기 스킨 앞면 그림 전부, 목록과 같다', () => {
    const fronts = readdirSync(new URL('../public/art', import.meta.url)).filter((f) => /^device-.+-front\.(png|webp)$/.test(f)).sort();
    expect(fronts.length).toBeGreaterThan(0);
    expect(thumbs.targets()).toEqual(fronts);
    expect(Object.keys(ART_THUMBS).sort()).toEqual(fronts);
  });
  it('작은 그림 파일 = 목록의 크기, 긴 쪽 THUMB_MAX, 원본 비율', () => {
    for (const [f, t] of Object.entries(ART_THUMBS)) {
      expect(pngSize(t.thumb), f).toEqual([t.w, t.h]);
      expect(Math.max(t.w, t.h)).toBe(Math.min(thumbs.THUMB_MAX, Math.max(t.srcW, t.srcH)));
      expect(Math.abs(t.w / t.h - t.srcW / t.srcH)).toBeLessThan(0.01);
    }
  });
  it('thumbOf: 목록에 있으면 작은 그림, 없으면 원래 경로', () => {
    expect(thumbOf('art/device-badge-front.webp')).toBe('art-thumb/device-badge-front.png');
    expect(thumbOf('art/device-badge-back.webp')).toBe('art/device-badge-back.webp');
    expect(thumbOf('art/rig/humanoid/still/arrancar-base.png')).toBe('art/rig/humanoid/still/arrancar-base.png');
    expect(thumbOf('art/x.png', { 'x.png': { thumb: 'art-thumb/x.png', w: 1, h: 1, srcW: 9, srcH: 9, sha1: '' } })).toBe('art-thumb/x.png');
  });
  it('기기 스킨 카드·미리 재기 주소는 작은 그림 · 그림 캐시(서비스 워커)에 art-thumb 포함 · 기기 화면 자체는 원본', () => {
    const dc = read('src/ui/bha/deviceCards.ts');
    expect(dc).toContain('imageArt(`${BASE}${thumbOf(e.front)}`)');
    expect(dc).toContain('[`${BASE}${thumbOf(e.front)}`]');
    expect(read('vite.config.ts')).toContain('/^(art|art-thumb|fx|icons)\\//');
    expect(read('src/ui/bha/tamago.ts')).not.toContain('thumbOf');
  });
});

describe('조각 모델 카드 (Unknown;03398 — 의도된 글리치 모델, 깨진 그림 아님)', () => {
  const mem = new Map<string, string>();
  const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
  beforeEach(() => { vi.useFakeTimers(); mem.clear(); vi.stubGlobal('localStorage', st); resetArtBoxesForTest(); });
  afterEach(() => { vi.runOnlyPendingTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); resetArtBoxesForTest(); });

  it('data:·blob: 주소는 기억·저장 안 함 (옛 = 열 때마다 10KB 넘는 data: 열쇠가 쌓여 저장소가 찼다)', () => {
    expect(volatileArtUrl('data:image/png;base64,AAAA')).toBe(true);
    expect(volatileArtUrl('blob:http://x/1')).toBe(true);
    expect(volatileArtUrl('/art/a.png')).toBe(false);
    rememberArtBox('data:image/png;base64,AAAA', { x: 0, y: 0, w: 4, h: 4 });
    rememberFoot('data:image/png;base64,AAAA', 2);
    rememberArtBox('/art/a.png', { x: 1, y: 1, w: 2, h: 2 });
    expect(knownArtBox('data:image/png;base64,AAAA')).toBeUndefined();
    expect(knownFoot('data:image/png;base64,AAAA')).toBeUndefined();
    vi.advanceTimersByTime(2100);
    const saved = JSON.parse(mem.get(ART_BOX_STORAGE_KEY)!);
    expect(Object.keys(saved.o)).toEqual(['/art/a.png']);
  });
  it('옛 저장소에 남은 data: 열쇠는 읽을 때 버린다', () => {
    const raw = JSON.stringify({ build: 'b', o: { 'data:image/png;base64,QQ': [0, 0, 4, 4], '/a.png': [0, 0, 2, 2] }, f: { 'data:image/png;base64,QQ': 1, '/a.png': 1 } });
    expect(parseArtBoxStore(raw, 'b')).toEqual({ build: 'b', o: { '/a.png': [0, 0, 2, 2] }, f: { '/a.png': 1 } });
  });
  it('카드 맞춤은 조각 모델 그림을 훑지 않고 전체 상자 (칸마다 바탕까지 채운 꽉 찬 네모)', () => {
    const ui = read('src/ui/bha/itemUi.ts');
    expect(ui).toContain("if (img.classList.contains('bha-mosaic')) return img.naturalWidth > 1 ? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight } : null;");
  });
  it('mosaicTileSolid: 옛 셈 그대로 — 조각의 40% 이상이 알파 32 초과', () => {
    const w = 16, h = 16;
    const px = new Uint8ClampedArray(w * h * 4);
    const fill = (x0: number, y0: number, rw: number, rh: number, a: number) => { for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) px[(y * w + x) * 4 + 3] = a; };
    fill(0, 0, 8, 4, 255); // 조각 (0,0) 8×8 중 32칸 = 50%
    fill(8, 0, 8, 3, 255); // 조각 (1,0) 24칸 = 37.5%
    fill(0, 8, 8, 8, 32); // 조각 (0,1) 알파 32 = 투명 취급
    expect(mosaicTileSolid(px, w, h, 0, 0, 8)).toBe(true);
    expect(mosaicTileSolid(px, w, h, 1, 0, 8)).toBe(false);
    expect(mosaicTileSolid(px, w, h, 0, 1, 8)).toBe(false);
    expect(mosaicTileSolid(px, w, h, 3, 3, 8)).toBe(false); // 그림 밖 = 투명
  });
  it('구운 조각표 = 화면의 조각 원본 목록과 같은 파일들 (vite 그림 목록 규칙으로 모은 이름)', () => {
    const art = new URL('../public/art/', import.meta.url);
    const files: string[] = [];
    for (const f of readdirSync(art, { withFileTypes: true })) {
      if (/\.(png|webp)$/i.test(f.name)) files.push(f.name);
      else if (f.isDirectory()) for (const g of readdirSync(new URL(`${f.name}/`, art))) if (/\.(png|webp)$/i.test(g)) files.push(`${f.name}/${g}`);
    }
    const want = mosaicSourceFiles(files.sort());
    expect(want.length).toBeGreaterThan(10);
    expect(thumbs.mosaicSources()).toEqual(want);
    expect(Object.keys((SOLID as { files: object }).files).sort()).toEqual(want);
  });
  it('bakedTileSolid: 칸 = 가로 먼저(ty × 한 변 조각 수 + tx) · 표에 없거나 범위 밖이면 undefined(화면에서 옛 방식)', () => {
    const tab = { files: { 'a.png': { sha1: '', solid: { '32': '1001' } } } };
    expect(bakedTileSolid('a.png', 32, 0, 0, tab)).toBe(true);
    expect(bakedTileSolid('a.png', 32, 1, 0, tab)).toBe(false);
    expect(bakedTileSolid('a.png', 32, 0, 1, tab)).toBe(false);
    expect(bakedTileSolid('a.png', 32, 1, 1, tab)).toBe(true);
    expect(bakedTileSolid('a.png', 32, 2, 0, tab)).toBeUndefined();
    expect(bakedTileSolid('a.png', 8, 0, 0, tab)).toBeUndefined();
    expect(bakedTileSolid('b.png', 32, 0, 0, tab)).toBeUndefined();
    expect(bakedTileSolid('char-shinigami.png', 8, 3, 0)).toBe(true); // 실제 표 (몸 기둥 가운데)
    expect(bakedTileSolid('char-shinigami.png', 8, 0, 0)).toBe(false);
  });
  it('조각 원본은 화면 스레드 밖에서 디코드 · 조각표 먼저 · 새로 붙은 그림은 지난 주소 그대로', () => {
    const m = read('src/ui/bha/glitchMosaic.ts');
    expect(m).toContain('const bmp = await createImageBitmap(await r.blob());');
    expect(m).toContain('const baked = im ? bakedTileSolid(im.file, tile, tx, ty) : undefined;');
    expect(m).toContain("if (d.url) { im.dataset.mosaicLive = '1'; im.src = d.url; } else publish(d);");
  });
});

describe('측정 도구', () => {
  it('PERF_URLS=1: 창마다 보이는 그림 주소·원본 크기', () => {
    expect(read('scripts/perf/open-windows.cjs')).toContain('process.env.PERF_URLS');
  });
});
