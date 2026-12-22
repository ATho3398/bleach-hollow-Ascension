// 히든 진화체 아이콘 시안 — 안정형 호로 블록 '잔잔한 탄' (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as orb from "../water/water-orb.js";
import * as rip from "../water/ripples.js";
export const meta = { name: "Icon: calm shot", desc: "A still water orb hovering over spreading rings.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2, loop: true, options: { palette: T.CALM, seed: 15 } };
export const create = T.placed([
  { fx: rip, x: 0, y: 17, palette: T.CALM },
  { fx: orb, x: 0, y: 46, palette: T.CALM, radius: 12 },
]);
