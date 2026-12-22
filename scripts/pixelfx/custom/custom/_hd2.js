// 히든 진화체 B(사냥꾼·실패형·4속성형·허무형) 아이콘 시안 공용 (블리치 할로우 어센션 커스텀, 2026-12-22). 방식 = docs/design/icon-draft/HOW.md:
// pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓는다(_th.js placed · sky · ground). 여기는 색 램프만.
import { PAL, fit } from "../../core/index.js";
/** 사냥꾼 = 검붉은 피 + 흰 끝 */
export const HUNT = [...fit(PAL.blood, 7), "#ffe6de"];
export const HUNT_SPARKS = ["#ffe6de", "#ff9a8a", "#ff5a50", "#a01824"];
/** 실패형 = 빛 빠진 잿빛 */
export const DULL = fit(PAL.stone, 8);
export const DULL_SPARKS = ["#d0d0da", "#a4a4b2", "#7d7d8c", "#42424f"];
/** 녹슨 쇠(둔도) */
export const RUST = ["#120c0a", "#2a1a14", "#4a2e20", "#6e4630", "#8e6a52", "#b09484", "#d6c8be", "#f2ece6"];
/** 4속성 램프 */
export const FIRE8 = PAL.fire, WATER8 = PAL.water, EARTH8 = [...fit(PAL.earth, 7), "#f6e2b8"], VOLT8 = [...fit(PAL.volt, 7), "#ffffff"];
export const FIRE_SP = ["#fff3a6", "#ffc23d", "#ff8a2a", "#f2561d"], WATER_SP = ["#ffffff", "#c4ecff", "#78ccf4", "#1c76bc"];
export const EARTH_SP = ["#f6e2b8", "#dcb47c", "#b88a52", "#69492a"], VOLT_SP = ["#ffffff", "#fff08a", "#ffd23c", "#e8a218"];
/** 무지개(어두운 끝 → 빨주노초파남보 → 흰) */
export const RAINBOW = ["#1a0a20", "#ff4a5a", "#ff9a2a", "#ffe03c", "#5ad84a", "#3cc8ff", "#7a6cff", "#ffffff"];
/** 허무 = 먹빛 · 재 */
export const VOID = ["#020203", "#08080c", "#121218", "#20202a", "#3a3a46", "#6a6a78", "#b4b4c0", "#f4f4f8"];
export const ASH = ["#1a1820", "#3a3640", "#6a6470", "#a8a2ac", "#e8e4ec", "#ffffff"];
export const RAINBOW_UP = ["#140a1c", "#7a6cff", "#3cc8ff", "#5ad84a", "#ffe03c", "#ff9a2a", "#ff4a5a"];
/** 아르코이리스 오로라 세 겹(빨강·초록·파랑보라) — 겹쳐서 무지개 띠 */
export const AUR_R = ["#1a0610", "#4a0c1c", "#8a1a2a", "#d8303a", "#ff7a3a", "#ffc84a", "#fff2b0"];
export const AUR_G = fit(PAL.leaf, 7);
export const AUR_B = ["#0a0a2a", "#1a1a5a", "#2a3aa0", "#3c7ae0", "#7a6cff", "#c4a8ff", "#f0e8ff"];
