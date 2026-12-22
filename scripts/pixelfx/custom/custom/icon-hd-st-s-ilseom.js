// 히든 진화체 아이콘 시안 — 안정형 사신 블록 '명경 일섬' (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as slash from "../melee/sword-slash.js";
import * as rip from "../water/ripples.js";
export const meta = { name: "Icon: clear-mirror flash", desc: "One clean silver slash over still, mirror-flat water.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 0.8, loop: true, options: { palette: T.MIRROR, seed: 16 } };
export const create = T.placed([
  { fx: rip, x: 0, y: 16, palette: T.CALM },
  { fx: slash, x: -30, y: 26, palette: T.MIRROR, sparks: T.MIRROR_SPARKS, radius: 34 },
]);
