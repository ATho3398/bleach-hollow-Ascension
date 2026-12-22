import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 교 (호로, 이펙트) = custom/bite 물빛 + water/splash
import * as bite from "./bite.js";
import * as splash from "../water/splash.js";
export const meta = { name: "Icon: water bite", desc: "Water fangs snapping shut in a splash.", tags: ["icon", "water"], ...ICON, loop: true, fps: 10, duration: 1, options: { palette: W.DEEP, seed: 3 } };
export const create = T.placed([{ fx: splash, t: 0.05, x: 0, y: 24, palette: W.DEEP, stone: false }, { fx: bite, x: 0, y: 0, palette: W.DEEP }]);
