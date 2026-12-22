// 혈 속성 아이콘 시안 — 피 튀기기 (호로 물공 블록, 넉백) (이펙트). = melee/claw-swipe + custom/bleed-burst. 공용 = _th.js placed · _bl.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as claw from "../melee/claw-swipe.js";
import * as burst from "./bleed-burst.js";
export const meta = { name: "Icon: blood claw", desc: "Claw swipe throwing blood.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { palette: B.BLOOD8, seed: 8 } };
export const create = T.placed([
  { fx: claw, x: -40, y: 18, palette: B.BLOOD8, sparks: B.BLOOD_SPARKS },
  { fx: burst, t: 0.2, x: -8, y: -8, palette: B.BLOOD6 },
]);
