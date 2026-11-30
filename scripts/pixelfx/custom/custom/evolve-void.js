// 허무 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '허무형' 전용 연출 — 모델 없이 화면 한 장): 보랏빛 화면 가운데 작은 검은 구멍이
// 꿈틀거리며 보라 기운을 빨아들이다 → 확 커지고 → 구멍 안에서 눈이 위아래로 떠지며 → 눈동자가 반짝. 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "허무는, 보랏빛 화면에 검정 구멍 작게 있다가, 확 커지고, 그 구멍 안에 있는 눈이 떠지면서 눈동자가 반짝 보이는 연출."
import { fit, rng, hex, seg, ease, WHITE, TAU } from "../../core/index.js";

// 단계 시각(초): 작은 구멍 0~1.0 · 확 커짐 1.0~1.35 · 눈 뜸 1.6~2.2 · 반짝 2.4 · 멈춰 봄 ~3.4 · 걷힘 3.4~3.8
const GROW0 = 1.0, GROW1 = 1.35, OPEN0 = 1.6, OPEN1 = 2.2, GLINT = 2.4, FADE = 3.4, END = 3.8;

export const meta = {
  name: "허무 진화",
  desc: "Void evolution (custom): a small black hole squirms on a violet screen drinking in mist, bursts wide, and an eye inside it opens; its pupil glints.",
  tags: ["custom", "evolve", "void", "eye", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    // 보랏빛 화면(어두운 → 밝은) · 눈(흰자 → 홍채 → 눈동자)
    violet: ["#1a0f2e", "#2c1650", "#46207a", "#6a2fa8", "#9a55d6", "#c99af0"],
    eye: ["#f2e8ff", "#b9a2e0", "#7b3fc8", "#3a1470", "#0a0612"],
    seed: 3,
  },
};

/** 구멍 반지름(가로) — 작게 꿈틀 → 확 커짐(살짝 넘쳤다 자리) */
function holeR(t) {
  if (t < GROW0) return 6 + 1.2 * Math.sin(t * 9) + 2 * seg(t, 0, 0.4);
  const u = seg(t, GROW0, GROW1);
  return 8 + 50 * ease.outBack(u, 2.2);
}

export function draw(p, t, o) {
  if (t >= END) return;
  const V = fit(o.violet, 6), E = fit(o.eye, 5), BLACK = hex("#050308");
  const out = seg(t, FADE, END); // 걷힘: 화면 전체가 어두워지며 사라짐(다음에 진화체가 나온다)
  const R = holeR(t), ry = R * 0.62; // 구멍은 가로로 긴 타원(눈 모양 품을 자리)

  // ── 1. 보랏빛 화면: 가운데로 갈수록 밝은 보라, 구멍 둘레가 일렁임
  p.shade(-106, -49, 106, 49, (x, y) => {
    const d = Math.hypot(x / 1.6, y);
    const w = Math.sin(d * 0.35 - t * 6) * 0.5 + 0.5; // 구멍 쪽으로 빨려 드는 물결
    const k = Math.max(0, 1 - d / 75) * 0.8 + w * 0.15;
    const i = Math.min(4, Math.floor(k * 5));
    return V[i];
  });
  // 빨려 드는 보라 기운 알갱이
  const r = rng(o.seed, 5);
  for (let k = 0; k < 60; k++) {
    const a = r.next() * TAU, R0 = r.range(40, 110), period = r.range(0.7, 1.2), ph = r.next(); // 난수는 먼저
    const u = ((t / period + ph) % 1), e = ease.inCubic(u), rr = R0 * (1 - e) + R * 0.8 * e;
    if (t > GROW1 + 0.6) continue; // 눈이 뜨면 잠잠
    const x = Math.cos(a + e * 1.2) * rr * 1.4, y = Math.sin(a + e * 1.2) * rr * 0.75;
    p.px(x, y, u > 0.6 ? V[5] : V[4]);
  }

  // ── 2. 검은 구멍 + 보라 테두리 (커질 때 테두리가 번쩍)
  const rimK = 1 - seg(t, GROW1, GROW1 + 0.4);
  p.ellipse(0, 0, R + 2.5, ry + 2.5, t >= GROW0 && rimK > 0 ? V[5] : V[3]);
  p.ellipse(0, 0, R, ry, BLACK);
  if (t >= GROW0 && rimK > 0) p.glow(0, 0, R + 20, V[5], 0.4 * rimK);

  // ── 3. 구멍 안의 눈: 위아래 눈꺼풀이 벌어지며 흰자·홍채·눈동자가 드러남 (눈 모양 = 아몬드)
  const open = ease.outCubic(seg(t, OPEN0, OPEN1));
  if (open > 0) {
    const ew = R * 0.78, eh = ry * 0.78 * open;
    const look = Math.sin(t * 1.3) * 0.6 * seg(t, OPEN1, OPEN1 + 0.4); // 뜬 뒤 살짝 둘러봄
    p.shade(-ew - 1, -eh - 1, ew + 1, eh + 1, (x, y) => {
      const ux = x / ew, lid = eh * (1 - ux * ux) ** 0.9; // 아몬드: 가운데가 가장 벌어짐
      if (Math.abs(ux) > 1 || Math.abs(y) > lid) return 0;
      const dx = x - look * ew * 0.2, d = Math.hypot(dx, y) / (ry * 0.62);
      if (Math.abs(y) > lid - 1) return E[3]; // 눈꺼풀 테
      return d < 0.28 ? E[4] : d < 0.55 ? E[2] : d < 0.62 ? E[3] : Math.abs(y) > lid - 2.5 ? E[1] : E[0]; // 눈꺼풀 가까이 흰자는 그늘
    });
    // ── 4. 반짝: 눈동자 위 십자 빛 + 작은 하이라이트
    const g = seg(t, GLINT, GLINT + 0.08) * (1 - seg(t, GLINT + 0.08, GLINT + 0.55));
    const hx = look * ew * 0.2 - ry * 0.12, hy = -ry * 0.12;
    if (t >= GLINT) p.circle(hx, hy, 1.2, WHITE);
    if (g > 0) {
      const L = 4 + 16 * g;
      p.line(hx - L, hy, hx + L, hy, WHITE);
      p.line(hx, hy - L * 0.7, hx, hy + L * 0.7, WHITE);
      p.glow(hx, hy, 10 + 10 * g, E[0], 0.7 * g);
    }
  }

  // ── 5. 걷힘: 검게 덮이며 사라짐 (다음 = 새 진화체)
  if (out > 0) p.rect(-106, -49, 212, 98, BLACK, ease.inQuad(out));
}
