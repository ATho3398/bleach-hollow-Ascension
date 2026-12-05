// 코등이 견본 2 — 호로 · 불 (규칙서 docs/design/tsuba/RULES.md v0.1): 불꽃·가시형 외곽(혀 8, 위쪽이 조금 김) · 흑요·검붉음 · 주황 상감 · 테 없음.
// 문양: 안쪽 = 받침 둘레로 뻗는 불꽃 혀 8(양각) · 경계 = 파인 고리(음각) · 바깥 = 외곽 불꽃을 따라 안쪽 상감 줄(주황). 기법 3가지(양각·음각·상감).
// 사용자 2026-12-05 "이거 기반으로 3개 만들어봐 우선"
import { drawTsuba, polar, spoke, OUTLINES } from "./_tsuba.js";

export const meta = {
  name: "코등이 — 호로 불",
  desc: "Tsuba sample (custom): obsidian and blood-red, eight flame-tongue outline with no rim, relief flame tongues round the centre and orange inlaid veins.",
  tags: ["custom", "item", "weapon", "tsuba", "fire", "hollow", "loop"],
  size: [64, 64], origin: [32, 32], duration: 2.4, loop: true, fps: 30, bg: "dark",
  options: {},
};

const OUT = { family: "flame", r: 22.5, tongues: 8, len: 6.8 };
const edge = OUTLINES.flame(OUT);

const SPEC = {
  outline: OUT,
  rim: { kind: "none" },
  mat: "obsidian",
  inlay: "#ff7a2a",
  hitsu: false,
  layers: [
    // 안쪽 불꽃 혀: 8 갈래(축·대각), 안쪽 넓고 바깥으로 뾰족
    { tech: "relief", zone: "inner", mask: (x, y) => { const [d, a] = polar(x, y); if (d < 6.5 || d > 13.8) return false; const u = (d - 6.5) / 7.3; return spoke(a, 8, 0) < 0.55 * (1 - u) ** 0.8; } },
    { tech: "incise", zone: "any", mask: (x, y) => Math.abs(Math.hypot(x, y) - 14.8) < 0.7 },
    // 외곽 불꽃을 따라 안쪽 2px 에 상감 줄 (불꽃 테두리가 빛나게)
    { tech: "inlay", zone: "outer", mask: (x, y) => { const [d, a] = polar(x, y); return Math.abs(d - (edge(a) - 2.4)) < 0.55; } },
  ],
};

export function draw(p, t) {
  drawTsuba(p, t, SPEC);
}
