// 약품 시안: 링거 — 투명 수액 팩(눈금 라벨·출렁이는 수액) + 아래 관·점적통·떨어지는 방울.
import * as I from "./_item.js";
export const meta = { ...I.ITEM, name: "Item IV bag", desc: "IV drip (custom draft): a clear fluid bag with a label and a sloshing level, a tube and a drip chamber with drops falling.", tags: ["item", "medicine", "custom"], duration: 2, loop: true, options: { seed: 7 } };
const BAG = I.R(["#2a3440", "#4a5a6c", "#7a8ea4", "#b4c6d8", "#dbe8f4", "#ffffff"]);
const FLU = I.R(["#0e3a4a", "#1a6478", "#2a90a4", "#4cbccc", "#90e4ec"]);
const LABEL = I.hex("#f4f2ea"), RED = I.hex("#d8343a");
export function draw(p, t) {
  const ph = t / meta.duration, lvl = (x) => -40 + 0.8 * Math.sin(x * 0.35 + ph * I.TAU);
  I.blobShadow(p, 0, 10, 0.6);
  I.build(p, [
    { sdf: (x, y) => Math.min(I.sdBox(x, y, 0, -36, 16, 19, 6), I.sdBox(x, y, 0, -57, 4, 2, 1)), bevel: 4, color: (b, e, x, y) => {
      if (e > 1.5 && y > lvl(x)) return FLU[I.clamp(Math.floor((b + 0.3) * 4), 0, 4)];
      if (e > 2 && x > -9 && x < 9 && y > -50 && y < -42) return (y === -46.5 && x < 5) || (y === -44.5 && x < 1) ? I.hex("#8a8a96") : Math.abs(x + 5) < 2 && y > -49 && y < -43 ? RED : LABEL;
      return I.shade(BAG, b, e); } },
    { sdf: (x, y) => Math.min(I.sdBox(x, y, 0, -14, 1, 3), I.sdBox(x, y, 0, -8, 3.5, 4, 1.5), I.sdBox(x, y, 0, -1, 1, 3)), bevel: 1.5, color: (b, e, x, y) => (y > -10 && y < -5 && e > 1 ? FLU[2] : I.shade(BAG, b, e)) },
  ]);
  const k = (ph * 2) % 1; p.px(0, -12 + k * 6, FLU[4]); if (k > 0.85) p.dot(0, -5, I.WHITE, 1);
  p.glow(0, -30, 14, FLU[3], 0.12);
}
