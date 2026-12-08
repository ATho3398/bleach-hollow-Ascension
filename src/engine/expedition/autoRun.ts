// 자동 진행 (GDD 6-17 자동, C.732): 모험 준비 [자동 진행]이 열렸나 · 자동 진행 중 사람이 고르던 창(휴식 칸·체크포인트 '귀환할까?', 이벤트)의 자동 선택.
// 종족 무관 — 수치는 BALANCE.provisional.autoRun, 이벤트 선택 규칙은 밸런스 봇(botEventChoice)과 같다(GDD 6-17 ② '사람이 누르는 것이 있으면 밸런스 봇과 같은 규칙').
import { BALANCE } from '../../config/balance';
import { hpShownOf, type ExpeditionState } from './expedition';

/** 자동 진행이 열렸나: 환생 수 ≥ minRebirths (지금 트랙 환생 수 — 테스트 모드도 같은 규칙) */
export function autoRunUnlocked(rebirthCount: number): boolean {
  return rebirthCount >= BALANCE.provisional.autoRun.minRebirths;
}

/** 휴식 칸·체크포인트 창 자동 선택: 보이는 체력 비율(빈사면 줄어든 최대 기준)이 returnHpBelow 미만이면 귀환, 아니면 계속 */
export function autoNestChoice(exp: Pick<ExpeditionState, 'hpFraction' | 'care'>): 'return' | 'continue' {
  return hpShownOf(exp).fraction < BALANCE.provisional.autoRun.returnHpBelow ? 'return' : 'continue';
}
