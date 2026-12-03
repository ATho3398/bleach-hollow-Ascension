// 데미지 표시 초안 2 — 영압 (블리치 할로우 어센션 커스텀): 숫자 둘레에서 옅은 푸른 영압이 아지랑이처럼 피어오르고(가는 불꽃 혀·알갱이), 숫자는 흰 푸른빛.
import { rng, hex, seg, ease } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "데미지 — 영압",
  desc: "Damage number draft (custom): a pale blue-white number with spiritual pressure wisping up around it like heat haze.",
  tags: ["custom", "ui", "damage", "number", "reiatsu", "one-shot"],
  size: [96, 64], origin: [48, 46], duration: 0.95, loop: false, fps: 30, bg: "dark",
  options: { text: "128", aura: ["#1c3a6a", "#3f7fc8", "#8cc8ff", "#e4f4ff"], fill: ["#5c9ae0", "#a8d4ff", "#f4fbff"], edge: "#ffffff", under: "#2c5a9a", outline: "#081226", shadow: "#000000", seed: 4 },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const A = o.aura.map(hex), F = field(o.seed, 64, 64), st = numStyle(o);
  const s = 2 * popScale(t, 1.4), [up, a] = liftOut(t, 0.6, 0.95, 8), by = -4 - 8 * Math.min(1, t / 0.6) - up;
  const W = 3 * 6 * s, live = seg(t, 0, 0.1) * a;
  // 영압 아지랑이: 숫자 아래에서 위로 일렁이며 오르는 가는 혀 (노이즈로 흔들림, 점묘로 옅게)
  if (live > 0)
    p.shade(-W / 2 - 12, by - 34, W / 2 + 12, by + 4, (x, y) => {
      // 숫자 상자(가로 W, 세로 14)를 감싸는 둥근 테에서 바깥으로 — 위로는 혀가 길게 일렁이며 솟음
      const ex = Math.max(0, Math.abs(x) - W / 2 + 2), ey = Math.max(0, by - 14 - y) * 0.45 + Math.max(0, y - by);
      const d = Math.hypot(ex, ey), wob = sample(F, x * 0.3 + 3, y * 0.15 + t * 10);
      const tongue = Math.abs(Math.sin(x * 0.45 + (wob - 0.5) * 4 + t * 6)); // 세로 결
      const reach = (5 + 9 * wob * tongue) * live;
      const k = 1 - d / Math.max(0.5, reach);
      if (k <= bayer(x, y) * 0.7) return 0;
      return k > 0.8 ? A[3] : k > 0.55 ? A[2] : k > 0.3 ? A[1] : A[0];
    });
  // 위로 오르는 알갱이
  const r = rng(o.seed, 2);
  for (let i = 0; i < 10; i++) {
    const x = r.range(-W / 2 - 4, W / 2 + 4), d = r.range(0, 0.4), sp = r.range(25, 45); // 난수 먼저
    const u = t - d;
    if (u > 0 && u < 0.5) p.dot(x + Math.sin(u * 14 + i) * 1.5, by - u * sp, A[3], (1 - u / 0.5) * a);
  }
  drawNum(p, o.text, 0, by, s, s, st, { a, flash: t < 0.04 ? 1 : 0 });
  if (t < 0.15) p.glow(0, by - 7, 20, A[2], 0.6 * (1 - t / 0.15));
}
