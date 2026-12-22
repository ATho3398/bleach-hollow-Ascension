// 흙 속성 아이콘 시안 공용 (블리치 할로우 어센션 커스텀). 방식 = docs/design/icon-draft/HOW.md(뇌 아이콘과 같음):
// pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓는다(_th.js placed · sky · ground). 색 = PAL.earth · PAL.stone 계열.
import { PAL } from "../../core/index.js";
export { placed, sky, ground } from "./_th.js";
export const EARTH = PAL.earth;
export const STONE = PAL.stone;
/** 흙빛 불꽃·스파크(sparks 램프 자리) */
export const EARTH_SPARKS = ["#fff4d8", "#dcb47c", "#b88a52", "#69492a"];
/** 갈라진 틈 안쪽 빛(glow 램프 자리) — 흙 황토빛 */
export const EARTH_GLOW = ["#2a1e14", "#69492a", "#b88a52", "#dcb47c", "#fff4d8"];
/** 흙 베기 줄기(밝은 쪽 끝이 흰) */
export const EARTH_BLADE = ["#2a1e14", "#47321e", "#69492a", "#8e6638", "#b88a52", "#dcb47c", "#f4e2bc", "#ffffff"];
/** 진흙(물+흙) — provisional */
export const MUD = ["#0e0c0a", "#1f1a14", "#33301f", "#4a4a2c", "#62663e", "#808a5a", "#aab486", "#dce4c0"];
