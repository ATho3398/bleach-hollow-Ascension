// 불 속성 아이콘 시안 — 불 조(호로). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as claw from "../melee/claw-swipe.js";
export const meta = { name: "Icon: fire s-jo", desc: "Claw swipe in fire.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { seed: 8 } };
export const create = F.placed([
  { fx: claw, x: -37, y: 21, palette: F.FIRE7, sparks: F.FIRE_SPARKS },
]);
