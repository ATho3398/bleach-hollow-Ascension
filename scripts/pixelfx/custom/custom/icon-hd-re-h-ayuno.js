// 히든 진화체 아이콘 시안 — 절제형 호로 해방 '아유노'(단식) (일러스트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as clouds from "../weather/clouds.js";
export const meta = { name: "Icon: ayuno", desc: "A still full moon over thin night clouds.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 3, loop: true, options: { palette: T.MOON, seed: 13 } };
export const create = T.placed([{ fx: clouds, x: -100, y: 122 }], { bg: (p) => T.sky(p, ["#2e4488", 0.2]) });
