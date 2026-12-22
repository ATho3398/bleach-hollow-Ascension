// 히든 진화체 아이콘 시안 — 폭주형 사신 해방 '흑귀'(만해 '대흑귀나찰') (일러스트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as ecl from "../shadow/eclipse.js";
import * as flames from "../shadow/shadow-flames.js";
export const meta = { name: "Icon: heukgwi", desc: "A black demon flame under a blood eclipse.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 2.4, loop: true, options: { palette: T.BLACK, seed: 10 } };
export const create = T.placed([
  { fx: ecl, x: 0, y: -10, palette: T.BLACK, pearl: ["#64121e", "#c8281a", "#ff7a5a", "#ffd2c0"] },
  { fx: flames, x: 0, y: 24, palette: T.BLACK },
], { bg: (p) => { T.sky(p, ["#6a101c", 0.3]); T.ground(p, 16); } });
