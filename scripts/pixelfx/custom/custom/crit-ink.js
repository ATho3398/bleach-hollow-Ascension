// 크리티컬 표시 초안 3 — 먹 붓 (블리치 할로우 어센션 커스텀): 숫자 뒤로 굵은 먹 붓 획 둘이 '촤작!' — 첫 획(왼쪽 아래 → 오른쪽 위) 바로 뒤 둘째 획(왼쪽 위 → 오른쪽 아래)이
// 엇갈려 그어짐(끝으로 갈수록 갈라지는 마른 붓결), 획마다 붉은 먹 방울이 튐. 숫자는 흰 바탕 + 붉은 테로 크게. 먹은 점묘로 말라 사라짐.
// 사용자 2026-12-03 "먹은 지금 크리티컬 같이 뒤에 붓질하는걸 기본으로하고, 크리티컬은 붓질 2번 촤작!하는거로."
import { rng, hex, seg, ease } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "크리티컬 — 먹 붓",
  desc: "Crit number draft (custom): two quick crossing dry-brush ink strokes slash behind a big white number with a red edge, flicking red ink drops.",
  tags: ["custom", "ui", "critical", "number", "ink", "brush", "one-shot"],
  size: [160, 100], origin: [80, 62], duration: 1.0, loop: false, fps: 30, bg: "dark",
  options: { text: "472!", ink: ["#000000", "#141018", "#3e3646", "#6e6678"], red: ["#5a0a10", "#b8141c", "#ff4a3a"], fill: ["#d8d0c8", "#f2ece4", "#ffffff"], edge: "#ffffff", under: "#a09890", outline: "#9a0e16", ow: 2, shadow: "#000000", seed: 12 },
};

// 붓 획 둘: [시작 때, 기울기(가로 1 당 위로), 굵기, 노이즈 자리]
const STROKES = [
  [0, 0.36, 13, 30],
  [0.09, -0.3, 11, 70],
];

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const I = o.ink.map(hex), RD = o.red.map(hex), F = field(o.seed, 96, 64), st = numStyle(o);
  const s = 3.2 * popScale(t, 1.6), [up, a] = liftOut(t, 0.65, 1.0, 10), by = -2 - up, cy = by - 11;
  const dry = seg(t, 0.45, 0.95);
  STROKES.forEach(([t0, slope, wid, nz], j) => {
    const brush = ease.outCubic(seg(t, t0, t0 + 0.07));
    if (brush <= 0 || dry >= 1) return;
    const dir = slope > 0 ? 1 : 1; // 둘 다 왼쪽에서 오른쪽으로
    p.shade(-80, -62, 80, 38, (x, y) => {
      const u = (x + 78) / 156;
      if (u < 0 || u > brush) return 0;
      const mid = cy + 2 - (u - 0.5) * 156 * slope * dir, half = wid * Math.sin(Math.PI * Math.min(1, 0.04 + u)) ** 0.45 + 1, v = (y - mid) / half;
      if (Math.abs(v) > 1) return 0;
      const streak = sample(F, u * 6, v * 9 + nz);
      if (streak < 0.3 + 0.3 * Math.abs(v) + 0.25 * u * u || dry > bayer(x, y)) return 0;
      return v < -0.82 ? I[3] : Math.abs(v) > 0.82 ? I[2] : streak > 0.65 ? I[1] : I[0];
    });
    // 획마다 붉은 먹 방울
    const r = rng(o.seed, 5 + j);
    for (let i = 0; i < 9; i++) {
      const u = r.range(0.35, 1), side = r.next() < 0.5 ? -1 : 1, dist = r.range(10, 24), sz = r.range(0.8, 2.2); // 난수 먼저
      const k = ease.outCubic(seg(t, t0 + 0.03 + u * 0.05, t0 + 0.15 + u * 0.05));
      if (k <= 0 || dry > 0.8) continue;
      p.circle(-78 + 156 * u + 6 * k, cy + 2 - (u - 0.5) * 156 * slope + side * dist * k, sz, sz > 1.6 ? RD[1] : RD[2]);
    }
  });
  const sh = t > 0.09 && t < 0.25 ? Math.round(2 * Math.sin(t * 90) * (1 - (t - 0.09) / 0.16)) : 0; // 둘째 획에 '작!' 흔들림
  drawNum(p, o.text, sh, by, s, s, st, { a, flash: t < 0.05 ? 1 : t > 0.09 && t < 0.12 ? 0.5 : 0, slant: 0.6 });
}
