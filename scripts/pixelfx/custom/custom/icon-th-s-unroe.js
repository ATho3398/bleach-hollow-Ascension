// 뇌 속성 아이콘 시안 — 운뢰 일섬 (일러스트 · 사신). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder cloud-cut", desc: "A bolt drops from a cloud and a blade cuts straight through it.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 53 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  T.sky(p, ["#0e0e22", "#1c1a3a", "#2c2852", "#403866"]);
  T.stars(p, T.R0(o), 6, -12);
  T.bolt(p, C, R, -5, -13, 4, 24, { jag: 0.3, forks: 0.4, s: 1.0, light: 0.35 });
  T.cloud(p, [[-19, -19, 8], [-8, -21, 9], [5, -20, 9], [17, -19, 8], [-4, -14, 6]]);
  p.glowLine(-25, 17, 25, -9, 8, T.hex("#9ec8ff"), 0.45);
  const B = ["#6a8cc8", "#bfe0ff", "#ffffff"].map(T.hex);
  p.beam(-25, 17, 25, -9, 5, (u, v) => { const w = Math.pow(Math.sin(Math.PI * u), 0.6); return v > w ? 0 : v < w * 0.4 ? B[2] : v < w * 0.75 ? B[1] : B[0]; });
}
