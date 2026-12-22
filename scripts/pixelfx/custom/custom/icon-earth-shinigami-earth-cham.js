// 흙 속성 아이콘 시안 2판 — 흙 참 (이펙트 · 사신). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: melee/sword-slash. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: earth shinigami-earth-cham", desc: "Earth sword slash.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 1.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: slash, x: -20, y: 26, radius: 26, palette: E.EARTH_BLADE, sparks: E.EARTH_SPARKS },
]);
