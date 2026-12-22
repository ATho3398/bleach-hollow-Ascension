// 불 속성 아이콘 시안 — 잔불 할퀴기(호로 물공). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as dbl from "../melee/double-slash.js";
export const meta = { name: "Icon: fire s-phys-h", desc: "Two crossing claw swipes trailing embers.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { seed: 6 } };
export const create = F.placed([
  { fx: dbl, x: -38, y: 30, palette: F.EMBER, sparks: F.FIRE_SPARKS },
]);
