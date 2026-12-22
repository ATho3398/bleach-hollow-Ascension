// 히든 진화체 아이콘 시안 — 카사도르 — 달밤에 목을 거두는 낫(일러스트). 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as clouds from "../weather/clouds.js";
import * as scythe from "../melee/scythe-reap.js";
export const meta = { name: "Icon: hd2 hunter-h-casador", desc: "카사도르 — 달밤에 목을 거두는 낫(일러스트)", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2.1, loop: true, options: { seed: 13 } };
export const create = T.placed([
  { fx: clouds, x: -80, y: 116 },
  { fx: scythe, x: -4, y: 16, palette: H.HUNT },
], { bg: (p) => T.sky(p) });
