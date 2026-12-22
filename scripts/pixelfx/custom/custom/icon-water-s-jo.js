import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 조 (호로, 이펙트) = melee/claw-swipe 물빛 + water/drip
import * as claw from "../melee/claw-swipe.js";
export const meta = { name: "Icon: water claw", desc: "Claw swipe in water.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { palette: W.WATER, seed: 8 } };
export const create = T.placed([{ fx: claw, x: -32, y: 19, palette: W.WATER, sparks: W.SPRAY }]);
