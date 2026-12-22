// 불 속성 아이콘 시안 — 불 탄(호로). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as cero from "./cero.js";
export const meta = { name: "Icon: fire s-tan", desc: "A fire cero beam fired diagonally.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 1, loop: true, options: { seed: 6 } };
export const create = F.placed([
  { fx: cero, x: -20, y: 20, angle: -0.785, palette: F.FIRE7 },
]);
