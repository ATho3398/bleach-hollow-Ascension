// 코등이(쓰바) 정면 (블리치 할로우 어센션 커스텀, 무기 탭 '코등이' 부위 그림 초안 — 정면에서 본 한 장 + 천천히 지나가는 광택):
// 둥근 쇠 코등이 — 도드라진 테두리(미미) · 망치로 두드린 결의 몸판 · 가운데 칼날이 꽂히는 쐐기 구멍(나카고아나)과 둘레 받침(셋파다이) ·
// 양옆 작은 구멍 둘(히츠아나, 반달 · 표주박) · 위아래 초승달 투각 · 테 안쪽 금 상감 고리와 점 · 위왼쪽에서 오는 빛.
// 사용자 2026-12-05 "코등이 정면에서 본 디자인이 필요하거든?? 하나 그려볼래 일단?? 코등이만. 정면에서 보는거임. 픽셀 fx써서"
// 쇠 결·점묘 = pixelfx weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, seg, ease, WHITE } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";

export const meta = {
  name: "코등이 정면",
  desc: "Tsuba, front view (custom): a round hammered-iron sword guard with a raised rim, wedge tang hole, two side holes, crescent openwork and gold inlay, with a slow glint.",
  tags: ["custom", "item", "weapon", "tsuba", "guard", "loop"],
  size: [64, 64],
  origin: [32, 32],
  duration: 2.4,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    iron: ["#0e0d11", "#1d1a22", "#2c2833", "#3e3946", "#544e5e", "#706a7c", "#9a94a6"], // 쇠(그늘 → 빛)
    gold: ["#5a3c10", "#9a6a1c", "#d8a238", "#ffe08a"], // 금 상감(그늘 → 반짝)
    seed: 9,
  },
};

const R = 28; // 바깥 반지름
const RIM = 3.2; // 테두리 두께
const LX = -0.6, LY = -0.75; // 빛 방향(위왼쪽에서)
const DOTS = [[-14.5, -14.5], [14.5, -14.5], [14.5, 14.5], [-14.5, 14.5]]; // 금 점(대각 넷)

/** 구멍(뚫린 곳)인가: 칼날 쐐기 · 양옆 히츠아나 · 위아래 초승달 투각 */
function hole(x, y) {
  // 나카고아나: 위가 넓고 아래로 좁아지는 길쭉한 쐐기(칼등 쪽 둥글게)
  if (y > -9.5 && y < 9) {
    const u = (y + 9.5) / 18.5, half = 2.3 - 0.9 * u; // 위 2.3 → 아래 1.4
    if (y < -7.5) return x * x + (y + 7.5) ** 2 < half * half; // 위(칼등 쪽) 둥글게
    if (Math.abs(x) < half) return true;
  }
  // 왼쪽 히츠아나(반달): 둥근 쪽이 바깥
  { const dx = x + 13, dy = y; if (dx * dx / 9 + dy * dy / 22 < 1 && dx < 1.2) return true; }
  // 오른쪽 히츠아나(표주박): 위아래 두 원
  { const dx = x - 13; if (dx * dx + (y + 2.4) ** 2 < 4.4 || dx * dx * 1.3 + (y - 2.6) ** 2 < 5.6) return true; }
  // 초승달 투각: 위·아래 (큰 원에서 어긋난 원을 뺀 모양)
  for (const s of [-1, 1]) {
    const cy = s * 19, a = Math.hypot(x, y - cy) < 5.2, b = Math.hypot(x - 2.2 * s, y - cy - 1.8 * s) < 4.6;
    if (a && !b) return true;
  }
  return false;
}

export function draw(p, t, o) {
  const I = fit(o.iron, 7), G = fit(o.gold, 4), F = field(o.seed, 64, 64);
  const sweep = -1.6 + 3.2 * ease.inOutSine(seg(t % meta.duration, 0.2, 1.6)); // 광택 띠 위치(-1.6 → 1.6)

  p.shade(-R - 1, -R - 1, R + 1, R + 1, (x, y) => {
    const d = Math.hypot(x, y);
    if (d > R) return 0;
    if (hole(x, y)) {
      // 구멍 가장자리 = 쇠 두께가 보이는 벽 (빛 반대쪽이 밝게)
      return 0;
    }
    // 구멍 바로 둘레 1px = 벽 두께 그늘/빛
    const near = (dx, dy) => hole(x + dx, y + dy);
    if (near(0, -1.2) || near(1.2, 0)) return I[5]; // 구멍의 아래·왼쪽 벽은 빛을 받음
    if (near(0, 1.2) || near(-1.2, 0)) return I[0];

    const nx = x / (d || 1), ny = y / (d || 1);
    const tex = sample(F, x * 0.55 + 3, y * 0.55 + 7) - 0.5; // 두드린 결
    let k;
    if (d > R - RIM) {
      // 테두리: 둥글게 솟은 띠 — 빛 쪽 바깥 모서리 밝고, 반대쪽 어둡게
      const u = (d - (R - RIM)) / RIM, face = nx * LX + ny * LY; // 빛을 향하는 정도
      k = 3.2 + 2.2 * face * (u < 0.5 ? -1 : 1) + (u > 0.85 ? -1.2 : 0) + tex * 0.8;
    } else {
      // 몸판: 살짝 오목 — 가운데 쪽이 빛 반대편이 밝음 + 결
      const r = d / (R - RIM);
      k = 2.6 - 1.1 * (nx * LX + ny * LY) * r * 0.6 + tex * 1.4;
      // 셋파다이(가운데 받침): 세로로 긴 타원이 조금 솟음
      const e = (x / 7.2) ** 2 + (y / 12.5) ** 2;
      if (e < 1) k = 3 + (e > 0.86 ? (y < 0 ? 1.4 : -1.2) : 0) + tex * 0.5;
      // 테 안쪽 그림자(테가 몸판보다 솟아서)
      if (d > R - RIM - 1.2 && nx * LX + ny * LY > -0.2) k -= 1;
    }
    // 금 상감: 테 안쪽 가는 고리(점선) + 사방 점
    const ring = Math.abs(d - (R - RIM - 1.8)) < 0.6 && !(Math.abs(x) < 7 && Math.abs(y) > 14); // 초승달 앞은 끊김
    const dots = DOTS.some(([gx, gy]) => Math.hypot(x - gx, y - gy) < 1.3);
    if (ring || dots) {
      const g = 1.6 - (nx * LX + ny * LY) * 0.8 + tex;
      return G[Math.max(0, Math.min(3, Math.round(g)))];
    }
    // 광택 띠: 위왼쪽 → 아래오른쪽으로 대각 띠가 지나감 (테두리·받침에서 더 밝게)
    const band = (x - y) / (R * 2) - sweep * 0.5;
    if (Math.abs(band) < 0.07) k += d > R - RIM || (x / 7.2) ** 2 + (y / 12.5) ** 2 < 1 ? 2 : 1;
    k = Math.max(0, Math.min(6, k));
    const i = Math.floor(k);
    return I[Math.min(6, i + (k - i > bayer(x, y) ? 1 : 0))];
  });
  // 금 점 반짝 (차례로)
  const tw = (t % meta.duration) / meta.duration;
  DOTS.forEach(([x, y], i) => {
    const g = Math.max(0, 1 - Math.abs(tw * 4 - i - 0.5) * 2.2);
    if (g > 0.2) {
      p.px(x, y, WHITE);
      if (g > 0.6) {
        p.px(x - 1, y, G[3]); p.px(x + 1, y, G[3]); p.px(x, y - 1, G[3]); p.px(x, y + 1, G[3]);
      }
    }
  });
}
