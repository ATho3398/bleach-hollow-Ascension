// 혈 속성 아이콘 시안 — 혈 ① 핏방울 (이펙트). = water/drip 를 피 색으로(웅덩이로 떨어지는 핏방울). 공용 = _th.js placed · _bl.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as drip from "../water/drip.js";
export const meta = { name: "Icon: blood drop", desc: "A blood drop falls and splashes into a pool.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 1.6, loop: true, options: { palette: B.BLOOD8, seed: 1 } };
export const create = T.placed([
  { fx: drip, x: 0, y: 20, height: 30, source: false, palette: B.BLOOD8 },
]);
