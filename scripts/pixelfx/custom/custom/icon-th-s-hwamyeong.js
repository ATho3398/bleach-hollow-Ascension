// 뇌 속성 아이콘 시안 — 화명 송곳니 (이펙트 · 호로(불+뇌)). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
export const meta = { name: "Icon: thunder fire-fang", desc: "Fire fangs wrapped in gold lightning, flames below.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 67 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  const F = T.C8(T.FIRE);
  T.fang(p, F, [-9, -21], [-9, -8], [-4, 6], 11);
  T.fang(p, F, [9, -21], [9, -8], [4, 6], 11, { light: "R" });
  for (const [x, h] of [[-12, 11], [0, 14], [12, 11]]) T.fang(p, F, [x, 22], [x - 1, 22 - h * 0.55], [x + 1.5, 22 - h], 5.5, { glow: 0.3 });
  T.zap(p, C, R, -22, -12, -6, 0, { jag: 0.4, forks: 0.15, k: 0.8 });
  T.zap(p, C, R, 22, -12, 6, 0, { jag: 0.4, forks: 0.15, k: 0.8 });
  T.twinkle(p, C, 0, 2, 2);
}
