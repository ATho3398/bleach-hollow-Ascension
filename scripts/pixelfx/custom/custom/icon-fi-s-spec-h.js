// 불 속성 아이콘 시안 — 꾀는 불빛(호로 고유). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as wisp from "../critters/wisp.js";
export const meta = { name: "Icon: fire s-spec-h", desc: "A fire wisp luring over the dark ground.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 3.2, loop: true, options: { seed: 1 } };
export const create = F.placed([
  { fx: wisp, x: 0, y: 14, hover: 16, palette: F.FIRE7 },
], { bg: (p) => { F.sky(p, ["#1a2a3a", 0.2]); F.ground(p, 14); } });
