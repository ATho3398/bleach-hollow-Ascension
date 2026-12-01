// 원소별 처치 시간 비교 (C.590, GDD 8-7 v6.284 흙 속성 목표 — 사용자 2026-12-01 "다른 캐들 전투가 평균 1분이면, 한 1분 10초정도여야지, 막 2분, 3분걸려서 깨고 그러면 안돼"):
// 같은 단계 진화체는 같은 적·같은 시드 순서로 싸우므로(판마다 처치 초, 진 판 = null) 판 순서가 같다 → 평균 비 · 상위 10% 긴 판(p90) 비 · 같은 판 쌍(둘 다 이긴 판) 비를 낸다.
// '이긴 판만 평균'은 승률이 높은 쪽(남이 지는 긴 판까지 이김)을 느려 보이게 하므로 같은 판 쌍 비를 같이 본다.

/** 판별 처치 초 (null = 진 판) */
export type GameTimes = readonly (number | null)[];

/** 처치 시간 범위 (흙 = 같은 타입 다른 원소 평균 대비 +0% ~ +15%, 평균·p90 모두) */
export const EARTH_TIME_BAND = { min: 1.0, max: 1.15 } as const;
/** 시간당 클리어 범위 (GDD 8-7 v6.285 사용자 "좀 못깨도 더 빨리깨는 다른속성할 지, 좀 오래걸려도 클리어는 더 잘되는 흙을 할 지 선택이 되게" — 흙 ÷ 다른 원소 ±10%) */
export const EARTH_CLEAR_RATE_BAND = { min: 0.9, max: 1.1 } as const;
/** 시간당 클리어 목표 미달로 남긴 칸 (C.602, 마스터AT 12-01 결정 '(b) 물·불·뇌 쪽 되돌림 3회 → 안 되면 (c) 그 칸만 목표 미달 경고'): 가드 라벨에 이 키가 들어가면 실패 대신 '목표 미달' 경고 + 사유.
 *  원인 = 블록 연속 사용 줄 세우기(GDD 7절 v6.295)가 물·불·뇌 4단계의 블록 몰아치기를 몸동작 하나(0.9초)에 1개로 묶어 그쪽 보스 승률이 내려감 — 흙은 방어막으로 버텨 승률 차가 벌어짐.
 *  흙 수치(되갚기·진화체 방어막)·물·불·뇌 속성 특성 +25~50% 로 3회씩 조정해도 안 움직임(dev-log C.602 표) */
export const EARTH_CLEAR_RATE_KNOWN: Readonly<Record<string, string>> = {
  '4단계 mixed 보스': '줄 세우기로 물·불·뇌 4단계 보스 승률이 내려간 몫 — 흙 수치·물·불·뇌 특성 3회 조정에 둔감 (+20~34%)',
  '4단계 special 보스': '같은 원인 (+12~18%)',
  '3단계 일반': '흙 3단계 일반 −10.0~−10.6% — 되갚기 1.2→2.1·문턱·굳은 주먹 조정에 둔감 (경계 0.2%p 밖)',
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
  if (cr !== undefined && Number.isFinite(cr) && (cr < EARTH_CLEAR_RATE_BAND.min || cr > EARTH_CLEAR_RATE_BAND.max)) {
    const line = `${label}: 흙 시간당 클리어 ${cr >= 1 ? '+' : ''}${((cr - 1) * 100).toFixed(1)}% — ±10% 밖 (GDD 8-7 v6.285 '어느 쪽도 압도하지 않게')`;
    const known = Object.entries(EARTH_CLEAR_RATE_KNOWN).find(([k]) => label.includes(k));
    if (known) warnings.push(`${line} — 목표 미달(C.602): ${known[1]}`);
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
