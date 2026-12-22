import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 창꼬치 이빨 (호로, 이펙트) = ice/ice-lance 물빛 돌진 + custom/bite
import * as lance from "../ice/ice-lance.js";
import * as bite from "./bite.js";
export const meta = { name: "Icon: barracuda fangs", desc: "Fangs closing on a water lance.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 0.8, loop: true, options: { palette: W.WATER, seed: 13 } };
export const create = T.placed([{ fx: lance, x: 22, y: 0, palette: W.WATER }, { fx: bite, x: 4, y: 0, palette: W.WATER }]);
