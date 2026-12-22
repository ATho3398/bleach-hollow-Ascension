// 흙 속성 아이콘 시안 2판 — 흙 탄 (이펙트 · 호로). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: nature/boulder(날아가는 바윗덩이). 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as boulder from "../nature/boulder.js";
export const meta = { name: "Icon: earth hollow-earth-tan", desc: "A spinning rock shot shedding dust.", tags: ["icon", "earth"], ...ICON, fps: 40, duration: 0.4, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: boulder, x: -40, y: 40, size: 12, palette: E.EARTH, sparks: E.EARTH_SPARKS },
]);
