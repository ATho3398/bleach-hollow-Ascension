// 음식 시안: 전골 냄비 — 쇠 냄비(손잡이) + 끓는 붉은 국물(건더기·뽀글) + 김.
import * as I from "./_item.js";
export const meta = { ...I.ITEM, name: "Item stew", desc: "Hot pot (custom draft): an iron pot with handles, red broth bubbling with chunks, steam rising.", tags: ["item", "food", "custom"], duration: 2.4, loop: true, options: { seed: 4 } };
const IRON = I.R(["#121218", "#24242e", "#383846", "#545466", "#7a7a90", "#a8a8bc"]);
const SOUP = I.R(["#4a0e08", "#7a1a0e", "#b02e14", "#d8501e", "#f07c34", "#ffb070"]);
const VEG = [[-11, -27, "#7ac24a"], [8, -29, "#f0e0c0"], [-2, -24, "#d8501e"], [15, -25, "#7ac24a"], [-17, -24, "#f0e0c0"]];
export function draw(p, t) {
  I.blobShadow(p, 0, 28, 0.9);
  const ph = t / meta.duration;
  I.build(p, [
    { sdf: (x, y) => Math.min(I.sdBox(x, y, 0, -15, 25, 13, 6), I.sdEllipse(x, y, -27, -22, 4, 3), I.sdEllipse(x, y, 27, -22, 4, 3)), bevel: 5, color: (b, e) => I.shade(IRON, b, e) },
    { sdf: (x, y) => I.sdEllipse(x, y, 0, -27, 27, 7), bevel: 2, color: (b, e) => (e < 1.5 ? IRON[4] : I.shade(IRON, b, e)) },
    { sdf: (x, y) => I.sdEllipse(x, y, 0, -27, 23, 5), bevel: 2, color: (b, e, x, y) => {
      const w = Math.sin(x * 0.5 + ph * I.TAU * 2) * 0.5; return SOUP[I.clamp(Math.floor(2 + (-(y + 27) + 4) * 0.5 + w), 1, 5)]; } },
  ]);
  for (const [x, y, c] of VEG) p.px(x, y, I.hex(c)), p.px(x + 1, y, I.hex(c)), p.px(x, y - 1, I.mix(I.hex(c), I.WHITE, 0.4));
  I.cycle(t, meta.duration, 6, 9, 0.5, (age, life, r) => { const x = r.range(-18, 18), y = -27 + r.range(-2, 2), k = age / life;
    if (k < 0.7) p.px(x, y, SOUP[5]), p.px(x + 1, y, SOUP[4]); else p.dot(x, y - 1, I.WHITE, 1 - k); });
  p.glow(0, -27, 20, I.hex("#ff8a40"), 0.12);
  I.steam(p, t, meta.duration, [-14, -4, 6, 16], -32, 2, { n: 9, rise: 11 });
}
