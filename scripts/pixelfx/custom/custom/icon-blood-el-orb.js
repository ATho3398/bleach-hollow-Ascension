// 혈 속성 아이콘 시안 — 혈 ③ 피 구슬 (이펙트). = water/water-orb 를 피 색으로. 공용 = _th.js placed · _bl.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as orb from "../water/water-orb.js";
export const meta = { name: "Icon: blood orb", desc: "A sloshing orb of blood.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: B.BLOOD8, seed: 2 } };
export const create = T.placed([
  { fx: orb, x: 3, y: 47, radius: 15, palette: B.BLOOD8 },
]);
