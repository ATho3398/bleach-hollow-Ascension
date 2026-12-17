// 뇌 속성 아이콘 시안 — 뇌 교 (이펙트 · 호로). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder bite", desc: "Upper and lower lightning fangs snapping shut.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 31 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  T.fang(p, C, [-15, -19], [-15, -14], [-11, -8], 4.5);
  T.fang(p, C, [-6, -20], [-7, -9], [-2, -2], 6);
  T.fang(p, C, [6, -20], [7, -9], [2, -2], 6, { light: "R" });
  T.fang(p, C, [15, -19], [15, -14], [11, -8], 4.5, { light: "R" });
  T.fang(p, C, [-10, 19], [-10, 13], [-6, 7], 4.5);
  T.fang(p, C, [0, 20], [0, 12], [0, 5], 5.5);
  T.fang(p, C, [10, 19], [10, 13], [6, 7], 4.5, { light: "R" });
  T.zap(p, C, R, -22, 2, 22, 2, { jag: 0.28, forks: 0.1, k: 0.75 });
  T.twinkle(p, C, 0, 2, 2);
}
