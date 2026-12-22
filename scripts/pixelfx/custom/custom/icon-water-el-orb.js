import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 ① 물방울 구 (이펙트) = water/water-orb
import * as orb from "../water/water-orb.js";
export const meta = { name: "Icon: water orb", desc: "A floating sphere of water.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 3, loop: true, options: { palette: W.WATER, seed: 2 } };
export const create = T.placed([{ fx: orb, x: 0, y: 46, radius: 17, palette: W.WATER }]);
