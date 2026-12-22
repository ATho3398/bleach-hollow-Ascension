// 히든 진화체 아이콘 시안 — 안정형 호로 해방 '칼마'(고요) (일러스트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as drip from "../water/drip.js";
import * as rip from "../water/ripples.js";
export const meta = { name: "Icon: calma", desc: "A night lake: one drop falls, one ring spreads on the still water.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2, loop: true, options: { palette: T.CALM, seed: 17 } };
export const create = T.placed([
  { fx: rip, x: 0, y: 14, palette: T.CALM },
  { fx: drip, x: 0, y: 14, palette: T.CALM },
], { bg: (p) => T.sky(p, ["#145060", 0.25]) });
