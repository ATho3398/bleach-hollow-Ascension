// 불 속성 아이콘 시안 — 불 권(사신). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as punch from "./punch.js";
import * as ex from "../explosions/small-explosion.js";
export const meta = { name: "Icon: fire s-gwon", desc: "A punch impact bursting into flame.", tags: ["icon", "fire"], ...ICON, fps: 30, duration: 0.5, loop: true, options: { seed: 4 } };
export const create = F.placed([
  { fx: ex, x: 0, y: 12, size: 0.4 },
  { fx: punch, x: 0, y: 0, palette: F.FIRE7 },
]);
