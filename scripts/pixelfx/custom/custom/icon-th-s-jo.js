// 뇌 속성 아이콘 시안 — 뇌 조 (이펙트 · 호로). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder claw", desc: "Three lightning claw marks.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 17 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  // 세 줄 발톱: 반지름 60 의 얕은 호, 줄 사이 10칸
  for (const k of [-1, 0, 1]) T.crescent(p, C, 47 + k * 8.4, 31 + k * 5.4, 60, deg(196), deg(230), k === 0 ? 3 : 2.6);
  T.twinkle(p, C, 17, -19, 2); T.twinkle(p, C, -19, 10, 1); T.twinkle(p, C, 8, 18, 1);
}
