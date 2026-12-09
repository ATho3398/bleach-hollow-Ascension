// 쓰카(柄, 칼 손잡이) 옆면 (블리치 할로우 어센션 커스텀, 무기 탭 '손잡이' 부위 그림 초안 — 옆에서 본 한 장 + 가끔 지나가는 광택):
// 일본도 손잡이 실물 양식 — 검은 쓰카이토(柄糸, 비단 끈)를 엇갈려 감은 히네리마키(捻巻) · 끈 사이로 드러난 흰 사메가와(鮫皮, 가오리 가죽) 마름모 한 줄 ·
// 왼쪽 끝 가시라(頭, 끝 마개) · 오른쪽(코등이 쪽) 후치(縁, 은 고리) · 금 메누키(目貫, 장식)는 옵션(menuki, 기본 끔). 칼날 쪽 = 오른쪽.
// 사용자 2026-12-09 "이 카타나 손잡이랑 나카고도 픽셀fx써서 그려줄래?" (사진: 검은 끈·흰 마름모 쓰카 3자루)
// 빛 = 위왼쪽(코등이 v0.2 와 같은 규칙: 딱 끊긴 단, 디더 없음).
import { fit, seg, ease, hash } from "../../core/index.js";

export const meta = {
  name: "쓰카(손잡이) 옆면",
  desc: "Katana tsuka (handle), side view (custom): black silk ito wrap crossed over white samegawa diamonds, silver fuchi collar, dark kashira cap.",
  tags: ["custom", "item", "weapon", "katana", "handle", "tsuka", "loop"],
  size: [96, 24],
  origin: [48, 12],
  duration: 2.4,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    ito: ["#060609", "#111118", "#1e1e29", "#30303f", "#4a4a5e", "#6c6c86"], // 검은 비단 끈(그늘 → 빛)
    same: ["#57514a", "#878171", "#b8b19d", "#dfd8c4", "#fbf7ea"], // 사메가와(흰 가오리 가죽)
    silver: ["#15171d", "#353a45", "#5f6774", "#929bab", "#c9d0dc", "#f6f8fc"], // 후치·가시라 은
    gold: ["#1e0f04", "#4a2508", "#8a4e10", "#c98a1e", "#f0c03a", "#ffe88a", "#fffdf0"], // 메누키 금(코등이 v0.2 금)
    wraps: 9, // 마름모 개수
    menuki: false, // 금 메누키(끈 사이로 비치는 장식) — 사용자 2026-12-09 "손잡이에 노란거 빼고" → 기본 끔
  },
};

const KA = 6, FU = 6; // 가시라·후치 길이

/** 손잡이 길이 len(기본 92)·굵기 배율 sc(기본 1) → 왼쪽 끝(가시라) X0 · 오른쪽 끝(후치, 코등이 쪽) X1 · 끈 감긴 구간 W0~W1. 가운데 = 0 */
const geom = (len, sc = 1) => { const X0 = -len / 2, X1 = len / 2, ka = Math.round(KA * sc), fu = Math.round(FU * sc); return { X0, X1, W0: X0 + ka, W1: X1 - fu, sc, fu }; };

/** 반 높이: 가운데가 아주 살짝 잘록하고 코등이 쪽이 조금 굵음, 가시라 끝은 둥글게 */
function halfH(x, { X0, X1, W1, sc }) {
  const u = (x - X0) / (X1 - X0);
  let h = sc * (7.2 - 0.6 * Math.sin(Math.PI * u) + 0.4 * u);
  if (x > W1) h += 0.5; // 후치가 끈보다 살짝 두껍다
  const rr = 2.5 * sc;
  if (x < X0 + rr) { const r = (X0 + rr - x) / rr; h -= 2.2 * sc * (1 - Math.sqrt(Math.max(0, 1 - r * r))); } // 가시라 둥근 끝
  if (x > X1 - 0.8) h -= 0.8; // 후치 끝 모서리
  return h;
}

/** 손잡이 한 자루 픽셀 함수(가운데 = 0, 코등이 쪽 = 오른쪽). 조립 카타나(katana)도 이것을 쓴다. o.len = 길이, o.glint = false 면 광택 없음 */
export function tsukaFn(t, o) {
  const g = geom(o.len ?? 92, o.scale ?? 1), { X0, X1, W0, W1 } = g;
  const I = fit(o.ito, 6), S = fit(o.same, 5), A = fit(o.silver, 6), G = fit(o.gold, 7);
  const N = o.wraps, P = (W1 - W0) / N;
  const sweep = -1.4 + 2.8 * ease.inOutSine(seg(t % meta.duration, 0.3, 1.5));
  const glint = (x, y) => o.glint !== false && Math.abs((x * 0.35 - y) / 40 - sweep * 0.5) < 0.05;
  const menukiAt = o.menuki ? Math.floor(N / 2) + 1 : -1; // 메누키가 비치는 마름모(가운데에서 코등이 쪽으로 하나)

  return (x, y) => {
    if (x < X0 || x > X1) return 0;
    const h = halfH(x, g);
    if (Math.abs(y) > h) return 0;
    const c = -y / h; // +1 = 위(빛), -1 = 아래(그늘) — 둥근 원통
    const edgeTop = y < -h + 1, edgeBot = y > h - 1;

    // 후치(은 고리): 원통 + 가운데 가는 홈
    if (x > W1) {
      let k = 2.6 + 2.4 * c;
      if (edgeTop) k = 5; if (edgeBot) k = 0.6;
      if (x < W1 + 1) k = 1; // 끈과 닿는 그늘 틈
      if (Math.abs(x - (W1 + (g.fu * 3.5) / 6)) < 0.5 && !edgeTop) k -= 1.2; // 홈
      if (glint(x, y)) k += 1.6;
      return A[Math.max(0, Math.min(5, Math.round(k)))];
    }
    // 가시라(끝 마개): 검은 뿔 + 은 테 한 줄
    if (x < W0) {
      let k = 1.6 + 1.8 * c;
      if (edgeTop) k = 4.2; if (edgeBot) k = 0.3;
      if (x > W0 - 1) return A[Math.max(0, Math.min(5, Math.round(2.4 + 2.2 * c)))]; // 은 테
      if (glint(x, y)) k += 1.6;
      return I[Math.max(0, Math.min(5, Math.round(k)))];
    }

    // 끈 감긴 구간
    const j = Math.min(N - 1, Math.floor((x - W0) / P)), cx = W0 + (j + 0.5) * P, dx = x - cx;
    const a = P * 0.41, b = h * 0.74;
    const dm = Math.abs(dx) / a + Math.abs(y) / b; // < 1 = 마름모 안
    if (dm < 1) {
      // 사메가와: 흰 가죽 + 오톨도톨한 알갱이 · 위·왼쪽 테두리 1px = 끈이 드리운 그늘, 아래오른쪽 테두리 = 빛 받은 턱
      let k = 2.4 + 0.9 * c;
      const rim = dm > 1 - 1.3 / a; // 테두리 1px 쯤
      if (rim && (y < 0 && dx < 0.5)) k = 1; // 위왼쪽 변: 그늘
      else if (rim && y < 0) k = 1.6; // 위오른쪽 변
      else if (rim && dx < 0) k = 2; // 아래왼쪽 변
      else if (rim) k = 3.8; // 아래오른쪽 변: 빛
      else if (hash(Math.floor(x + 64), Math.floor(y + 64), 7) % 4 === 0) k -= 0.9; // 알갱이
      if (j === menukiAt) {
        // 금 메누키(끈 사이로 비치는 장식) — 마름모 가운데 작은 덩이
        const md = (dx / (a * 0.6)) ** 2 + ((y - 0.5) / (b * 0.5)) ** 2;
        if (md < 1) {
          const mk = md > 0.5 && (dx < 0 || y < 0.5) ? 5.6 : md > 0.5 ? 1.4 : hash(Math.floor(x + 64), Math.floor(y + 64), 3) % 3 === 0 ? 4.6 : 3.2;
          return G[Math.round(mk)];
        }
      }
      return S[Math.max(0, Math.min(4, Math.round(k)))];
    }
    // 쓰카이토(끈): 마름모 위·아래 삼각 = 양쪽 교차점에서 올라온 띠 두 장 — 왼쪽 띠는 빛을 향하고(밝음) 오른쪽 띠는 등져서(어두움), 가운데 솔기
    const crossD = Math.abs(Math.abs(dx) - P / 2); // 교차점(마름모 사이)까지 가로 거리
    const knot = crossD < 1.6 && Math.abs(y) < h * 0.4; // 교차점 매듭(꼬인 곳)
    const left = dx < 0; // 이 칸 왼쪽 교차점에서 온 띠
    let k = 1.4 + 1.6 * c + (left ? 0.9 : -0.3);
    // 비단 꼬임 결: 띠 방향을 따라 가는 줄(1px, 3칸마다)
    const along = left === y < 0 ? dx + y * 0.62 * (P / h) : dx - y * 0.62 * (P / h);
    if (((Math.floor(along + 64) % 3) + 3) % 3 === 0) k -= 0.8;
    if (dm < 1 + 1.2 / a) k += left ? 0.9 : 0.4; // 마름모 바로 옆 = 띠의 볼록한 가장자리
    if (Math.abs(dx) < 0.7 && !knot) k = 0.3; // 위·아래 솔기(두 띠가 만나 접힘)
    if (knot) { const over = (dx > 0) === (y < 0); k = over ? 3.4 + 0.8 * c : 1.2 + 0.6 * c; } // 매듭: 위에 놓인 띠 밝게
    if (edgeTop) k += 1; if (edgeBot) k = 0;
    if (glint(x, y)) k += 1.6;
    return I[Math.max(0, Math.min(5, Math.round(k)))];
  };
}

export function draw(p, t, o) {
  p.shade(-47, -11, 47, 11, tsukaFn(t, o));
}
