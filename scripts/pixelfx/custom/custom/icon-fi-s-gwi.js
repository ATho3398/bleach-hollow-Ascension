// 불 속성 아이콘 시안 — 불 귀(사신). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as ring from "../fire/fire-ring.js";
export const meta = { name: "Icon: fire s-gwi", desc: "A kido ring of fire racing out along the floor.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 3, loop: true, options: { seed: 5 } };
export const create = F.placed([
  { fx: ring, x: 0, y: 8, reach: 22 },
]);
