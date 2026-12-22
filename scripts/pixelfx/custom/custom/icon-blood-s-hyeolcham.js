// 혈 속성 아이콘 시안 — 혈참 (사신 물공 블록) (이펙트). = melee/sword-slash + custom/bleed-burst. 공용 = _th.js placed · _bl.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as slash from "../melee/sword-slash.js";
import * as burst from "./bleed-burst.js";
export const meta = { name: "Icon: blood cut", desc: "Sword slash in blood red, blood spraying off the cut.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { palette: B.BLOOD8, seed: 2 } };
export const create = T.placed([
  { fx: slash, x: -14, y: 22, radius: 24, palette: B.BLOOD8, sparks: B.BLOOD_SPARKS },
  { fx: burst, t: 0.2, x: 0, y: 0, palette: B.BLOOD6 },
]);
