// 뇌 속성 아이콘 시안 2판 — 비전 섬광 (이펙트 · 사신). 사용자 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: projectiles/laser-bolt(45°). 색 = PAL.volt(금빛). 공용 = _th.js placed()
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as bolt from "../projectiles/laser-bolt.js";
export const meta = { name: "Icon: thunder flying-flash", desc: "A gold bolt streaking up-right.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 10, duration: 0.5, loop: true, options: { palette: T.GOLD, seed: 2 } };
export const create = T.placed([
  { fx: bolt, x: 14, y: -14, angle: -0.785, palette: T.GOLD },
], { top: (p, t, o) => { const R = T.R(o, t), C = T.C8(o.palette); T.zap(p, C, R, -20, 20, 6, -6, { jag: 0.4, forks: 0.4, k: 0.85 }); } });
