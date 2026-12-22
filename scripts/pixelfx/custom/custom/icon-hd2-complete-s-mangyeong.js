// 히든 진화체 아이콘 시안 — 만화경 — 무지개 마법진. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as sun from "../holy/sunburst.js";
export const meta = { name: "Icon: hd2 complete-s-mangyeong", desc: "만화경 — 무지개 마법진", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 4.0, loop: true, options: { seed: 8 } };
export const create = T.placed([
  { fx: sun, x: 0, y: 0, rays: 12, palette: H.RAINBOW },
]);
