// 데미지 표시 초안 3 — 먹 (블리치 할로우 어센션 커스텀): 맞는 순간 먹물이 '퍽' 번지고(울퉁불퉁한 먹 얼룩 + 튄 먹 방울), 그 위에 흰 숫자. 먹은 점묘로 말라 사라짐.
import { rng, hex, seg, ease } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "데미지 — 먹",
  desc: "Damage number draft (custom): an ink blot splats behind a white number, flicking droplets, then dries away.",
  tags: ["custom", "ui", "damage", "number", "ink", "one-shot"],
  size: [96, 64], origin: [48, 46], duration: 0.9, loop: false, fps: 30, bg: "dark",
  options: { text: "128", ink: ["#000000", "#16121a", "#4a4452", "#7a7484"], fill: ["#c8c0b8", "#ece6de", "#ffffff"], edge: "#ffffff", under: "#8c847c", outline: "#000000", shadow: 0, seed: 6 },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const I = o.ink.map(hex), F = field(o.seed, 64, 64), st = numStyle(o);
  const s = 2 * popScale(t, 1.3), [up, a] = liftOut(t, 0.55, 0.9, 6), by = -6 - 6 * Math.min(1, t / 0.55) - up;
  // 먹 얼룩: 0.06초에 퍼짐 → 마르며(점묘) 사라짐. 가장자리는 노이즈로 울퉁불퉁
  const spread = ease.outCubic(seg(t, 0, 0.07)), dry = seg(t, 0.4, 0.85);
  if (spread > 0 && dry < 1)
    p.shade(-36, by - 26, 36, by + 8, (x, y) => {
      const cy = by - 7, dx = x / 30, dy = (y - cy) / 11, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      const edge = spread * (0.75 + 0.35 * sample(F, Math.cos(ang) * 4 + 8, Math.sin(ang) * 4 + 8));
      if (d > edge || dry > bayer(x, y) + 0.05 * d) return 0;
      return d > edge - 0.06 ? I[3] : d > edge - 0.16 ? I[2] : d > edge * 0.6 ? I[1] : I[0]; // 젖은 테가 빛을 받음
    });
  // 튄 먹 방울
  const r = rng(o.seed, 3);
  for (let i = 0; i < 9; i++) {
    const ang = r.range(-Math.PI, 0), dist = r.range(22, 40), sz = r.range(0.8, 2); // 난수 먼저
    const k = ease.outCubic(seg(t, 0, 0.1));
    if (k > 0 && dry < 0.7) {
      const dx = Math.cos(ang) * dist * 1.3 * k, dy = by - 7 + Math.sin(ang) * dist * 0.5 * k;
      p.circle(dx, dy, sz + 0.6, I[2]);
      p.circle(dx, dy, sz, I[0]);
      p.dot(dx - sz * 0.4, dy - sz * 0.4, I[3]); // 방울 윗 반짝
    }
  }
  drawNum(p, o.text, 0, by, s, s, st, { a, flash: t < 0.04 ? 1 : 0 });
}
