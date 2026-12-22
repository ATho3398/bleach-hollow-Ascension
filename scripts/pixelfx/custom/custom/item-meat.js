// 음식 시안: 뼈 붙은 구운 고기 — 윤기 도는 고기 덩이 + 석쇠 자국 + 양쪽 뼈 + 기름 반짝임·김.
import * as I from "./_item.js";
export const meta = { ...I.ITEM, name: "Item meat", desc: "Meat on the bone (custom draft): a glossy roast with grill marks, bone ends, fat glinting and a wisp of steam.", tags: ["item", "food", "custom"], duration: 2, loop: true, options: { seed: 3 } };
const MEAT = I.R(["#2a0e0a", "#55190f", "#8a2e16", "#b8501f", "#d8772e", "#f0a656", "#ffe0a8"]);
const BONE = I.R(["#5a5040", "#9a8e74", "#cfc6ac", "#ece6d2", "#ffffff"]);
const ROT = -0.45, ca = Math.cos(ROT), sa = Math.sin(ROT);
const rx = (x, y) => x * ca + (y + 28) * sa, ry = (x, y) => -x * sa + (y + 28) * ca;
const bone = (x, y) => { const u = rx(x, y), v = ry(x, y);
  return Math.min(I.sdBox(u, v, 0, 0, 27, 3.2, 3), I.sdCircle(u, v, -28, -3, 4.5), I.sdCircle(u, v, -28, 3, 4.5), I.sdCircle(u, v, 28, -3, 4.5), I.sdCircle(u, v, 28, 3, 4.5)); };
const meat = (x, y) => { const u = rx(x, y), v = ry(x, y); return I.sdEllipse(u, v, 0, 0, 19 + 1.5 * Math.sin(v * 0.5), 15); };
export function draw(p, t) {
  I.blobShadow(p, 0, 26, 0.9);
  I.build(p, [
    { sdf: bone, bevel: 3, color: (b, e) => I.shade(BONE, b, e) },
    { sdf: meat, bevel: 7, color: (b, e, x, y) => {
      const u = rx(x, y), v = ry(x, y), c = I.shade(MEAT, b, e);
      return e > 2.5 && Math.abs(((u + v * 0.9) % 8 + 8) % 8 - 4) < 0.7 && b < 0.95 ? MEAT[1] : c; } },
  ]);
  const ph = t / meta.duration;
  for (const [x, y, o] of [[-8, -40, 0], [3, -45, 0.35], [-14, -33, 0.7]]) { const g = (ph + o) % 1; if (g < 0.2) I.glint(p, x, y, 2.2 * Math.sin((g / 0.2) * Math.PI), I.hex("#fff2c8"), 0.3); }
  I.steam(p, t, meta.duration, [-4, 4], -46, 7, { n: 4, rise: 12, k0: 0.7 });
}
