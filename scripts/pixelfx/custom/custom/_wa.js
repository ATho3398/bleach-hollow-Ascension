// 물 속성 아이콘 시안 공용 (블리치 할로우 어센션 커스텀, 2026-12-22). HOW.md 방식 그대로 — pixelfx 기존 이펙트를 _th.js placed()로 48칸에 놓는다.
// 색 = pixelfx PAL.water · PAL.ice 계열.
import { PAL } from "../../core/index.js";
export const WATER = PAL.water;
export const ICE = PAL.ice;
/** 7색 램프(베기·주먹 이펙트용) */
export const WATER7 = ["#0e2e5a", "#14508c", "#1c76bc", "#36a2e0", "#78ccf4", "#c4ecff", "#ffffff"];
/** 불꽃·스파크 대신 물방울 램프 */
export const SPRAY = ["#ffffff", "#c4ecff", "#78ccf4", "#1c76bc"];
/** 거품·흰 물살(백랑) */
export const FOAM = ["#1a2c48", "#3a5a80", "#7aa0c4", "#bcd6ec", "#e8f4ff", "#ffffff", "#ffffff"];
