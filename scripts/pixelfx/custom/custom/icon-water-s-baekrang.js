import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 백랑 가르기 (사신, 일러스트) = water/wave-crash 흰 물살 + melee/heavy-cleave
import * as wave from "../water/wave-crash.js";
import * as cleave from "../melee/heavy-cleave.js";
export const meta = { name: "Icon: white wolf cleave", desc: "A white-foam wave split by a cleave.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 3.2, loop: true, options: { palette: W.WATER, seed: 6 } };
export const create = T.placed([{ fx: wave, x: 22, y: 26, palette: W.WATER }, { fx: cleave, t: 0.75, x: -22, y: 26, palette: W.FOAM, sparks: W.SPRAY }], { bg: (p) => T.sky(p, ["#0e2e5a", 0.25]) });
