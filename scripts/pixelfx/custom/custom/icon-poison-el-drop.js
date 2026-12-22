// 독 속성 아이콘 시안 — 독 ① 독 구슬 (이펙트). water/water-orb 를 그대로 불러 PAL.poison 으로(1판 water/drip 은 방울이 너무 작아 교체). 방식 = icon-draft/HOW.md
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as orb from "../water/water-orb.js";
export const meta = { name: "Icon: poison orb", desc: "A floating sphere of venom, swirling and dripping.", tags: ["icon", "poison"], ...ICON, fps: 10, duration: 3, loop: true, options: { palette: T.GREEN, seed: 2 } };
export const create = T.placed([{ fx: orb, x: 0, y: 44, radius: 14, palette: T.GREEN }]);
