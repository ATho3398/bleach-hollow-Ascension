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
/** 초원 풀(weather/fireflies 의 grass 램프 자리) — 조금 밝게 */
export const GRASS = ["#0a160e", "#142a18", "#1f4220", "#2f5e2a", "#467e36", "#66a046"];
/** 반딧불(fireflies palette 자리) — 흙빛 먼지처럼 */
export const MOTES = ["#2a1e14", "#69492a", "#b88a52", "#dcb47c", "#fff4d8", "#ffffff"];
// fireflies 는 풀 램프 [0]·[1] 로 칸 전체에 밤 안개를 깐다 → 그 둘을 하늘빛으로 두면 하늘이 그대로 보인다(풀 날 어두운 쪽 = [1])
export const GRASS_NIGHT = ["#0c0a18", "#1b1734", "#2f5e2a", "#3f7430", "#56903c", "#76b04e"];
export const GRASS_DUSK = ["#2a1620", "#4a2e30", "#3f5e2a", "#527430", "#6a903c", "#8eb04e"];
