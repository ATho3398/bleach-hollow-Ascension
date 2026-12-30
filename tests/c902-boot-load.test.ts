// C.902 켤 때 로딩 하나 (GDD 16-4·17절 v6.615): '로딩 중...' + 진행 막대 · 로그인/계정 맞추기 문구 없음 · 필수 그림 받기+디코드 · 나머지는 뒤에서 · 최대 대기
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOOT_PRELOAD_MAX_MS, bootSaveArt, bootStaticArt, runBootLoad, type BootLoadDeps } from '../src/ui/bootArt';
import { BOOT_LOADING_TEXT } from '../src/ui/bootView';
import { getFaction } from '../src/data/factions';
import { newSaveData } from '../src/game';
import { preDecodeNow } from '../src/ui/bha/preDecode';
import { uiSource } from './helpers/uiSource';

const src = (p: string) => readFileSync(p, 'utf8');

function deps(over: Partial<BootLoadDeps> = {}): BootLoadDeps & { idled: string[][]; boxed: string[][]; decoded: string[] } {
  const idled: string[][] = [];
  const boxed: string[][] = [];
  const decoded: string[] = [];
  return {
    idled, boxed, decoded,
    decode: async (urls, onEach) => { for (const u of urls) { decoded.push(u); onEach(); } },
    idle: (u) => void idled.push([...u]),
    boxes: (u) => void boxed.push([...u]),
    boxesSettled: () => Promise.resolve(),
    fonts: () => Promise.resolve(),
    now: () => 0,
    wait: () => new Promise(() => undefined),
    ...over,
  };
}

describe('C.902 켤 때 그림 목록', () => {
  const files = ['place-home-hollow.png', 'prop-chest.png', 'pet-chappy.webp', 'pet-chappy-still.webp', 'enemy-blood-basic.png', 'device-badge-front.webp', 'scene-spa.webp', 'block-a.webp'];
  const thumbs = { 'device-badge-front.webp': { thumb: 'art-thumb/device-badge-front.png', w: 1, h: 1, srcW: 1, srcH: 1, sha1: '' } };
  it('필수 = 작은 그림 분류·정지 그림·카드용 작은 그림 / 나중 = 그 밖 / 기기 원본은 받지 않음', () => {
    const p = bootStaticArt(files, thumbs, '/');
    expect(p.must).toEqual(expect.arrayContaining(['/art-thumb/device-badge-front.png', '/art/place-home-hollow.png', '/art/prop-chest.png', '/art/pet-chappy-still.webp']));
    expect(p.later).toEqual(expect.arrayContaining(['/art/pet-chappy.webp', '/art/enemy-blood-basic.png', '/art/scene-spa.webp', '/art/block-a.webp']));
    expect([...p.must, ...p.later].some((u) => u.includes('/art/device-'))).toBe(false);
  });
  it('세이브 그림: 방 배경·지금 캐릭터·책장/스킨 카드 · 상자 재기 목록', () => {
    const f = getFaction('hollow');
    const s = newSaveData('hollow', 1);
    const r = bootSaveArt(s, f);
    expect(r.must.length).toBeGreaterThan(0);
    expect(r.must.some((u) => u.includes('scene') || u.includes('place'))).toBe(true);
    for (const c of r.cards) expect(r.boxes).toContain(c);
    expect(r.must.some((u) => u.includes('block-hollow-jo-basic'))).toBe(true); // 착용한 블록 그림은 필수 (C.998)
  });
  it('최대 대기는 provisional 8초', () => {
    expect(BOOT_PRELOAD_MAX_MS).toBe(8000);
    expect(src('src/ui/bootArt.ts')).toMatch(/BOOT_PRELOAD_MAX_MS = CLOUD_BOOT_WAIT_MS/);
  });
});

describe('C.902 runBootLoad', () => {
  const plan = { must: ['/a', '/b', '/a'], later: ['/z'] };
  it('진행 막대가 끝까지 찬다(같은 주소 한 번) · 세이브 그림은 로그인 맞추기 뒤 · 나중 그림은 끝난 뒤 큐', async () => {
    const d = deps();
    const seen: [number, number][] = [];
    let cloudDone = false;
    const cloud = new Promise<'ready'>((r) => setTimeout(() => { cloudDone = true; r('ready'); }, 5));
    const res = await runBootLoad({ cloud, plan, saveArt: () => { expect(cloudDone).toBe(true); return { must: ['/b', '/c'], boxes: ['/c'], cards: [] } as never; }, onProgress: (a, b) => seen.push([a, b]), deps: d });
    expect(res.cloud).toBe('ready');
    expect(res.timedOut).toBe(false);
    expect(res.done).toBe(res.total);
    expect(res.total).toBe(2 + 2 + 1 + 1); // a,b + 글꼴·로그인 + c + 상자
    expect(seen.at(-1)).toEqual([res.total, res.total]);
    expect(d.decoded).toEqual(['/a', '/b', '/c']);
    expect(d.boxed).toEqual([['/c']]);
    expect(d.idled).toEqual([['/z']]);
  });
  it('최대 대기를 넘으면 기다리지 않고 끝(남은 것은 뒤에서)', async () => {
    let t = 0;
    const d = deps({ decode: () => new Promise(() => undefined), now: () => t, wait: (ms) => { t += ms; return Promise.resolve(); } });
    const res = await runBootLoad({ cloud: Promise.resolve('none'), plan, saveArt: () => null, onProgress: () => undefined, maxMs: 100, deps: d });
    expect(res.timedOut).toBe(true);
    expect(d.idled).toEqual([['/z']]);
  });
  it('세이브 그림 목록이 실패해도 로딩은 끝난다', async () => {
    const res = await runBootLoad({ cloud: Promise.resolve('none'), plan, saveArt: () => { throw new Error('x'); }, onProgress: () => undefined, deps: deps() });
    expect(res.done).toBe(res.total);
  });
  it('preDecodeNow: 문서 없는 곳에서도 하나마다 onEach', async () => {
    let n = 0;
    await preDecodeNow(['/x', '/y', '/x', null], () => n++);
    expect(n).toBe(2);
  });
});

describe('C.902 로딩 화면·연결', () => {
  it('문구는 로딩 중... 하나 — 로그인 확인 문구 없음', () => {
    expect(BOOT_LOADING_TEXT).toBe('로딩 중...');
    const app = uiSource('app');
    expect(app).not.toMatch(/로그인 정보를 확인하는 중/);
    expect(app).toMatch(/bootLoadingView\(root\)/);
    expect(app).toMatch(/runBootLoad\(\{/);
    expect(app).toMatch(/cloud\.ready\(CLOUD_BOOT_WAIT_MS\)/); // 로그인·계정 맞추기(C.865)는 같은 로딩 동안 그대로
    expect(src('src/ui/bootView.ts')).toMatch(/meter\(\{ kind: 'sp'/);
  });
  it('상자 재기 끝 기다림 · 고정 보관 · 측정 도구', () => {
    expect(src('src/ui/bha/artBox.ts')).toMatch(/export function artBoxesSettled/);
    expect(src('src/ui/bha/preDecode.ts')).toMatch(/const pinned = new Map/);
    expect(src('scripts/perf/boot-load.cjs')).toMatch(/__bhaBoot/);
  });
});
