// 히든 진화체 아이콘 시안 — 나다 — 무: 모든 걸 삼키는 검은 구멍. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as hole from "../shadow/void-orb.js";
export const meta = { name: "Icon: hd2 void-h-nada", desc: "나다 — 무: 모든 걸 삼키는 검은 구멍", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 4.0, loop: true, options: { seed: 4 } };
export const create = T.placed([
  { fx: hole, x: 0, y: 62, palette: ["#000000", "#0c0c10", "#1c1c24", "#34343e", "#5a5a66", "#8e8e9a", "#cfcfd8", "#ffffff"] },
]);
