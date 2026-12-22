import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 권 (사신, 이펙트) = custom/punch 물빛 + water/splash
import * as punch from "./punch.js";
import * as splash from "../water/splash.js";
export const meta = { name: "Icon: water fist", desc: "A punch impact bursting into a splash.", tags: ["icon", "water"], ...ICON, loop: true, fps: 10, duration: 0.9, options: { palette: W.DEEP, seed: 4 } };
export const create = T.placed([{ fx: splash, x: 0, y: 20, palette: W.DEEP, stone: false }, { fx: punch, x: 0, y: -2, palette: W.DEEP7 }]);
