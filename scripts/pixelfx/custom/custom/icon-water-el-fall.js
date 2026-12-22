import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 ⑤ 폭포 (일러스트) = water/waterfall + backdrop sky
import * as fall from "../water/waterfall.js";
export const meta = { name: "Icon: water fall", desc: "A waterfall pouring from a rock.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 2, loop: true, options: { palette: W.WATER, seed: 5 } };
export const create = T.placed([{ fx: fall, x: 0, y: 30, palette: W.WATER, height: 44 }], { bg: (p) => T.sky(p) });
