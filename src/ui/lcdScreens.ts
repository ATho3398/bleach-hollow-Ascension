// 방 물건이 여는 기능 화면: 돌보기·상태 / 상자(슬롯·덱) / 제단(진화). LCD 가로 2단 배치 (T-3).
// 취소(뒤로)는 기기 버튼이 맡아 화면에는 돌아가기 버튼을 두지 않는다. 탭·돌보기·덱 조작은 화면을 다시 만들지 않고 그 자리에서 고쳐 선택 위치가 유지된다.
/**
 * 상태·가방 화면 진입점 (C.940 부터 얇은 다시 내보내기). 내용은 src/ui/lcd/ 에 있다:
 * care(상태) · chest(가방 탭·장비 칸) · bagGroups(소모품 갈래·카드 설명) · items(소모품·재료·입장권 목록) · openItem(물건 창·쓰기 연출) · traitLines(특성 칸·펫 스킨 카드).
 */
export { careView, critChances, critPercentText, speedCapLine, statStepLines } from './lcd/care';
export type { CareHandlers } from './lcd/care';
export { chestView, openChestAtConsumables, openChestAtGear, openChestAtPets } from './lcd/chest';
export { actionChipOf, bagGroupOf, cardDetailOf, skinArtUrls } from './lcd/bagGroups';
export { statusAbilityLines } from './lcd/traitLines';
