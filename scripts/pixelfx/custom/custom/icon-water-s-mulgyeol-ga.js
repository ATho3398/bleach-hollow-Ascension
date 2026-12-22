import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물결 가르기 (호로, 이펙트) = melee/double-slash 물빛 + water/splash
import * as ds from "../melee/double-slash.js";
import * as splash from "../water/splash.js";
export const meta = { name: "Icon: wave rend", desc: "Crossed slashes throwing water.", tags: ["icon", "water"], ...ICON, loop: true, fps: 10, duration: 0.9, options: { palette: W.DEEP, seed: 6 } };
export const create = T.placed([{ fx: splash, x: 0, y: 26, palette: W.DEEP, stone: false }, { fx: ds, x: -28, y: 20, palette: W.DEEP7, sparks: W.SPRAY }]);
