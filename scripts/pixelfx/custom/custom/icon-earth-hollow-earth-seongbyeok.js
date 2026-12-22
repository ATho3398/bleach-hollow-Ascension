// 흙 속성 아이콘 시안 2판 — 성벽 부수기 (이펙트 · 호로). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: ice/ice-shatter(돌 색). 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as shatter from "../ice/ice-shatter.js";
export const meta = { name: "Icon: earth hollow-earth-seongbyeok", desc: "A stone block smashed to chunks.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: shatter, x: 0, y: 14, palette: E.EARTH },
]);
