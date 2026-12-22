// 흙 속성 아이콘 시안 2판 — 흙 ④ 지진 (일러스트). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: nature/quake + backdrop sky. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as quake from "../nature/quake.js";
export const meta = { name: "Icon: earth el-quake", desc: "Night sky over a floor torn by a glowing rift.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: quake, x: -40, y: 0, reach: 80, palette: E.EARTH, glow: E.EARTH_GLOW },
], { bg: (p) => { E.sky(p); E.ground(p, 4); } });
