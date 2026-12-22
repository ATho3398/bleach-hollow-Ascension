// 흙 속성 아이콘 시안 2판 — 바위 자세 (이펙트 · 호로). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: status/petrified + impacts/shield-block. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as shield from "../impacts/shield-block.js";
export const meta = { name: "Icon: earth hollow-earth-bawi", desc: "A stone guard catching a blow.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 1.1, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: shield, x: -26, y: 10, palette: E.EARTH, sparks: E.EARTH_SPARKS },
]);
