// 블록 아이콘 후보 — 화륜 (사용자 2026-12-11 "4번 이미지는, 땅에서 저렇게 말고 화륜을 만들어줘"). 4번 = 불의 고리(fire/fire-ring, 바닥에 누운 고리).
// = 세워서 정면으로 본 불 바퀴: 둥근 고리가 하얗게 달아 있고, 고리를 따라 불꽃 혀(fire/_lib flameBlade)가 도는 방향으로 쓸려 나간다. 가운데는 비어 있다.
// The layered flame tongue is adapted from Sprite Fusion's open-source fire (https://www.spritefusion.com/pixel-art-vfx/fire), MIT License, Copyright (c) 2026 Hugo Duprez, via fire/_lib.
import { fit, TAU } from "../../core/index.js";
import { noiseFor, hotFirst, flameBlade, ember, LAYERS } from "../fire/_lib.js";
import { ICON } from "./_icon.js";
export const meta = { name: "Icon: fire wheel", desc: "An upright wheel of fire seen head-on: a white-hot ring with flame tongues swept round it, hollow in the middle.", tags: ["icon", "fire", "wheel", "ring"], ...ICON, fps: 5, duration: 2, loop: true,
  options: { palette: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"], radius: 11.5, tongues: 11, seed: 6 } };
const D = meta.duration, NL = noiseFor(D);
export function draw(p, t, o) {
  const F = fit(o.palette, 9), H = hotFirst(F), S = o.seed, R = o.radius, N = (rate, seed = 0, off = 0) => NL(t, rate, seed, off), spin = (TAU * t) / D;
  p.glow(0, 0, 23, F[4], 0.45);
  // 불꽃 혀: 고리에서 바깥으로, 도는 방향(시계 방향)의 뒤쪽으로 쓸린다
  for (let i = 0; i < o.tongues; i++) {
    const a = (i / o.tongues) * TAU + spin / o.tongues * 3, cx = Math.cos(a), cy = Math.sin(a), ux = cx * 0.62 + cy * 0.78, uy = cy * 0.62 - cx * 0.78;
    const len = 8.5 + 3 * NL(t, 3, S + i) + (i % 3 === 0 ? 2.5 : 0);
    flameBlade(p, cx * (R - 0.5), cy * (R - 0.5), ux, uy, len, 3.4, -2.5, N, S * 11 + i * 7, H, LAYERS, 0.4, 0.8);
  }
  // 달아오른 고리(속은 비운다)
  p.shade(-R - 3, -R - 3, R + 3, R + 3, (x, y) => {
    const d = Math.hypot(x, y) - R;
    return d < -2.6 || d > 1.6 ? 0 : d < -1.9 ? H[5] : d < -1.1 ? H[3] : d < 0.3 ? H[1] : d < 1 ? H[2] : H[4];
  });
  for (let i = 0; i < 5; i++) { const a = spin * 0.4 + i * 1.3; ember(p, Math.cos(a) * (R + 9 + (i % 2) * 3), Math.sin(a) * (R + 9 + (i % 2) * 3), 0.7 - (i % 3) * 0.15, 1, [H[1], H[2], H[4], H[6]], a * 3); }
}
