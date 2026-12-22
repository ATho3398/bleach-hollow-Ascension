// 히든 진화체 아이콘 시안 — 둔도 — 그래도 휘두르는 무딘 칼(일러스트). 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as cleave from "../melee/heavy-cleave.js";
export const meta = { name: "Icon: hd2 fail-s-dundo", desc: "둔도 — 그래도 휘두르는 무딘 칼(일러스트)", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 1.9, loop: true, options: { seed: 5 } };
export const create = T.placed([
  { fx: cleave, x: -30, y: 14, palette: H.RUST, stone: "#3a3440" },
], { bg: (p) => { T.sky(p, ["#2a2630", 0.5]); T.ground(p, 14); } });
