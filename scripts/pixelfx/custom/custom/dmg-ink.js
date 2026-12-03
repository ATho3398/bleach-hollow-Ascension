// 데미지 표시 초안 3 — 먹 (블리치 할로우 어센션 커스텀): 숫자 뒤로 먹 붓 획 하나가 비스듬히 '촥' (끝으로 갈수록 갈라지는 붓결 + 튄 먹 방울), 그 위에 흰 숫자. 먹은 점묘로 말라 사라짐.
// 사용자 2026-12-03 "먹은 지금 크리티컬 같이 뒤에 붓질하는걸 기본으로하고" · "데미지 너무 오래 떠있어. 시간 더줄여."
import { rng, hex, seg, ease } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "데미지 — 먹",
  desc: "Damage number draft (custom): one dry ink brush stroke sweeps behind a white number, flicking a few drops, then dries away.",
  tags: ["custom", "ui", "damage", "number", "ink", "brush", "one-shot"],
  size: [96, 64], origin: [48, 46], duration: 0.6, loop: false, fps: 30, bg: "dark",
  options: { text: "128", ink: ["#000000", "#141018", "#3e3646", "#6e6678"], fill: ["#c8c0b8", "#ece6de", "#ffffff"], edge: "#ffffff", under: "#8c847c", outline: "#000000", shadow: 0, seed: 6 },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const I = o.ink.map(hex), F = field(o.seed, 64, 64), st = numStyle(o);
  const s = 2 * popScale(t, 1.3, 28, 36), [up, a] = liftOut(t, 0.35, 0.6, 5), by = -6 - 6 * Math.min(1, t / 0.35) - up, cy = by - 7;
  // 붓 획: 0.07초에 왼쪽 아래 → 오른쪽 위, 가운데 굵고 끝 가늘게, 붓결이 가장자리·끝으로 갈라짐
  const brush = ease.outCubic(seg(t, 0, 0.07)), dry = seg(t, 0.3, 0.58);
  if (brush > 0 && dry < 1)
    p.shade(-46, cy - 22, 46, cy + 22, (x, y) => {
      const u = (x + 42) / 84;
      if (u < 0 || u > brush) return 0;
      const mid = cy + 2 - (u - 0.5) * 22, half = 7.5 * Math.sin(Math.PI * Math.min(1, 0.04 + u)) ** 0.45 + 0.8, v = (y - mid) / half;
      if (Math.abs(v) > 1) return 0;
      const streak = sample(F, u * 5, v * 7 + 30);
      if (streak < 0.3 + 0.3 * Math.abs(v) + 0.25 * u * u || dry > bayer(x, y)) return 0;
      return v < -0.8 ? I[3] : Math.abs(v) > 0.8 ? I[2] : streak > 0.65 ? I[1] : I[0];
    });
  const r = rng(o.seed, 3);
  for (let i = 0; i < 5; i++) {
    const u = r.range(0.4, 1), side = r.next() < 0.5 ? -1 : 1, dist = r.range(6, 13), sz = r.range(0.7, 1.5); // 난수 먼저
    const k = ease.outCubic(seg(t, 0.03 + u * 0.05, 0.12 + u * 0.05));
    if (k <= 0 || dry > 0.7) continue;
    p.circle(-42 + 84 * u + 3 * k, cy + 2 - (u - 0.5) * 22 + side * dist * k, sz, I[0]);
  }
  drawNum(p, o.text, 0, by, s, s, st, { a, flash: t < 0.04 ? 1 : 0 });
}
