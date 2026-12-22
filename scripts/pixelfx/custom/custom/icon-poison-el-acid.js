// 독 속성 아이콘 시안 — 독 ② 산성 튀김 (이펙트). nature/acid-splash 를 그대로 불러 PAL.poison 으로. 방식 = icon-draft/HOW.md
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as acid from "../nature/acid-splash.js";
export const meta = { name: "Icon: poison acid", desc: "A gob of acid bursts into a crown and spatters.", tags: ["icon", "poison"], ...ICON, fps: 10, duration: 2.8, loop: true, options: { palette: T.GREEN, seed: 6 } };
export const create = T.placed([{ fx: acid, x: 0, y: 10, palette: T.GREEN }]);
