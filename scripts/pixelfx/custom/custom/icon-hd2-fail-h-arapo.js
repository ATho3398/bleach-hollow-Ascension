// 히든 진화체 아이콘 시안 — 아라포 — 뒤엉켜라: 엉킨 덩굴. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as snare from "../nature/root-snare.js";
export const meta = { name: "Icon: hd2 fail-h-arapo", desc: "아라포 — 뒤엉켜라: 엉킨 덩굴", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2.7, loop: true, options: { seed: 7 } };
export const create = T.placed([
  { fx: snare, x: 0, y: 16, palette: H.DULL, glow: ["#1c1c24","#42424f","#7d7d8c","#a4a4b2"] },
]);
