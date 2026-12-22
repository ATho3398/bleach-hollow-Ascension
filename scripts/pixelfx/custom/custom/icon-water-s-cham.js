import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 참 (사신, 이펙트) = melee/sword-slash 깊은 물빛 + water/water-jet 물살
import * as slash from "../melee/sword-slash.js";
import * as splash from "../water/splash.js";
export const meta = { name: "Icon: water cut", desc: "Sword slash trailing water.", tags: ["icon", "water"], ...ICON, loop: true, fps: 10, duration: 1.2, options: { palette: W.DEEP, seed: 2 } };
export const create = T.placed([{ fx: splash, x: 8, y: 26, palette: W.DEEP, stone: false }, { fx: slash, t: 0.25, x: -14, y: 22, radius: 24, palette: W.DEEP7, sparks: W.SPRAY }]);
