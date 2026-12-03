// 데미지 표시 초안 4 — 가면 (블리치 할로우 어센션 커스텀): 뼈빛(호로 가면) 숫자에 금이 '쩍' 가고 작은 뼛조각이 떨어짐 → 금을 따라 위아래로 살짝 벌어지며 사라짐.
import { rng, hex, seg, ease } from "../../core/index.js";
import { numStyle, drawNum, popScale, liftOut } from "./_numfx.js";

export const meta = {
  name: "데미지 — 가면",
  desc: "Damage number draft (custom): a bone-white mask-coloured number cracks, chips fall, and it splits apart along the crack as it fades.",
  tags: ["custom", "ui", "damage", "number", "mask", "crack", "one-shot"],
  size: [96, 64], origin: [48, 46], duration: 0.9, loop: false, fps: 30, bg: "dark",
  options: { text: "128", fill: ["#a89a7c", "#dcd0b4", "#fbf6e8"], edge: "#ffffff", under: "#7a6c52", outline: "#140c08", shadow: "#000000", crack: "#3a0a0c", seed: 8 },
};

export function draw(p, t, o) {
  if (t >= meta.duration) return;
  const st = numStyle(o), CR = hex(o.crack), BONE = hex(o.fill[1]);
  const s = 2 * popScale(t, 1.4), [up, a] = liftOut(t, 0.6, 0.9, 4), by = -4 - 8 * Math.min(1, t / 0.5) - up;
  const crack = seg(t, 0.12, 0.2), split = ease.inQuad(seg(t, 0.5, 0.9)) * 5; // 금이 그어짐 · 금을 따라 벌어짐
  const cy = by - 7 * s * 0.5; // 금 높이(숫자 가운데)
  const crackY = (x) => cy + Math.sin(x * 0.9) * 1.2 + (x > 0 ? -1 : 1) * 0.6; // 들쭉날쭉한 금
  // 위 반쪽 · 아래 반쪽을 따로 (벌어짐)
  for (const half of [-1, 1]) {
    const off = half * split;
    drawNum(p, o.text, 0, by + off, s, s, st, { a, flash: t < 0.04 ? 1 : 0, clip: (x, y) => (half < 0 ? y - off < crackY(x) : y - off >= crackY(x)) });
  }
  // 금: 왼쪽에서 오른쪽으로 '쩍'
  if (crack > 0) {
    const W = 20 * s * 0.5, xe = -W + 2 * W * crack;
    for (let x = -W; x < xe; x++) {
      if (Math.abs(x) >= W) continue;
      p.dot(x, crackY(x) - split - 0.5, CR, a); // 위 반쪽 아래 끝
      p.dot(x, crackY(x) + split + 0.5, CR, a); // 아래 반쪽 윗 끝
      if (split < 0.5) p.dot(x, crackY(x) + 1.2, CR, a);
    }
    if (crack < 1) p.glow(xe, crackY(xe), 6, BONE, 0.6); // 금 끝 반짝
  }
  // 뼛조각: 금이 갈 때 몇 개가 떨어짐
  const r = rng(o.seed, 2);
  for (let i = 0; i < 7; i++) {
    const x = r.range(-14, 14), vx = r.range(-20, 20), vy = r.range(-35, -5), sz = r.next() < 0.5 ? 3 : 2; // 난수 먼저
    const u = t - 0.15;
    if (u > 0 && u < 0.6) p.rect(x + vx * u, cy + vy * u + 140 * u * u, sz, sz, BONE, Math.min(1, 1.4 - u * 2));
  }
}
