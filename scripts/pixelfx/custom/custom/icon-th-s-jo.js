// 뇌 속성 아이콘 시안 2판 — 뇌 조 (이펙트 · 호로). 사용자 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: melee/claw-swipe. 색 = PAL.volt(금빛). 공용 = _th.js placed()
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as claw from "../melee/claw-swipe.js";
export const meta = { name: "Icon: thunder claw", desc: "Claw swipe in gold, crackling.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { palette: T.GOLD, seed: 8 } };
export const create = T.placed([
  { fx: claw, x: -32, y: 19, palette: T.GOLD, sparks: T.GOLD_SPARKS },
], { top: (p, t, o) => { const R = T.R(o, t), C = T.C8(o.palette); T.zap(p, C, R, -14, -6, 2, 4, { jag: 0.45, forks: 0.3, k: 0.85 }); T.zap(p, C, R, 4, -14, 14, -2, { jag: 0.45, forks: 0.3, k: 0.85 }); } });
