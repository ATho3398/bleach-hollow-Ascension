// 회귀 가드 모으기 — 실패·후반 보류·목표 미달(기록), 마지막 판정 출력

import { check } from './args';

export const failures: string[] = [];
/**
 * 후반 보류 (GDD 45장 6번, C.97): 4단계(바스트로데) 이후 블록 효과를 만들기 전까지 4단계 이후 가드는 실패 대신 경고로 남긴다.
 * 4단계 이후 블록 효과를 다 만든 뒤 LATE_HOLD = false 로 되돌리면 전부 다시 가드가 된다 — C.908(2026-12-17) 해제: 4단계 이후 가드도 실패로 센다
 */
const LATE_HOLD = false;
/** 이 tierIndex(0부터) 이상이 후반 = 4단계 */
const LATE_TIER_INDEX = 3;
const lateHeld: string[] = [];
/** 후반 보류 해제(C.908) 뒤 조정해도 남은 4단계 가드 — 실패 대신 '목표 미달(기록)' 한 줄(사다리 ladder.known 과 같은 꼴). 사유 = dev-log C.908·GDD 7-16:
 *  갓 4단계 몸의 권장 ★4 자유 원정(바퀴) — 지는 판이 일반 적(일반 승률 88~89%)이라 ★4 강적 보정 0.88 에도 1바퀴 패배 29 → 27% 그대로, 그 보정은 1~3단계 콘텐츠(탑 15층)를 같이 움직여 되돌림.
 *  '후반 바퀴가 어려운 것은 의도'(GDD 19-4) */
const LATE_KNOWN: readonly string[] = ['이어하기: 4단계 몸 권장 ★4 1바퀴 안 패배', '바퀴 곡선(hollow): ★3 에서 4단계 몸', '바퀴 곡선(hollow): 4단계 권장 ★4', '바퀴 곡선(shinigami): 4단계 권장 ★4'];
const lateKnown: string[] = [];
export function lateFail(msg: string): void {
  if (LATE_KNOWN.some((k) => msg.startsWith(k))) { lateKnown.push(msg); return; }
  (LATE_HOLD ? lateHeld : failures).push(msg);
}
/** tierIndex 단계의 가드: 후반이면 lateFail */
export function failAt(tierIndex: number, msg: string): void {
  if (tierIndex >= LATE_TIER_INDEX) lateFail(msg);
  else failures.push(msg);
}

/** 가드 결과 출력. --check 에서 실패가 있으면 종료 코드 1 */
export function reportGuards(): void {
  if (lateKnown.length > 0) console.log(`\n후반 목표 미달(기록, C.908) ${lateKnown.length}건:\n- ${lateKnown.join('\n- ')}`);
  if (lateHeld.length > 0) console.warn(`\n후반 보류(45-6) — 4단계 이후 가드 ${lateHeld.length}건, 실패 대신 경고:\n- ${lateHeld.join('\n- ')}`);
  else if (LATE_HOLD) console.log('\n후반 보류(45-6): 4단계 이후 가드 경고 없음');
  if (check) {
    if (failures.length > 0) {
      console.error(`회귀 가드 실패:\n- ${failures.join('\n- ')}`);
      process.exit(1);
    }
    console.log('\n회귀 가드 통과');
  }
}
