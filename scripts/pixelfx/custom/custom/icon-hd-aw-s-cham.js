// 히든 진화체 아이콘 시안 — 각성형 사신 블록 '환혼 베기' (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as soul from "../spawn/soul-rise.js";
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: soul-return slash", desc: "A dawn-gold slash, a soul rising back out of it.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 1.6, loop: true, options: { palette: T.DAWN, seed: 4 } };
export const create = T.placed([
  { fx: soul, x: 4, y: 22, palette: T.SOUL, height: 36 },
  { fx: slash, x: -30, y: 26, t: 0.85, palette: T.DAWN, sparks: T.DAWN_SPARKS, radius: 30 },
]);
