// 뇌 속성 아이콘 시안 2판 — 뇌 ④ 플라스마 폭발 (이펙트). 사용자 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: explosions/plasma-explosion. 색 = PAL.volt(금빛). 공용 = _th.js placed()
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as boom from "../explosions/plasma-explosion.js";
export const meta = { name: "Icon: thunder burst", desc: "A plasma blast: a white flash, a swelling ball, arcs crackling off it.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 10, duration: 1.7, loop: true, options: { palette: T.GOLD, seed: 7 } };
export const create = T.placed([
  { fx: boom, x: 0, y: 0, palette: T.GOLD, accent: ["#24160a", "#5e3a0c", "#a8680f", "#ffd23c", "#fff08a"] },
]);
