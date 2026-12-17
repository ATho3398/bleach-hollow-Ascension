// 뇌 속성 아이콘 시안 — 폭풍 자기장 (일러스트 · 호로). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder storm-field", desc: "Storm clouds above and below, field lines whirling round a bright core.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 47 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  T.sky(p, ["#120a22", "#24123c", "#341a52", "#24123c", "#120a22"]);
  const cc = ["#0e0818", "#22163a", "#3a2a5c", "#62508e"];
  T.cloud(p, [[-20, -22, 7], [-8, -24, 8], [6, -23, 8], [19, -22, 7]], cc);
  T.cloud(p, [[-19, 23, 7], [-5, 24, 8], [9, 23, 8], [21, 24, 6]], cc);
  const rot = T.frame(t) * 0.25;
  p.glow(0, 0, 22, C[4], 0.3);
  T.orbit(p, C[6], 0, 0, 19, 7, deg(-20) + rot, 0.2, 5.4);
  T.orbit(p, C[5], 0, 0, 16, 6, deg(35) + rot, 2, 7.5);
  T.orbit(p, C[4], 0, 0, 12, 9, deg(80) + rot, 3.4, 8.6);
  T.orb(p, C, 0, 0, 4, 0.9);
  for (let i = 0; i < 2; i++) { const a = R.range(0, T.TAU); T.zap(p, C, R, Math.cos(a) * 5, Math.sin(a) * 5, Math.cos(a) * 17, Math.sin(a) * 12, { jag: 0.4, forks: 0.2, k: 0.8 }); }
  T.twinkle(p, C, -15, 6, 1); T.twinkle(p, C, 14, -9, 2);
}
