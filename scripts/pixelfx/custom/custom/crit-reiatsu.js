// 크리티컬 표시 초안 2 — 영압 폭발 (블리치 할로우 어센션 커스텀): 숫자 뒤에서 푸른 흰 영압이 '퐉!' 한 번에 터짐 — 들쭉날쭉한 덩이가 밖으로 확 퍼졌다
// 안쪽부터 비며 고리처럼 흩어짐 + 충격파 고리 + 사방으로 튀는 알갱이. 숫자는 흰 푸른빛으로 크게.
// 사용자 2026-12-03 "영압 폭발은 무슨 회전하는거 넣지 말고 퐉! 하고 터지게 해"
import { rng, hex, seg, ease, WHITE } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "크리티컬 — 영압 폭발",
  desc: "Crit number draft (custom): a burst of blue-white spiritual pressure flares up behind a big number, with a shockwave ring and rising motes.",
  tags: ["custom", "ui", "critical", "number", "reiatsu", "one-shot"],
  size: [160, 100], origin: [80, 62], duration: 1.0, loop: false, fps: 30, bg: "dark",
  options: { text: "472!", aura: ["#0e1e44", "#1f4c9a", "#4f9ae8", "#a8daff", "#ffffff"], fill: ["#6aa8f0", "#c2e4ff", "#ffffff"], edge: "#ffffff", under: "#2a5aa8", outline: "#060e24", shadow: "#000000", seed: 9 },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const A = o.aura.map(hex), F = field(o.seed, 96, 64), st = numStyle(o);
  const s = 3.2 * popScale(t, 1.7), [up, a] = liftOut(t, 0.7, 1.0, 10), by = -4 - up, cy = by - 11;
  // 퐉! 터짐: 0.07초에 영압 덩이가 한꺼번에 밖으로 터지고(가장자리 들쭉날쭉 — 각도마다 고정, 돌지 않음),
  //       안쪽부터 비며 고리처럼 흩어져 사라짐 (0.1~0.45초)
  const ro = 46 * ease.outExpo(seg(t, 0, 0.07)) + 14 * seg(t, 0.07, 0.45), ri = ro * ease.outCubic(seg(t, 0.05, 0.45));
  if (ro > 0 && ri < ro - 0.5)
    p.shade(-80, -62, 80, 38, (x, y) => {
      const dx = x / 1.7, dy = y - cy, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      const jag = 0.62 + 0.18 * sample(F, Math.cos(ang) * 5 + 20, Math.sin(ang) * 5 + 20) + 0.55 * Math.abs(Math.sin(ang * 8 + 0.4)) ** 6 + 0.3 * Math.abs(Math.sin(ang * 13 + 1.1)) ** 8; // 고정 가시(뾰족) — 돌지 않음
      const outer = ro * jag, inner = ri * jag;
      if (d > outer || d < inner) return 0;
      const k = (d - inner) / Math.max(1, outer - inner); // 0 안쪽 테 → 1 바깥 테
      if (k > 0.82) return A[4];
      if (k > 0.6) return A[3];
      const f = 1 + k * 3, i = Math.floor(f);
      return A[Math.min(3, i + (f - i > bayer(x, y) ? 1 : 0))];
    });
  // 충격파 고리 (한 번, 빠르게)
  const rk = seg(t, 0.03, 0.25);
  if (rk > 0 && rk < 1) {
    const R = 30 + 40 * ease.outCubic(rk);
    p.shade(-R * 1.7 - 2, cy - R - 2, R * 1.7 + 2, cy + R + 2, (x, y) => (Math.abs(Math.hypot(x / 1.7, y - cy) - R) < 1.2 && 1 - rk > bayer(x, y) ? (rk < 0.3 ? WHITE : A[3]) : 0));
  }
  // 사방으로 튀는 영압 알갱이 (터짐과 함께, 바깥으로)
  const r = rng(o.seed, 4);
  for (let i = 0; i < 26; i++) {
    const ang = r.next() * Math.PI * 2, sp = r.range(90, 190), life = r.range(0.2, 0.4); // 난수 먼저
    if (t > life) continue;
    const d = sp * t * (1 - t / (life * 2));
    p.dot(Math.cos(ang) * d * 1.7, cy + Math.sin(ang) * d, t < life * 0.5 ? A[4] : A[3], 1 - t / life);
  }
  if (t < 0.08) p.glow(0, cy, 60, A[4], 0.8 * (1 - t / 0.08));
  drawNum(p, o.text, 0, by, s, s, st, { a, flash: t < 0.05 ? 1 : t < 0.1 ? 0.4 : 0, slant: 0.5 });
}
