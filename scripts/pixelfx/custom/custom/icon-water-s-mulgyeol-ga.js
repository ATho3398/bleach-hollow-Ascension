import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물결 가르기 (호로, 이펙트) = melee/double-slash 물빛 + water/water-jet
import * as ds from "../melee/double-slash.js";
export const meta = { name: "Icon: wave rend", desc: "Crossed slashes in water.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { palette: W.WATER, seed: 6 } };
export const create = T.placed([{ fx: ds, x: -28, y: 20, palette: W.WATER7, sparks: W.SPRAY }]);
