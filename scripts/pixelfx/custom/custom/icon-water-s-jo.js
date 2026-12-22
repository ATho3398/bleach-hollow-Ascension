import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 조 (호로, 이펙트) = melee/claw-swipe 깊은 물빛 + water/splash 물방울
import * as claw from "../melee/claw-swipe.js";
import * as splash from "../water/splash.js";
export const meta = { name: "Icon: water claw", desc: "Claw swipe flinging water.", tags: ["icon", "water"], ...ICON, loop: true, fps: 10, duration: 0.9, options: { palette: W.DEEP, seed: 8 } };
export const create = T.placed([{ fx: splash, x: 6, y: 24, palette: W.DEEP, stone: false }, { fx: claw, x: -32, y: 19, palette: W.DEEP, sparks: W.SPRAY }]);
