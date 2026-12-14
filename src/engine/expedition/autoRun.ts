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

/** 자동 진행 종료 사유 (GDD 6-17 자동 ④, C.864 — 사용자 2026-12-14 "자동전투 종료 조건에 우라하라 상점 조우 시, 체크박스 … 강제 종료 조건은 사망, 템창 하나라도 꽉찼을 떄, 진화조건 충족했을 떄"):
 *  한 모험이 끝날 때 다음 자동 출발을 멈추는 이유. 강제(늘) = 쓰러짐(패배·사망) · 가방 가득 · 진화 조건 충족 / 선택 = 우라하라 상점 조우(설정 칸 체크).
 *  앞에 있는 것이 먼저 (한 줄로 보여 줄 이유 하나) */
export type AutoRunStop = 'defeated' | 'bag-full' | 'evolve' | 'urahara';

/** 자동 진행 종료 조건 설정 (트랙 칸 autoRunStop, 세이브 형식 138) */
export interface AutoRunStopOptions {
  /** 우라하라 상점을 만난 모험이 끝나면 자동 진행 종료 (기본 끔) */
  urahara: boolean;
}

export function defaultAutoRunStopOptions(): AutoRunStopOptions {
  return { urahara: false };
}

export function sanitizeAutoRunStopOptions(v: unknown): AutoRunStopOptions {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return { urahara: o.urahara === true };
}

/** 끝난 모험 상태로 자동 진행 종료 사유를 고른다 — 없으면 null(다음 모험 자동 출발) */
export function autoRunStopReason(s: { defeated: boolean; bagFull: boolean; evolve: boolean; uraharaMet: boolean }, opts: AutoRunStopOptions): AutoRunStop | null {
  if (s.defeated) return 'defeated';
  if (s.bagFull) return 'bag-full';
  if (s.evolve) return 'evolve';
  if (opts.urahara && s.uraharaMet) return 'urahara';
  return null;
}
