import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 창꼬치 이빨 (호로, 이펙트) = water/water-jet 돌진 물줄기 + custom/bite
import * as jet from "../water/water-jet.js";
import * as bite from "./bite.js";
export const meta = { name: "Icon: barracuda fangs", desc: "Fangs closing on a rushing water jet.", tags: ["icon", "water"], ...ICON, loop: true, fps: 10, duration: 1, options: { palette: W.DEEP, seed: 13 } };
export const create = T.placed([{ fx: jet, x: -30, y: 7, palette: W.DEEP, length: 56 }, { fx: bite, x: 4, y: 0, palette: W.DEEP }]);
