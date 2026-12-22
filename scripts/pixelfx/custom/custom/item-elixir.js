// 약품 시안: 영약 — pickups/potion 의 둥근 플라스크를 64칸 크기로(액체 출렁·속빛·거품·빛 줄). 색 = 팔레트.
// 플라스크 음영·거품 방식은 pixelfx pickups/potion(Sprite Fusion 의 bubbles, MIT, Hugo Duprez).
import * as I from "./_item.js";
import { fit } from "../pickups/_lib.js";
export const meta = { ...I.ITEM, name: "Item elixir", desc: "Elixir (custom draft): the pixelfx potion flask at item size, brew sloshing and glowing, bubbles rising, a cork.", tags: ["item", "medicine", "custom"], duration: 2.4, loop: true,
  options: { palette: ["#06141e", "#0a2a3d", "#0f4a63", "#16758f", "#22a6b8", "#5fd8d8", "#b8f4ec", "#ffffff"], seed: 6 } };
const RB = 19, CY = -24, NECK = 5, LIP = -45, CORK = I.R(["#2a160c", "#4e2c16", "#7a4a26", "#a8703a", "#d09a5a"]), GLASS = I.hex("#2a2236");
export function draw(p, t, o) {
  const C = fit(o.palette, 8), ph = t / meta.duration;
  const surf = (x) => CY - 4 + 1.4 * Math.sin(ph * I.TAU) * x / RB + 0.9 * Math.sin(x * 0.4 + ph * I.TAU * 2);
  I.blobShadow(p, 0, 22, 0.9);
  p.glow(0, CY + 4, 30, C[4], 0.2);
  I.L.begin(-32, -60);
  I.L.fill(-32, -60, 31, 3, (x, y) => {
    const d = Math.hypot(x, y - CY), inNeck = y >= LIP && y < CY - RB + 3 && Math.abs(x) <= NECK;
    if (y < LIP - 1 && y >= LIP - 9 && Math.abs(x) <= NECK - 1) return CORK[y < LIP - 8 ? 4 : x < -1.5 ? 3 : x > 2 ? 1 : 2];
    if (y >= LIP - 1 && y < LIP + 2 && Math.abs(x) <= NECK + 2) return x < 0 ? I.mix(I.WHITE, C[6], 0.4) : I.mix(GLASS, C[5], 0.45);
    if (d > RB && !inNeck) return 0;
    const wall = inNeck ? Math.abs(x) > NECK - 1.2 : d > RB - 1.6;
    const depth = y - surf(x);
    if (wall) { const lit = (-x * 0.75 - (y - CY) * 0.66) / Math.max(1, d);
      if (inNeck) return x < 0 ? I.mix(GLASS, C[6], 0.55) : I.mix(GLASS, C[5], 0.3);
      return lit > 0.8 ? I.mix(I.WHITE, C[6], 0.3) : lit > 0.25 ? I.mix(GLASS, C[6], 0.5) : depth > 0 ? C[3] : I.mix(GLASS, C[5], 0.28); }
    if (depth > 0 && !inNeck) { if (depth < 1.2) return x < -3 && x > -9 ? I.WHITE : C[6];
      const core = 1 - Math.hypot(x * 0.85, y - CY - 4) / RB; let k = core > 0.62 ? 5 : core > 0.4 ? 4 : core > 0.18 ? 3 : 2;
      if (x > 4 && y > CY + 6) k--; return C[I.clamp(k, 2, 6)]; }
    return GLASS;
  });
  I.L.outline(I.INK).draw(p);
  for (let a = 3.45; a < 4.4; a += 0.02) p.px(Math.cos(a) * (RB - 4), CY + Math.sin(a) * (RB - 4), a > 3.7 && a < 4.1 ? I.WHITE : I.mix(I.WHITE, C[6], 0.5));
  I.cycle(t, meta.duration, 12, o.seed, (g) => g.range(0.8, 1.4), (age, life, r) => {
    const x = r.range(-10, 10) + Math.sin(age * 7 + r.range(0, 6)) * 0.8, y = CY + 14 - r.range(14, 22) * age;
    if (y > surf(x) + 1 && Math.hypot(x, y - CY) < RB - 3) { p.px(x, y, C[6]); if (r.next() > 0.5) p.px(x, y - 1, I.WHITE); }
  });
  p.glow(0, CY + 3, 14, C[5], 0.35 + 0.08 * Math.sin(ph * I.TAU * 2));
}
