// 코등이(쓰바) 정면 (블리치 할로우 어센션 커스텀, 무기 탭 '코등이' 부위 그림 초안 — 정면에서 본 한 장 + 가끔 지나가는 광택):
// 심플한 둥근 금 코등이 — 도드라진 테두리 · 매끈한 몸판 · 가운데 칼날 구멍 하나 · 위왼쪽에서 오는 빛.
// 사용자 2026-12-05 "코등이 정면에서 본 디자인이 필요하거든?? 하나 그려볼래 일단?? 코등이만. 정면에서 보는거임. 픽셀 fx써서"
// 사용자 같은 날 "아냐 그냥 심플하고 간단하면 돼. 너무 디테일해. 그리고 금색으로 해줘." → 투각·상감·옆 구멍·결 없앰, 금색
// 사용자 같은 날 "음양각 문양은 그려줘야지. 그 대칭되게 그려줘. 위아래든 양옆이던, 4분면으로 나눠서 4면이 서로 대칭이던."
//   → 4분면 대칭(위아래·양옆 거울) 문양: 대각 넷에 도드라진 잎(양각) + 가운데 둘레 파인 고리와 위·아래·양옆 파인 물결(음각)
// 점묘 = pixelfx weather/_lib.js bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, seg, ease } from "../../core/index.js";
import { bayer } from "../weather/_lib.js";

export const meta = {
  name: "코등이 정면",
  desc: "Tsuba, front view (custom): a plain round gold sword guard with a raised rim, a single tang hole and a four-way symmetric relief and incised pattern, catching an occasional glint.",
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

// ── 4분면 대칭 문양: |x|·|y| 로만 정해서 위아래·양옆이 똑같음
/** 양각 잎: 대각선(45°) 위에 놓인 끝이 뾰족한 잎 넷 */
function leaf(x, y) {
  const ax = Math.abs(x), ay = Math.abs(y), u = (ax + ay) / Math.SQRT2, v = (ax - ay) / Math.SQRT2; // u = 대각 거리, v = 대각에서 벗어난 정도
  const w = u - 11.5; // 잎 시작(안쪽 끝) → 길이 9
  if (w < 0 || w > 9) return false;
  return Math.abs(v) < 3.2 * Math.sin((Math.PI * w) / 9) ** 0.8;
}
/** 음각 홈: 가운데 둘레 고리 + 위·아래·양옆 축 위의 짧은 물결 */
function groove(x, y) {
  const d = Math.hypot(x, y);
  if (Math.abs(d - 12.2) < 1.0) return true;
  const ax = Math.abs(x), ay = Math.abs(y);
  for (const [a, b] of [[ax, ay], [ay, ax]]) {
    // 축(b 방향 바깥)으로 r 18~23 에서, 축을 가로지르는 물결 한 줄
    if (b > 17 && b < 23) {
      const wave = 19.5 + 1.2 * Math.sin(a * 0.9);
      if (Math.abs(b - wave) < 0.9 && a < 5) return true;
    }
  }
  return false;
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
      k = 3; // 몸판은 한 색(점묘가 문양을 가리지 않게) — 입체는 테두리·문양 빛/그늘로
      if (d > R - RIM - 1 && face > -0.2) k -= 1;
      // 양각(도드라짐): 빛 쪽(위왼쪽) 모서리 밝게, 반대쪽 모서리 그늘, 바깥 아래오른쪽에 그림자
      if (leaf(x, y)) {
        if (!leaf(x - 1, y - 1)) k = 6;
        else if (!leaf(x + 1, y + 1)) k = 2;
        else k = 4.4;
      } else if (leaf(x - 1, y - 1)) k = 1.6; // 잎이 드리운 그림자
      // 음각(파임): 홈의 위왼쪽 벽은 그늘(빛이 못 닿음), 아래오른쪽 벽은 빛을 받음
      if (groove(x, y)) {
        if (!groove(x - 1, y - 1)) k = 0.6;
        else if (!groove(x + 1, y + 1)) k = 5;
        else k = 1.4;
      }
    }
    // 광택: 대각 띠가 지나감
    const band = (x - y) / (R * 2) - sweep * 0.5;
    if (Math.abs(band) < 0.06) k += 1.6;
    k = Math.max(0, Math.min(6, k));
    const i = Math.floor(k);
    return G[Math.min(6, i + (k - i > bayer(x, y) ? 1 : 0))];
  });
}
