// C.905 로그인·서버 판 확인 = 로딩 한 항목 · 대기 상한 = 로딩 상한(provisional 8초) · 세이브 그림과 병렬 (GDD 16-4 v6.618)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOOT_PRELOAD_MAX_MS, runBootLoad, type BootLoadDeps } from '../src/ui/bootArt';
import { CLOUD_BOOT_WAIT_MS } from '../src/cloudSave';
import { uiSource } from './helpers/uiSource';

const src = (p: string) => readFileSync(p, 'utf8');

/** 가짜 시계: 그림 한 장 = step ms, wait 는 시계를 미는 타이머 */
function clockDeps(step: number) {
  let t = 0;
  const timers: { at: number; fn: () => void }[] = [];
  const decoded: string[] = [];
  const later = (ms: number) => new Promise<void>((r) => timers.push({ at: t + ms, fn: r }));
  const d: BootLoadDeps = {
    decode: async (urls, onEach) => { await Promise.all(urls.map(async (u) => { await later(step); decoded.push(u); onEach(); })); },
    idle: () => undefined,
    boxes: () => undefined,
    boxesSettled: () => Promise.resolve(),
    fonts: () => Promise.resolve(),
    now: () => t,
    wait: (ms) => later(ms),
  };
  const run = async () => {
    for (let i = 0; i < 1000 && timers.length; i++) {
      await new Promise((r) => setTimeout(r, 0));
      timers.sort((a, b) => a.at - b.at);
      const x = timers.shift()!;
      t = Math.max(t, x.at);
      x.fn();
    }
  };
  return { d, decoded, later, run, now: () => t };
}

describe('C.905 켤 때 로그인 확인 대기', () => {
  it('대기 상한 = 로딩 상한 한 곳(provisional 8초)', () => {
    expect(CLOUD_BOOT_WAIT_MS).toBe(8000);
    expect(BOOT_PRELOAD_MAX_MS).toBe(CLOUD_BOOT_WAIT_MS);
    expect(src('src/cloudSave.ts')).toMatch(/CLOUD_BOOT_WAIT_MS = 8000/);
    expect(uiSource('app')).toMatch(/cloudPending: !!cloud\?\.booting\(\)/);
  });

  it('확인이 남았으면 이 기기 세이브 그림을 확인 전에 같이 받는다 — 로딩 = max(확인, 그림), 합이 아님', async () => {
    const c = clockDeps(1000);
    const cloud = c.later(3000).then(() => 'ready' as const);
    let calls = 0;
    const p = runBootLoad({ cloud, cloudPending: true, plan: { must: ['/a'], later: [] }, saveArt: () => { calls++; return { must: ['/s'], boxes: [] }; }, onProgress: () => undefined, deps: c.d });
    void c.run();
    const res = await p;
    expect(res.cloud).toBe('ready');
    expect(calls).toBe(2); // 확인 전(이 기기 판) · 확인 뒤(서버 판)
    expect(c.decoded).toEqual(['/a', '/s']); // 같은 주소는 두 번 받지 않음
    expect(res.ms).toBe(3000); // 옛 방식(확인 뒤에 그림)이면 4000
    expect(res.done).toBe(res.total);
    expect(res.total).toBe(1 + 2 + 1 + 1); // a + 글꼴·확인 + s + 상자
  });

  it('확인 뒤 서버 판이 바꾼 그림만 더 받는다(로딩 안이면 그 판으로 켠다)', async () => {
    const c = clockDeps(500);
    let server = false;
    const cloud = c.later(2000).then(() => { server = true; return 'ready' as const; });
    const p = runBootLoad({ cloud, cloudPending: true, plan: { must: [], later: [] }, saveArt: () => ({ must: server ? ['/room-server'] : ['/room-local'], boxes: [] }), onProgress: () => undefined, deps: c.d });
    void c.run();
    const res = await p;
    expect(c.decoded).toEqual(['/room-local', '/room-server']);
    expect(res.timedOut).toBe(false);
    expect(res.done).toBe(res.total);
  });

  it('확인이 로딩 상한을 넘으면 그대로 끝(시간 초과 → 이 기기 판, v6.579 규칙)', async () => {
    const c = clockDeps(100);
    const cloud = c.later(CLOUD_BOOT_WAIT_MS).then(() => 'timeout' as const); // cloud.ready 의 타이머와 같은 값
    const p = runBootLoad({ cloud, cloudPending: true, plan: { must: ['/a'], later: [] }, saveArt: () => null, onProgress: () => undefined, deps: c.d });
    void c.run();
    const res = await p;
    expect(res.cloud).toBe('timeout');
    expect(res.ms).toBe(BOOT_PRELOAD_MAX_MS);
  });

  it('로그인 기억이 없으면(확인 없음) 예전처럼 세이브 그림은 한 번', async () => {
    const c = clockDeps(10);
    let calls = 0;
    const p = runBootLoad({ cloud: Promise.resolve('none'), plan: { must: [], later: [] }, saveArt: () => { calls++; return { must: ['/s'], boxes: [] }; }, onProgress: () => undefined, deps: c.d });
    void c.run();
    await p;
    expect(calls).toBe(1);
  });
});
