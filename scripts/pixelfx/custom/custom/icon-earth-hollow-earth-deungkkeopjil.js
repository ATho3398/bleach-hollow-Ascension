// 흙 속성 아이콘 시안 2판 — 등껍질 반사 (이펙트 · 호로). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: scifi/force-field(돌 색) + impacts/ricochet. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as field from "../scifi/force-field.js";
export const meta = { name: "Icon: earth hollow-earth-deungkkeopjil", desc: "A shell dome deflecting shots.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: field, x: 0, y: 18, radius: 20, palette: E.EARTH, sparks: E.EARTH_SPARKS },
]);
