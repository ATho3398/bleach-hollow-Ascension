// 음식 시안: 찻잔 — 흰 사기 잔(손잡이) + 받침 + 초록 차 + 김.
import * as I from "./_item.js";
export const meta = { ...I.ITEM, name: "Item tea", desc: "Cup of tea (custom draft): a white porcelain cup on a saucer, green tea, steam curling up.", tags: ["item", "food", "custom"], duration: 2.4, loop: true, options: { seed: 5 } };
const CHINA = I.R(["#4a4858", "#8a88a0", "#c0bed0", "#e2e0ec", "#f6f6fb", "#ffffff"]);
const TEA = I.R(["#1e3a12", "#356020", "#4e8a2c", "#78b444", "#a8d870"]);
const BAND = I.hex("#3a6ab0");
export function draw(p, t) {
  I.blobShadow(p, 0, 28, 0.8);
  I.build(p, [
    { sdf: (x, y) => I.sdEllipse(x, y, 0, -6, 29, 5), bevel: 2, color: (b, e) => I.shade(CHINA, b, e) },
    { sdf: (x, y) => Math.min(I.sdBox(x, y, 0, -24, 18 - Math.max(0, (y + 24) * 0.25), 15, 8), Math.abs(I.sdEllipse(x, y, 21, -26, 8, 8)) - 2.5), bevel: 5, color: (b, e, x, y) => {
      if (y > -35 && y < -32 && Math.abs(x) < 19) return BAND; return I.shade(CHINA, b, e); } },
    { sdf: (x, y) => I.sdEllipse(x, y, 0, -38, 18, 4), bevel: 1.5, color: (b, e) => (e < 1.3 ? CHINA[4] : TEA[I.clamp(Math.floor(e * 1.2), 1, 4)]) },
  ]);
  I.steam(p, t, meta.duration, [-7, 0, 7], -43, 6, { n: 7, rise: 13 });
}
