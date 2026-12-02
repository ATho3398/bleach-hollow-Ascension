// 가방 카드 아이콘 (C.629 보물 상자 바둑판에서 시작 — 바둑판은 공용 rewardGrid.ts 로 옮김, GDD 6-12 v6.350): 가방 보관함 artOf 와 획득 보상 칸이 같은 함수를 쓴다.
import { getGoldItem } from '../../data/shop';

/** 가방 카드 아이콘 (순수, 가방 보관함 artOf 의 먹이·소모품 몫 그대로): 약 = 고치는 상태 아이콘, 먹이 = 배고픔, 소모품 = 리스크·바꾸기·컨디션 */
export function bagIconId(id: string, category: string): string {
  const med = getGoldItem(id)?.cures; // 약 (GDD 102-4): 상점과 같은 아이콘
  if (med) return med === 'collapsed' ? 'i-heal' : med === 'weak' ? 'i-hunger' : 'i-cond';
  return category === 'food' ? 'i-hunger' : category === 'consumable' ? (id.includes('calm') || id === 'elixir' ? 'i-risk' : id === 'reroll' ? 'i-swap' : 'i-cond') : 'i-practice';
}
