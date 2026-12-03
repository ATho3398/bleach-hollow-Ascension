// 크리티컬 표시 초안 3 — 먹 붓 (블리치 할로우 어센션 커스텀): 숫자 뒤로 굵은 먹 붓 획이 비스듬히 '촥' 그어지고(끝으로 갈수록 갈라지는 마른 붓결), 붉은 먹 방울이 튐.
// 숫자는 흰 바탕 + 붉은 테로 크게. 먹은 점묘로 말라 사라짐.
import { rng, hex, seg, ease } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "크리티컬 — 먹 붓",
  desc: "Crit number draft (custom): a thick dry-brush ink stroke sweeps behind a big white number with a red edge, flicking red ink drops.",
  tags: ["custom", "ui", "critical", "number", "ink", "brush", "one-shot"],
  size: [160, 100], origin: [80, 62], duration: 1.15, loop: false, fps: 30, bg: "dark",
  options: { text: "472!", ink: ["#000000", "#141018", "#3e3646", "#6e6678"], red: ["#5a0a10", "#b8141c", "#ff4a3a"], fill: ["#d8d0c8", "#f2ece4", "#ffffff"], edge: "#ffffff", under: "#a09890", outline: "#9a0e16", ow: 2, shadow: "#000000", seed: 12 },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const I = o.ink.map(hex), RD = o.red.map(hex), F = field(o.seed, 96, 64), st = numStyle(o);
  const s = 3.2 * popScale(t, 1.6), [up, a] = liftOut(t, 0.8, 1.15, 10), by = -2 - up, cy = by - 11;
  // 붓 획: 왼쪽 아래 → 오른쪽 위, 0.12초에 그어짐. 굵기 = 가운데 굵고 끝 가늘게, 끝 쪽은 붓결이 갈라짐(노이즈 줄무늬)
  const brush = ease.outCubic(seg(t, 0, 0.12)), dry = seg(t, 0.55, 1.05);
  if (brush > 0 && dry < 1)
    p.shade(-80, -60, 80, 38, (x, y) => {
      const u = (x + 78) / 156; // 획 따라 0..1
      if (u < 0 || u > brush) return 0;
      const mid = cy + 4 - (u - 0.5) * 56, half = 13 * Math.sin(Math.PI * Math.min(1, 0.04 + u)) ** 0.45 + 1;
      const v = (y - mid) / half;
      if (Math.abs(v) > 1) return 0;
      const streak = sample(F, u * 6, v * 9 + 30); // 붓결
      if (streak < 0.3 + 0.3 * Math.abs(v) + 0.25 * u * u) return 0; // 붓결: 가장자리·끝으로 갈수록 갈라짐
      if (dry > bayer(x, y)) return 0;
      return v < -0.82 ? I[3] : Math.abs(v) > 0.82 ? I[2] : streak > 0.65 ? I[1] : I[0]; // 윗 테에 젖은 빛
    });
  // 붉은 먹 방울
  const r = rng(o.seed, 5);
  for (let i = 0; i < 14; i++) {
    const u = r.range(0.3, 1), side = r.next() < 0.5 ? -1 : 1, dist = r.range(10, 26), sz = r.range(0.8, 2.4); // 난수 먼저
    const k = ease.outCubic(seg(t, 0.05 + u * 0.08, 0.2 + u * 0.08));
    if (k <= 0 || dry > 0.8) continue;
    const x = -78 + 156 * u, y = cy + 4 - (u - 0.5) * 56 + side * dist * k;
    p.circle(x + 6 * k, y, sz, sz > 1.8 ? RD[1] : RD[2]);
  }
  drawNum(p, o.text, 0, by, s, s, st, { a, flash: t < 0.05 ? 1 : 0, slant: 0.6 });
}
