// 뇌 속성 아이콘 시안 — 뇌 ③ 먹구름 벼락 (일러스트). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder storm", desc: "Night sky: a storm cloud drops a bolt onto dark ground.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 7 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  T.sky(p, ["#0b0a1c", "#171433", "#251f4c", "#3a2f63"]);
  T.stars(p, T.R0(o), 9, -8);
  p.poly([[-24, 24], [-24, 19], [-8, 18], [6, 20], [24, 17], [24, 24]], T.hex("#140f22"));
  p.polyline([[-24, 19], [-8, 18], [6, 20], [24, 17]], T.hex("#3a3050"));
  T.bolt(p, C, R, -2, -12, 3, 19, { jag: 0.3, forks: 0.5, s: 1.0, light: 0.28 });
  T.scorch(p, 3, 19, 8, 1, 1);
  T.cloud(p, [[-18, -19, 8], [-7, -21, 9], [5, -20, 9], [16, -19, 8], [-12, -13, 6], [1, -13, 7], [13, -12, 6]]);
  p.glow(-1, -10, 12, C[4], 0.3);
}
