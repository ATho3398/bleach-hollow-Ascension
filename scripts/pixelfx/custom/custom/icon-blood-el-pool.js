// 혈 속성 아이콘 시안 — 혈 ⑤ 피 웅덩이 (일러스트). = backdrop sky·ground + water/ripples(웅덩이) + water/drip(떨어지는 피). 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as ripples from "../water/ripples.js";
import * as drip from "../water/drip.js";
export const meta = { name: "Icon: blood pool", desc: "Blood dripping into a pool on stone.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 1.6, loop: true, options: { palette: B.BLOOD8, seed: 4 } };
export const create = T.placed([
  { fx: ripples, x: 0, y: 14, palette: B.BLOOD8 },
  { fx: drip, x: 0, y: 14, height: 34, palette: B.BLOOD8 },
], { bg: (p) => { T.sky(p, B.RED_SKY); T.ground(p, 8); } });
