// 히든 진화체 아이콘 시안 — 폭주형 사신 블록 '아귀 주먹' (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as hands from "../shadow/grasping-hands.js";
import * as fist from "./fist.js";
export const meta = { name: "Icon: hungry-ghost fist", desc: "A red fist punching out of grasping black hands.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2, loop: true, options: { palette: T.RAGE, seed: 8 } };
export const create = T.placed([
  { fx: hands, x: -14, y: 24, palette: T.RAGE },
  { fx: fist, x: -34, y: 8, t: 1.0, palette: T.RAGE, sparks: T.RAGE_SPARKS, reach: 36 },
]);
