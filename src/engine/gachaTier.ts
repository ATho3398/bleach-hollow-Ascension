// 뽑기 공용 규칙 (GDD 5-3, 사용자 2026-12-22 "10연뽑 할 때는 레어 이상 1개 확정 드랍하고. 가챠게임들처럼"): 가중치 굴림 + 10회 확정. 특성·타일·각인석·펫 특성이 같이 쓴다. 종족 분기 없음.
// 티어 = 1 노말 · 2 레어 · 3 영웅 · 4 전설 (타일 묶음·각인석 등급은 data/shop/gacha.json ballTileGroups·ballGrades 로 티어를 읽는다). 확정 수치 = balance provisional.gacha.sure.
import { BALANCE } from '../config/balance';

const SURE = () => BALANCE.provisional.gacha.sure;

/** 가중치 → 확률(0~1). tierOf 를 주면 minTier 이상만 남기고 원래 비율대로 다시 나눈다(남는 것이 없으면 전부) */
export function weightOdds(weights: Readonly<Record<string, number>>, tierOf?: (key: string) => number, minTier = 1): Record<string, number> {
  const all = Object.entries(weights).filter(([, w]) => w > 0);
  const high = tierOf && minTier > 1 ? all.filter(([k]) => tierOf(k) >= minTier) : all;
  const live = high.length > 0 ? high : all;
  const sum = live.reduce((a, [, w]) => a + w, 0);
  return Object.fromEntries(live.map(([k, w]) => [k, w / sum]));
}

/** 확률표에서 하나 (rand 한 번). 표가 비었으면 null */
export function rollOdds(odds: Readonly<Record<string, number>>, rand: () => number): string | null {
  const rows = Object.entries(odds);
  let r = rand();
  for (const [k, p] of rows) {
    if (r < p) return k;
    r -= p;
  }
  return rows[rows.length - 1]?.[0] ?? null;
}

/** 티어 하나 굴리기: 가중치 { 1: 60, 2: 27, 3: 11, 4: 2 } → 1~4. minTier = 이번 뽑기의 확정 하한(sureMinTier) */
export function rollTier(weights: Readonly<Record<number, number>>, rand: () => number, minTier = 1): 1 | 2 | 3 | 4 {
  return Number(rollOdds(weightOdds(weights, Number, minTier), rand)) as 1 | 2 | 3 | 4;
}

/** n회 뽑기의 i번째(0부터) 하한 티어: 10회 이상이고 앞의 것이 모두 확정 티어 아래면 마지막 1개만 확정 티어, 그 밖은 1.
 *  '마지막 1개가 노말이면 레어 이상의 원래 비율로 다시 굴린다'와 확률이 같다(노말이 빠진 비율로 한 번에 굴림) */
export function sureMinTier(n: number, i: number, before: readonly (number | null)[]): number {
  const s = SURE();
  return n >= s.count && i === n - 1 && before.every((t) => (t ?? 1) < s.tier) ? s.tier : 1;
}

/** [상세 확률]에 적는 확정 한 줄 (name = 확정 티어 이름: '레어', 타일은 '환경') */
export const sureText = (name: string): string => `${SURE().count}회 뽑기는 ${name} 이상 1개 확정`;
