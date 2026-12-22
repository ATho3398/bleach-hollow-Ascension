// 저절로 켜지는 전체 화면은 폰·태블릿만 (GDD 14절, 사용자 2026-12-22 "컴은 그거 하지마. 폰만 해.")
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { enterFullscreenOnStart, toggleFullscreen } from '../src/ui/fullscreen';
import { isTouchDevice } from '../src/ui/bha/orientation';

/** 기기 흉내: 주 입력(coarse) · 달려 있는 입력(anyCoarse) · 방향 */
function device(o: { coarse: boolean; anyCoarse?: boolean; portrait?: boolean }) {
  const requestFullscreen = vi.fn(async () => {});
  const lock = vi.fn(async () => {});
  vi.stubGlobal('document', { fullscreenEnabled: true, fullscreenElement: null, documentElement: { requestFullscreen } });
  vi.stubGlobal('screen', { orientation: { type: o.portrait ? 'portrait-primary' : 'landscape-primary', lock } });
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q === '(pointer: coarse)' ? o.coarse : q === '(any-pointer: coarse)' ? !!o.anyCoarse : q === '(orientation: portrait)' ? !!o.portrait : false,
  }));
  return { requestFullscreen, lock };
}
afterEach(() => vi.unstubAllGlobals());

describe('시작할 때 저절로 전체 화면 = 폰·태블릿만', () => {
  it.each([
    ['PC', { coarse: false }],
    ['세로로 좁힌 PC 창', { coarse: false, portrait: true }],
    ['터치 화면이 달린 노트북', { coarse: false, anyCoarse: true }],
  ])('%s: 전체 화면도 가로 고정도 안 부른다', async (_n, o) => {
    const { requestFullscreen, lock } = device(o);
    expect(isTouchDevice()).toBe(false);
    enterFullscreenOnStart(null);
    await new Promise((r) => setTimeout(r, 0));
    expect(requestFullscreen).not.toHaveBeenCalled();
    expect(lock).not.toHaveBeenCalled();
  });
  it.each([
    ['세로 폰', { coarse: true, portrait: true }],
    ['가로 폰·태블릿', { coarse: true }],
  ])('%s: 지금처럼 전체 화면 + 가로 고정', async (_n, o) => {
    const { requestFullscreen, lock } = device(o);
    enterFullscreenOnStart(null);
    await vi.waitFor(() => expect(lock).toHaveBeenCalled());
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
  });
  it('PC 도 [전체 화면] 버튼은 켜진다', async () => {
    const { requestFullscreen } = device({ coarse: false });
    expect(await toggleFullscreen()).toBe(true);
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
  });
  it('requestFullscreen 을 부르는 파일은 두 곳뿐 (새 경로가 생기면 여기서 걸린다)', () => {
    const hits = (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && /requestFullscreen\s*(\?\.)?\(/.test(readFileSync(`src/${f}`, 'utf8')));
    expect(hits.map((f) => f.replace(/\\/g, '/')).sort()).toEqual(['ui/bha/orientation.ts', 'ui/fullscreen.ts']);
  });
});
