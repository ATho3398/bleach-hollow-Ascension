// 뇌 속성 아이콘 시안 — 뇌 권 (이펙트 · 사신). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import { star as starPts } from "../../core/index.js";
export const meta = { name: "Icon: thunder fist", desc: "A punch impact: a jagged starburst with bolts flying out.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 37 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  p.glow(0, 0, 26, C[4], 0.55);
  p.poly(starPts(0, 0, 8.5, 21, 8, deg(-80)), C[2]);
  p.poly(starPts(0, 0, 6.5, 18.5, 8, deg(-80)), C[5]);
  p.poly(starPts(0, 0, 4.5, 12, 8, deg(-80)), C[6]);
  p.circle(0, 0, 4.5, C[7]);
  for (const a of [45, 135, 225, 315]) T.zap(p, C, R, Math.cos(deg(a)) * 12, Math.sin(deg(a)) * 12, Math.cos(deg(a)) * 23, Math.sin(deg(a)) * 23, { jag: 0.4, forks: 0.3 });
  p.arc(0, 0, 23, 1, deg(195), deg(255), C[5]); p.arc(0, 0, 23, 1, deg(15), deg(75), C[5]);
}
