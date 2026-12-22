import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 물 탄 (호로, 이펙트) = water/water-jet 물줄기 + 끝에 water/water-orb 물 덩어리
import * as jet from "../water/water-jet.js";
import * as orb from "../water/water-orb.js";
export const meta = { name: "Icon: water shot", desc: "A ball of water riding a pressurised jet.", tags: ["icon", "water"], ...ICON, loop: true, fps: 10, duration: 1, options: { palette: W.DEEP, seed: 3 } };
export const create = T.placed([{ fx: jet, x: -30, y: 6, palette: W.DEEP, length: 40 }, { fx: orb, x: 12, y: 52, radius: 9, palette: W.DEEP }]);
