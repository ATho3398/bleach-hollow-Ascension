// 히든 진화체 아이콘 시안 — 폭주형 호로 블록 '광란 할퀴기' (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as claw from "../melee/claw-swipe.js";
export const meta = { name: "Icon: frenzy claw", desc: "Two wild red claw rakes crossing, three rakes in a row.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 1.2, loop: true, options: { palette: T.RAGE, seed: 7 } };
export const create = T.placed([
  { fx: claw, x: -26, y: 30, palette: T.RAGE, sparks: T.RAGE_SPARKS },
  { fx: claw, x: 26, y: 30, flip: true, t: 0.15, palette: T.RAGE, sparks: T.RAGE_SPARKS },
  { fx: claw, x: -20, y: 40, t: 0.3, palette: T.RAGE, sparks: T.RAGE_SPARKS },
]);
