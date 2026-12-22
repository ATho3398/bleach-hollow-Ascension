// 독 속성 아이콘 시안 — 「맹독 송곳니」(호로 t4:poison:special) (이펙트). custom/bite(물어뜯기) (2판: 산성 튀김 빼고 이빨만), PAL.poison. 방식 = icon-draft/HOW.md
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as bite from "./bite.js";
export const meta = { name: "Icon: venom fang", desc: "Green fangs snap shut, venom spattering.", tags: ["icon", "poison"], ...ICON, fps: 10, duration: 0.6, loop: true, options: { palette: T.GREEN, seed: 31 } };
export const create = T.placed([
  { fx: bite, x: 0, y: 0, palette: T.GREEN },
]);
