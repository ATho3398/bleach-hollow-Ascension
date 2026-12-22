// 독 속성 아이콘 시안 — 독 ⑤ 독버섯 (일러스트). backdrop sky + ground + nature/spore-burst(포자 녹색). 방식 = icon-draft/HOW.md
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as spore from "../nature/spore-burst.js";
export const meta = { name: "Icon: poison spore", desc: "A toadstool puffs a cloud of glowing green spores.", tags: ["icon", "poison"], ...ICON, fps: 10, duration: 3.2, loop: true, options: { palette: T.GREEN, seed: 9 } };
export const create = T.placed([{ fx: spore, x: 0, y: 18, palette: T.GREEN }], { bg: (p) => { T.sky(p); T.ground(p, 16); } });
