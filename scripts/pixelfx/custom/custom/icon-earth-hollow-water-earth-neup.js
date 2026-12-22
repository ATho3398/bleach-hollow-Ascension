// 흙 속성 아이콘 시안 2판 — 늪 되받기 (이펙트 · 호로(물+흙)). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: water/whirlpool(진흙 색). 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as pool from "../water/whirlpool.js";
export const meta = { name: "Icon: earth hollow-water-earth-neup", desc: "A mud swamp swirl.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: pool, x: 0, y: 4, palette: E.MUD },
]);
