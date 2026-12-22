// 히든 진화체 아이콘 시안 — 아르코이리스 — 무지개 오로라(일러스트). 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as aurora from "../weather/aurora.js";
export const meta = { name: "Icon: hd2 complete-h-arco", desc: "아르코이리스 — 무지개 오로라(일러스트)", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 3.0, loop: true, options: { seed: 3 } };
export const create = T.placed([
  { fx: aurora, x: 16, y: 146, palette: H.AUR_R, upper: H.AUR_R },
  { fx: aurora, x: 60, y: 140, palette: H.AUR_G, upper: H.AUR_G },
  { fx: aurora, x: -30, y: 150, palette: H.AUR_B, upper: H.AUR_B },
], { bg: (p) => T.sky(p) });
