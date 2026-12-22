// 혈 속성 아이콘 시안 — 혈 ② 피 터짐 (이펙트). = custom/bleed-burst(프로젝트 출혈 이펙트). 공용 = _th.js placed · _bl.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as burst from "./bleed-burst.js";
import * as crit from "../impacts/crit-hit.js";
export const meta = { name: "Icon: blood burst", desc: "Blood spraying out of a wound in one go.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { palette: B.BLOOD6, seed: 7 } };
export const create = T.placed([
  { fx: crit, x: -2, y: 26, height: 26, palette: [...B.BLOOD8.slice(0, 6), "#ffc8c0", "#ffffff"] },
  { fx: burst, t: 0.05, x: -10, y: -2, palette: B.BLOOD6 },
]);
