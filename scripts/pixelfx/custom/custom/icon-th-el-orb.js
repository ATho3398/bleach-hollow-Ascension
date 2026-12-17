// 뇌 속성 아이콘 시안 — 뇌 ② 번개 구슬 (이펙트). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder orb", desc: "A ball of light spitting arcs.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 5 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * T.TAU + R.range(-0.35, 0.35), r1 = R.range(17, 22);
    T.zap(p, C, R, Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a) * r1, Math.sin(a) * r1, { jag: 0.4, forks: 0.35 });
  }
  T.orb(p, C, 0, 0, 7.5, 1);
}
