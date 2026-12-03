// 데미지 표시 초안 4 — 참격 (블리치 할로우 어센션 커스텀): 숫자가 먼저 톡 뜨고 → 가는 흰 칼선이 비스듬히 '스윽' 그어지며 → 베인 자리를 따라 숫자가 위아래 반쪽으로
// 갈라져 서로 어긋나 밀리며 사라짐. 칼선은 붉게 식음.
// 사용자 2026-12-03 "가면은 없애고, 가면처럼 그 숫자 짤리는 연출만 참격으로 옮겨라. 참격 숫자먼저 뜨고, 참격 베임 뜨고, 베임에 맞춰서 숫자 갈라지면서 사라지게." · "시간 더줄여"
import { hex, seg, ease, WHITE } from "../../core/index.js";
import { numStyle, drawNum, popScale, sideOf } from "./_numfx.js";

export const meta = {
  name: "데미지 — 참격",
  desc: "Damage number draft (custom): the number pops up, a thin white sword line cuts across it, and it splits along the cut into two halves that slide apart and fade.",
  tags: ["custom", "ui", "damage", "number", "slash", "one-shot"],
  size: [96, 64], origin: [48, 46], duration: 0.6, loop: false, fps: 30, bg: "dark",
  options: { text: "128", fill: ["#b0a8a2", "#e2dcd6", "#ffffff"], edge: "#ffffff", under: "#7a726c", outline: "#0e0a0c", shadow: "#000000", cut: ["#5a0e14", "#c8282c", "#ff8a7a"] },
};

const CUT0 = 0.18, CUT1 = 0.23; // 칼선이 그어지는 때

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const st = numStyle(o), CU = o.cut.map(hex), s = 2 * popScale(t, 1.4, 28, 36), by = -8, cy = by - 7;
  const DX = 1, DY = -0.32, L = Math.hypot(DX, DY), ux = DX / L, uy = DY / L; // 칼선 방향(왼쪽 아래 → 오른쪽 위)
  // 갈라짐: 베인 뒤 위 반쪽은 칼선 방향 앞·위로, 아래 반쪽은 뒤·아래로 밀리며 사라짐
  const sp = ease.outCubic(seg(t, CUT1, 0.6)), fade = 1 - seg(t, CUT1 + 0.1, 0.6);
  for (const half of [1, -1]) {
    const mx = half * (ux * 6 + uy * 2.5) * sp, my = half * (uy * 6 - ux * 2.5) * sp; // 반쪽이 밀리는 양: 칼선 따라 + 그 쪽 바깥(법선)으로
    drawNum(p, o.text, mx, by + my, s, s, st, {
      a: t < CUT1 ? 1 : fade,
      flash: t < 0.04 ? 1 : 0,
      clip: t < CUT1 ? null : (x, y) => sideOf(x - mx, y - my, 0, cy, ux, uy) === half,
    });
  }
  // 칼선: 숫자를 가로질러 그어지고, 흰빛 → 붉게 식으며 사라짐
  const pr = ease.outCubic(seg(t, CUT0, CUT1)), cool = seg(t, CUT1, 0.5);
  if (pr > 0 && cool < 1)
    for (let d = -36; d < -36 + 72 * pr; d += 0.5) {
      const x = ux * d, y = cy + uy * d, head = d > -36 + 72 * pr - 8;
      p.dot(x, y, cool < 0.15 || head ? WHITE : cool < 0.5 ? CU[2] : CU[1], 1 - cool * 0.7);
      if (cool < 0.3) p.dot(x, y + 1, CU[2], 0.6);
    }
}
