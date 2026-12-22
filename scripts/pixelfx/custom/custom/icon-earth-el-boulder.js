// 흙 속성 아이콘 시안 2판 — 흙 ② 낙석 (이펙트). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: nature/boulder. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as boulder from "../nature/boulder.js";
export const meta = { name: "Icon: earth el-boulder", desc: "A boulder smashing into the floor and bursting into chunks.", tags: ["icon", "earth"], ...ICON, fps: 20, duration: 1.4, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: boulder, x: -118, y: 14, size: 13, palette: E.STONE, sparks: E.EARTH_SPARKS },
]);
