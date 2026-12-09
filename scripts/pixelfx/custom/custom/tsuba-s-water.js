// 코등이 견본 1 — 사신 · 물 (규칙서 docs/design/tsuba/RULES.md v0.1): 국화형 외곽(꽃잎 12) · 은 · 파란 상감 · 둥근 테 · 보조 구멍.
// 문양: 안쪽 = 물결 고리 둘(음각) · 바깥 = 세이가이하풍 물결 띠(양각) + 가는 물결 상감(파랑). 기법 3가지(음각·양각·상감).
// 사용자 2026-12-05 "이거 기반으로 3개 만들어봐 우선"
import { drawTsuba, polar } from "./_tsuba.js";

export const meta = {
  name: "코등이 — 사신 물",
  desc: "Tsuba sample (custom): silver, scalloped 12-petal outline, incised ripple rings, a relief wave band and a thin blue inlaid wave.",
  tags: ["custom", "item", "weapon", "tsuba", "water", "loop"],
  size: [64, 64], origin: [32, 32], duration: 2.4, loop: true, fps: 30, bg: "dark",
  options: {},
};

const SPEC = {
  outline: { family: "kiku", r: 28.5, petals: 12, depth: 2.4 },
  rim: { kind: "round", w: 2.4 },
  mat: "silver",
  inlay: "#4fa8f0",
  hitsu: true,
  layers: [
    { tech: "incise", zone: "inner", mask: (x, y) => { const [d] = polar(x, y); return Math.abs(d - 9.6) < 0.7 || Math.abs(d - 12.6) < 0.7; } },
    { tech: "relief", zone: "outer", mask: (x, y) => { const [d, a] = polar(x, y); return Math.abs(d - (18.6 + 1.2 * Math.cos(12 * a))) < 1.2; } },
    { tech: "inlay", zone: "outer", mask: (x, y) => { const [d, a] = polar(x, y); return Math.abs(d - (22.2 - 0.9 * Math.cos(12 * a))) < 0.5; } },
  ],
};

export function draw(p, t) {
  drawTsuba(p, t, SPEC);
}
