// 흙 속성 아이콘 시안 2판 — 굳은 장벽 (일러스트 · 사신). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: nature/earth-spike ×3 + backdrop. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as spike from "../nature/earth-spike.js";
export const meta = { name: "Icon: earth shinigami-earth-jangbyeok", desc: "A wall of stone spikes.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 1.6, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: spike, x: -14, y: 16, height: 26, palette: E.EARTH, glow: E.EARTH_GLOW },
  { fx: spike, x: 14, y: 16, height: 26, palette: E.EARTH, glow: E.EARTH_GLOW },
  { fx: spike, x: 0, y: 18, height: 36, palette: E.EARTH, glow: E.EARTH_GLOW },
], { bg: (p) => E.sky(p) });
