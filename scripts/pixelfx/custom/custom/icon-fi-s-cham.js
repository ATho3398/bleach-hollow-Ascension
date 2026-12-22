// 불 속성 아이콘 시안 — 불 참(사신). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: fire s-cham", desc: "Sword slash in fire.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 0.75, loop: true, options: { seed: 2 } };
export const create = F.placed([
  { fx: slash, x: -18, y: 25, radius: 24, palette: F.FIRE7, sparks: F.FIRE_SPARKS },
]);
