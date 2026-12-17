// 뇌 속성 아이콘 시안 — 전광 발톱 (이펙트 · 호로). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder flash-claw", desc: "Two pairs of claws crossing in an X, with afterimages.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 41 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  // X 로 엇갈린 두 쌍(얕은 호, 반지름 60) + 아래로 밀린 잔상
  for (const k of [-1, 1]) {
    T.crescent(p, C, 47 + k * 4 - 3, 31 + k * 2.6 + 4, 60, deg(196), deg(230), 1.5, { a: 0.35, glow: 0 });
    T.crescent(p, C, -47 + k * 4 + 3, 31 - k * 2.6 + 4, 60, deg(310), deg(344), 1.5, { a: 0.35, glow: 0 });
  }
  for (const k of [-1, 1]) {
    T.crescent(p, C, 47 + k * 4, 31 + k * 2.6, 60, deg(196), deg(230), 2.6);
    T.crescent(p, C, -47 + k * 4, 31 - k * 2.6, 60, deg(310), deg(344), 2.6);
  }
  T.twinkle(p, C, 0, 0, 3, 0.4); T.twinkle(p, C, -18, -18, 1); T.twinkle(p, C, 18, 19, 1);
}
