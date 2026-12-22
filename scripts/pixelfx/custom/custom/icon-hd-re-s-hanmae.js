// 히든 진화체 아이콘 시안 — 절제형 사신 해방 '한매'(만해 '설중매향') (일러스트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as snow from "../weather/snow.js";
import * as bloom from "../nature/healing-bloom.js";
export const meta = { name: "Icon: hanmae", desc: "A plum blossom opening in falling snow on a winter night.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 4, loop: true, options: { palette: T.PLUM, seed: 14 } };
export const create = T.placed([
  { fx: snow, x: 0, y: 40 },
  { fx: bloom, x: 0, y: 38, palette: T.MOON, petal: ["#7a2a58", "#c0608a", "#f2a8c4", "#fff0f6"], heart: ["#a8641a", "#f0b42e", "#ffe680", "#fffbe0"] },
], { bg: (p) => { T.sky(p, ["#2e4488", 0.15]); T.ground(p, 16); } });
