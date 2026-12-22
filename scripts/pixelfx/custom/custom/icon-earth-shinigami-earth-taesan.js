// 흙 속성 아이콘 시안 2판 — 태산 내려베기 (일러스트 · 사신). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: impacts/ground-slam + melee/sword-slash. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as slam from "../impacts/ground-slam.js";
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: earth shinigami-earth-taesan", desc: "A downward slash that shakes the mountain.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: slash, t: 0.1, x: -14, y: 12, radius: 26, palette: E.EARTH_BLADE, sparks: E.EARTH_SPARKS },
  { fx: slam, x: 0, y: 16, reach: 40, palette: E.EARTH_BLADE, stone: '#69492a' },
], { bg: (p) => { E.sky(p); E.ground(p, 16); } });
