// 전투 시작 끊김 (코드 점검 '성능'): 화면을 여는 순간 한꺼번에 하던 일을 줄인다
import './helpers/rigMotions';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HUMANOID, MOTIONS } from '../src/data/art/rig/pose';
import { bindRigAnim } from '../src/ui/bha/rigAnim';
import { PREFETCH_BATCH, prefetchPixelFx } from '../src/ui/bha/pixelFx';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('전투 시작 끊김', () => {
  it('부위 그림이 모두 캐시에 있어도 몸은 한 번만 그린다 (전엔 부위 수만큼)', () => {
    const loads: (() => void)[] = [];
    let draws = 0;
    const g = new Proxy({} as Record<string, unknown>, { get: (t, k) => (k in t ? t[k as string] : k === 'clearRect' ? () => void draws++ : () => {}) });
    const canvas = { isConnected: false, dataset: {}, className: '', getContext: () => g, setAttribute: () => {}, removeAttribute: () => {}, getAttribute: () => null };
    vi.stubGlobal('Image', class { complete = true; naturalWidth = 8; addEventListener(_: string, f: () => void) { loads.push(f); } });
    vi.stubGlobal('document', { createElement: () => canvas });
    const img = { className: '', dataset: {}, isConnected: true, parentNode: {}, getAttribute: () => null, replaceWith: () => void (canvas.isConnected = true) };
    bindRigAnim(img as unknown as HTMLImageElement, HUMANOID, MOTIONS, Object.keys(HUMANOID.looks)[0]!, 'x/');
    for (const f of loads) f();
    expect(loads.length).toBeGreaterThan(3);
    expect(draws).toBe(1);
  });

  it('이펙트 시트는 화면이 뜬 뒤 조금씩 나눠 받는다 (빠짐·중복 없음)', async () => {
    vi.useFakeTimers();
    const got: string[] = [];
    vi.stubGlobal('fetch', (u: string) => { got.push(u); return Promise.resolve({ ok: false }); });
    const names = Array.from({ length: PREFETCH_BATCH * 2 + 1 }, (_, i) => `t-${i}`);
    prefetchPixelFx([...names, names[0]!]);
    expect(got).toHaveLength(0);
    await vi.advanceTimersToNextTimerAsync();
    expect(got).toHaveLength(PREFETCH_BATCH);
    await vi.runAllTimersAsync();
    expect(got).toHaveLength(names.length);
  });
});
