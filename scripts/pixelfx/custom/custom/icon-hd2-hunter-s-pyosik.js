// 히든 진화체 아이콘 시안 — 표식 주먹 — 주먹 + 과녁 표식. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as fist from "./fist.js";
import * as crit from "../impacts/crit-hit.js";
export const meta = { name: "Icon: hd2 hunter-s-pyosik", desc: "표식 주먹 — 주먹 + 과녁 표식", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { seed: 4 } };
export const create = T.placed([
  { fx: fist, x: -30, y: 16, reach: 40, palette: H.HUNT, sparks: H.HUNT_SPARKS },
  { fx: crit, t: 0.3, x: 10, y: 4, height: 9, palette: H.HUNT },
]);
