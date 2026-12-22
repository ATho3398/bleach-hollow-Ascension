// 하루·한 주에 한 번 새로 차는 한도와 기기 시계 (코드 점검 G1·G2): 시계를 되돌려도 다시 차지 않고, 앞섰다 돌아온 사람이 오래 막히지도 않게.
import { BALANCE } from '../config/balance';

/** 지난 날(주) 기록을 이만큼 남긴다 */
const KEEP = 40;

/** 날(주)이 last → now 로 바뀌었을 때: 'same' = 그대로 · 'fresh' = 처음 온 날(새로 찬다) · 'used' = 되돌린 날이거나 이미 한 번 찬 날(안 찬다 — 막힘은 그날 하루뿐).
 *  seen = 이미 지나온 날들 */
export function dayTurn<T extends string | number>(last: T, now: T, seen: readonly T[] | undefined): 'same' | 'fresh' | 'used' {
  if (now === last) return 'same';
  return now > last && !seen?.includes(now) ? 'fresh' : 'used';
}

/** 떠난 날을 기록에 더한 새 목록 */
export function keepDay<T extends string | number>(seen: readonly T[] | undefined, last: T): T[] | undefined {
  const out = [...(seen ?? []).filter((x) => x !== last), ...(last ? [last] : [])].slice(-KEEP);
  return out.length > 0 ? out : undefined;
}

/** 저장된 기록 정리: 그 종류 값만 (없으면 undefined) */
export function sanitizeDays<T extends string | number>(raw: unknown, type: 'string' | 'number'): T[] | undefined {
  const out = Array.isArray(raw) ? raw.filter((x): x is T => typeof x === type && (type === 'string' || Number.isFinite(x))).slice(-KEEP) : [];
  return out.length > 0 ? out : undefined;
}

/** 저장된 시각이 지금보다 너무 앞이면(기기 시계가 앞섰다 돌아옴) 앞선 몫을 clockAheadHours 까지로 줄인다 — 그 뒤에는 시간이 다시 흐른다 */
export function capAhead(savedMs: number, nowMs: number): number {
  return Math.min(savedMs, nowMs + BALANCE.provisional.idle.clockAheadHours * 3_600_000);
}
