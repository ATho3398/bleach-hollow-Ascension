import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as W from "./_wa.js";
// 안개 잔상 (호로, 이펙트) = melee/claw-swipe 잔상 두 겹 + water/splash 물안개
import * as claw from "../melee/claw-swipe.js";
import * as splash from "../water/splash.js";
export const meta = { name: "Icon: mist afterimage", desc: "A claw afterimage over a drifting spray mist.", tags: ["icon", "water"], ...ICON, loop: true, fps: 10, duration: 1.8, options: { palette: W.DEEP, seed: 11 } };
export const create = T.placed([{ fx: splash, x: 0, y: 22, palette: W.DEEP, stone: false }, { fx: claw, t: 0.6, x: -38, y: 23, palette: ["#04122a","#082a52","#0c4680","#1266b0","#1a6a9a","#3a7aa0","#5a8cb0","#7aa0c0"], sparks: W.SPRAY }, { fx: claw, t: 0.75, x: -30, y: 19, palette: W.DEEP, sparks: W.SPRAY }]);
