// 독 속성 아이콘 시안 — 「독 블록」(호로·사신 같은 이름, traits t-poison) (이펙트). pickups/potion 을 그대로 불러 PAL.poison 으로. 방식 = icon-draft/HOW.md
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as potion from "../pickups/potion.js";
export const meta = { name: "Icon: poison block", desc: "A flask of glowing venom, bubbling.", tags: ["icon", "poison"], ...ICON, fps: 10, duration: 2.4, loop: true, options: { palette: T.GREEN, seed: 5 } };
export const create = T.placed([{ fx: potion, x: 0, y: 20, palette: T.GREEN }]);
