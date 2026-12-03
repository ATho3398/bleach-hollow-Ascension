// 크리티컬 표시 초안 4 — 호로 균열 (블리치 할로우 어센션 커스텀): 숫자 뒤 공간에 붉게 빛나는 금이 쩌적 뻗고(호로 진화 연출과 같은 결), 틈에서 검붉은 기운이
// 넘실, 숫자는 핏빛 붉은색으로 크게 쾅. 금은 식어 사라짐.
import { rng, hex, seg, ease, WHITE } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "크리티컬 — 호로 균열",
  desc: "Crit number draft (custom): red-glowing cracks split the air behind a big blood-red number, black-red haze welling from them.",
  tags: ["custom", "ui", "critical", "number", "hollow", "crack", "one-shot"],
  size: [160, 100], origin: [80, 62], duration: 1.2, loop: false, fps: 30, bg: "dark",
  options: { text: "472!", haze: ["#0a0204", "#2a0408", "#5a0a10", "#a8141a", "#ff4a32"], fill: ["#8a0c14", "#e02a2a", "#ff9a7a"], edge: "#ffd0c0", under: "#4a0408", outline: "#000000", ow: 2, shadow: "#000000", seed: 14 },
};

// 금: 가운데 근처에서 사방으로 들쭉날쭉 (모듈에서 한 번 만듦)
const CRACKS = (() => {
  const r = rng(14, 3), out = [];
  for (let k = 0; k < 7; k++) {
    let a = (k / 7) * Math.PI * 2 + r.range(-0.25, 0.25), x = Math.cos(a) * 8, y = -11 + Math.sin(a) * 5;
    const pts = [[x, y]], len = r.range(28, 60);
    for (let d = 0; d < len; ) {
      const st = r.range(3, 6);
      a += r.range(-0.5, 0.5);
      x += Math.cos(a) * st * 1.6;
      y += Math.sin(a) * st * 0.8;
      d += st;
      pts.push([x, y]);
    }
    out.push(pts);
  }
  return out;
})();

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const H = o.haze.map(hex), F = field(o.seed, 96, 64), st = numStyle(o);
  const s = 3.2 * popScale(t, 1.8), [up, a] = liftOut(t, 0.85, 1.2, 8), by = -4 - up;
  const grow = ease.outCubic(seg(t, 0.02, 0.14)), cool = seg(t, 0.4, 1.05);
  // 검붉은 기운: 금 둘레에서 넘실 (노이즈, 점묘)
  const haze = grow * (1 - cool);
  if (haze > 0)
    p.shade(-80, -60, 80, 38, (x, y) => {
      const d = Math.hypot(x / 2.2, y + 11), n = sample(F, x * 0.08 + t * 2, y * 0.12 - t * 3);
      const k = (1 - d / 40) * haze * 1.3 + (n - 0.5) * 0.9;
      if (k <= bayer(x, y) * 0.8) return 0;
      return k > 0.7 ? H[2] : k > 0.4 ? H[1] : H[0];
    });
  // 금: 검은 틈 + 붉게 빛나는 테, 식으며 어두워짐
  for (const pts of CRACKS) {
    const n = Math.max(1, Math.floor((pts.length - 1) * grow));
    for (let q = 1; q <= n; q++) {
      const [x0, y0] = pts[q - 1], [x1, y1] = pts[q];
      const c = cool < 0.15 ? WHITE : cool < 0.5 ? H[4] : H[3], Y = by + 4;
      // 붉은 빛 테(양옆 1px씩) + 가운데 검은 틈 — 굵게
      if (cool < 1) {
        p.line(x0 - 1, Y + y0, x1 - 1, Y + y1, c, 1 - cool * 0.7);
        p.line(x0 + 1, Y + y0 + 1, x1 + 1, Y + y1 + 1, c, 1 - cool * 0.7);
        if (cool < 0.4) p.glowLine(x0, Y + y0, x1, Y + y1, 4, H[3], 0.35 * (1 - cool));
      }
      p.line(x0, Y + y0, x1, Y + y1, H[0], 1 - cool);
      p.line(x0, Y + y0 + 1, x1, Y + y1 + 1, H[0], 1 - cool);
    }
  }
  const sh = t < 0.2 ? Math.round(2.5 * Math.sin(t * 85) * (1 - t / 0.2)) : 0;
  drawNum(p, o.text, sh, by, s, s, st, { a, flash: t < 0.05 ? 1 : t < 0.09 ? 0.4 : 0, slant: 0.5 });
  if (t < 0.14) p.glow(0, by - 11, 50, H[4], 0.6 * (1 - t / 0.14));
}
