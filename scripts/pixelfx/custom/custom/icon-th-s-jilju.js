// 뇌 속성 아이콘 시안 — 질주 송곳니 (이펙트 · 호로). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder dash-fang", desc: "One big curved fang lunging forward, speed lines behind.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 59 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  const g = T.R0(o, 5);
  for (let i = 0; i < 6; i++) { const y = -14 + i * 6, x0 = -23 + g.range(0, 4); p.line(x0, y, x0 + g.range(7, 13), y, i % 2 ? C[5] : C[4], 0.8); }
  T.fang(p, C, [-8, -10], [14, -19], [19, 12], 12);
  T.fang(p, C, [-5, 19], [9, 21], [13, 7], 7, { light: "R" });
  p.circle(-8, -10, 4, C[5]); p.circle(-5, 19, 2.5, C[5]);
  T.zap(p, C, R, -6, 4, 16, 9, { jag: 0.35, forks: 0.2, k: 0.8 });
  T.twinkle(p, C, 19, 14, 2);
}
