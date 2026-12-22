// 불 속성 아이콘 시안 공용 (블리치 할로우 어센션 커스텀, 2026-12-22). docs/design/icon-draft/HOW.md 방식 그대로:
// pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓는다(_th.js placed · sky · ground). 색 = PAL.fire · ember · lava.
import { PAL } from "../../core/index.js";
export { placed, sky, ground } from "./_th.js";
/** 9색 불 램프(pixelfx fire/* 기본) */
export const FIRE = ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"];
/** 7·8색 이펙트(베기·주먹·물기)용 불 램프 */
export const FIRE7 = ["#4a1118", "#8c1d1c", "#cc3a1a", "#f2701f", "#ffae35", "#ffe27a", "#ffffff"];
export const FIRE_SPARKS = ["#fff3a6", "#ffe26b", "#ff8a2a", "#f2561d"];
export const EMBER = PAL.ember, LAVA = PAL.lava, PFIRE = PAL.fire;
