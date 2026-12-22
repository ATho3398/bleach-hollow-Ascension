// 흙 속성 아이콘 시안 2판 추가 — 흙 ⑦ 노을 초원 균열 (일러스트). 사용자 2026-12-22 "땅은 좋다. 이제 그 넓은 초원 그리고 거기 지진난거처럼 땅 갈라진거 그려진 장면도 그리고, 후보 5개만 더그려봐"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: weather/fireflies(초원) ×3 + nature/quake + backdrop sky(노을빛). 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as ff from "../weather/fireflies.js";
import * as quake from "../nature/quake.js";
export const meta = { name: "Icon: earth el-meadow-dusk", desc: "A dusk meadow split by an earthquake.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: ff, x: 30, y: 6, palette: E.MOTES, grass: E.GRASS_DUSK },
  { fx: ff, x: -20, y: 15, palette: E.MOTES, grass: E.GRASS_DUSK },
  { fx: ff, x: 60, y: 24, palette: E.MOTES, grass: E.GRASS_DUSK },
  { fx: quake, x: -36, y: 14, reach: 80, palette: E.EARTH, glow: E.EARTH_GLOW },
], { bg: (p) => E.sky(p, ['#c8703a', 0.45]) });
