// 혈 속성 아이콘 시안 — 혈 ④ 핏빛 달 (일러스트). = weather/clouds(달밤) + backdrop sky 를 붉게. 공용 = _th.js placed · sky · _bl.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as B from "./_bl.js";
import * as clouds from "../weather/clouds.js";
export const meta = { name: "Icon: blood moon", desc: "Clouds drifting past a red moon.", tags: ["icon", "blood"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: B.BLOOD8, seed: 3 } };
export const create = T.placed([
  { fx: clouds, x: -80, y: 116, palette: ["#0c0408", "#160610", "#200a14", "#2e0e1a", "#421420", "#64202a", "#c0404a", "#ffd8d0"] },
], { bg: (p) => T.sky(p, B.RED_SKY) });
