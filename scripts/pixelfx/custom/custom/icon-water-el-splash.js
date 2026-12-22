import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 ② 물보라 (이펙트) = water/splash
import * as splash from "../water/splash.js";
export const meta = { name: "Icon: water splash", desc: "A crown splash.", tags: ["icon", "water"], ...ICON, loop: true, fps: 10, duration: 2.5, options: { palette: W.DEEP, seed: 3 } };
export const create = T.placed([{ fx: splash, x: 0, y: 16, palette: W.DEEP, stone: false }]);
