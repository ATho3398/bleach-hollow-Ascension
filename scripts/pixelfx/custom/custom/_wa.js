// 물 속성 아이콘 시안 공용 (블리치 할로우 어센션 커스텀, 2026-12-22). HOW.md 방식 그대로 — pixelfx 기존 이펙트를 _th.js placed()로 48칸에 놓는다.
// 2판(사용자 "지금 너무 얼음 느낌이라, 좀 더 물스러우면 좋겠어"): 흰빛을 줄이고 깊은 바다색 램프(PAL.water 를 한 단 어둡게·짙게),
// 얼음 이펙트(ice-lance·frost-breath) 대신 water/* (water-jet·splash·drip·bubbles)를 쓰고 베기에도 물보라를 붙인다.
import { PAL } from "../../core/index.js";
export const WATER = PAL.water;
/** 깊은 물 램프 — 흰색은 맨 끝 한 칸만 옅게 */
export const DEEP = ["#04122a", "#082a52", "#0c4680", "#1266b0", "#1a8ad0", "#38aee6", "#7cd2f2", "#d6f2ff"];
/** 7색 램프(베기·주먹 이펙트용) */
export const DEEP7 = ["#082a52", "#0c4680", "#1266b0", "#1a8ad0", "#38aee6", "#7cd2f2", "#d6f2ff"];
/** 불꽃·스파크 대신 물방울 램프 */
export const SPRAY = ["#d6f2ff", "#7cd2f2", "#38aee6", "#1266b0"];
/** 흰 물살(백랑) */
export const FOAM = ["#0c2a48", "#24507c", "#4c86b8", "#8cbede", "#cce8f6", "#eef8ff", "#ffffff"];
