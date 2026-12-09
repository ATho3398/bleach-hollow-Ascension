// 코등이 견본 3 — 사신 · 흙 (규칙서 docs/design/tsuba/RULES.md v0.1): 각형 외곽(팔각, 위가 평평) · 청동 · 이중 테.
// 문양: 안쪽 = 대각 네 곳 바위 마름모(양각) · 바깥 = 대각 네 곳 산 모양 삼각 투각 · 나머지 몸판 = 나나코. 기법 3가지(양각·투각·나나코).
// 사용자 2026-12-05 "이거 기반으로 3개 만들어봐 우선"
import { drawTsuba } from "./_tsuba.js";

export const meta = {
  name: "코등이 — 사신 흙",
  desc: "Tsuba sample (custom): bronze octagon with a double rim, relief rock diamonds, pierced mountain triangles on the diagonals and a nanako ground.",
  tags: ["custom", "item", "weapon", "tsuba", "earth", "loop"],
  size: [64, 64], origin: [32, 32], duration: 2.4, loop: true, fps: 30, bg: "dark",
  options: {},
};

const SPEC = {
  outline: { family: "poly", r: 29, sides: 8, round: 0.25, rot: Math.PI / 8 },
  rim: { kind: "double", w: 3 },
  mat: "bronze",
  hitsu: true,
  layers: [
    { tech: "nanako", zone: "any", mask: () => true },
    // 바위 마름모: 대각 (±9.6, ±9.6) 가운데 45° 돌린 네모
    { tech: "relief", zone: "inner", mask: (x, y) => Math.abs(Math.abs(x) - 9.4) + Math.abs(Math.abs(y) - 9.4) < 3.4 },
    // 산 삼각 투각: 대각 바깥쪽, 꼭짓점이 바깥(테두리 쪽)을 향함
    { tech: "pierce", mask: (x, y) => { const u = (Math.abs(x) + Math.abs(y)) / Math.SQRT2 - 16.2, v = (Math.abs(x) - Math.abs(y)) / Math.SQRT2; return u > 0 && u < 6.4 && Math.abs(v) < 3.4 * (1 - u / 6.4); } },
  ],
};

export function draw(p, t) {
  drawTsuba(p, t, SPEC);
}
