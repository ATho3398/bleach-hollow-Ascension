// 뇌 속성 아이콘 시안 — 뇌 ④ 세 갈래 문장 (이펙트). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder sigil", desc: "A ring with a three-pronged bolt, like a crest.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 11 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  p.ring(0, 0, 22.5, 6.5, C[2]);
  p.ring(0, 0, 21.5, 4.5, (v) => (v > 0.72 ? C[7] : v > 0.4 ? C[6] : C[5]));
  p.glowRing(0, 0, 19, 5, C[4], 0.35);
  for (const a of [-90, 30, 150]) T.bolt(p, C, R, 0, 0, Math.cos(deg(a)) * 14.5, Math.sin(deg(a)) * 14.5, { jag: 0.3, forks: 0, s: 1.15, light: 0.5 });
  T.orb(p, C, 0, 0, 3, 0.6);
}
