// 흙 속성 아이콘 시안 2판 — 흙 ⑤ 땅 울림 (일러스트). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: impacts/ground-slam + backdrop sky. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as slam from "../impacts/ground-slam.js";
export const meta = { name: "Icon: earth el-slam", desc: "Ground slam: cracks, dust and rocks under the night sky.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: slam, x: 0, y: 14, reach: 40, palette: E.EARTH_BLADE, stone: '#69492a' },
], { bg: (p) => E.sky(p) });
