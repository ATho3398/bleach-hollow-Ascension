// 불 속성 아이콘 시안 — 불 ④ 운석(일러스트). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as met from "../fire/meteor.js";
export const meta = { name: "Icon: fire el-meteor", desc: "A burning rock streaking down a night sky onto rocky ground.", tags: ["icon", "fire"], ...ICON, fps: 20, duration: 1.5, loop: true, options: { seed: 9 } };
export const create = F.placed([
  { fx: met, x: 14, y: 16 },
], { bg: (p) => { F.sky(p); F.ground(p, 16); } });
