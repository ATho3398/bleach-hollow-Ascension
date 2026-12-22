// 히든 진화체 아이콘 시안 — 절제형 사신 블록 '한매 꽃잎' (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as leaf from "../nature/leaf-storm.js";
export const meta = { name: "Icon: cold plum petals", desc: "A whirl of pale plum petals.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2, loop: true, options: { palette: T.PLUM, seed: 12 } };
export const create = T.placed([{ fx: leaf, x: 0, y: 20, palette: T.MOON, leaves: T.PETALS }]);
