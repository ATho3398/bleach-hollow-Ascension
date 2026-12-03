// 확률 판정 = PRD(의사 난수 분포, GDD 7-4 v6.360 — 사용자 2026-12-03 "그럼 구현 ㄱㄱ", 레퍼런스: 도타 2·워크래프트 3 PRD).
// 표기 확률 P 대신 시작 확률 C(P)에서 출발해 판정 확률 = C × (안 터진 횟수 + 1), 터지면 횟수 0. 평균 발동 확률은 P 와 같고
// 몰림(연속 발동)·가뭄(긴 연속 실패)이 줄어든다. 순수 함수만 — 횟수는 호출하는 쪽(전투 상태)이 들고 있다. 난수는 판정마다 한 번(독립 판정과 같은 소비 → 같은 시드 = 같은 결과).

/** 시작 확률 C 에서 평균 발동 확률 (= 1 / 발동까지 평균 판정 수). 판정 n 번째(1부터) 확률 = min(1, n×C) */
export function prdMeanProbability(c: number): number {
  if (c <= 0) return 0;
  if (c >= 1) return 1;
  let notYet = 1; // 지금까지 한 번도 안 터졌을 확률
  let expected = 0; // 발동까지 평균 판정 수
  for (let n = 1; notYet > 0; n++) {
    const q = Math.min(1, n * c);
    expected += n * notYet * q;
    notYet *= 1 - q;
    if (q >= 1) break;
  }
  return 1 / expected;
}

const C_CACHE = new Map<number, number>();
/** 캐시 키 = P 를 1e-6 단위로 (표기 확률은 그보다 거칠다) */
const keyOf = (p: number): number => Math.round(p * 1e6) / 1e6;

/** 평균 발동 확률이 P 가 되는 시작 확률 C (이분 탐색, 값 캐시). P ≤ 0 → 0, P ≥ 1 → 1. C ≤ P, P 가 커질수록 C 가 P 에 가까워진다 */
export function prdC(p: number): number {
  if (!(p > 0)) return 0;
  if (p >= 1) return 1;
  const k = keyOf(p);
  const hit = C_CACHE.get(k);
  if (hit !== undefined) return hit;
  let lo = 0;
  let hi = k; // 평균 확률은 C 에 대해 늘어나고 C = P 이면 평균 ≥ P
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (prdMeanProbability(mid) < k) lo = mid;
    else hi = mid;
  }
  const c = (lo + hi) / 2;
  C_CACHE.set(k, c);
  return c;
}

/** PRD 판정 한 번: fails = 지금까지 연속으로 안 터진 횟수, p = 지금 표기 확률(판정마다 달라도 됨 — 횟수는 두고 그 P 로 C 를 다시 구함), rand = 0~1 난수 하나.
 *  p ≤ 0 이면 굴리지 않는다(횟수 그대로, 난수 안 씀). p ≥ 1 이면 늘 발동(난수 안 씀). 돌려주는 fails = 다음 판정에 쓸 횟수 */
export function prdRoll(fails: number, p: number, rand: () => number): { hit: boolean; fails: number } {
  if (!(p > 0)) return { hit: false, fails };
  if (p >= 1) return { hit: true, fails: 0 };
  const chance = Math.min(1, prdC(p) * (fails + 1));
  return rand() < chance ? { hit: true, fails: 0 } : { hit: false, fails: fails + 1 };
}

/** 전투 하나의 PRD 횟수 칸 (판정 종류마다 따로, 전투마다 0) */
export interface PrdCounters {
  /** 내 평타 치명 */
  basicCrit: number;
  /** 내 블록 치명 */
  blockCrit: number;
  /** 내 회피 */
  evade: number;
  /** 적 치명 */
  enemyCrit: number;
}

export function newPrdCounters(): PrdCounters {
  return { basicCrit: 0, blockCrit: 0, evade: 0, enemyCrit: 0 };
}
