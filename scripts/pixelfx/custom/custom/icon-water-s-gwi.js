import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 귀 (사신, 이펙트) = water/geyser (귀도로 솟는 물기둥)
import * as gey from "../water/geyser.js";
export const meta = { name: "Icon: water kido", desc: "A geyser column blasting up.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 5, loop: true, options: { palette: W.WATER, seed: 4 } };
export const create = T.placed([{ fx: gey, x: 0, y: 20, palette: W.WATER, height: 40 }]);
