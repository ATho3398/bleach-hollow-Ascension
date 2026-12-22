// 흙 속성 아이콘 시안 2판 — 흙 귀 (이펙트 · 사신). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: arcane/rune-circle + nature/earth-spike. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as rune from "../arcane/rune-circle.js";
import * as spike from "../nature/earth-spike.js";
export const meta = { name: "Icon: earth shinigami-earth-gwi", desc: "Kido circle with a stone spike rising.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 1.6, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: rune, x: 0, y: 14, palette: E.EARTH },
  { fx: spike, x: 0, y: 16, height: 34, palette: E.EARTH, glow: E.EARTH_GLOW },
]);
