// 뇌 속성 아이콘 시안 — 전광 일섬 (일러스트 · 사신). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder flash-cut", desc: "Night field under a moon, cut by one horizontal flash.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 43 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  T.sky(p, ["#0a0a1c", "#161632", "#25234a", "#383262"]);
  T.stars(p, T.R0(o), 12, 0);
  p.circle(13, -14, 5, T.hex("#eae4c4")); p.circle(15.5, -15.5, 4.6, T.hex("#161632"));
  p.poly([[-24, 24], [-24, 11], [24, 7], [24, 24]], T.hex("#12181c"));
  const g = T.R0(o, 3);
  for (let x = -24; x < 24; x += 3) { const y = Math.round(11 - ((x + 24) * 4) / 48); p.line(x, y, x + (g.chance(0.5) ? 1 : -1), y - Math.round(g.range(1, 3)), T.hex("#223036")); }
  p.glowLine(-26, 4, 26, -6, 7, C[4], 0.4);
  p.beam(-26, 4, 26, -6, 5, (u, v) => { const w = Math.pow(Math.sin(Math.PI * u), 0.7); return v > w ? 0 : v < w * 0.4 ? C[7] : v < w * 0.75 ? C[6] : C[4]; });
  T.zap(p, C, R, -18, 2, 18, -5, { jag: 0.22, forks: 0, k: 0.6, glow: 0.2 });
}
