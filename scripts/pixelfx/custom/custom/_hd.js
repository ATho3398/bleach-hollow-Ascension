// 히든 진화체 아이콘 시안 공용 (각성·폭주·절제·안정, 블리치 할로우 어센션 커스텀). 2026-12-22.
// HOW.md 방식: pixelfx 기존 이펙트를 _th.js placed() 로 48칸에 놓기만 한다. 바탕 = _th.js sky()/ground() (pixelfx backdrop).
// 여기는 진화체별 색 램프만 둔다(이름 뜻: 각성 = 새벽, 폭주 = 광란 붉은빛, 절제 = 달빛·매화, 안정 = 고요한 물·거울).
export { placed, sky, ground, GOLD_SPARKS } from "./_th.js";
/** 각성 — 새벽: 보랏빛 밤에서 장밋빛·금빛으로 */
export const DAWN = ["#2a1426", "#5a2440", "#a8445a", "#e8785a", "#ffb070", "#ffe0a0", "#fff6e0", "#ffffff"];
export const DAWN_SPARKS = ["#ffffff", "#fff0b0", "#ffc070", "#e8785a"];
/** 새벽빛 받은 이빨(custom/bite 뼈 램프를 따뜻하게) */
export const BONE = ["#2a1420", "#5a2c34", "#8a5048", "#c08a6a", "#ecc89a", "#fff0d0", "#ffffff"];
/** 각성 — 넋(환혼): 새벽빛 도는 옅은 넋 */
export const SOUL = ["#1a1630", "#33305e", "#5a5a98", "#8c94cc", "#c4cce8", "#fff0d8", "#ffffff"];
/** 폭주 — 광란 붉은빛 */
export const RAGE = ["#1a0208", "#4a0612", "#8a0c1c", "#c81828", "#ff3040", "#ff7a7a", "#ffc8c8", "#ffffff"];
export const RAGE_SPARKS = ["#ffffff", "#ffc8c8", "#ff5a50", "#c81828"];
/** 폭주 — 흑귀: 검은 불 속 붉은 심 */
export const BLACK = ["#050206", "#12060c", "#260a14", "#3e0e1c", "#64121e", "#9a1c22", "#e0402c", "#ffb08a"];
/** 절제 — 달빛 */
export const MOON = ["#0c1030", "#1a2458", "#2e4488", "#5a78b8", "#94b4e0", "#c8dcf4", "#eef4ff", "#ffffff"];
export const MOON_SPARKS = ["#ffffff", "#eef4ff", "#c8dcf4", "#94b4e0"];
/** 절제 — 한매(찬 매화 꽃잎) */
export const PLUM = ["#3a1030", "#7a2a58", "#c0608a", "#e8a0bc", "#fad4e2", "#fff6fa"];
/** 한매 꽃잎 12색(leaf-storm leaves = 4색 × 3벌: 흰 매화 · 분홍 매화 · 짙은 홍매) */
export const PETALS = ["#6a5a78", "#b8b0cc", "#eee8f6", "#ffffff", "#7a2a58", "#c0608a", "#f2a8c4", "#ffe2ec", "#4a1030", "#9a2a50", "#e05a80", "#ffb0c4"];
/** 안정 — 고요한 물 */
export const CALM = ["#06161c", "#0c2c38", "#145060", "#25808c", "#4cb4b8", "#94e0dc", "#d8fbf6", "#ffffff"];
/** 안정 — 명경(맑은 거울, 은빛) */
export const MIRROR = ["#0c0e14", "#1c2230", "#2e3648", "#4a5468", "#8a9ab4", "#c4d4ea", "#eef6ff", "#ffffff"];
export const MIRROR_SPARKS = ["#ffffff", "#eef6ff", "#c4f0ec", "#94e0dc"];
