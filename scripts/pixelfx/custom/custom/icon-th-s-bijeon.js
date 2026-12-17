// 뇌 속성 아이콘 시안 — 비전 섬광 (이펙트 · 사신). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import { star } from "../../core/index.js";
const starPoints = (x, y) => star(x, y, 1.6, 7.5, 4, Math.PI / 4);
export const meta = { name: "Icon: thunder flying-flash", desc: "A flying bolt streaking up-right like a shooting star.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 61 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  for (const [a, b, c, d] of [[-23, 8, 1, -16], [-15, 22, 9, -2], [-23, 17, -3, -3]]) p.line(a, b, c, d, C[3], 0.7);
  T.bolt(p, C, R, -21, 21, 12, -12, { jag: 0.25, forks: 0.15, s: 1.0, light: 0.3 });
  p.glow(15, -15, 12, C[6], 0.7);
  p.poly(starPoints(15, -15), C[6]); p.circle(15, -15, 2.5, C[7]);
  T.twinkle(p, C, -6, -14, 1); T.twinkle(p, C, 6, 14, 1);
}
