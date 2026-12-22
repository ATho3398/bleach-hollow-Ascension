// 히든 진화체 아이콘 시안 — 헛손질 — 허공을 가른 잿빛 베기 + 어질어질. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as slash from "../melee/sword-slash.js";
import * as conf from "../status/confused.js";
export const meta = { name: "Icon: hd2 fail-s-heotson", desc: "헛손질 — 허공을 가른 잿빛 베기 + 어질어질", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2.4, loop: true, options: { seed: 2 } };
export const create = T.placed([
  { fx: slash, t: 1.0, x: -14, y: 22, radius: 22, palette: H.DULL, sparks: H.DULL_SPARKS },
  { fx: conf, x: 2, y: 44 },
]);
