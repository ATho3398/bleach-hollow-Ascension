// 크리티컬 표시 초안 5 — 십자 베기 (블리치 할로우 어센션 커스텀): 흰 칼선 둘이 엇갈려 '촥 촥' X 로 그어지고, 엇갈린 자리에서 번쩍 → 그 가운데 붉은 금빛 숫자가 쾅.
// 칼선은 붉게 식으며 사라짐.
import { hex, seg, ease, WHITE, sparkle } from "../../core/index.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "크리티컬 — 십자 베기",
  desc: "Crit number draft (custom): two white sword lines cross in an X, flash where they meet, and a big red-gold number slams in at the centre.",
  tags: ["custom", "ui", "critical", "number", "slash", "cross", "one-shot"],
  size: [160, 100], origin: [80, 62], duration: 1.15, loop: false, fps: 30, bg: "dark",
  options: { text: "472!", cut: ["#4a080c", "#b8181c", "#ff7a5a", "#ffe0c8"], fill: ["#c8361a", "#ff9a2a", "#ffe08a"], edge: "#ffffff", under: "#7a1408", outline: "#120404", ow: 2, shadow: "#000000" },
};

/** 칼선 하나: (x0,y0)→(x1,y1) 를 prog 만큼, 가운데 굵고 끝 가늘게, cool(0..1)에 따라 흰 → 붉게 식음 */
function cutLine(p, C, x0, y0, x1, y1, prog, cool) {
  if (prog <= 0 || cool >= 1) return;
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux;
  for (let d = 0; d < L * prog; d += 0.5) {
    const u = d / L, w = 2.6 * Math.sin(Math.PI * u) * (1 - cool) + 0.3;
    for (let q = -w; q <= w; q += 0.5) {
      const edge = Math.abs(q) > w - 0.8;
      const c = cool < 0.15 ? (edge ? C[3] : WHITE) : cool < 0.45 ? (edge ? C[1] : C[2]) : edge ? C[0] : C[1];
      p.dot(x0 + ux * d + nx * q, y0 + uy * d + ny * q, c, 1 - cool * 0.5);
    }
  }
}

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const CU = o.cut.map(hex), st = numStyle(o), cy = -15;
  // 첫 칼선(왼쪽 위 → 오른쪽 아래) 0~0.07초, 둘째(오른쪽 위 → 왼쪽 아래) 0.1~0.17초
  cutLine(p, CU, -60, cy - 34, 60, cy + 34, ease.outCubic(seg(t, 0, 0.07)), seg(t, 0.25, 0.75));
  cutLine(p, CU, 60, cy - 34, -60, cy + 34, ease.outCubic(seg(t, 0.1, 0.17)), seg(t, 0.35, 0.85));
  // 엇갈린 자리 번쩍
  const fl = seg(t, 0.17, 0.2) * (1 - seg(t, 0.2, 0.4));
  if (fl > 0) {
    p.glow(0, cy, 46, CU[3], 0.8 * fl);
    sparkle(p, 0, cy, 14 * fl, WHITE, CU[3], 0.7);
  }
  // 숫자: 엇갈린 뒤 가운데에서 쾅
  const tn = t - 0.18;
  if (tn > 0) {
    const s = 3.2 * popScale(tn, 1.9, 20, 32), [up, a] = liftOut(t, 0.8, 1.15, 10);
    const sh = tn < 0.16 ? Math.round(2 * Math.sin(tn * 90) * (1 - tn / 0.16)) : 0;
    drawNum(p, o.text, sh, cy + 11 - up, s, s, st, { a, flash: tn < 0.05 ? 1 : tn < 0.09 ? 0.4 : 0, slant: 0.5 });
  }
}
