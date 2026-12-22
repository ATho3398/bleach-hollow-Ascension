import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 권 (사신, 이펙트) = custom/punch 물빛 + water/splash
import * as punch from "./punch.js";
import * as splash from "../water/splash.js";
export const meta = { name: "Icon: water fist", desc: "A punch impact bursting into a splash.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { palette: W.WATER, seed: 4 } };
export const create = T.placed([{ fx: splash, x: 4, y: 18, palette: W.WATER, stone: false }, { fx: punch, x: 0, y: 0, palette: W.WATER7 }]);
