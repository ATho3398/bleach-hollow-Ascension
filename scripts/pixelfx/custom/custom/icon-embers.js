// 블록 아이콘 후보 — 잉걸불 (사용자 2026-12-11 "잉걸불같은 이미지도 하나 만들고"): 불꽃은 거의 사그라들고 벌겋게 달아오른 숯덩이가 쌓여 있다. 틈새로 빛이 숨 쉬고, 낮은 잔불 두어 개와 불티가 오른다.
// 숯의 숨 쉬는 빛·재는 fire/campfire 의 숯 바닥(coals) 방식, 잔불 = fire/_lib flameTongue, 불티 = fire/_lib ember.
// The layered flame tongue is adapted from Sprite Fusion's open-source fire (https://www.spritefusion.com/pixel-art-vfx/fire), MIT License, Copyright (c) 2026 Hugo Duprez, via fire/_lib.
import { fit, hex, rand } from "../../core/index.js";
import { noiseFor, hotFirst, flameTongue, ember, looped } from "../fire/_lib.js";
import { ICON } from "./_icon.js";
export const meta = { name: "Icon: glowing embers", desc: "A heap of charcoal glowing red from inside, light breathing in the cracks, two low flames and a few sparks.", tags: ["icon", "fire", "embers", "coals"], ...ICON, fps: 5, duration: 3, loop: true,
  options: { palette: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"], coal: ["#0e080a", "#24130f", "#3b2216"], ash: ["#3a3444", "#5b5566", "#8a8396"], seed: 3 } };
const D = meta.duration, NL = noiseFor(D);
const LOW = [[1, 1, 5], [0.7, 0.8, 3], [0.42, 0.55, 1]];
// 숯덩이: [x, y, 가로 반지름, 세로 반지름] — 아래 줄부터 쌓는다
const LUMPS = [[-14, 15, 7, 5], [-3, 16, 7.5, 5], [9, 15, 7, 5], [17, 17, 5, 4], [-9, 8, 6.5, 5], [3, 8, 7, 5.2], [13, 9, 5.5, 4.5], [-2, 1, 6, 4.6], [7, 2, 4.5, 3.8]];
export function draw(p, t, o) {
  const F = fit(o.palette, 9), H = hotFirst(F), W = fit(o.coal, 3), ASH = o.ash.map(hex), S = o.seed, N = (rate, seed = 0, off = 0) => NL(t, rate, seed, off);
  p.glow(1, 10, 24, F[3], 0.5);
  p.glow(1, 9, 12, F[5], 0.3);
  // 재 깔린 바닥
  p.shade(-22, 16, 23, 22, (x, y) => { const dx = (x - 1) / 22, dy = (y - 18) / 3.6; if (dx * dx + dy * dy > 1) return 0; const h = rand(Math.floor(x / 2), Math.floor(y), S + 20); return ASH[h < 0.3 ? 0 : h < 0.75 ? 1 : 2]; });
  LUMPS.forEach(([cx, cy, rx, ry], i) => {
    const breath = 0.5 + 0.5 * Math.sin((t / D) * Math.PI * 2 + i * 1.9);
    p.shade(cx - rx, cy - ry, cx + rx, cy + ry, (x, y, out) => {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, d = dx * dx + dy * dy;
      if (d > 1) return 0;
      const h = rand(Math.floor(x / 2) + i * 7, Math.floor(y / 2), S + 40), crack = rand(Math.floor((x + y * 0.6) / 3) + i * 3, Math.floor((y - x * 0.4) / 3), S + 60);
      if (d > 0.8) return dy < 0 ? (h > 0.7 ? ASH[1] : W[1]) : W[0];                       // 덩이 테두리: 위는 재 묻은 숯, 아래는 그늘
      const heat = (dy > 0.1 ? 0.32 : 0.05) + (crack > 0.66 ? 0.5 : 0) + breath * 0.22;
      if (heat > 0.95) { out.k = 0.3; return H[2]; }
      if (heat > 0.78) { out.k = 0.2; return H[4]; }
      if (heat > 0.5) return H[5];
      if (heat > 0.36) return H[6];
      return h > 0.5 ? W[2] : W[1];
    });
  });
  // 낮은 잔불
  flameTongue(p, -6, 3, 7 + 2 * NL(t, 2, S + 1), 2.6, NL(t, 1, S + 2) * 1.5, N, S * 5, H, LOW, 0.3, 0.6);
  flameTongue(p, 10, 5, 5 + 2 * NL(t, 2.4, S + 3), 2.1, NL(t, 1.2, S + 4) * 1.2, N, S * 5 + 9, H, LOW, 0.3, 0.6);
  flameTongue(p, 1, -3, 4 + 1.5 * NL(t, 2.2, S + 5), 1.8, NL(t, 1.1, S + 6), N, S * 5 + 17, H, LOW, 0.25, 0.5);
  // 천천히 오르는 불티
  looped(t, D, 9, S + 30, (r) => ({ x: r.range(-14, 16), vy: r.range(7, 13), sw: r.range(0, 6.28), life: r.range(1.6, 2.6), s: r.chance(0.25) ? 2 : 1 }), (q, age) => {
    const k = 1 - age / q.life;
    ember(p, q.x + Math.sin(age * 2 + q.sw) * 2.5, -2 - q.vy * age, k, q.s, [H[1], H[2], H[4], H[6]], age * 9 + q.sw);
  });
}
