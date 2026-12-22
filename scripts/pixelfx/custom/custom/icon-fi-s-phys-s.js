// 불 속성 아이콘 시안 — 잔불 베기(사신 물공). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as clv from "../melee/heavy-cleave.js";
export const meta = { name: "Icon: fire s-phys-s", desc: "A heavy ember cleave slamming the ground at night.", tags: ["icon", "fire"], ...ICON, fps: 20, duration: 1, loop: true, options: { seed: 5 } };
export const create = F.placed([
  { fx: clv, x: -32, y: 18 },
], { bg: (p) => { F.sky(p); F.ground(p, 18); } });
