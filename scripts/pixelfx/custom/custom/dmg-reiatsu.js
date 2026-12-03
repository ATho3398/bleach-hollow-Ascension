// 데미지 표시 초안 2 — 영압 (블리치 할로우 어센션 커스텀): 흰 푸른 숫자 — 글씨 윗부분에서만 푸른 영압이 불꽃처럼 타오름(각 획 윗 끝에서 작은 혀가 일렁이며 솟음).
// 사용자 2026-12-03 "영압은 저렇게 배경에 전부 넣지 말고, 그냥 글씨 윗부분에만 불타는거처럼 넣고" · "데미지 너무 오래 떠있어. 시간 더줄여."
import { rng, hex, seg } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";
import { numStyle, drawNum, popScale, liftOut, topEdges } from "./_numfx.js";

export const meta = {
  name: "데미지 — 영압",
  desc: "Damage number draft (custom): a pale blue-white number with spiritual pressure burning up from the tops of its strokes like flame.",
  tags: ["custom", "ui", "damage", "number", "reiatsu", "one-shot"],
  size: [96, 64], origin: [48, 46], duration: 0.6, loop: false, fps: 30, bg: "dark",
  options: { text: "128", aura: ["#1c3a6a", "#3f7fc8", "#8cc8ff", "#e4f4ff"], fill: ["#5c9ae0", "#a8d4ff", "#f4fbff"], edge: "#ffffff", under: "#2c5a9a", outline: "#081226", shadow: "#000000", seed: 4 },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const A = o.aura.map(hex), F = field(o.seed, 64, 64), st = numStyle(o);
  const s = 2 * popScale(t, 1.4, 28, 36), [up, a] = liftOut(t, 0.35, 0.6, 6), by = -4 - 8 * Math.min(1, t / 0.35) - up;
  const live = seg(t, 0, 0.06) * a;
  // 글씨 윗 끝에서 타오르는 영압: 세로줄마다 혀 높이를 노이즈로 일렁임, 아래(뿌리) 밝고 위로 갈수록 어두운 푸름 · 끝은 점묘
  if (live > 0)
    for (const [x, ty] of topEdges(o.text, 0, by, s, s)) {
      const n = sample(F, x * 0.35 + 7, t * 14), h = (5 + 12 * n * n) * live;
      const lean = Math.sin(t * 9 + x * 0.3) * 0.6;
      for (let k = 1; k <= h; k++) {
        const u = k / h; // 0 뿌리 → 1 끝
        if (u > 0.65 && u - 0.65 > bayer(x, ty - k) * 0.45) continue;
        p.dot(x + Math.round(lean * u * 2), ty - k, u < 0.35 ? A[3] : u < 0.7 ? A[2] : A[1]);
        if (u < 0.35) p.light(x, ty - k, A[2], 0.35); // 뿌리 쪽 빛
      }
    }
  // 위로 튀는 작은 불티
  const r = rng(o.seed, 2);
  for (let i = 0; i < 6; i++) {
    const x = r.range(-16, 16), d = r.range(0, 0.25), sp = r.range(30, 50); // 난수 먼저
    const u = t - d;
    if (u > 0 && u < 0.3) p.dot(x + Math.sin(u * 20 + i), by - 14 - u * sp, A[3], (1 - u / 0.3) * a);
  }
  drawNum(p, o.text, 0, by, s, s, st, { a, flash: t < 0.04 ? 1 : 0 });
}
