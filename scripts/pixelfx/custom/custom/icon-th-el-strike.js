// 뇌 속성 아이콘 시안 — 뇌 ⑤ 낙뢰 (일러스트). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder strike", desc: "Dusk hills: a forked bolt strikes the ground.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 13 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  T.sky(p);
  T.ground(p, 14);
  T.bolt(p, C, R, 7, -24, -4, 14, { jag: 0.3, forks: 0.8, s: 1.0, light: 0.28 });
  T.scorch(p, -4, 14, 9, 1, 1);
  p.glow(-4, 14, 12, C[4], 0.4);
}
