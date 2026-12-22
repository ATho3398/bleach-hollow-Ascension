// 입력 처리 중 틱 보정(타격·몸동작 시각을 한 틱 뒤로) — step 이 켜고 끈다

/**
 * step() 안에서 받은 입력은 그 step 의 틱(s.tick + 1) 시각에 일어난 것 (GDD 224장 3, C.367): 예약을 한 틱 뒤로 — 안 그러면 같은 step 의 틱 증가가
 * 지연을 한 틱 깎아(0.1초 지연이면 0) 모션 타격보다 피해가 먼저 들어간다. 틱 없이 입력만 받는 곳(각본 대기 단계)은 0. 순수 데이터 흐름이라 재현성 그대로
 */
export let inputTickLead = 0;
/** step 만 부른다 (나눈 파일에서는 import 한 값을 바로 바꿀 수 없어 함수로) */
export function setInputTickLead(n: number): void {
  inputTickLead = n;
}
