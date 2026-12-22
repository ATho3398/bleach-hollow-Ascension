// 히든 진화체 아이콘 시안 — 지친 할퀴기 — 힘 빠진 잿빛 발톱 + 졸음. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as claw from "../melee/claw-swipe.js";
import * as sleep from "../status/sleep.js";
export const meta = { name: "Icon: hd2 fail-h-jichin", desc: "지친 할퀴기 — 힘 빠진 잿빛 발톱 + 졸음", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2.4, loop: true, options: { seed: 8 } };
export const create = T.placed([
  { fx: claw, t: 1.0, x: -40, y: 22, palette: H.DULL, sparks: H.DULL_SPARKS },
  { fx: sleep, x: 6, y: 40 },
]);
