// 흙 속성 아이콘 시안 2판 — 진흙 가르기 (일러스트 · 사신(물+흙)). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: water/splash(진흙 색) + melee/sword-slash. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as splash from "../water/splash.js";
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: earth shinigami-water-earth-jinheuk", desc: "A slash through a mud splash.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: splash, x: 0, y: 16, palette: E.MUD },
  { fx: slash, t: 0.2, x: -16, y: 18, radius: 24, palette: E.EARTH_BLADE, sparks: E.EARTH_SPARKS },
], { bg: (p) => E.sky(p) });
