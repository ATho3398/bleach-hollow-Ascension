// 불 속성 아이콘 시안 — 석양 불꽃(사신 고유). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as flare from "../projectiles/flare.js";
export const meta = { name: "Icon: fire s-spec-s", desc: "A sunset sky with a burning star hanging low over the ground.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 5, loop: true, options: { seed: 5 } };
export const create = F.placed([
  { fx: flare, x: 0, y: 14, height: 26, palette: F.FIRE7 },
], { bg: (p) => { F.sky(p, ["#c2401a", 0.45]); F.ground(p, 14); } });
