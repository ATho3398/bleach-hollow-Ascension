// 독 속성 아이콘 시안 — 독 ④ 독늪 (일러스트). backdrop sky(녹색 물든 밤하늘) + nature/toxic-puddle (2판: 독안개 빼서 빛 뭉개짐 줄임). 방식 = icon-draft/HOW.md
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as puddle from "../nature/toxic-puddle.js";
export const meta = { name: "Icon: poison swamp", desc: "A tar pool lit green from inside under a sickly night sky, bubbles popping.", tags: ["icon", "poison"], ...ICON, fps: 10, duration: 4, loop: true, options: { palette: T.GREEN, seed: 2 } };
export const create = T.placed([
  { fx: puddle, x: 0, y: 14, width: 26, palette: T.GREEN, sheen: T.SHEEN },
], { bg: (p) => { T.sky(p, ["#265e18", 0.25]); T.ground(p, 6); } });
