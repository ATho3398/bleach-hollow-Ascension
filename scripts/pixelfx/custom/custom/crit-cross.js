// 크리티컬 표시 초안 5 — 십자 베기 (블리치 할로우 어센션 커스텀): 붉은 금빛 숫자가 먼저 쾅 뜨고 → 흰 칼선 둘이 X 로 '촥 촥' 엇갈리며(엇갈린 자리 번쩍) →
// 두 칼선을 따라 숫자가 네 조각으로 갈라져 바깥으로 밀리며 사라짐. 칼선은 붉게 식음.
// 사용자 2026-12-03 "참격 숫자먼저 뜨고, 참격 베임 뜨고, 베임에 맞춰서 숫자 갈라지면서 사라지게. 십자베기도 마찬가지"
import { hex, seg, ease, WHITE, sparkle } from "../../core/index.js";
import { numStyle, drawNum, popScale, sideOf } from "./_numfx.js";

export const meta = {
  name: "크리티컬 — 십자 베기",
  desc: "Crit number draft (custom): a big red-gold number slams in, two white sword lines cut it in an X, and it splits into four pieces that slide apart and fade.",
  tags: ["custom", "ui", "critical", "number", "slash", "cross", "one-shot"],
  size: [160, 100], origin: [80, 62], duration: 1.0, loop: false, fps: 30, bg: "dark",
  options: { text: "472!", cut: ["#4a080c", "#b8181c", "#ff7a5a", "#ffe0c8"], fill: ["#c8361a", "#ff9a2a", "#ffe08a"], edge: "#ffffff", under: "#7a1408", outline: "#120404", ow: 2, shadow: "#000000" },
};

const A0 = 0.32, B0 = 0.4, CUTLEN = 0.06; // 첫 칼선 · 둘째 칼선 시작, 긋는 시간
const SPLIT = B0 + CUTLEN;

/** 칼선 하나: (x0,y0)→(x1,y1) 를 prog 만큼, 가운데 굵고 끝 가늘게, cool(0..1)에 따라 흰 → 붉게 식음 */
function cutLine(p, C, x0, y0, x1, y1, prog, cool) {
  if (prog <= 0 || cool >= 1) return;
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux;
  for (let d = 0; d < L * prog; d += 0.5) {
    const u = d / L, w = 2.4 * Math.sin(Math.PI * u) * (1 - cool) + 0.3;
    for (let q = -w; q <= w; q += 0.5) {
      const edge = Math.abs(q) > w - 0.8;
      const c = cool < 0.15 ? (edge ? C[3] : WHITE) : cool < 0.45 ? (edge ? C[1] : C[2]) : edge ? C[0] : C[1];
      p.dot(x0 + ux * d + nx * q, y0 + uy * d + ny * q, c, 1 - cool * 0.5);
    }
  }
}

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const CU = o.cut.map(hex), st = numStyle(o), by = -4, cy = by - 11;
  const s = 3.2 * popScale(t, 1.9, 20, 32), sh = t < 0.16 ? Math.round(2 * Math.sin(t * 90) * (1 - t / 0.16)) : 0;
  // 두 칼선 방향: 왼쪽 위 → 오른쪽 아래(a), 오른쪽 위 → 왼쪽 아래(b)
  const ax = 1, ay = 0.55, bx = -1, by2 = 0.55;
  // 숫자: 갈라지기 전엔 한 덩이, 갈라진 뒤엔 네 조각(두 선의 어느 쪽인지로 나눔)이 각자 바깥으로 밀리며 사라짐
  const sp = ease.outCubic(seg(t, SPLIT, 1.0)), fade = 1 - seg(t, SPLIT + 0.15, 1.0);
  if (t < SPLIT) drawNum(p, o.text, sh, by, s, s, st, { flash: t < 0.05 ? 1 : t < 0.09 ? 0.4 : 0, slant: 0.5 });
  else
    for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      // 조각이 밀리는 방향 = 두 선의 법선 합 (위·아래·왼·오른 넷)
      const nx = sa * ay + sb * by2, ny = sa * -ax + sb * -bx, nl = Math.hypot(nx, ny) || 1, mx = (nx / nl) * 9 * sp, my = (ny / nl) * 9 * sp;
      drawNum(p, o.text, mx, by + my, s, s, st, {
        a: fade,
        slant: 0.5,
        flash: t < SPLIT + 0.04 ? 0.6 : 0,
        clip: (x, y) => sideOf(x - mx, y - my, 0, cy, ax, ay) === sa && sideOf(x - mx, y - my, 0, cy, bx, by2) === sb,
      });
    }
  // 칼선 둘 (숫자 위로)
  cutLine(p, CU, -62, cy - 34, 62, cy + 34, ease.outCubic(seg(t, A0, A0 + CUTLEN)), seg(t, A0 + 0.15, A0 + 0.55));
  cutLine(p, CU, 62, cy - 34, -62, cy + 34, ease.outCubic(seg(t, B0, B0 + CUTLEN)), seg(t, B0 + 0.15, B0 + 0.55));
  // 엇갈린 자리 번쩍
  const fl = seg(t, SPLIT - 0.02, SPLIT + 0.02) * (1 - seg(t, SPLIT + 0.02, SPLIT + 0.2));
  if (fl > 0) {
    p.glow(0, cy, 46, CU[3], 0.8 * fl);
    sparkle(p, 0, cy, 14 * fl, WHITE, CU[3], 0.7);
  }
}
