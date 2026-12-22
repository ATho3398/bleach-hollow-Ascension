// 흙 속성 아이콘 시안 2판 — 흙 교 (이펙트 · 호로). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: custom/bite. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as bite from "./bite.js";
export const meta = { name: "Icon: earth hollow-earth-gyo", desc: "Stone jaws snapping.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 1.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: bite, x: 3, y: 0, palette: E.EARTH },
]);
