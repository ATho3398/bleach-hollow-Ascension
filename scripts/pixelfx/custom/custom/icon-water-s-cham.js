import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 참 (사신, 이펙트) = melee/sword-slash 물빛
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: water cut", desc: "Sword slash in water.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 0.75, loop: true, options: { palette: W.WATER, seed: 2 } };
export const create = T.placed([{ fx: slash, x: -14, y: 22, radius: 24, palette: W.WATER7, sparks: W.SPRAY }]);
