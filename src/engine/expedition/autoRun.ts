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

/** 자동 진행 종료 사유 (GDD 6-17 자동 ②-3, C.864 — 사용자 2026-12-14 "강제 종료 조건은 사망, 템창 하나라도 꽉찼을 떄, 진화조건 충족했을 떄"):
 *  자동 진행 모험이 끝났을 때 결과 화면 한 줄로 보여 줄 이유 = 쓰러짐(패배·사망) · 가방 가득 · 진화 조건 충족. 앞에 있는 것이 먼저.
 *  옛 선택 조건 '우라하라 상점 조우 시'(트랙 칸 autoRunStop)는 C.880 삭제 — 다시 자동 출발이 없어져(C.879) 효과가 없었다 */
export type AutoRunStop = 'defeated' | 'bag-full' | 'evolve';

/** 끝난 모험 상태로 자동 진행 종료 사유를 고른다 — 없으면 null */
export function autoRunStopReason(s: { defeated: boolean; bagFull: boolean; evolve: boolean }): AutoRunStop | null {
  if (s.defeated) return 'defeated';
  if (s.bagFull) return 'bag-full';
  if (s.evolve) return 'evolve';
  return null;
}
