// 슬롯 공유 재화 표시 이름 (GDD 22-3·23-4). 두 트랙(종족)이 같이 쓰는 재화라 종족 설정이 아니라 여기 둔다.
/** 거래(일반) 재화 (GDD 23-4·25-1 v5.11 사용자 확정 "골드", 옛 자리 표시 영전). 세이브 키는 그대로 shared.tradeCoins. 얻는 곳·쓰는 곳은 상점 기획 때 */
export const TRADE_CURRENCY_NAME = '골드';
export const TRADE_CURRENCY_PROVISIONAL = true;
/** 꾸밈 재화 (GDD 25-1 v5.11 사용자 확정): 한 번만 받는 달성 보상에서만 나오고 꾸밈·UI 만 산다. 세이브 shared.jade */
export const JADE_NAME = '영옥';
/** 옛 상점 자리 안내 (GDD 23-4, C.52). C.60 부터 상점(GDD 25-9)이 열려 화면에서는 쓰지 않는다 */
export const SHOP_PREPARING_TEXT = '상점은 준비 중이다. 판매 목록과 가격은 아직 정하지 않았다.';

// ── 물건 설명 한 줄 (C.726, GDD 14-6 v6.456 — 사용자 2026-12-08 "영옥 … '고급 아이템을 구매할 수 있는 유료 재화'로 설명 바꿔. 이런 느낌으로 각종 아이템과 골드도"):
// "무엇인지 + 어디에 쓰는지" 명사형 한 줄. 감성·서사 말, '~한다.' 서술 없음. 쓰는 곳 = 지금 코드에서 실제로 쓰는 곳만. 효과 수치 줄은 따로(그대로).
/** 골드: 상점·우라하라 구매(shop) · 대장장이 제작(smith) · 장비 강화(equipView) · 무기 강화(weapon) · 펫 강화(inventory) */
export const GOLD_DESC = '상점 구매·대장장이 제작과 장비·무기·펫 강화에 쓰는 기본 재화';
/** 영옥 (사용자 문구 그대로) */
export const JADE_DESC = '고급 아이템을 구매할 수 있는 유료 재화';
/** 수련권: 수련 한 판 시작 때 1장 (training.beginTraining) */
export const TICKET_DESC = '수련 한 판을 시작할 때 1장 쓰는 입장권';
/** 제련석: 무기 부위 강화 재료 (weapon.enhanceWeapon). 무기 이름 = 종족 설정 weaponName */
export const refineDesc = (weaponName: string): string => `${weaponName} 부위 강화에 쓰는 재료`;
/** 각인석: 무기 각인 칸에 끼운다. 등급 이름 = 장비 등급 이름 */
export const engraveDesc = (weaponName: string, gradeName: string): string => `${weaponName} 각인 칸에 끼우는 ${gradeName ? `${gradeName} ` : ''}각인석`;
/** 붕옥 재료: 그 재료의 붕옥 강화 트랙(세공·정제·주입)에 쓴다 */
export const hogyokuMatDesc = (trackName: string): string => `붕옥 ${trackName} 강화에 쓰는 재료`;
/** 설계도: 대장장이 [장비 제작]에서 1장 쓴다 */
export const BLUEPRINT_DESC = '대장장이 장비 제작에 쓰는 설계도';
