// 히든 진화체 아이콘 시안 — 허무 호로 — 적막: 흩어져 사라지는 것. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as dis from "../spawn/disintegrate.js";
export const meta = { name: "Icon: hd2 void-h-jeongmak", desc: "허무 호로 — 적막: 흩어져 사라지는 것", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 3.4, loop: true, options: { seed: 5 } };
export const create = T.placed([
  { fx: dis, x: 0, y: 18, palette: H.VOID, accent: ["#3a3a46", "#6a6a78", "#b4b4c0"] },
]);
