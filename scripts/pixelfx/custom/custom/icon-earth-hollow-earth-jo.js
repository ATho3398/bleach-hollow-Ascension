// 흙 속성 아이콘 시안 2판 — 흙 조 (이펙트 · 호로). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: melee/claw-swipe + nature/boulder. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as claw from "../melee/claw-swipe.js";
export const meta = { name: "Icon: earth hollow-earth-jo", desc: "Earth claw swipe.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 1.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: claw, x: -26, y: 14, palette: E.EARTH_BLADE, sparks: E.EARTH_SPARKS },
]);
