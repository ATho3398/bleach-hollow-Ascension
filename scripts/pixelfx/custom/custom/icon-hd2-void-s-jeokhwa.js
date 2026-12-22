// 히든 진화체 아이콘 시안 — 허무 사신(적화): 빛 빠진 잿빛 꽃이 피어남. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as bloom from "../nature/healing-bloom.js";
export const meta = { name: "Icon: hd2 void-s-jeokhwa", desc: "허무 사신 — nature/healing-bloom 잿빛 꽃", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 3.3, loop: true, options: { seed: 16 } };
export const create = T.placed([
  { fx: bloom, x: 0, y: 30, palette: H.VOID, petal: ["#20202a", "#6a6a78", "#b4b4c0", "#f4f4f8"], heart: ["#08080c", "#20202a", "#3a3a46", "#6a6a78"] },
]);
