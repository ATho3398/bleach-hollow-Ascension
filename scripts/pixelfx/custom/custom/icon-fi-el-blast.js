// 불 속성 아이콘 시안 — 불 ③ 화염 폭발(이펙트). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as ex from "../explosions/small-explosion.js";
export const meta = { name: "Icon: fire el-blast", desc: "A ground blast fireball.", tags: ["icon", "fire"], ...ICON, fps: 20, duration: 1, loop: true, options: { seed: 7 } };
export const create = F.placed([
  { fx: ex, x: 0, y: 20, size: 0.6 },
]);
