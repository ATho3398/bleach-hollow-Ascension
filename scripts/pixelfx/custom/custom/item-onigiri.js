// 음식 시안: 주먹밥 — 둥근 세모 밥(쌀알 결) + 아래 김 띠 + 깨, 반짝임. pickups 방식(Layer·pillow·glint).
import * as I from "./_item.js";
export const meta = { ...I.ITEM, name: "Item onigiri", desc: "Rice ball (custom draft): rounded triangle of rice with grain texture, a nori band, sesame, a glint.", tags: ["item", "food", "custom"], duration: 2, loop: true, options: { seed: 1 } };
const RICE = I.R(["#4a4656", "#8a8698", "#c4c2d0", "#e6e5ee", "#f7f7fb", "#ffffff"]);
const NORI = I.R(["#0c1410", "#16241c", "#22382a", "#3a5a40"]);
const V = [[0, -49], [-27, -7], [27, -7]];
export function draw(p, t) {
  I.blobShadow(p, 0, 26, 0.9);
  I.build(p, [
    { sdf: (x, y) => I.sdPoly(x, y, V, 7), bevel: 7, color: (b, e, x, y) => {
      const c = I.shade(RICE, b, e);
      return I.hash(x * 0.7, y * 0.5) > 0.86 && e > 2 ? RICE[Math.max(1, RICE.indexOf(c) - 1)] : c; } },
    { sdf: (x, y) => Math.max(I.sdPoly(x, y, V, 7), I.sdBox(x, y, 0, -12, 13, 14)), bevel: 3, color: (b, e, x, y) => {
      const c = I.shade(NORI, b, e); return (x + y * 0.3) % 6 < 0.8 && e > 1 ? NORI[2] : c; } },
  ]);
  for (const [x, y] of [[-9, -36], [6, -42], [12, -31], [-3, -47], [-15, -28]]) p.px(x, y, I.hex("#2a2220")), p.px(x + 1, y, I.hex("#5a4a40"));
  const g = (t / meta.duration) % 1;
  if (g < 0.25) I.glint(p, -10, -40, 3 * Math.sin((g / 0.25) * Math.PI), I.WHITE, 0.35);
}
