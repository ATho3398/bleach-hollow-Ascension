import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물결 베기 (사신, 일러스트) = water/ripples 밤 수면 + melee/sword-slash
import * as rip from "../water/ripples.js";
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: wave cut", desc: "A slash over rippling water.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 2, loop: true, options: { palette: W.WATER, seed: 2 } };
export const create = T.placed([{ fx: rip, x: 0, y: 8, palette: W.WATER }, { fx: slash, t: 0.3, x: -16, y: 30, radius: 24, palette: W.WATER7, sparks: W.SPRAY }], { bg: (p) => T.sky(p) });
