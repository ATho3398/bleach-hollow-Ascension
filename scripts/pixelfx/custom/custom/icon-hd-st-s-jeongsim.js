// 히든 진화체 아이콘 시안 — 안정형 사신 해방 '정심'(만해 '명경정심') (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as shard from "../pickups/crystal-shard.js";
import * as rip from "../water/ripples.js";
export const meta = { name: "Icon: jeongsim", desc: "A clear mirror-bright crystal hanging over still water.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2, loop: true, options: { palette: T.CALM, seed: 18 } };
export const create = T.placed([
  { fx: rip, x: 0, y: 16, palette: T.CALM },
  { fx: shard, x: 0, y: 22, palette: T.MIRROR },
]);
