// 혈 속성 아이콘 시안 — 피의 갈증 (혈 능력) (이펙트). = fire/spirit-flame(속이 빈 넋불)을 피 색으로. 공용 = _th.js placed · _bl.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as flame from "../fire/spirit-flame.js";
export const meta = { name: "Icon: bloodlust", desc: "A hollow-hearted flame burning blood red.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 1.6, loop: true, options: { palette: B.BLOOD8, seed: 6 } };
export const create = T.placed([
  { fx: flame, x: 0, y: 22, palette: ["#0c0206", "#1e040c", "#3a0a14", "#6a101c", "#a01824", "#d42a30", "#ff5a50", "#ff9a8a", "#ffe6de"] },
]);
