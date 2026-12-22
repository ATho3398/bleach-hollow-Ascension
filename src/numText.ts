// 큰 수 표시 공용 함수 (GDD 14-6 v6.663, C.949): 골드·영옥·재료 수처럼 화면에 보이는 수는 천 단위 쉼표(3,000,000).
// 셈·저장·data-* 값에는 쓰지 않는다. 전투 피해 숫자는 따로(ui/bha/pixNum.ts — 쉼표 없음), 아주 좁은 재료 카드는 '10.0만'(ui/bha/costCards.ts).
export function numText(n: number): string {
  return n.toLocaleString('en-US');
}
