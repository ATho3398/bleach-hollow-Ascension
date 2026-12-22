import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 ③ 소용돌이 (이펙트) = water/whirlpool
import * as wp from "../water/whirlpool.js";
export const meta = { name: "Icon: water whirlpool", desc: "A whirlpool from above.", tags: ["icon", "water"], ...ICON, loop: true, fps: 10, duration: 3, options: { palette: W.DEEP, seed: 5 } };
export const create = T.placed([{ fx: wp, x: 0, y: 0, palette: W.DEEP }]);
