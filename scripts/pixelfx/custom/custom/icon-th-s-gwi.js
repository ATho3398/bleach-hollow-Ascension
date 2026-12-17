// 뇌 속성 아이콘 시안 — 뇌 귀 (이펙트 · 사신). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder kido", desc: "A kido circle on the floor with a bolt rising from it.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 29 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  p.glow(0, 14, 20, C[4], 0.35);
  T.orbit(p, C[2], 0, 15, 21, 7.5); T.orbit(p, C[6], 0, 14, 20, 7); T.orbit(p, C[4], 0, 14, 14, 4.7);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * T.TAU; p.px(Math.round(Math.cos(a) * 17), Math.round(14 + Math.sin(a) * 5.8), C[7]); }
  T.bolt(p, C, R, 0, 13, -1, -23, { jag: 0.28, forks: 0.4, s: 1.3, core: 1, light: 0.7 });
  T.twinkle(p, C, -14, -6, 1); T.twinkle(p, C, 14, -12, 1); T.twinkle(p, C, 11, 2, 1);
}
