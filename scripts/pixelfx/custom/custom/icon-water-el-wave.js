import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 ④ 큰 파도 (일러스트) = water/wave-crash + backdrop sky
import * as wave from "../water/wave-crash.js";
export const meta = { name: "Icon: water wave", desc: "A curling wave under the night sky.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 3.2, loop: true, options: { palette: W.WATER, seed: 6 } };
export const create = T.placed([{ fx: wave, x: 18, y: 26, palette: W.WATER }], { bg: (p) => T.sky(p, ["#0e2e5a", 0.25]) });
