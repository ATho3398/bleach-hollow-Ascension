// 독 속성 아이콘 시안 — 「칠보 독침」(사신 t4:poison:special) (이펙트). projectiles/laser-bolt(가는 침 셋, 2판) + impacts/hit-spark, PAL.poison. 방식 = icon-draft/HOW.md
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as bolt from "../projectiles/laser-bolt.js";
import * as spark from "../impacts/hit-spark.js";
export const meta = { name: "Icon: venom needle", desc: "A thin venom needle stabs in, a green spark bursting.", tags: ["icon", "poison"], ...ICON, fps: 10, duration: 0.5, loop: true, options: { palette: T.GREEN, seed: 2 } };
export const create = T.placed([
  { fx: spark, x: 12, y: 8, palette: T.G7 },
  { fx: bolt, x: 4, y: -10, length: 26, palette: T.GREEN },
  { fx: bolt, x: 14, y: 0, length: 32, palette: T.GREEN },
  { fx: bolt, x: 6, y: 10, length: 26, palette: T.GREEN },
]);