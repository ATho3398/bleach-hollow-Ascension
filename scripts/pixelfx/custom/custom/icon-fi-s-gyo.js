// 불 속성 아이콘 시안 — 불 교(호로). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as bite from "./bite.js";
export const meta = { name: "Icon: fire s-gyo", desc: "Fangs snapping shut in fire.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 1, loop: true, options: { seed: 3 } };
export const create = F.placed([
  { fx: bite, x: 0, y: 0, palette: F.FIRE7 },
]);
