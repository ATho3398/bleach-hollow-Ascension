// 불 속성 아이콘 시안 — 불칼 베기(사신 고유). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as blade from "./katana-blade-diag.js";
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: fire s-mix-s", desc: "A flaming katana blade laid diagonally.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 1.2, loop: true, options: { seed: 4 } };
export const create = F.placed([
  { fx: slash, x: -18, y: 25, radius: 24, palette: F.FIRE7, sparks: F.FIRE_SPARKS },
  { fx: blade, x: 0, y: 0, zoom: 0.8 },
]);
