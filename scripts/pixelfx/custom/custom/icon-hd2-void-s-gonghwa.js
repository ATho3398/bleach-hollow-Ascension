// 히든 진화체 아이콘 시안 — 공화 — 허공에 피었다 지는 꽃(일러스트). 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as clouds from "../weather/clouds.js";
import * as petals from "../weather/cherry-blossoms.js";
export const meta = { name: "Icon: hd2 void-s-gonghwa", desc: "공화 — 허공에 피었다 지는 꽃(일러스트)", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 3.0, loop: true, options: { seed: 12 } };
export const create = T.placed([
  { fx: clouds, x: -80, y: 116, palette: ["#0a0a0e", "#121218", "#1c1c24", "#2a2a34", "#3e3e4a", "#5a5a66", "#b4b4c0", "#f4f4f8"] },
  { fx: petals, x: -100, y: 60, palette: ["#2a2028", "#5a4450", "#8e7080", "#c4a8b4", "#eee0e6", "#ffffff"] },
], { bg: (p) => T.sky(p, ["#000000", 0.4]) });
