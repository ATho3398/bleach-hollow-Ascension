// 불 속성 아이콘 시안 — 숯불 물기(호로 고유). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as bite from "./bite.js";
import * as camp from "../fire/campfire.js";
export const meta = { name: "Icon: fire s-mix-h", desc: "Fangs biting down over glowing coals.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 1, loop: true, options: { seed: 3 } };
export const create = F.placed([
  { fx: camp, x: 0, y: 30, height: 7 },
  { fx: bite, x: 0, y: -8, palette: F.LAVA },
]);
