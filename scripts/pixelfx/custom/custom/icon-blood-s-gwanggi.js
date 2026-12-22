// 혈 속성 아이콘 시안 — 피의 광기 (혈 능력 4단계) (일러스트). = 붉은 밤하늘 + shadow/eclipse(핏빛 일식) + shadow/shadow-flames. 공용 = _th.js · _bl.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as eclipse from "../shadow/eclipse.js";
import * as flames from "../shadow/shadow-flames.js";
export const meta = { name: "Icon: blood frenzy", desc: "A blood eclipse over red flames.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: B.BLOOD8, seed: 3 } };
export const create = T.placed([
  { fx: eclipse, x: 0, y: -6, palette: B.BLOOD8, pearl: ["#3a0a14", "#a01824", "#ff5a50", "#ff9a8a"] },
  { fx: flames, x: 0, y: 30, palette: B.BLOOD8 },
], { bg: (p) => T.sky(p, B.RED_SKY) });
