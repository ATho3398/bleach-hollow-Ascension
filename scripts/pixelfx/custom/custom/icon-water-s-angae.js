import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 안개 잔상 (호로, 이펙트) = ice/frost-breath 물빛 안개 + custom/bite 잔상
import * as br from "../ice/frost-breath.js";
import * as claw from "../melee/claw-swipe.js";
export const meta = { name: "Icon: mist afterimage", desc: "A mist puff with a claw afterimage.", tags: ["icon", "water"], ...ICON, fps: 10, duration: 1.2, loop: true, options: { palette: W.WATER, seed: 11 } };
export const create = T.placed([{ fx: br, x: -34, y: 2, palette: W.WATER, spread: 0.4 }, { fx: claw, x: -38, y: 23, palette: ["#081830","#0e2e5a","#14508c","#1c76bc","#36a2e0","#5a8cb0","#7aa0c0","#9ab8d0"], sparks: W.SPRAY }, { fx: claw, t: 0.15, x: -30, y: 19, palette: W.WATER, sparks: W.SPRAY }]);
