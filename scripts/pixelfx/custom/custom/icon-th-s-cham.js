// 뇌 속성 아이콘 시안 — 뇌 참 (이펙트 · 사신). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder cut", desc: "One big slash with arcs crackling off its edge.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 19 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  T.crescent(p, C, 24, 22, 44, deg(185), deg(262), 4.2);
  for (const a of [205, 222, 240]) {
    const x = 24 + Math.cos(deg(a)) * 44, y = 22 + Math.sin(deg(a)) * 44;
    T.zap(p, C, R, x, y, x + Math.cos(deg(a)) * R.range(6, 10), y + Math.sin(deg(a)) * R.range(6, 10), { jag: 0.4, forks: 0.3 });
  }
  T.twinkle(p, C, 12, -14, 2); T.twinkle(p, C, -17, 2, 1);
}
