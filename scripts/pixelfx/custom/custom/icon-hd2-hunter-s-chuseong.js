// 히든 진화체 아이콘 시안 — 추성 — 별이 지는 쪽으로 쫓는 유성(일러스트). 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as stars from "../weather/shooting-stars.js";
import * as fall from "../arcane/star-fall.js";
export const meta = { name: "Icon: hd2 hunter-s-chuseong", desc: "추성 — 별이 지는 쪽으로 쫓는 유성(일러스트)", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2.5, loop: true, options: { seed: 4 } };
export const create = T.placed([
  { fx: stars, x: -100, y: 60 },
  { fx: fall, x: 0, y: 80, palette: ["#2a1c08","#5a3e10","#9a6c18","#d8a428","#ffd84a","#ff9a8a","#fffbe6","#ffffff"] },
]);
