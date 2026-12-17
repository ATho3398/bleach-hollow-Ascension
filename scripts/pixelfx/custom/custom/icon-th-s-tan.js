// 뇌 속성 아이콘 시안 — 뇌 탄 (이펙트 · 호로). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder shot", desc: "A lightning ball flying up-right on a jagged tail.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 23 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  for (let i = 0; i < 6; i++) p.dot(-22 + i * 3, 21 - i * 3, C[5], 0.25 + i * 0.1);
  T.bolt(p, C, R, -20, 19, 5, -5, { jag: 0.3, forks: 0.2, s: 0.95, light: 0.5 });
  for (const a of [-50, 0, 50]) T.zap(p, C, R, 9 + Math.cos(deg(a)) * 6, -9 + Math.sin(deg(a)) * 6, 9 + Math.cos(deg(a)) * 15, -9 + Math.sin(deg(a)) * 15, { jag: 0.45, forks: 0.2 });
  T.orb(p, C, 9, -9, 6.5, 1);
}
