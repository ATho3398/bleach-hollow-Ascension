// C.590 흙 = 느리지만 안 지는 (GDD 8-7 v6.284, 사용자 2026-12-01 "클리어률을 다른거보다 좀 더 크게 올려도 된단 뜻 … 다른 캐들 전투가 평균 1분이면, 한 1분 10초정도여야지,
// 막 2분, 3분걸려서 깨고 그러면 안돼" · v6.285 "좀 못깨도 더 빨리깨는 다른속성할 지, 좀 오래걸려도 클리어는 더 잘되는 흙을 할 지 선택이 되게" — provisional):
// 처치 시간 = 같은 타입 물·불·뇌 대비 +0~15%(평균·p90), 승률은 위, 시간당 클리어(진 판 포함) ±10%.
// ① 비교 함수(scripts/lib/elementTimes — 평균 비·p90 비·같은 판 쌍 비·가드) ② 측정이 판별 처치 초를 남김 ③ 재조정 수치(늘 붙는 공격 몫 ↓, 다 키운 값·해방 원칙 유지)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { evoNumsOf } from '../src/data/evolution/uniques';
import { evoUniqueLines } from '../src/ui/evolutionPanel';
import { EARTH_CLEAR_RATE_BAND, EARTH_TIME_BAND, clearsPerMinute, compareTimes, percentile, timeBandIssues, timeCmpLine } from '../scripts/lib/elementTimes';
import { evoBalTargets, measureEvoBal } from '../scripts/lib/evoUniqueBalance';

describe('원소별 처치 시간 비교 (scripts/lib/elementTimes)', () => {
  it('p90 = 가장 가까운 순위 · 빈 목록 NaN', () => {
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.9)).toBe(9);
    expect(percentile([5], 0.9)).toBe(5);
    expect(percentile([], 0.9)).toBeNaN();
  });
  it('평균 비·p90 비는 이긴 판만, 같은 판 쌍은 둘 다 이긴 판만, 승률 차는 판 수 기준', () => {
    const earth = [[10, 20, 30, null]] as const;
    const other = [[10, 10, null, null]] as const;
    const c = compareTimes(earth, other);
    expect(c.winDiff).toBeCloseTo(0.75 - 0.5, 9);
    expect(c.meanRatio).toBeCloseTo(20 / 10, 9); // 흙만 이긴 30초 판이 평균을 끌어올린다 ('이긴 판만 평균' 왜곡)
    expect(c.pairs).toBe(2);
    expect(c.pairedRatio).toBeCloseTo(30 / 20, 9); // 같은 판 쌍 = 0·1번 판만
    expect(timeCmpLine(c)).toContain('같은 판 쌍 +50.0%(2쌍)');
  });
  it('몸 여러 칸끼리 = 칸 × 칸 쌍', () => {
    const c = compareTimes([[10], [12]], [[10], [8], [null]]);
    expect(c.pairs).toBe(4);
    expect(c.pairedRatio).toBeCloseTo((10 + 10 + 12 + 12) / (10 + 8 + 10 + 8), 9);
  });
  it('시간당 클리어 = 이긴 판 ÷ 진 판 포함 걸린 시간 (분당) · 비교 비', () => {
    expect(clearsPerMinute([[30, null]], [[30, 30]])).toBeCloseTo(1, 9); // 1승 / 60초
    const c = compareTimes([[40, 40]], [[30, null]], { target: [[40, 40]], others: [[30, 50]] });
    expect(c.clearRateRatio).toBeCloseTo((2 * 60 / 80) / (1 * 60 / 80), 9); // 흙이 느려도 다 이기면 시간당 클리어는 2배
    expect(timeCmpLine(c)).toContain('시간당 클리어 +100.0%');
    expect(EARTH_CLEAR_RATE_BAND).toEqual({ min: 0.9, max: 1.1 });
    const mk = (cr: number) => ({ meanRatio: 1.05, p90Ratio: 1.05, winDiff: 0.05, pairedRatio: 1, pairs: 1, clearRateRatio: cr });
    expect(timeBandIssues('x', mk(1.05)).failures).toEqual([]);
    expect(timeBandIssues('x', mk(1.12)).failures[0]).toContain('시간당 클리어');
    expect(timeBandIssues('x', mk(0.88)).failures[0]).toContain('시간당 클리어');
  });
  it('가드: +15% 넘으면 실패(평균·p90) · +0% 아래면 경고 · 흙 승률이 2%p 넘게 낮으면 실패', () => {
    expect(EARTH_TIME_BAND).toEqual({ min: 1, max: 1.15 });
    const mk = (meanRatio: number, p90Ratio: number, winDiff = 0.05) => ({ meanRatio, p90Ratio, winDiff, pairedRatio: 1, pairs: 1 });
    expect(timeBandIssues('x', mk(1.08, 1.1))).toEqual({ failures: [], warnings: [] });
    expect(timeBandIssues('x', mk(1.16, 1.1)).failures).toHaveLength(1);
    expect(timeBandIssues('x', mk(1.1, 1.2)).failures[0]).toContain('p90');
    expect(timeBandIssues('x', mk(0.98, 1.02))).toMatchObject({ failures: [], warnings: [expect.stringContaining('빨리 잡음')] });
    expect(timeBandIssues('x', mk(1.05, 1.05, -0.01)).failures).toEqual([]);
    expect(timeBandIssues('x', mk(1.05, 1.05, -0.05)).failures[0]).toContain('클리어율');
  });
});

describe('측정이 판별 처치 초를 남긴다 (같은 판 쌍·p90 용)', () => {
  it('흙 진화체 한 칸: 판 수만큼, 진 판은 null, 해방 전 → 해방 몸 순서', () => {
    const t = evoBalTargets().find((x) => x.formId === 't4:earth:mixed' && x.factionId === 'hollow')!;
    const r = measureEvoBal(t, { n: 1, e: 1, b: 1 });
    for (const k of ['n', 'e', 'b'] as const) {
      const side = r.on[k];
      expect(side.times, k).toHaveLength(side.games);
      expect(side.durations, k).toHaveLength(side.games);
      side.times!.forEach((x, i) => { if (x !== null) expect(side.durations![i]).toBe(x); });
      expect(side.times!.filter((x) => x !== null).length / side.games, k).toBeCloseTo(side.win, 9);
      expect(r.pre.on[k].times!.length + r.rel.on[k].times!.length).toBe(side.games);
    }
  });
});

describe('재조정 수치 (C.590, 전부 provisional)', () => {
  const full = (id: string, fac: string, k: string, g: string, rel = false) => {
    const n = evoNumsOf(id, fac);
    const r = (rel ? n.release ?? {} : {}) as Record<string, number>;
    return (r[k] ?? n[k]!) * (1 + (r[g] ?? n[g]!));
  };
  it('늘 붙는 공격 몫은 무투자 값만 내리고 다 키운 값은 거의 그대로 (모양 곡선 유지)', () => {
    expect(evoNumsOf('t4:earth:physical', 'shinigami')).toMatchObject({ perShield: 0.08, perShieldGrow: 0.275, perSpawn: 0.035, cap: 0.3 });
    expect(full('t4:earth:physical', 'shinigami', 'perShield', 'perShieldGrow')).toBeCloseTo(0.102, 6); // C.526 다 키운 값 0.105 근처
    expect(evoNumsOf('t4:earth:physical', 'hollow')).toMatchObject({ basicBonus: 0.12, bonusGrow: 7 });
    expect(full('t4:earth:physical', 'hollow', 'basicBonus', 'bonusGrow')).toBeCloseTo(0.96, 6);
  });
  it('혼합·특수 · 되갚기 · 지각 파열 배율(물리 반석 ×0.1·에스카라바호 ×0.3 · 혼합 ×0.3 · 특수 ×2) · 경직 0.2초', () => {
    expect(evoNumsOf('t4:earth:mixed', 'shinigami')).toMatchObject({ perChain: 0.007, cap: 0.045, extra: 0.2, quakeMult: 0.3, release: { extra: 0.45 } }); // C.615 방어막 3% → 2.5%·상한 30% → 15% (보스 시간당 클리어)
    expect(evoNumsOf('t4:earth:mixed', 'hollow')).toMatchObject({ perChain: 0.006, shieldSeconds: 3, reflect: 0.81, quakeMult: 0.3, release: { reflect: 3 } }); // C.615 4.5%·5초·45% → 2.5%·3초·81% (다 키운 반사 4.95 그대로)
    expect(evoNumsOf('t4:earth:special', 'hollow')).toMatchObject({ endMult: 2.4, quakeMult: 2, release: { endMult: 9 } }); // C.643 마스터AU 너프 ③ 무랄라 남은 방어막 ×4.5 → ×2.4 (특성 1개로도 강적 ×0.80 — 흙 목표 1.00~1.15배)
    expect(evoNumsOf('t4:earth:special', 'shinigami').quakeMult).toBe(2);
    expect(evoNumsOf('t4:earth:physical', 'shinigami').quakeMult).toBe(0.1);
    expect(evoNumsOf('t4:earth:physical', 'hollow')).toMatchObject({ quakeMult: 0.3, shield: 0.04 }); // C.961 (옛 기대 0.2)
    for (const id of ['t4:earth:physical', 't4:earth:mixed', 't4:earth:special']) for (const fac of ['hollow', 'shinigami']) expect(evoNumsOf(id, fac).quakeStun).toBe(0.2);
    expect(BALANCE.provisional.abilities.element.earth).toMatchObject({ thornsReturn: 1.9, thornsThreshold: 0.035 }); // C.603 흙 시간당 클리어(줄 세우기 뒤) — 옛 1.2 · 0.08
    expect(BALANCE.provisional.physBlocks.damageByElement.earth).toBe(0.95); // C.982 0.97 → 0.95 되돌림 · C.908 0.85 → 0.95 (뇌·물·불 물리 몸 상향 뒤 흙 처치 시간 p90 +15% 가드) — 옛: 흙 물리 몸 피해는 그대로 (낮추면 물공 '흙 버티기' 강적 패배율 최저가 깨짐)
  });
  it('토르투가 해방: 다 키운 해방 = 다 키운 평소 ×2 (C.527 원칙)', () => {
    const base = full('t4:earth:mixed', 'hollow', 'reflect', 'reflectGrow');
    expect(full('t4:earth:mixed', 'hollow', 'reflect', 'reflectGrow', true) / base).toBeCloseTo(2, 6);
  });
  it('문구 = 진화체마다 지각 파열 배율', () => {
    expect(evoUniqueLines('t4:earth:mixed', 'shinigami', '만해')[0]!.text).toContain('그 방어막 양 ×0.3 만큼 흙 피해'); // C.753 (옛 기대 '그 방어막 ×n 흙 피해 + 적 경직')
    expect(evoUniqueLines('t4:earth:special', 'hollow', '레스렉시온')[0]!.text).toContain('그 방어막 양 ×2 만큼 흙 피해');
    expect(evoUniqueLines('t4:earth:physical', 'shinigami', '만해')[0]!.text).toContain('그 방어막 양 ×0.1 만큼 흙 피해 · 적 경직 0.2초');
  });
});
