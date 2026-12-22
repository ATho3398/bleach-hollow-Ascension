// 히든 진화체 아이콘 시안 — 각성형 사신 해방 '환혼'(만해 '구사환혼') (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as res from "../holy/resurrection.js";
export const meta = { name: "Icon: hwanhon", desc: "Ash gathers and a soul rises back in dawn light.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 4.8, loop: true, options: { palette: T.DAWN, seed: 6 } };
export const create = T.placed([{ fx: res, x: 0, y: 20, palette: T.DAWN }]);
