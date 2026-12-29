// 원소별 처치 시간 비교 (C.590, GDD 8-7 v6.284 흙 속성 목표 — 사용자 2026-12-01 "다른 캐들 전투가 평균 1분이면, 한 1분 10초정도여야지, 막 2분, 3분걸려서 깨고 그러면 안돼"):
// 같은 단계 진화체는 같은 적·같은 시드 순서로 싸우므로(판마다 처치 초, 진 판 = null) 판 순서가 같다 → 평균 비 · 상위 10% 긴 판(p90) 비 · 같은 판 쌍(둘 다 이긴 판) 비를 낸다.
// '이긴 판만 평균'은 승률이 높은 쪽(남이 지는 긴 판까지 이김)을 느려 보이게 하므로 같은 판 쌍 비를 같이 본다.

import { guardBand } from './guardExceptions';

/** 판별 처치 초 (null = 진 판) */
export type GameTimes = readonly (number | null)[];

/** 처치 시간 범위 (흙 = 같은 타입 다른 원소 평균 대비 +0% ~ +15%, 평균·p90 모두) */
export const EARTH_TIME_BAND = { min: 1.0, max: 1.15 } as const;
/** 시간당 클리어 범위 (GDD 8-7 v6.285 사용자 "좀 못깨도 더 빨리깨는 다른속성할 지, 좀 오래걸려도 클리어는 더 잘되는 흙을 할 지 선택이 되게" — 흙 ÷ 다른 원소 ±10%) */
export const EARTH_CLEAR_RATE_BAND = { min: 0.9, max: 1.1 } as const;
/** 3단계만 ±11% (C.705 — 체인3 적 행동 지연 삭제(사용자 2026-12-08 "없애") 뒤 흙 되갚기 하나로 강적·일반이 같이 움직여 ±10% 안에 둘 다 못 넣음, 마스터AV 결정 (A) provisional) */
export const EARTH_CLEAR_RATE_BAND_TIER3 = { min: 0.89, max: 1.11 } as const;
/** 시간당 클리어 목표 미달로 남긴 칸 — 없음 (C.615, GDD 8-7 v6.329 '진화체 밸런스 = AI 재량'): 옛 C.603 3칸(4단계 혼합·특수 보스 +20~34%·+12~18%, 3단계 일반 −10.2%)은
 *  흙 혼합·특수 방어막을 줄이고(토르투가 체인당 4.5% → 2.5%·3초·반사 45% → 81% · 태산압정 체인당 3% → 2.5%·상한 30% → 15% · 무랄라 3/6/10% → 2/4/7%) 되갚기 문턱 3.5% → 1.5% 로 범위 안. 다시 생기면 여기에 사유를 적는다 */
export const EARTH_CLEAR_RATE_KNOWN: Readonly<Record<string, string>> = {
  '4단계 physical 강적': 'C.645 측정 누적 제거(해방 ×1.1 이 측정 판마다 쌓이던 버그): 4단계 기준 몸 ★4 보스를 물·불·뇌 몸은 거의 못 이겨(승률 0~수%) 흙만 이기는 비라 시간당 클리어 비가 폭주 — 후반 보스 보정 보류, 기준만 갱신 — 물리 강적 +8.8 → +19.9%',
  '4단계 physical 보스': 'C.645 측정 누적 제거(해방 ×1.1 이 측정 판마다 쌓이던 버그): 4단계 기준 몸 ★4 보스를 물·불·뇌 몸은 거의 못 이겨(승률 0~수%) 흙만 이기는 비라 시간당 클리어 비가 폭주 — 후반 보스 보정 보류, 기준만 갱신 — 물리 보스 +7.5 → +14856.6%(같은 판 쌍 2쌍)',
  '4단계 mixed 보스': 'C.645 측정 누적 제거(해방 ×1.1 이 측정 판마다 쌓이던 버그): 4단계 기준 몸 ★4 보스를 물·불·뇌 몸은 거의 못 이겨(승률 0~수%) 흙만 이기는 비라 시간당 클리어 비가 폭주 — 후반 보스 보정 보류, 기준만 갱신 — 혼합 보스 +4.2 → +2336.0%(같은 판 쌍 12쌍)',
  '4단계 special 보스': 'C.645 측정 누적 제거(해방 ×1.1 이 측정 판마다 쌓이던 버그): 4단계 기준 몸 ★4 보스를 물·불·뇌 몸은 거의 못 이겨(승률 0~수%) 흙만 이기는 비라 시간당 클리어 비가 폭주 — 후반 보스 보정 보류, 기준만 갱신 — 특수 보스 −1.3 → +201.6%',
};

/** 시간당 클리어 = 이긴 판 수 ÷ 걸린 시간 합(진 판 포함) — 분당 */
export function clearsPerMinute(times: readonly GameTimes[], durations: readonly (readonly number[])[]): number {
  const wins = times.reduce((a, t) => a + won(t).length, 0);
  const secs = durations.reduce((a, d) => a + d.reduce((x, y) => x + y, 0), 0);
  return secs > 0 ? (wins * 60) / secs : NaN;
}

const won = (xs: GameTimes): number[] => xs.filter((x): x is number => x !== null);
const mean = (xs: readonly number[]): number => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : NaN);

/** p 분위 (가장 가까운 순위, 0~1) — 이긴 판만 */
export function percentile(xs: readonly number[], p: number): number {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1))]!;
}

export interface TimeCmp {
  /** 이긴 판 비율 차 (대상 − 비교, 0~1) */
  winDiff: number;
  /** 이긴 판 평균 처치 초 비 (대상 ÷ 비교) */
  meanRatio: number;
  /** 상위 10% 긴 판 (p90) 비 */
  p90Ratio: number;
  /** 같은 판 쌍(둘 다 이긴 판) 처치 초 합 비 · 쌍 수 */
  pairedRatio: number;
  pairs: number;
  /** 시간당 클리어 비 (대상 ÷ 비교, 진 판 시간 포함 — durations 가 있을 때) */
  clearRateRatio?: number;
}

/** 대상 몸들(예: 흙 2칸) vs 비교 몸들(물·불·뇌 칸) — 몸마다 같은 판 순서여야 한다. durations(진 판 포함 판마다 초)를 주면 시간당 클리어 비도 */
export function compareTimes(target: readonly GameTimes[], others: readonly GameTimes[], durations?: { target: readonly (readonly number[])[]; others: readonly (readonly number[])[] }): TimeCmp {
  const tw = target.flatMap(won);
  const ow = others.flatMap(won);
  const winRate = (list: readonly GameTimes[]) => {
    const g = list.reduce((a, x) => a + x.length, 0);
    return g ? list.reduce((a, x) => a + won(x).length, 0) / g : 0;
  };
  let st = 0, so = 0, pairs = 0;
  for (const t of target) for (const o of others) {
    const n = Math.min(t.length, o.length);
    for (let i = 0; i < n; i++) {
      const a = t[i], b = o[i];
      if (a === null || a === undefined || b === null || b === undefined) continue;
      st += a; so += b; pairs++;
    }
  }
  return {
    winDiff: winRate(target) - winRate(others),
    meanRatio: mean(tw) / mean(ow),
    p90Ratio: percentile(tw, 0.9) / percentile(ow, 0.9),
    pairedRatio: so > 0 ? st / so : NaN,
    pairs,
    ...(durations ? { clearRateRatio: clearsPerMinute(target, durations.target) / clearsPerMinute(others, durations.others) } : {}),
  };
}

/** 범위 밖이면 그 이유 (평균·p90 — 같은 판 쌍은 참고). failures = +15% 초과(사용자 핵심 걱정: 2~3분 판) · 흙 승률이 낮음, warnings = +0% 미만(흙이 더 빨리 잡음 — 목표 밖이지만 거의 같으면 경고) */
export function timeBandIssues(label: string, c: TimeCmp, band = EARTH_TIME_BAND): { failures: string[]; warnings: string[] } {
  const failures: string[] = [];
  const warnings: string[] = [];
  const pct = (x: number) => `${((x - 1) * 100).toFixed(1)}%`;
  for (const [name, r] of [['평균', c.meanRatio], ['p90', c.p90Ratio]] as const) {
    if (!Number.isFinite(r)) continue;
    if (r > band.max) failures.push(`${label}: 흙 처치 시간 ${name} ${pct(r)} > +${((band.max - 1) * 100).toFixed(0)}% (같은 타입 물·불·뇌 대비, GDD 8-7 v6.284)`);
    if (r < band.min) warnings.push(`${label}: 흙 처치 시간 ${name} ${pct(r)} < +0% — 다른 원소보다 빨리 잡음 (GDD 8-7 v6.284 '느리지만 안 지는')`);
  }
  const cr = c.clearRateRatio;
  const base = label.includes('3단계') ? EARTH_CLEAR_RATE_BAND_TIER3 : EARTH_CLEAR_RATE_BAND;
  const [cbMin, cbMax] = guardBand(label, base.min, base.max); // 칸 하나만의 예외 (C.989)
  if (cr !== undefined && Number.isFinite(cr) && (cr < cbMin || cr > cbMax)) {
    const line = `${label}: 흙 시간당 클리어 ${cr >= 1 ? '+' : ''}${((cr - 1) * 100).toFixed(1)}% — ${cbMin === base.min && cbMax === base.max ? `±${Math.round((base.max - 1) * 100)}%` : `${Math.round((cbMin - 1) * 100)}~+${Math.round((cbMax - 1) * 100)}%`} 밖 (GDD 8-7 v6.285 '어느 쪽도 압도하지 않게')`;
    const known = Object.entries(EARTH_CLEAR_RATE_KNOWN).find(([k]) => label.includes(k));
    if (known) warnings.push(`${line} — 목표 미달(C.603): ${known[1]}`);
    else failures.push(line);
  }
  if (c.winDiff < -0.02) failures.push(`${label}: 흙 승률 ${(c.winDiff * 100).toFixed(1)}%p < −2%p — 클리어율은 다른 원소보다 위여야 (GDD 8-7 v6.284)`);
  return { failures, warnings };
}

/** 표 한 줄 */
export function timeCmpLine(c: TimeCmp): string {
  const pct = (x: number) => (Number.isFinite(x) ? `${x >= 1 ? '+' : ''}${((x - 1) * 100).toFixed(1)}%` : '—');
  return `승률 ${c.winDiff >= 0 ? '+' : ''}${(c.winDiff * 100).toFixed(1)}%p · 평균 ${pct(c.meanRatio)} · p90 ${pct(c.p90Ratio)} · 같은 판 쌍 ${pct(c.pairedRatio)}(${c.pairs}쌍)${c.clearRateRatio !== undefined ? ` · 시간당 클리어 ${pct(c.clearRateRatio)}` : ''}`;
}
