// 히든 진화체 아이콘 시안 — 절제형 호로 블록 '달빛 탄' (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as orb from "../arcane/arcane-orb.js";
export const meta = { name: "Icon: moonlight shot", desc: "A pale moon-glass orb, rings of light turning round it.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2.4, loop: true, options: { palette: T.MOON, seed: 11 } };
export const create = T.placed([{ fx: orb, x: 0, y: 52, palette: T.MOON }]);
