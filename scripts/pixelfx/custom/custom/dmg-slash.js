// 데미지 표시 초안 5 — 참격 (블리치 할로우 어센션 커스텀): 가는 흰 칼선이 비스듬히 '스윽' 그어지고, 그 베인 자리에서 숫자가 위아래 반쪽으로 밀려 나와 맞물림. 남은 칼선은 붉게 식음.
import { hex, seg, ease, WHITE } from "../../core/index.js";
import { numStyle, drawNum, liftOut } from "./_numfx.js";

export const meta = {
  name: "데미지 — 참격",
  desc: "Damage number draft (custom): a thin white sword line cuts across and the number slides out of the cut in two halves that click together.",
  tags: ["custom", "ui", "damage", "number", "slash", "one-shot"],
  size: [96, 64], origin: [48, 46], duration: 0.9, loop: false, fps: 30, bg: "dark",
  options: { text: "128", fill: ["#b0a8a2", "#e2dcd6", "#ffffff"], edge: "#ffffff", under: "#7a726c", outline: "#0e0a0c", shadow: "#000000", cut: ["#5a0e14", "#c8282c", "#ff8a7a"] },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const st = numStyle(o), CU = o.cut.map(hex), s = 2, [up, a] = liftOut(t, 0.6, 0.9, 8), by = -6 - up;
  const SL = 0.32; // 칼선 기울기(가로 1 당 세로)
  const lineY = (x) => by - 7 + x * SL * -1;
  // 칼선: 0~0.08초에 왼쪽 아래 → 오른쪽 위로 긋고, 흰빛 → 붉게 식으며 사라짐
  const draw1 = ease.outCubic(seg(t, 0, 0.08)), cool = seg(t, 0.1, 0.5);
  if (draw1 > 0 && cool < 1) {
    const x0 = -40, x1 = x0 + 80 * draw1;
    for (let x = x0; x < x1; x++) {
      const head = x > x1 - 10;
      const c = cool < 0.2 && head ? WHITE : cool < 0.3 ? CU[2] : cool < 0.6 ? CU[1] : CU[0];
      p.dot(x, lineY(x), c, 1 - cool * 0.6);
      if (cool < 0.2) p.dot(x, lineY(x) - 1, CU[2], 0.6);
    }
  }
  // 숫자: 베인 뒤 위 반쪽은 왼쪽에서, 아래 반쪽은 오른쪽에서 밀려 나와 맞물림
  const k = ease.outBack(seg(t, 0.06, 0.24), 1.6);
  if (k > 0)
    for (const half of [-1, 1]) {
      const dx = half * 10 * (1 - k);
      drawNum(p, o.text, dx, by, s, s, st, { a: a * Math.min(1, k * 2), flash: t < 0.1 ? 0.7 : 0, clip: (x, y) => (half < 0 ? y < lineY(x - dx) : y >= lineY(x - dx)) });
    }
}
