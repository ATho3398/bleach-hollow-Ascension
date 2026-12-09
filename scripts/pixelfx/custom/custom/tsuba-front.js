// 코등이(쓰바) 정면 (블리치 할로우 어센션 커스텀, 무기 탭 '코등이' 부위 그림 초안 — 정면에서 본 한 장 + 가끔 지나가는 광택):
// 일본도 코등이 실물 양식을 따름 — 목과형(木瓜形, mokko-gata: 꽃잎 넷처럼 네 귀가 둥글고 대각이 오목한 외형) 금 코등이,
// 도드라진 테두리(미미) · 가운데 칼날 구멍(나카고아나)과 그 둘레 받침(셋파다이) · 받침 둘레로 국화(菊, kiku) 꽃잎이 방사형으로 도드라지고(양각)
// 꽃잎 사이는 파인 금(음각) · 네 귀(위·아래·양옆)마다 멧돼지 눈(猪目, inome — 하트 모양) 음각. 4분면 대칭.
// 참고: 목과형 + 국화 문양 코등이(에도 시대) — Met Museum 25746 · Walters 51.274 · Ashmolean 국화·猪目 목과형 · 국화 투각(kiku sukashi) 방사 배열.
// 사용자 2026-12-05 "코등이 정면에서 본 디자인이 필요하거든?? … 픽셀 fx써서" · "그냥 심플하고 간단하면 돼 … 금색으로" · "음양각 문양은 그려줘야지. 그 대칭되게"
//   · "무슨 저런 무늬가 있어;;; 인터넷에서 일본도 디자인 참고해서 다시 그려라." · "지금 여기서 빈공간까지 채운 문양 추가로 그려서 맞춰. 너무 심심하다"
//   → 빈 몸판 = 나나코(魚子, 물고기 알처럼 촘촘히 찍은 작은 점 바탕) · 대각 네 자리 = 당초(唐草) 덩굴 소용돌이 양각(잎 하나씩) — 역시 4분면 대칭
// 금 음영 v0.2 (사용자 2026-12-09 "일단 새 금 음영만 적용해서 게임에 반영"): 모양 그대로, 색·음영만 코등이 v0.2 금(_tsuba.js drawShapeTsuba 와 같은 공식) —
//   깊은 그늘 ~ 흰빛 7단 · 몸판 = 대각 반사 띠(왼쪽 위 밝음 · 가운데 어두운 수평선 띠 · 오른쪽 아래 반사광) · 테 = 빛 쪽 흰 하이라이트 / 반대 가장 어두운 단 · 디더 없이 딱 끊긴 단.
import { fit, seg, ease } from "../../core/index.js";

export const meta = {
  name: "코등이 정면",
  desc: "Tsuba, front view (custom): a gold four-lobed (mokko) sword guard with relief chrysanthemum petals round the tang hole and incised inome hearts in the lobes.",
  tags: ["custom", "item", "weapon", "tsuba", "guard", "gold", "loop"],
  size: [64, 64],
  origin: [32, 32],
  duration: 2.4,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    gold: ["#1e0f04", "#4a2508", "#8a4e10", "#c98a1e", "#f0c03a", "#ffe88a", "#fffdf0"], // 금 v0.2(그늘 → 빛, _tsuba.js MATERIALS.gold) — 옛 v0.1: #3a2408 #6a4410 #9a6a1c #c8912a #e8b844 #ffd970 #fff2b8
  },
};

const R = 28.5; // 귀(위·아래·양옆) 끝까지 반지름
const RIM = 2.6; // 테두리 두께
const LX = -0.6, LY = -0.75; // 빛 방향(위왼쪽에서)

/** 목과형 외형: 방향 a 의 바깥 반지름 — 위·아래·양옆이 둥근 귀, 대각(45°)이 오목하게 들어감 */
function edgeR(a) {
  const q = Math.abs(Math.cos(2 * a)); // 1 = 축(귀 가운데), 0 = 대각(오목)
  return R * (0.86 + 0.14 * Math.sqrt(q));
}

/** 칼날 구멍: 위(칼등 쪽)가 둥글고 아래로 좁아지는 쐐기 */
function hole(x, y) {
  if (y < -8.5 || y > 8) return false;
  const u = (y + 8.5) / 16.5, half = 2.1 - 0.8 * u;
  if (y < -6.6) return x * x + (y + 6.6) ** 2 < half * half;
  return Math.abs(x) < half;
}

/** 셋파다이(받침): 구멍 둘레 세로로 긴 타원 */
const seppa = (x, y) => (x / 5.6) ** 2 + (y / 10.6) ** 2 < 1;

/** 국화 꽃잎(양각): 받침 둘레 r 6.5~13.8 에 16장, 끝이 둥근 방사형. 꽃잎 사이 = 파인 금(음각) — 0 바깥 · 1 꽃잎 · 2 꽃잎 사이 */
const PETALS = 16;
function petal(x, y) {
  const d = Math.hypot(x, y);
  if (d < 6.5 || d > 13.8 || seppa(x, y)) return 0;
  const a = Math.atan2(y, x), f = ((((a / (Math.PI * 2)) * PETALS + 0.5) % 1) + 1) % 1, c = Math.abs(f - 0.5) * 2; // c: 0 = 꽃잎 가운데, 1 = 사이
  const tip = 13.8 - 2.2 * c * c; // 꽃잎 끝 둥글게
  if (d > tip) return 0;
  return c > 0.82 ? 2 : 1;
}

/** 猪目(이노메, 하트) 음각 홈: 네 귀 가운데(축 위 r 17~24)에 바깥을 향한 하트의 테두리만 */
function inome(x, y) {
  const ax = Math.abs(x), ay = Math.abs(y);
  for (const [s, t] of [[ax, ay], [ay, ax]]) {
    const u = s - 16.5, v = t; // u = 축 바깥 방향, v = 옆
    if (u < -1.5 || u > 8.5 || v > 5) continue;
    // 하트: 안쪽에 둥근 혹 둘(가운데가 오목) + 바깥으로 뾰족한 끝
    const lob = Math.min(Math.hypot(u - 1.8, v - 2), Math.hypot(u - 1.8, v + 2));
    const outer = lob < 2.6 || (u > 1.8 && v < 4.4 * (1 - (u - 1.8) / 6.4));
    if (!outer) continue;
    const inner = lob < 1.5 || (u > 2.4 && u < 6.6 && v < 3.0 * (1 - (u - 2.4) / 4.4));
    return !inner;
  }
  return false;
}

/** 당초(唐草) 덩굴(양각): 대각 네 자리에 바깥에서 안으로 말려 드는 소용돌이 + 끝에서 갈라진 잎 하나 (|x|·|y| 로 거울 대칭) */
function vine(x, y) {
  const ax = Math.abs(x), ay = Math.abs(y), cx = 15.2, cy = 15.2, dx = ax - cx, dy = ay - cy, d = Math.hypot(dx, dy);
  if (d > 6.2) return false;
  // 소용돌이 r = 1 + 0.62·θ (θ 0 ~ 1.4바퀴) — 선 굵기 0.75
  let a = Math.atan2(dy, dx) + Math.PI * 0.75; // 바깥 끝이 가운데(국화) 쪽을 향하게 돌림
  a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  for (let k = 0; k < 2; k++) {
    const th = a + Math.PI * 2 * k, rs = 1 + 0.62 * th;
    if (th > Math.PI * 2.8) break;
    if (Math.abs(d - rs) < 0.75) return true;
  }
  return false;
}
/** 당초 잎(양각): 소용돌이 바깥 끝에서 테두리 쪽(대각 바깥)으로 뻗는 작은 잎 */
function vleaf(x, y) {
  const ax = Math.abs(x), ay = Math.abs(y), u = (ax + ay) / Math.SQRT2 - 26.4, v = (ax - ay) / Math.SQRT2; // 대각 위
  if (u < 0 || u > 5) return false;
  return Math.abs(v) < 1.7 * Math.sin((Math.PI * u) / 5);
}
/** 나나코(魚子) 바탕: 3px 간격으로 엇갈려 찍힌 작은 점 — 점 = 파인 자리(어두움) + 그 오른쪽 아래 빛 */
const nanakoPit = (x, y) => {
  const gy = Math.floor(y + 64), gx = Math.floor(x + 64) + (Math.floor(gy / 3) % 2 ? 1 : 0);
  return gy % 3 === 0 && gx % 3 === 0;
};

/** 몸판 반사 띠(딱 끊긴 단) — 왼쪽 위 밝음 · 대각 어두운 수평선 띠 · 오른쪽 아래 반사광 */
const env = (x, y) => { const s = (x + y) / 40; return s < -0.62 ? 5 : s < -0.12 ? 4 : s < 0.1 ? 2 : s < 0.7 ? 3 : 3.6; };

export function draw(p, t, o) {
  const G = fit(o.gold, 7);
  const sweep = -1.4 + 2.8 * ease.inOutSine(seg(t % meta.duration, 0.3, 1.5)); // 광택 띠 위치

  p.shade(-R - 1, -R - 1, R + 1, R + 1, (x, y) => {
    const d = Math.hypot(x, y), er = edgeR(Math.atan2(y, x));
    if (d > er || hole(x, y)) return 0;
    // 구멍 둘레 1px = 금 두께(아래·왼쪽 벽은 흰빛, 위·오른쪽은 가장 어둡게)
    if (hole(x, y - 1.2) || hole(x + 1.2, y)) return G[5];
    if (hole(x, y + 1.2) || hole(x - 1.2, y)) return G[0];
    const nx = x / (d || 1), ny = y / (d || 1), face = nx * LX + ny * LY;
    const lit = (slope) => { const v = slope * face; return v > 0.62 ? 6 : 3.2 + 3.4 * v; }; // 경사: 빛 쪽 끝은 흰 반짝
    let k;
    if (d > er - RIM) {
      // 둥근 테: 바깥 반 = 빛 쪽 경사, 안쪽 반 = 반대 경사
      const u = (d - (er - RIM)) / RIM;
      k = lit(u >= 0.5 ? 1 : -0.9);
    } else {
      k = env(x, y); // 몸판 — 반사 띠, 입체는 테두리·문양의 빛/그늘로
      if (d > 15.5 && nanakoPit(x, y)) k = Math.max(1, k - 1.2); // 나나코 점(파인 자리) — 촘촘한 바탕이라 한 단만
      if (d > er - RIM - 1.2) k = face > -0.3 ? 1.2 : Math.min(k, 2.4); // 테 안쪽 고랑 그늘
      // 당초 덩굴·잎(양각): 위왼쪽 모서리 흰빛, 아래오른쪽 깊은 그늘, 바깥에 그림자
      const vn = (a, b) => vine(a, b) || vleaf(a, b);
      if (vn(x, y)) k = !vn(x - 1, y - 1) ? 5 : !vn(x + 1, y + 1) ? 1.6 : 4; // 잔 문양은 흰빛 대신 밝은 금(흰빛 = 바깥 테·받침만)
      else if (vn(x - 1, y - 1)) k = 1.4;
      if (seppa(x, y)) k = !seppa(x - 1, y - 1) ? 6 : !seppa(x + 1, y + 1) ? 0.8 : env(x, y) + 0.4; // 받침: 솟음
      const pt = petal(x, y);
      if (pt === 2) k = 1; // 꽃잎 사이 금(음각)
      else if (pt === 1) k = petal(x - 1, y - 1) !== 1 ? 5 : petal(x + 1, y + 1) !== 1 ? 2 : 4; // 꽃잎(양각)
      else if (petal(x - 1, y - 1) === 1 && !seppa(x, y)) k = 1.4; // 꽃잎이 드리운 그림자
      if (inome(x, y)) k = !inome(x - 1, y - 1) ? 0.6 : !inome(x + 1, y + 1) ? 5 : 1.2; // 猪目(음각 홈)
    }
    // 광택: 대각 띠가 지나감
    if (Math.abs((x - y) / (R * 2) - sweep * 0.5) < 0.05) k += 1.8;
    k = Math.max(0, Math.min(6, k));
    return G[Math.round(k)]; // 금속은 번짐 없이 딱 끊긴 단
  });
}
