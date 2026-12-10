// 블록 아이콘 후보 — 여우불 (사용자 2026-12-11 "여우불이 필요해서, 이미 뽑은거의 5번 이미지를, 여우불처럼 만들고"). 5번 = 혼불(fire/spirit-flame).
// = fire/spirit-flame 의 속이 빈 불꽃(밝은 테 · 어두운 속 · 아래쪽 흰 심)을 바닥에서 띄우고, 끝이 여우 꼬리처럼 한쪽으로 말려 올라가게 한 것. 주황 팔레트. 옵션 kits = 곁에 뜬 작은 여우불 수.
// The layered flame tongue is adapted from Sprite Fusion's open-source fire (https://www.spritefusion.com/pixel-art-vfx/fire), MIT License, Copyright (c) 2026 Hugo Duprez, via fire/spirit-flame.
import { fit } from "../../core/index.js";
import { noiseFor, hotFirst, ember } from "../fire/_lib.js";
import { ICON } from "./_icon.js";
export const meta = { name: "Icon: fox fire", desc: "A hollow-hearted flame floating in the air, its tip curling over like a fox's tail.", tags: ["icon", "fire", "foxfire"], ...ICON, fps: 5, duration: 3, loop: true,
  options: { palette: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"], kits: 0, seed: 7 } };
const D = meta.duration, NL = noiseFor(D);
const GHOST = [[1, 1, 1], [0.8, 0.92, 3], [0.6, 0.78, 6], [0.3, 0.42, 2], [0.14, 0.22, 0]]; // fire/spirit-flame 의 뒤집힌 겹: 테가 가장 밝고 속이 어둡다
function ghostTongue(p, x, y, h, w, centre, N, n, H, layers, jit = 0.5) {
  for (const [lw, lh, ri] of layers) {
    const L = h * lh, c = H[ri];
    for (let r = 0; r <= L; r++) {
      const u = r / Math.max(1, L), v = r / h;
      const half = w * lw * Math.pow(1 - u, 0.75) * Math.min(1, (r + 1.5) / 4) + N(6, n, r * 0.4) * jit * u;
      if (half < 0.3) continue;
      const cx = x + centre(v, r), Y = Math.round(y - r);
      for (let px = Math.round(cx - half), x1 = Math.round(cx + half); px <= x1; px++) p.px(px, Y, c);
    }
  }
}
export function draw(p, t, o) {
  const F = fit(o.palette, 9), H = hotFirst(F), S = o.seed, N = (rate, seed = 0, off = 0) => NL(t, rate, seed, off), w = (Math.PI * 2 * t) / D;
  // 꼬리처럼 말리는 가운데 줄: 위로 갈수록 왼쪽으로 휘었다가 끝에서 오른쪽으로 되말린다
  const curl = (k) => (v) => k * (-9 * v * v + 15 * Math.pow(v, 5)) + Math.sin(v * 5 - w) * 1.2 * v;
  p.glow(0, 4, 20, F[4], 0.45);
  p.glow(0, 8, 9, F[6], 0.35);
  ghostTongue(p, 1, 17, 34, 9.5, curl(1), N, S * 3, H, GHOST, 0.6);
  for (let i = 0; i < o.kits; i++) {
    const [x, y] = [[-16, -2], [17, 9]][i];
    p.glow(x, y - 4, 7, F[4], 0.3);
    ghostTongue(p, x, y, 14, 3.8, curl(0.45), N, S * 3 + 20 + i, H, GHOST.slice(0, 4), 0.4);
  }
  for (let i = 0; i < 4; i++) ember(p, -12 + i * 8 + Math.sin(w + i) * 2, -14 - (i % 2) * 5 + Math.cos(w + i * 2) * 2, 0.5 + 0.3 * Math.sin(w + i * 1.7), 1, [H[1], H[2], H[4], H[6]], w + i);
}
