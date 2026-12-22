// 불 속성 아이콘 시안 2판 — 용암 웅덩이(이펙트). 사용자 2026-12-22 "기본 블록 공격모션은 필요 없고, 새로운 도트 그림들이 필요해".
// HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as pd from "../nature/toxic-puddle.js";
export const meta = { name: "Icon: fire n-lava", desc: "A pool of molten rock lit from inside, crust drifting on it.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 4, loop: true, options: { seed: 2 } };
export const create = F.placed([
  { fx: pd, x: 0, y: 16, width: 46, palette: ["#0a0406", "#1a0808", "#2e0c0a", "#4a120c", "#7a1c0e", "#c43a12", "#ff8a2a", "#ffe27a"], sheen: ["#3a0c0c", "#7a1a10", "#c4501a", "#ffb050"] },
]);
