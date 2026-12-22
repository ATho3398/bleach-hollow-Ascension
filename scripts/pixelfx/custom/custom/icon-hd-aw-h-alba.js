// 히든 진화체 아이콘 시안 — 각성형 호로 해방 '아르바'(새벽) (일러스트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as sun from "../holy/sunburst.js";
import * as rays from "../weather/god-rays.js";
export const meta = { name: "Icon: alba", desc: "Dawn breaking over the stone horizon: a sun rising, rays fanning up the night sky.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 3, loop: true, options: { palette: T.DAWN, seed: 5 } };
export const create = T.placed([
  { fx: rays, x: 0, y: 40 },
  { fx: sun, x: 0, y: 28, palette: T.DAWN, rays: 10 },
], { bg: (p) => { T.sky(p, ["#c4652e", 0.28]); T.ground(p, 14); } });
