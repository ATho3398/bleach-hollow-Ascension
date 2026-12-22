// 히든 진화체 아이콘 시안 — 사냥 할퀴기 — 핏빛 발톱 + 표식 섬광. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as claw from "../melee/claw-swipe.js";
import * as crit from "../impacts/crit-hit.js";
export const meta = { name: "Icon: hd2 hunter-h-sanyang", desc: "사냥 할퀴기 — 핏빛 발톱 + 표식 섬광", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { seed: 8 } };
export const create = T.placed([
  { fx: claw, x: -40, y: 18, palette: H.HUNT, sparks: H.HUNT_SPARKS },
  { fx: crit, t: 0.1, x: 10, y: 0, height: 5, palette: H.HUNT },
]);
