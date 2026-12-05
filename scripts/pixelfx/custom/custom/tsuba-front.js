// 코등이(쓰바) 정면 (블리치 할로우 어센션 커스텀, 무기 탭 '코등이' 부위 그림 초안 — 정면에서 본 한 장 + 가끔 지나가는 광택):
// 심플한 둥근 금 코등이 — 도드라진 테두리 · 매끈한 몸판 · 가운데 칼날 구멍 하나 · 위왼쪽에서 오는 빛.
// 사용자 2026-12-05 "코등이 정면에서 본 디자인이 필요하거든?? 하나 그려볼래 일단?? 코등이만. 정면에서 보는거임. 픽셀 fx써서"
// 사용자 같은 날 "아냐 그냥 심플하고 간단하면 돼. 너무 디테일해. 그리고 금색으로 해줘." → 투각·상감·옆 구멍·결 없앰, 금색
// 점묘 = pixelfx weather/_lib.js bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, seg, ease } from "../../core/index.js";
import { bayer } from "../weather/_lib.js";

export const meta = {
  name: "코등이 정면",
  desc: "Tsuba, front view (custom): a plain round gold sword guard with a raised rim and a single tang hole, catching an occasional glint.",
  tags: ["custom", "item", "weapon", "tsuba", "guard", "gold", "loop"],
  size: [64, 64],
  origin: [32, 32],
  duration: 2.4,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    gold: ["#3a2408", "#6a4410", "#9a6a1c", "#c8912a", "#e8b844", "#ffd970", "#fff2b8"], // 금(그늘 → 빛)
  },
};

const R = 27; // 바깥 반지름
const RIM = 3; // 테두리 두께
const LX = -0.6, LY = -0.75; // 빛 방향(위왼쪽에서)

/** 칼날 구멍: 위가 둥글고 아래로 조금 좁아지는 길쭉한 구멍 */
function hole(x, y) {
  if (y < -9 || y > 8.5) return false;
  const u = (y + 9) / 17.5, half = 2.4 - 0.9 * u;
  if (y < -7) return x * x + (y + 7) ** 2 < half * half;
  return Math.abs(x) < half;
}

export function draw(p, t, o) {
  const G = fit(o.gold, 7);
  const sweep = -1.4 + 2.8 * ease.inOutSine(seg(t % meta.duration, 0.3, 1.5)); // 광택 띠 위치

  p.shade(-R - 1, -R - 1, R + 1, R + 1, (x, y) => {
    const d = Math.hypot(x, y);
    if (d > R || hole(x, y)) return 0;
    // 구멍 둘레 1px = 금 두께(아래·왼쪽 벽은 빛, 위·오른쪽은 그늘)
    if (hole(x, y - 1.2) || hole(x + 1.2, y)) return G[5];
    if (hole(x, y + 1.2) || hole(x - 1.2, y)) return G[1];
    const nx = x / (d || 1), ny = y / (d || 1), face = nx * LX + ny * LY; // 빛을 향하는 정도
    let k;
    if (d > R - RIM) {
      // 테두리: 둥글게 솟은 띠 — 빛 쪽 바깥 모서리 밝고 안쪽 어둡게, 반대편은 거꾸로
      const u = (d - (R - RIM)) / RIM;
      k = 3.6 + 2 * face * (u < 0.5 ? -1 : 1) + (u > 0.85 ? -1 : 0);
    } else {
      // 몸판: 매끈한 금 — 위왼쪽이 조금 밝고 아래오른쪽으로 어두워짐, 테 바로 안쪽은 그림자
      k = 3.4 + 0.9 * (x * LX + y * LY) / R;
      if (d > R - RIM - 1 && face > -0.2) k -= 1;
    }
    // 광택: 대각 띠가 지나감
    const band = (x - y) / (R * 2) - sweep * 0.5;
    if (Math.abs(band) < 0.06) k += 1.6;
    k = Math.max(0, Math.min(6, k));
    const i = Math.floor(k);
    return G[Math.min(6, i + (k - i > bayer(x, y) ? 1 : 0))];
  });
}
