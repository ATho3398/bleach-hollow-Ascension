// 혈 속성 아이콘 시안 — 혈 블록 (기본 블록 · 호로·사신 공통 이름) (이펙트). = shadow/life-steal 의 피 구슬. 공용 = _th.js placed · _bl.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as steal from "../shadow/life-steal.js";
export const meta = { name: "Icon: blood block", desc: "Red orbs of stolen blood whipping home.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 2.2, loop: true, options: { palette: B.BLOOD8, seed: 11 } };
export const create = T.placed([
  { fx: steal, x: -116, y: 36, palette: B.BLOOD8 },
]);
