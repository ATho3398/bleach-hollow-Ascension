import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 탄 (호로, 이펙트) = projectiles/plasma-shot 물빛
import * as shot from "../projectiles/plasma-shot.js";
export const meta = { name: "Icon: water shot", desc: "A water bullet shedding droplets.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 0.8, loop: true, options: { palette: W.WATER, seed: 3 } };
export const create = T.placed([{ fx: shot, x: 14, y: 0, palette: W.WATER, size: 9 }]);
