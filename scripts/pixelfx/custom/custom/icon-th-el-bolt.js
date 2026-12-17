// 뇌 속성 아이콘 시안 — 뇌 ① 번개 (이펙트). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder bolt", desc: "A single heavy bolt, top-right to bottom-left.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 3 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  T.bolt(p, C, R, 8, -23, -7, 23, { jag: 0.26, forks: 0.3, s: 1.6, core: 1.1, light: 0.22 });
  T.twinkle(p, C, -15, -14, 2); T.twinkle(p, C, 16, 9, 1); T.twinkle(p, C, -14, 15, 1); T.twinkle(p, C, 17, -17, 1);
}
