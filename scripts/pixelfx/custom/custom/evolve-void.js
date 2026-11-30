// 허무 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '허무형' 전용 연출 — 모델 없이 화면 한 장): 어둡고 불쾌하게 일렁이는 보랏빛 속, 작은
// 검은 구멍(원형)이 꿈틀거리며 주변을 빨아들이다 → 확 커지고 → 구멍 안에서 기괴한 눈(병든 누런 흰자·핏줄·비뚤어진 세로 눈동자)이 떠지며 → 눈동자가 반짝.
// 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "허무는, 보랏빛 화면에 검정 구멍 작게 있다가, 확 커지고, 그 구멍 안에 있는 눈이 떠지면서 눈동자가 반짝 보이는 연출."
// 사용자 2026-11-30 피드백 "원이 왜 프레임 맞춰서 옆으로 늘어났니. 그냥 원형이어야하고, 보라색이 너무 밝고 주변 보라색 원?이 이상해. 좀 기분나쁘고
//   불쾌한 느낌으로 일렁거려야지 저렇게 톤이 다 뚝뚝 나뉘면 어캐. 그리고 눈동자도 약간 크툴루? 느낌 나게 기괴한 느낌으로. 크기도 더 작게하고"
// 일렁임 = pixelfx weather/_lib.js field·sample(노이즈) + bayer(점묘로 색 사이를 섞음) (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, hex, seg, ease, WHITE, TAU } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 단계 시각(초): 작은 구멍 0~1.0 · 확 커짐 1.0~1.35 · 눈 뜸 1.6~2.3 · 왼쪽 2.5~2.75 · 오른쪽 2.95~3.15 · 정면 3.3 → 반짝 3.35 · 걷힘 3.75~4.1
const GROW0 = 1.0, GROW1 = 1.35, OPEN0 = 1.6, OPEN1 = 2.3, GLINT = 3.35, FADE = 3.75, END = 4.1;
/** 눈동자 좌우 → 정면 (사용자 2026-11-30 "눈동자는 좌우 보다가 정면보면서 반짝"): [초, 가로 위치(-1 왼쪽 ~ 1 오른쪽)] 사이를 부드럽게 */
const LOOK = [[2.3, 0], [2.5, -1], [2.75, -1], [2.95, 1], [3.15, 1], [3.3, 0]];
function lookAt(t) {
  for (let i = 1; i < LOOK.length; i++) {
    const [t1, v1] = LOOK[i], [t0, v0] = LOOK[i - 1];
    if (t <= t1) return t <= t0 ? v0 : v0 + (v1 - v0) * ease.inOutSine((t - t0) / (t1 - t0));
  }
  return 0;
}

export const meta = {
  name: "허무 진화",
  desc: "Void evolution (custom): a small round black hole squirms in a queasy, churning dark violet, bursts wide, and a grotesque veined eye opens inside it.",
  tags: ["custom", "evolve", "void", "eye", "horror", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    // 탁하고 어두운 보라(가장 어두운 → 조금 밝은) — 밝은 보라는 쓰지 않는다
    violet: ["#07040b", "#110818", "#1c0c26", "#2a1236", "#3a1a44", "#4c2350"],
    rim: "#5e1e3c", // 구멍 테두리의 검붉은 기운
    // 눈: 흰자(병든 누런빛) · 핏줄 · 홍채(탁한 주황 → 붉음) · 눈동자 · 눈꺼풀 살
    sclera: ["#d8cf8e", "#b3a660", "#7f7238"],
    vein: "#8a1c2a",
    iris: ["#e09a2a", "#b8561a", "#6a1a12"],
    lid: ["#1a0a14", "#3a1428", "#5a2238"],
    seed: 3,
  },
};

/** 구멍 반지름 — 작게 꿈틀 → 확 커짐(살짝 넘쳤다 자리). 가장자리는 노이즈로 울퉁불퉁 */
function holeR(t) {
  if (t < GROW0) return 5 + 0.8 * Math.sin(t * 9) + 1.5 * seg(t, 0, 0.4);
  return 6.5 + 23 * ease.outBack(seg(t, GROW0, GROW1), 2.2);
}

export function draw(p, t, o) {
  if (t >= END) return;
  const Vi = fit(o.violet, 6), RIM = hex(o.rim), SC = fit(o.sclera, 3), VEIN = hex(o.vein), IR = fit(o.iris, 3), LID = fit(o.lid, 3), BLACK = hex("#030205");
  const F = field(o.seed, 128, 64), out = seg(t, FADE, END), R = holeR(t);
  const n = (u, v) => sample(F, u, v); // 0..1

  // ── 1. 불쾌하게 일렁이는 어두운 보라: 구멍 쪽으로 비틀리며 빨려 드는 노이즈(소용돌이) + 느린 맥박. 점묘로 섞어 띠가 뚝뚝 나뉘지 않게
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1);
  p.shade(-106, -49, 106, 49, (x, y) => {
    const d = Math.hypot(x, y), a = Math.atan2(y, x);
    if (d < R - 1) return 0; // 구멍 안은 아래에서 칠함
    const swirl = a * 2 + 9 / (d * 0.08 + 0.6) + t * 0.9; // 가까울수록 더 비틀림
    const w1 = n(Math.cos(swirl) * 9 + d * 0.22 - t * 3.2, Math.sin(swirl) * 9 + 20); // 빨려 드는 결
    const w2 = n(x * 0.12 + t * 0.7 + 50, y * 0.12 - t * 0.5 + 7); // 느린 얼룩
    const near = Math.max(0, 1 - (d - R) / 70); // 구멍 둘레가 조금 더 밝고 탁함
    const k = Math.max(0, Math.min(5, (w1 * 0.6 + w2 * 0.4 - 0.36) * 11 + near * 1.3 * (0.7 + 0.3 * pulse))); // 결의 굴곡을 크게 — 어둡지만 꿈틀거림이 보이게
    const i = Math.floor(k);
    return Vi[Math.min(5, i + (k - i > bayer(x, y) ? 1 : 0))];
  });
  // 빨려 드는 검은 티끌 (보라 속 어둠이 구멍으로)
  const r = rng(o.seed, 5);
  if (t < GROW1 + 0.5)
    for (let k = 0; k < 50; k++) {
      const a = r.next() * TAU, R0 = r.range(30, 110), period = r.range(0.9, 1.6), ph = r.next();
      const u = (t / period + ph) % 1, e = ease.inCubic(u), rr = R0 * (1 - e) + R * e;
      p.px(Math.cos(a + e * 1.6) * rr, Math.sin(a + e * 1.6) * rr, BLACK);
    }

  // ── 2. 검은 구멍(원형) + 울퉁불퉁 꿈틀거리는 테두리, 검붉은 기운 — 커질 때 테두리가 번쩍
  // 커질 때 번쩍한 검붉은 테는 천천히(1.2초) 점묘로 옅어지며 사라짐 — 뚝 끊기지 않게 (사용자 2026-11-30 "원 테두리가 갑자기 사라지지 말고 그라데이션으로 없애고")
  const rimK = t < GROW0 ? 0 : 1 - ease.inOutSine(seg(t, GROW1, GROW1 + 1.2));
  p.shade(-R - 7, -R - 7, R + 7, R + 7, (x, y) => {
    const d = Math.hypot(x, y), a = Math.atan2(y, x);
    const wob = (n(Math.cos(a) * 6 + t * 2.5, Math.sin(a) * 6 + 40) - 0.5) * 3.2; // 가장자리 꿈틀
    const e = R + wob;
    if (d < e) return BLACK;
    if (d < e + 1.2) return rimK > bayer(x, y) ? RIM : Vi[1];
    if (d < e + 3.5) return rimK * (1 - (d - e - 1.2) / 2.3) > bayer(x, y) + 0.15 ? RIM : 0; // 바깥으로 번진 검붉은 기운도 점묘로
    return 0;
  });
  if (rimK > 0) p.glow(0, 0, R + 14, RIM, 0.45 * rimK);

  // ── 3. 구멍 안의 기괴한 눈 (구멍보다 한참 작게): 살덩이 눈꺼풀이 비뚤게 벌어지며, 누런 흰자 + 핏줄 + 탁한 홍채 + 비뚤어진 세로 틈 눈동자
  const open = ease.outCubic(seg(t, OPEN0, OPEN1));
  if (open > 0) {
    const ew = Math.min(13, R * 0.5), eh = ew * 0.55 * open; // 가로 반지름·세로 벌어짐
    const twitch = t > OPEN1 ? Math.sin(t * 23) * 0.6 * (seg(t, OPEN1, OPEN1 + 0.2) - seg(t, OPEN1 + 0.2, OPEN1 + 0.5)) : 0; // 다 뜬 순간 파르르
    const look = lookAt(t) * ew * 0.32; // 왼쪽 → 오른쪽 → 정면
    const ix = look, iy = 0.4, IRR = ew * 0.42; // 홍채 가운데·반지름
    p.shade(-ew - 3, -eh - 3, ew + 3, eh + 3, (x, y) => {
      const ux = x / ew;
      if (Math.abs(ux) > 1) return 0;
      const top = eh * (1 - ux * ux) ** 0.8 * (1 - 0.12 * ux) + twitch, bot = eh * 0.85 * (1 - ux * ux) ** 0.9 * (1 + 0.15 * ux); // 비대칭 아몬드
      if (y < -top - 1.6 || y > bot + 1.6) return 0;
      if (y < -top || y > bot) return LID[y < 0 ? 1 : 0]; // 살덩이 눈꺼풀 테
      const dx = x - ix, dy = y - iy, d = Math.hypot(dx, dy);
      // 눈동자: 비뚤어진 세로 틈 (위아래로 갈수록 휘고 들쭉날쭉)
      const slitW = 0.9 + 0.5 * Math.abs(Math.sin(dy * 1.3)) + (t > GLINT ? 0.3 : 0);
      if (Math.abs(dx - dy * 0.25 - Math.sin(dy * 0.9) * 0.6) < slitW && d < IRR * 1.05) return BLACK;
      if (d < IRR) {
        const ring = n(Math.atan2(dy, dx) * 8 + 3, d * 2 + 60); // 홍채 방사 무늬
        return d > IRR - 1 ? IR[2] : ring > 0.55 ? IR[1] : IR[0];
      }
      // 흰자: 병든 누런빛, 가장자리 그늘 + 핏줄(노이즈 실금)
      const vein = n(x * 1.6 + 90, y * 3.2 + 10);
      if (Math.abs(vein - 0.5) < 0.025 && Math.abs(ux) > 0.35) return VEIN;
      const edge = Math.min(top + y, bot - y);
      return edge < 1.2 ? SC[2] : edge < 2.4 || Math.abs(ux) > 0.75 ? SC[1] : SC[0];
    });
    // ── 4. 반짝: 눈동자 위 작은 빛 + 짧은 십자 빛
    const g = seg(t, GLINT, GLINT + 0.06) * (1 - seg(t, GLINT + 0.06, GLINT + 0.5));
    const hx = ix - IRR * 0.35, hy = iy - IRR * 0.4;
    if (t >= GLINT) p.px(hx, hy, WHITE);
    if (g > 0) {
      const L = 3 + 9 * g;
      p.line(hx - L, hy, hx + L, hy, WHITE);
      p.line(hx, hy - L * 0.7, hx, hy + L * 0.7, WHITE);
      p.glow(hx, hy, 6 + 6 * g, SC[0], 0.6 * g);
    }
  }

  // ── 5. 걷힘: 검게 덮이며 사라짐 (다음 = 새 진화체)
  if (out > 0) p.shade(-106, -49, 106, 49, (x, y) => (ease.inQuad(out) > bayer(x, y) ? BLACK : 0));
}
