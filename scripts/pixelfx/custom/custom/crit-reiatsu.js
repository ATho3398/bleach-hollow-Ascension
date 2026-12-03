// 크리티컬 표시 초안 2 — 영압 폭발 (블리치 할로우 어센션 커스텀): 숫자 뒤로 푸른 흰 영압이 '쾅' 솟구침 — 들쭉날쭉한 영압 불꽃 테(위로 길게)가 숫자를 감싸고,
// 충격파 고리·위로 치솟는 알갱이, 숫자는 흰 푸른빛으로 크게. 영압은 점묘로 잦아듦.
import { rng, hex, seg, ease, WHITE } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "크리티컬 — 영압 폭발",
  desc: "Crit number draft (custom): a burst of blue-white spiritual pressure flares up behind a big number, with a shockwave ring and rising motes.",
  tags: ["custom", "ui", "critical", "number", "reiatsu", "one-shot"],
  size: [160, 100], origin: [80, 62], duration: 1.2, loop: false, fps: 30, bg: "dark",
  options: { text: "472!", aura: ["#0e1e44", "#1f4c9a", "#4f9ae8", "#a8daff", "#ffffff"], fill: ["#6aa8f0", "#c2e4ff", "#ffffff"], edge: "#ffffff", under: "#2a5aa8", outline: "#060e24", shadow: "#000000", seed: 9 },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const A = o.aura.map(hex), F = field(o.seed, 96, 64), st = numStyle(o);
  const s = 3.2 * popScale(t, 1.7), [up, a] = liftOut(t, 0.85, 1.2, 10), by = -4 - up, cy = by - 11;
  // 영압 불꽃: 숫자 가운데에서 바깥으로, 위쪽은 길게 솟는 혀 — 0.1초에 확 → 천천히 잦아듦
  const burst = ease.outCubic(seg(t, 0, 0.1)) * (1 - ease.inQuad(seg(t, 0.4, 1.0)));
  if (burst > 0)
    p.shade(-80, -62, 80, 38, (x, y) => {
      const dx = x / 1.9, dy = y - cy, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), upw = Math.max(0, -Math.sin(ang));
      // 들쭉날쭉한 영압 혀: 각도마다 뾰족한 가시(빠르게 바뀜) + 위쪽은 길게 솟음
      const spike = Math.abs(Math.sin(ang * 7 + Math.floor(t * 20) * 1.7 + sample(F, ang * 2 + 9, t * 3) * 4)) ** 3;
      const lick = 0.5 + 0.35 * sample(F, ang * 4 + 20, t * 8 - d * 0.1) + 0.7 * spike + 1.1 * upw * sample(F, x * 0.25 + 5, y * 0.1 + t * 14);
      const edge = 30 * burst * lick, k = 1 - d / Math.max(1, edge);
      if (k <= 0) return 0;
      // 테 = 가장 밝고, 안쪽은 어두워 숫자가 또렷이 (영압은 바깥 테두리로 타오름)
      if (k < 0.1) return A[3];
      if (k < 0.22) return A[4];
      if (k < 0.34) return A[3];
      const f = 1 + (1 - k) * 2.2, i = Math.floor(f);
      return A[Math.min(3, i + (f - i > bayer(x, y) ? 1 : 0))];
    });
  // 충격파 고리
  const rk = seg(t, 0.02, 0.32);
  if (rk > 0 && rk < 1) {
    const R = 14 + 50 * ease.outCubic(rk);
    p.shade(-R * 1.9 - 2, cy - R * 0.6 - 2, R * 1.9 + 2, cy + R * 0.6 + 2, (x, y) => (Math.abs(Math.hypot(x / 1.9, (y - cy) / 0.6) - R) < 1.2 && 1 - rk > bayer(x, y) ? (rk < 0.3 ? WHITE : A[3]) : 0));
  }
  // 치솟는 알갱이
  const r = rng(o.seed, 4);
  for (let i = 0; i < 22; i++) {
    const x = r.range(-50, 50), d = r.range(0.02, 0.5), sp = r.range(60, 120), life = r.range(0.3, 0.6); // 난수 먼저
    const u = t - d;
    if (u > 0 && u < life) p.dot(x * (1 + u), cy + 6 - sp * u, u < life * 0.5 ? A[4] : A[3], 1 - u / life);
  }
  drawNum(p, o.text, 0, by, s, s, st, { a, flash: t < 0.05 ? 1 : t < 0.1 ? 0.4 : 0, slant: 0.5 });
}
