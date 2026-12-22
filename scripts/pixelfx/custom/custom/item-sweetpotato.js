// 음식 시안: 군고구마 — 보랏빛 껍질 통 + 쪼갠 단면(노란 속, 탄 자국) + 김.
import * as I from "./_item.js";
export const meta = { ...I.ITEM, name: "Item sweet potato", desc: "Roast sweet potato (custom draft): purple skin, a broken end showing golden flesh, steam curling up.", tags: ["item", "food", "custom"], duration: 2.4, loop: true, options: { seed: 2 } };
const SKIN = I.R(["#1e0f1c", "#3e1a36", "#62294f", "#8a3d68", "#a85a7e", "#c98aa0"]);
const FLESH = I.R(["#7a4a10", "#b87418", "#e0a22a", "#f5c94a", "#ffe58a", "#fff6c8"]);
const A = [-24, -14], B = [20, -32];
export function draw(p, t) {
  I.blobShadow(p, -2, 26, 0.9);
  I.build(p, [
    { sdf: (x, y) => I.sdSeg(x, y, A[0], A[1], B[0], B[1], 13 - Math.max(0, (A[0] - x) * 0.1)), bevel: 6, color: (b, e, x, y) => {
      const c = I.shade(SKIN, b, e); return I.hash(x * 0.5, y) > 0.9 && e > 2 ? SKIN[1] : c; } },
    { sdf: (x, y) => I.sdEllipse(x, y, 21, -32, 8, 11.5), bevel: 2.5, color: (b, e, x, y) => {
      if (e < 1.5) return FLESH[1];
      const c = I.shade(FLESH, b + 0.15, e, false); return I.hash(x, y * 1.3) > 0.92 ? FLESH[2] : c; } },
  ]);
  p.glow(21, -32, 12, I.hex("#ffcc55"), 0.18);
  I.steam(p, t, meta.duration, [18, 22, 25], -42, 5, { n: 7, rise: 14 });
}
