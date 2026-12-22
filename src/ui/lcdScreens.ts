/**
 * 상태·가방 화면 진입점 (C.935 부터 얇은 다시 내보내기). 내용은 src/ui/lcd/ 에 있다:
 * care(상태) · chest(가방 탭·장비 칸) · bagGroups(소모품 갈래·카드 설명) · items(소모품·재료·입장권 목록) · openItem(물건 창·쓰기 연출) · traitLines(특성 칸·펫 스킨 카드).
 */
export { careView, critChances, critPercentText, speedCapLine, statStepLines } from './lcd/care';
export type { CareHandlers } from './lcd/care';
export { chestView, openChestAtConsumables, openChestAtGear, openChestAtPets } from './lcd/chest';
export { actionChipOf, bagGroupOf, cardDetailOf, skinArtUrls } from './lcd/bagGroups';
export { statusAbilityLines } from './lcd/traitLines';
