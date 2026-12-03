// 크리티컬 표시 초안 1 — 심플 (블리치 할로우 어센션 커스텀): 크고 노란 숫자 + '!' 가 쾅 튀어나와(하얗게 번쩍·짧은 흔들림·작은 반짝 넷) 위로 떠오르며 사라짐.
// 사용자 2026-12-03 "데미지 표시랑, 크리티컬 표시 초안 5개씩 만들어줄래? 컨셉 맞춰서. 픽셀fx사용해라. 그리고 그냥 심플한 버전 무조건 1개는 있어야함"
import { hex, seg, ease, sparkle } from "../../core/index.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "크리티컬 — 심플",
  desc: "Crit number draft (custom): a big yellow number punches in with a white flash, a short shake and four little glints, then floats away.",
  tags: ["custom", "ui", "critical", "number", "simple", "one-shot"],
  size: [160, 100], origin: [80, 62], duration: 1.1, loop: false, fps: 30, bg: "dark",
  options: { text: "472!", fill: ["#e07a10", "#ffc23a", "#fff0a0"], edge: "#ffffff", under: "#9a3c08", outline: "#1a0804", shadow: "#000000", glint: "#ffe68a" },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const st = numStyle(o), G = hex(o.glint), s = 3.2 * popScale(t, 1.9, 20, 32), [up, a] = liftOut(t, 0.75, 1.1, 12);
  const sh = t < 0.18 ? Math.round(2 * Math.sin(t * 90) * (1 - t / 0.18)) : 0;
  const b = drawNum(p, o.text, sh, -4 - up, s, s, st, { a, flash: t < 0.05 ? 1 : t < 0.09 ? 0.4 : 0, slant: 0.5 });
  // 반짝 넷: 숫자 귀퉁이에서 차례로
  [[b.x0 - 2, b.y0], [b.x0 + b.w + 2, b.y0 + 4], [b.x0 + 6, b.y0 + b.h + 2], [b.x0 + b.w - 4, b.y0 - 3]].forEach(([x, y], i) => {
    const g = seg(t, 0.06 + i * 0.05, 0.3 + i * 0.05);
    if (g > 0 && g < 1) sparkle(p, x, y, 5 * Math.sin(g * Math.PI), G, G, 0.6);
  });
  if (t < 0.12) p.glow(0, -4 - b.h / 2, 40, G, 0.6 * (1 - t / 0.12));
}
