// 약품 시안: 알약 — 반반 캡슐(빨강/흰) + 앞에 둥근 정제, 반짝임.
import * as I from "./_item.js";
export const meta = { ...I.ITEM, name: "Item pills", desc: "Pills (custom draft): a two-tone capsule and a round scored tablet in front, a glint sweeping.", tags: ["item", "medicine", "custom"], duration: 2, loop: true, options: { seed: 8 } };
const RED = I.R(["#3a0a10", "#6e121c", "#a81e28", "#d83a3a", "#f06a5a", "#ffb0a0"]);
const WH = I.R(["#4a4656", "#8a8698", "#c4c2d0", "#e6e5ee", "#f7f7fb", "#ffffff"]);
const A = [-20, -40], B = [18, -24];
export function draw(p, t) {
  I.blobShadow(p, 0, 26, 0.9);
  I.build(p, [
    { sdf: (x, y) => I.sdSeg(x, y, A[0], A[1], B[0], B[1], 11), bevel: 6, color: (b, e, x, y) => {
      const side = (x - (A[0] + B[0]) / 2) * (B[0] - A[0]) + (y - (A[1] + B[1]) / 2) * (B[1] - A[1]);
      if (Math.abs(side) < 18 && e > 1) return RED[0];
      return I.shade(side < 0 ? RED : WH, b, e); } },
    { sdf: (x, y) => I.sdEllipse(x, y, -10, -12, 13, 8), bevel: 3, color: (b, e, x, y) => (Math.abs(x + 10) < 0.6 && e > 2 ? WH[2] : I.shade(WH, b, e)) },
  ]);
  const g = (t / meta.duration) % 1;
  if (g < 0.22) I.glint(p, -14, -44, 3 * Math.sin((g / 0.22) * Math.PI), I.WHITE, 0.35);
}
