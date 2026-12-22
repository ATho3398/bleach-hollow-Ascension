// C.932 (사용자 2026-12-22): 뽑기 가라퐁 연출 — 어떤 길로 끝나도 결과 창은 정확히 한 번 · 대기 음식 = 정수 + 남은 확률 굴림
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { idleYield } from '../src/engine/idle';
import { claimIdle, newSaveData, type SaveData } from '../src/game';
import { frameAt, sheetDurationMs, type PixelFxSheet } from '../src/ui/bha/pixelFx';
import { GACHA_FX_GRACE_MS, GACHA_FX_LOAD_MS, gachaFxScale, runGachaFx } from '../src/ui/gachaFx';

const IX = BALANCE.provisional.idle;
const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

/** 손으로 움직이는 연출: 그림 도착·끝·누름·시간을 시험이 정한다 */
function rig(o: { reduced?: boolean; playThrows?: boolean } = {}) {
  const st = { done: 0, covers: 0, uncovers: 0, plays: 0, stops: 0, skip: () => {}, end: () => {}, timers: [] as { ms: number; fn: () => void; off: boolean }[] };
  let give: (v: string | null) => void = () => {};
  let fail: (e: Error) => void = () => {};
  const loaded = new Promise<string | null>((res, rej) => { give = res; fail = rej; });
  runGachaFx<string>({
    reduced: () => !!o.reduced,
    cover: (skip) => { st.covers++; st.skip = skip; return () => { st.uncovers++; }; },
    load: () => loaded,
    play: (_s, end) => { if (o.playThrows) throw new Error('x'); st.plays++; st.end = end; return { ms: 4554, stop: () => { st.stops++; } }; },
    after: (ms, fn) => { const t = { ms, fn, off: false }; st.timers.push(t); return () => { t.off = true; }; },
  }, () => { st.done++; });
  /** 아직 살아 있는 타이머를 다 울린다 */
  const ring = () => { for (const t of st.timers) if (!t.off) t.fn(); };
  return { st, give, fail, ring };
}

describe('뽑기 연출 흐름 — 결과는 정확히 한 번', () => {
  it('끝까지 봄: 재생이 끝나야 결과, 덮개·그림을 치운다', async () => {
    const r = rig();
    expect([r.st.covers, r.st.done]).toEqual([1, 0]); // 그림을 기다리는 동안에도 입력은 막혀 있다
    r.give('s'); await flush();
    expect([r.st.plays, r.st.done]).toEqual([1, 0]);
    r.st.end(); r.st.end(); r.st.skip(); r.ring();
    expect([r.st.done, r.st.stops, r.st.uncovers]).toEqual([1, 1, 1]);
  });
  it('연타·뒤로·화면 사라짐(모두 skip): 즉시 결과 한 번', async () => {
    const r = rig();
    r.give('s'); await flush();
    for (let i = 0; i < 5; i++) r.st.skip();
    r.st.end(); r.ring();
    expect([r.st.done, r.st.stops, r.st.uncovers]).toEqual([1, 1, 1]);
  });
  it('그림을 받기 전에 건너뛰면 나중에 도착해도 재생하지 않는다', async () => {
    const r = rig();
    r.st.skip();
    expect(r.st.done).toBe(1);
    r.give('s'); await flush();
    expect([r.st.plays, r.st.done]).toEqual([0, 1]);
  });
  it('그림 없음 · 받기 오류 · 재생 오류 = 연출 없이 결과', async () => {
    const a = rig(); a.give(null); await flush();
    const b = rig(); b.fail(new Error('net')); await flush();
    const c = rig({ playThrows: true }); c.give('s'); await flush();
    for (const r of [a, b, c]) { r.ring(); expect([r.st.done, r.st.uncovers]).toEqual([1, 1]); }
  });
  it('그림이 늦거나 끝 알림이 안 와도 시간이 되면 결과', async () => {
    const a = rig();
    expect(a.st.timers.map((t) => t.ms)).toEqual([GACHA_FX_LOAD_MS]);
    a.ring(); expect(a.st.done).toBe(1);
    const b = rig(); b.give('s'); await flush();
    expect(b.st.timers.map((t) => [t.ms, t.off])).toEqual([[GACHA_FX_LOAD_MS, true], [4554 + GACHA_FX_GRACE_MS, false]]);
    b.ring(); expect(b.st.done).toBe(1);
  });
  it('움직임 줄이기 = 덮개도 없이 바로 결과', () => {
    const r = rig({ reduced: true });
    expect([r.st.done, r.st.covers]).toEqual([1, 0]);
  });
});

describe('뽑기 연출 그림', () => {
  const sheet = (n: string): PixelFxSheet => JSON.parse(readFileSync(`public/fx/${n}.json`, 'utf8'));
  const stall = sheet('gacha-stall');
  const garapon = sheet('gacha-garapon');
  it('시트 2장이 있고 가라퐁이 가판대 안에 기준점을 맞춰 다 들어간다', () => {
    for (const s of [stall, garapon]) expect(existsSync(`public/fx/${s.image}`)).toBe(true);
    expect([garapon.frames, sheetDurationMs(garapon), stall.frames]).toEqual([138, 4554, 1]);
    const [x, y] = [stall.pivot[0] - garapon.pivot[0], stall.pivot[1] - garapon.pivot[1]];
    expect([x >= 0, y >= 0, x + garapon.frame[0] <= stall.frame[0], y + garapon.frame[1] <= stall.frame[1]]).toEqual([true, true, true, true]);
    expect(frameAt(garapon.durations, 4553, false)).toBe(137);
  });
  it('배율 = 정수 최대 2, 안 들어가면 1', () => {
    expect([[452, 328], [384, 288], [383, 400], [500, 287], [100, 100], [2000, 2000]].map(([w, h]) => gachaFxScale(w!, h!, stall.frame))).toEqual([2, 2, 1, 1, 1, 2]);
  });
  it('뽑기·저장을 끝낸 다음 연출, 결과 창은 연출 뒤 · 재생 중엔 다시 뽑지 않는다', () => {
    const v = readFileSync('src/ui/gachaView.ts', 'utf8');
    const run = v.slice(v.indexOf('const runDraw ='), v.indexOf('const showResult ='));
    const order = ['if (drawing) return;', 'drawGacha(', 'hd.persist();', 'drawing = true;', 'playGachaFx(', 'drawing = false;', 'showResult('].map((s) => run.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('대기 음식: 정수 + 남은 확률', () => {
  const T = 1_000_000;
  const saved = (hours: number, bond = 0): SaveData => {
    const s = newSaveData('hollow', T);
    s.nest.hunger = 0; s.nest.weakened = false; s.nest.bond = bond;
    s.idlePending = { from: T, hours, activeHours: hours };
    return s;
  };
  it('확정 + 확률 = 기준량 × 시간 × 효율', () => {
    for (const h of [1, 3, 8, 13, 23, 24]) for (const r of [IX.rateMin, 0.8, IX.rateMax]) {
      const y = idleYield(h, r);
      expect(y.food + y.foodChance).toBeCloseTo(IX.fullHour.food * h * r, 6);
    }
    expect(idleYield(IX.maxHours, IX.rateMax)).toMatchObject({ food: 3, foodChance: 0 });
  });
  it('받을 때 굴린다: 성공 = +1, 실패 = 정수만', () => {
    expect(claimIdle(saved(2), T, () => 0)!.food).toBe(1);
    expect(claimIdle(saved(2), T, () => 0.999)!.food).toBe(0);
  });
  it('24시간·교감 최대 = 운이 좋아도 3개', () => {
    for (const v of [0, 0.5, 0.999]) expect(claimIdle(saved(24, BALANCE.provisional.nest.bond.max), T, () => v)!.food).toBe(3);
  });
  it('자주 받아도 평균이 같다 (1시간씩 = 시간당 기준량 × 효율)', () => {
    let seed = 7;
    const rand = (): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const n = 4000;
    let got = 0;
    for (let i = 0; i < n; i++) got += claimIdle(saved(1), T, rand)!.food;
    expect(Math.abs(got / n - IX.fullHour.food * IX.rateMin)).toBeLessThan(0.015);
  });
});
