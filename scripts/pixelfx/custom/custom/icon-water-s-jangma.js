import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 장마 일섬 (사신, 일러스트) = weather/rain + melee/sword-slash
import * as rain from "../weather/rain.js";
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: monsoon flash", desc: "A slash through driving rain.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 2, loop: true, options: { palette: W.WATER, seed: 4 } };
export const create = T.placed([{ fx: rain, x: 0, y: 24, density: 3 }, { fx: slash, t: 0.5, x: -14, y: 22, radius: 24, palette: W.WATER7, sparks: W.SPRAY }], { bg: (p) => T.sky(p) });
