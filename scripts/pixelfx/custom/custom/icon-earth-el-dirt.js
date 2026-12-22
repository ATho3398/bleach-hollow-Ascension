// 흙 속성 아이콘 시안 2판 — 흙 ③ 흙 폭발 (이펙트). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: explosions/dirt-explosion. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as dirt from "../explosions/dirt-explosion.js";
export const meta = { name: "Icon: earth el-dirt", desc: "A V of dirt clods thrown up.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 1.6, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: dirt, x: 0, y: 18, palette: E.EARTH, fire: E.EARTH_BLADE },
]);
