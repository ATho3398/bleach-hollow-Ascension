// 혈 속성 아이콘 시안 — 저장 혈 블록 (호로 4단계 고정 혈 블록: 받은 피해를 담아 터뜨림) (이펙트). = pickups/potion 을 피 색으로. 공용 = _th.js · _bl.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as potion from "../pickups/potion.js";
export const meta = { name: "Icon: blood vessel", desc: "A flask filled with blood.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: B.BLOOD8, seed: 5 } };
export const create = T.placed([
  { fx: potion, x: 0, y: 18, palette: B.BLOOD8 },
]);
