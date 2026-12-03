// 데미지 표시 초안 1 — 심플 (블리치 할로우 어센션 커스텀): 흰 숫자가 톡 튀어나와(살짝 크게 → 제 크기) 위로 떠오르며 사라짐. 군더더기 없음.
// 사용자 2026-12-03 "데미지 표시랑, 크리티컬 표시 초안 5개씩 만들어줄래? 컨셉 맞춰서. 픽셀fx사용해라. 그리고 그냥 심플한 버전 무조건 1개는 있어야함"
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "데미지 — 심플",
  desc: "Damage number draft (custom): a plain white number pops out, settles and floats up as it fades.",
  tags: ["custom", "ui", "damage", "number", "simple", "one-shot"],
  size: [96, 64], origin: [48, 46], duration: 0.85, loop: false, fps: 30, bg: "dark",
  options: { text: "128", fill: ["#a8a29c", "#dcd6d0", "#ffffff"], edge: "#ffffff", under: "#7a746e", outline: "#0e0a0c", shadow: "#000000" },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const st = numStyle(o), s = 2 * popScale(t, 1.5), [up, a] = liftOut(t, 0.5, 0.85, 10);
  drawNum(p, o.text, 0, -4 - 10 * Math.min(1, t / 0.5) - up, s, s, st, { a, flash: t < 0.04 ? 1 : 0 });
}
