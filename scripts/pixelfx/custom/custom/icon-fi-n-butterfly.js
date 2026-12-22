// 불 속성 아이콘 시안 2판 — 불나비(이펙트). 사용자 2026-12-22 "기본 블록 공격모션은 필요 없고, 새로운 도트 그림들이 필요해".
// HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as bf from "./hell-butterfly.js";
export const meta = { name: "Icon: fire n-butterfly", desc: "A butterfly with ember-spotted wings, beating in place.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 3.2, loop: true, options: { seed: 1 } };
export const create = F.placed([
  { fx: bf, x: 0, y: 0, still: true, palette: ["#050308", "#120808", "#1f0c0c", "#2e1010", "#4a1414", "#c43a12", "#ffd27a"], spots: ["#4a1118", "#cc3a1a", "#ff8a2a", "#ffe27a"] },
]);
