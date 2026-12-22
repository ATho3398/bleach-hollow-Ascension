// 대기 모드 = 방치 자동 모험 (GDD 85장 6번, C.140): 접속하지 않은 실제 시간(최대 24시간)을 자동 모험으로 셈해
// '그 시간 내내 직접 원정했을 때의 기준량 × 효율(교감 0 rateMin → 최대 rateMax, C.777)' 만 준다. 종족 무관, 수치는 balance.ts provisional.idle.
// 시간은 저장된 벽시계(세이브 lastSeenAt) 기준 — 실행 중 경과용 monoNow(C.139)는 꺼 둔 시간을 모른다.
// 시계 방어: 지금이 마지막 접속보다 앞(되돌림)이면 0, 경과는 maxHours 로 자른다. 마지막 접속 시각은 앞으로만 움직이므로(markSeen)
// 시계를 앞으로 돌려 받은 뒤 되돌리면 그 미래 시각이 지날 때까지 다시 쌓이지 않는다.
// 82장 돌봄·허기: 꺼 둔 동안 허기는 그대로 오르고(applyAbsenceTime), 자동 모험은 허기가 100 에 닿는 순간 멈춘다. 쇠약이면 효율 weakenedRate.
// 102장 (C.175): 쓰러짐·사망이면 돌지 않는다, 교감 보너스 +교감÷5 %(최대 +20%). 193장 17: 빈사 중에도 자동 모험은 돌지 않는다(옛 '빈사 절반' 대체).
import { BALANCE } from '../config/balance';
import { bondIdleRate, type NestState } from './nest';
import { difficultyGoldMultiplier } from './difficulty';

const IX = BALANCE.provisional.idle;
const NX = BALANCE.provisional.nest;
const HOUR = 3_600_000;

/** 꺼 둔 실제 시간(시간 단위, 0~maxHours). 값이 깨졌거나 시계가 되돌려졌으면 0 */
export function offlineHours(lastSeenAt: number, nowMs: number): number {
  if (!Number.isFinite(lastSeenAt) || !Number.isFinite(nowMs) || nowMs <= lastSeenAt) return 0;
  return Math.min(IX.maxHours, (nowMs - lastSeenAt) / HOUR);
}

/** 자동 모험이 실제로 돈 시간: 허기가 100 에 닿으면 멈춤(시간 흐름 허기 규칙 그대로, C.175 상한 삭제로 늘 멈출 수 있다), 쇠약이면 효율 배율.
 *  빈사·사망이면 0 — 누워 있는 동안 모험을 돌았다는 말이 어색했다(GDD 193장 17, 마스터 결정: 기획서에 빈사 제외 규칙이 없어 '빈사 중엔 자동 모험 안 함'으로 정함 — 옛 102장 '빈사면 절반' 대체).
 *  교감 보너스는 지급 때(idleYield bonus) */
export function idleActiveHours(hours: number, nest: Pick<NestState, 'hunger' | 'weakened'> & Partial<Pick<NestState, 'collapsed' | 'dead'>>): number {
  if (nest.dead || nest.collapsed) return 0;
  const stop = Math.max(0, 100 - nest.hunger) / NX.idleHungerPerHour;
  return Math.max(0, Math.min(hours, stop)) * (nest.weakened ? IX.weakenedRate : 1);
}

/** 덜 돈 시간을 까닭별로 (대기 창 '덜 모험했습니다' 줄): down = 빈사·사망, hungry = 배부름 바닥, weak = 쇠약 절반. 쌓는 순간의 둥지로 셈한다 */
export interface IdleLost { down: number; hungry: number; weak: number }
export function idleLostHours(hours: number, nest: Parameters<typeof idleActiveHours>[1]): IdleLost {
  if (nest.dead || nest.collapsed) return { down: hours, hungry: 0, weak: 0 };
  const ran = idleActiveHours(hours, { ...nest, weakened: false });
  return { down: 0, hungry: Math.max(0, hours - ran), weak: Math.max(0, ran - idleActiveHours(hours, nest)) };
}

/** 대기 보상 효율 (GDD 3-8 v6.505, C.777): 교감 0 = rateMin → 교감 최대 = rateMax 직선 */
export function idleRateOf(nest: Partial<Pick<NestState, 'bond'>>): number {
  return bondIdleRate(nest.bond ?? 0);
}

/** 지급량 (정수로 내림, 음식·장비는 남은 소수를 확률로). activeHours = idleActiveHours 결과 */
export interface IdleYield {
  laps: number;
  /** 진화 걸음·노력치 = C.915 (GDD 3-8 v6.631)부터 늘 0 — 대기 보상에서 뺐다(사용자 2026-12-17 "노력치도 골라서 키워야되니까 대기보상에서 없애고. 걸음 빼."). 옛 기록 모양 때문에 칸만 남김 */
  steps: number;
  gold: number;
  ev: number;
  tiles: number;
  /** 음식: 확정 개수 + 하나 더 나올 확률(0~1, 받을 때 굴림 — C.932, 장비와 같은 방식. 옛 내림만 하던 때는 8시간보다 자주 받으면 0개로 버려졌다) */
  food: number;
  foodChance: number;
  /** 장비 (GDD 119장 5): 확정 개수 + 하나 더 나올 확률(0~1, 받을 때 굴림) */
  gear: number;
  gearChance: number;
}

/** star = 대기 보상 기준 ★ (C.915: 지금까지 깬 가장 높은 스토리 스테이지의 ★ — 골드 × 그 ★ 골드 배율(difficultyGoldMultiplier, 연속 없음)). 기본 ★1 */
export function idleYield(activeHours: number, rate: number = IX.rateMin, star = 1): IdleYield {
  const k = Math.max(0, activeHours) * rate;
  const f = IX.fullHour;
  // 1분씩 더한 시간(15 × 1/60)이 0.2499… 가 되어 1바퀴가 0바퀴로 내려가던 부동소수 오차 (GDD 241-A 7) — 아주 작은 여유를 두고 내림
  const floor = (v: number): number => Math.floor(v + 1e-9);
  const rest = (v: number): number => Math.max(0, v - floor(v));
  // 한 바퀴도 못 돌았으면 아무것도 없다 (GDD 222장 3: '자동 모험 0바퀴'인데 골드가 생기던 것) — 쌓인 시간은 그대로 남아 다음에 바퀴가 되면 받는다
  if (floor(f.laps * k) < 1) return { laps: 0, steps: 0, gold: 0, ev: 0, tiles: 0, food: 0, foodChance: 0, gear: 0, gearChance: 0 };
  return {
    laps: floor(f.laps * k), steps: 0, gold: floor(f.gold * difficultyGoldMultiplier(star) * k),
    ev: 0, tiles: floor(f.tiles * k), food: floor(f.food * k), foodChance: rest(f.food * k),
    gear: floor(f.gear * k), gearChance: rest(f.gear * k),
  };
}

/** 셈할 만큼 꺼 두었나 (minMinutes 이상) */
export function idleCounts(hours: number): boolean {
  return hours * 60 >= IX.minMinutes;
}
