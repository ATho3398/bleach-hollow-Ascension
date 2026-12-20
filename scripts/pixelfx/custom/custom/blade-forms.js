// 칼날 모양 변주 (블리치 할로우 어센션 커스텀, 무기 '칼날' 부위 시안 — 코등이 모양 변주처럼 칼몸 자체 모양을 바꾼 판):
// 사용자 2026-12-17 "칼날 자체에 변주를 준 그림도 그려봐. 뭐 장팔사모처럼 꾸불꾸불하다던가, 7자로 한번 꺾인다던가."
// 칼 = 칼등 선(곡선) 하나 + 그 선에서 칼날 쪽으로 잰 폭. 곡선은 '굽음 정도(곡률) 함수'로 그려서 휘기·꾸불꾸불·꺾임이 모두 한 방식.
// 픽셀마다 칼등 선의 가장 가까운 점을 찾아 (s = 칼 길이 위치, n = 칼등에서 칼날 쪽 거리)로 바꾼 뒤 katana-blade 와 같은 규칙으로 칠함:
//   칼날 선 1px 흰 반짝 → 하몬 흰 띠 → 먹색 지(地) → 시노기지(칼등 쪽 3줄 조금 더 어둡게) · 흰 칼날판은 흰 면 + 그늘 면.
//   줄 = 칼날 선·칼등 선에서 떨어진 거리의 정수부라, 휘거나 꺾여도 띠가 윤곽을 따라 꺾인다(사선 회색 줄 없음).
// 칼날 = 휨 바깥(위), 칼등 = 안쪽(아래). 빛 = 위왼쪽, 딱 끊긴 단(디더 없음). 칼날 빛줄기 → 칼끝 별 한 번(katana-blade 와 같은 박자).
import { fit, seg, ease, hash, hex, sparkle } from "../../core/index.js";

export const meta = {
  name: "칼날 모양 변주",
  desc: "Katana blade shape variants (custom): one steel-and-hamon blade along a bent path — snake spear, 7-bend, flame edge, back barb, forked tip, crescent, saw back.",
  tags: ["custom", "item", "weapon", "katana", "blade", "variant", "loop"],
  size: [208, 80], // 칼 144 + 나카고 44 + 칼끝 별 여백
  origin: [104, 40],
  duration: 3.6,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    steel: ["#0b0d12", "#181c24", "#272d37", "#3b434f", "#5d6774", "#93a0ad", "#d6dee6", "#ffffff"], // 강철(그늘 → 빛) — katana-blade 와 같음
    rust: ["#120806", "#24120a", "#3a1d10", "#552a16", "#703a1f", "#8f532d"], // 나카고 녹 — katana-blade 와 같음
    style: "dark", // "dark" 먹색 칼날(사신) · "white" 흰 칼날(호로)
    gold: ["#1e0f04", "#4a2508", "#8a4e10", "#c98a1e", "#f0c03a", "#ffe88a", "#fffdf0"], // 하바키 금(코등이 v0.2 금)
    form: "katana", // katana · samo(사모 꾸불꾸불) · seven(7자 꺾임) · flame(불꽃 물결날) · barb(등 갈고리) · fork(두 갈래 끝) · crescent(초승달) · saw(톱날 등)
  },
};

const L = 144; // 칼몸 길이(칼등 선 길이, 하바키 포함) — 조립 카타나(katana-forms)의 기본 칼과 같은 길이
export const HABAKI = 7; // 하바키(칼 밑동 금 고리) 길이 — 조립 카타나(katana-forms)용
export const NK = 44; // 나카고(슴베, 손잡이 속으로 들어가는 부분) 길이 — 칼만 보는 판(이 효과)용, katana-blade 와 같은 길이
/** 밑동: "nakago" = 녹슨 나카고가 손잡이 쪽으로 이어짐(칼만 보는 판) · "habaki" = 금 하바키(조립 카타나, 나카고는 손잡이 속) */
const K = 13; // 깃사키(칼끝 둥근 부분) 길이
const TAU = Math.PI * 2;
const taper = (s, a, b) => a + (b - a) * (s / L); // 칼끝으로 갈수록 좁아짐
/** 사모 칼등 방향 각: 높이 y(u) = SAMO_A·r(u)·sin(ωu), r = 0 → 1 (u 0~24, 부드럽게) — 평균 높이 0 이라 칼이 곧은 줄을 따라감 */
const SAMO_A = 4.2, SAMO_W = TAU / 38;
const samoH = (s) => {
  const u = s - 18;
  if (u <= 0) return 0;
  const q = Math.min(1, u / 24), r = q * q * (3 - 2 * q), dr = u < 24 ? (6 * q * (1 - q)) / 24 : 0;
  return Math.atan(SAMO_A * (dr * Math.sin(SAMO_W * u) + r * SAMO_W * Math.cos(SAMO_W * u)));
};

/** 모양 정의: kappa(s) 굽음(+ = 칼등 쪽으로 꺾임) · h0 시작 방향(+ = 위) · w(s) 칼날 쪽 폭 · b(s) 칼등 바깥 돌기(갈고리·톱날) · tip = "fork" 이면 두 갈래 끝 */
const FORMS = {
  // 기본: 완만한 휨(카타나 소리)
  katana: { kappa: () => 1 / 1000, h0: L / 2000, w: (s) => taper(s, 8.6, 6.4) },
  // 장팔사모(丈八蛇矛)처럼 꾸불꾸불: 칼등 선 자체가 뱀처럼 굽이침 — 자루 쪽은 곧게 나와서 점점 크게.
  // C.927 (사용자 2026-12-20 "사모는 저렇게 꺾인거 말고 그냥 곧게"): 굽이가 한쪽으로 쏠려 칼 전체가 위로 휘어 올라가던 것을
  // 곧은 칼 줄 위아래로 고르게 흔들리게 — 칼등 높이 y = a(u)·sin(ωu) (u = s - 18) 의 방향 각을 미분해 굽음으로
  samo: { kappa: (s) => (samoH(s + 0.05) - samoH(s - 0.05)) / 0.1, h0: 0, w: (s) => taper(s, 7.6, 6.2) },
  // 7자: 길게 곧다가 앞 1/3 에서 한 번 아래로 꺾임(60°, 둥근 반지름 12)
  seven: { kappa: (s) => (s >= 88 && s < 88 + 12.6 ? 1 / 12 : 1 / 2400), h0: 0.02, w: (s) => taper(s, 8.4, 6.6) },
  // 불꽃날(플랑베르주): 칼등은 곧은 휨 그대로, 칼날 선만 물결
  flame: { kappa: () => 1 / 1000, h0: L / 2000, w: (s) => taper(s, 8.2, 6.4) + (s > 6 && s < L - K ? 1.5 * Math.sin((TAU * s) / 13) : 0) },
  // 등 갈고리: 칼끝 가까이 칼등 쪽에 뒤로 젖힌 가시 하나
  barb: { kappa: () => 1 / 1000, h0: L / 2000, w: (s) => taper(s, 8.6, 6.4), b: (s) => { const a = L - 46, c = L - 28; return s < a || s > c ? 0 : 8 * ((s - a) / (c - a)) ** 2.2; } },
  // 두 갈래 끝: 칼끝 34px 가 가운데서 갈라져 위아래로 벌어짐(칼날 쪽 가지 · 칼등 쪽 가지)
  fork: { kappa: () => 1 / 1000, h0: L / 2000, w: (s) => taper(s, 10.4, 9.6), tip: "fork" },
  // 초승달: 크게 휜 칼(반지름 118)
  // C.927 (사용자 2026-12-20 "초승달은 약간 역날처럼, 날카로운 쪽으로 휘게"): 칼등 쪽 → 칼날 쪽으로 휨을 뒤집음(칼날이 안쪽 = 낫·역날처럼)
  crescent: { kappa: () => -1 / 118, h0: -0.22, w: (s) => taper(s, 9.2, 6) }, // 손잡이에서 거의 곧게 나와 칼끝이 칼날 쪽으로 크게 휘어 감김
  // 톱날 등: 칼등 쪽에 뒤로 누운 톱니
  saw: { kappa: () => 1 / 1000, h0: L / 2000, w: (s) => taper(s, 8.6, 6.4), b: (s) => (s < 22 || s > L - 24 ? 0 : 3.8 * ((((s - 22) / 9) % 1)) ** 1.3) },
};
export const FORM_IDS = Object.keys(FORMS);
/** 모양별 칼 색(사용자 2026-12-17 "디자인 별로 검정칼, 하얀칼 각각 한개씩만 남겨 … 물결무늬는 검정칼, 갈라진건 하얀칼 이런식으로" → 이 배정으로 확정 2026-12-17 "이대로 확정").
 *  기본 카타나는 게임 기본 칼날(사신 먹색 · 호로 흰)이라 둘 다 둠. 넓은 칼·양날 검은 삭제(사용자 체크) */
export const FORM_STYLE = { katana: ["dark", "white"], samo: ["white"], seven: ["dark"], flame: ["dark"], barb: ["white"], fork: ["white"], crescent: ["dark"], saw: ["dark"] };

/** 칼등 선을 0.25px 간격으로 적분: 칼등 시작(마치) = (0, 0), 오른쪽으로 출발 */
function buildPath(F) {
  const ds = 0.25, pts = [];
  const tx0 = Math.cos(F.h0), ty0 = -Math.sin(F.h0);
  for (let s = -NK; s < -1e-6; s += ds) pts.push({ s, x: s * tx0, y: s * ty0, tx: tx0, ty: ty0, nx: ty0, ny: -tx0 }); // 나카고 = 시작 방향 그대로 곧게 뒤로
  let x = 0, y = 0, h = F.h0;
  for (let s = 0; s <= L + 1e-6; s += ds) {
    const tx = Math.cos(h), ty = -Math.sin(h); // 화면 y 아래가 +
    pts.push({ s, x, y, tx, ty, nx: ty, ny: -tx }); // n = 칼날 쪽(진행 방향 왼쪽 = 위)
    h -= F.kappa(s) * ds; // + 곡률 = 시계 방향(칼등 쪽)으로 꺾임
    x += tx * ds; y += ty * ds;
  }
  return pts;
}
const paths = new Map();
/** 모양 → { F, pts, at(s), box } (칼등 시작 기준 좌표, box = 하바키·칼날 폭 포함 상자) */
export function formPath(form, base = "nakago") {
  const pk = form + "|" + base;
  if (paths.has(pk)) return paths.get(pk);
  const F = FORMS[form] || FORMS.katana, pts = buildPath(F);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const q of pts) {
    if (q.s < 0 && base !== "nakago") continue;
    const hb = base === "habaki" && q.s >= 0 && q.s < HABAKI ? 1 : 0;
    const w = q.s < 0 ? F.w(0) : F.w(q.s) + hb, b = q.s < 0 ? 0 : (F.b ? F.b(q.s) : 0) + hb;
    for (const n of [-b, w]) { const X = q.x + q.nx * n, Y = q.y + q.ny * n; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
  }
  const at = (s) => pts[Math.max(0, Math.min(pts.length - 1, Math.round((s + NK) / 0.25)))];
  const out = { F, pts, at, box: { x0, x1, y0, y1 } };
  paths.set(pk, out);
  return out;
}

const maps = new Map();
/** 캔버스 픽셀 → (s, n) 표. 캔버스 W×H · 원점(orgX, orgY) · 칼등 시작이 (돌리기 전) 로컬 (sx, sy) 에 오게 · tilt = 칼을 눕힌 각도(도, 칼끝이 오른쪽 위로). 한 번만 계산 */
export function formMap(form, W, H, orgX, orgY, sx, sy, tilt = 0, zoom = 1) {
  const key = [form, W, H, orgX, orgY, sx, sy, tilt, zoom].join(",");
  if (maps.has(key)) return maps.get(key);
  const { pts } = formPath(form), map = new Map(), a = (tilt * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const lx = (px - orgX + 0.5) / zoom, ly = (py - orgY + 0.5) / zoom; // 화면 → 칼 좌표: zoom 배 줄이고 +tilt 만큼 돌림(대각선 판, katana-blade-diag 와 같은 식)
    const x = lx * c - ly * sn - sx, y = lx * sn + ly * c - sy;
    let best = null, bd = 1e9;
    for (const q of pts) { const dx = x - q.x, dy = y - q.y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = q; } }
    if (bd > 18 * 18) continue;
    const dx = x - best.x, dy = y - best.y, along = dx * best.tx + dy * best.ty;
    if ((best.s <= -NK && along < -0.01) || (best.s >= L && along > 0.01)) continue; // 칼 양 끝 밖
    if (Math.abs(along) > 0.6 && best.s > -NK && best.s < L) continue;
    map.set(px + py * W, { s: best.s, n: dx * best.nx + dy * best.ny });
  }
  maps.set(key, map);
  return map;
}

/** 칼날 쪽 폭(끝 모양 반영) — 0 이하면 칼 밖 */
function edgeW(F, s) {
  let w = F.w(s);
  const q = (s - (L - K)) / K;
  if (q > 0) w *= Math.sqrt(Math.max(0, 1 - q * q)); // 깃사키: 칼날 선이 둥글게 칼등 끝으로
  return w;
}

// 박자: katana-blade 와 같음 — 0.6~1.85초 빛줄기(하바키 뒤에서 천천히 → 휙 → 감속) · 1.75~2.75초 칼끝 별 한 번
const RUN = [0.6, 1.85], SPARK = [1.75, 2.75], FK = 42;
// 빛줄기 출발점: 하바키 뒤(조립) · 마치 턱 뒤(나카고 판)
const gsOf = (base) => (base === "habaki" ? HABAKI + 1 : 2);
const runU = (t) => seg(((t % meta.duration) + meta.duration) % meta.duration, RUN[0], RUN[1]);
const headS = (t, gs) => { const u = runU(t); return u > 0 && u < 1 ? gs + (L - 4 - gs) * ease.inOutCubic(u) : null; };
const tailLen = (t) => { const u = runU(t), v = u < 0.5 ? 12 * u * u : 12 * (1 - u) * (1 - u); return 5 + 7 * v; };
function sparkArm(s) {
  if (s <= 0 || s >= 1) return 0;
  if (s < 0.18) return 5 * ease.outBack(s / 0.18, 2.2);
  if (s < 0.4) return 5;
  return 5 * (1 - ease.inQuad((s - 0.4) / 0.6));
}

/** 칼(하바키 + 칼몸) 픽셀 함수: (s, n) → 색. gold(k) = 하바키 금 색(조립 카타나는 코등이 훑기 빛을 얹은 함수를 넘김) */
export function formPixel(t, o, form, gold, base = "nakago") {
  const T = fit(o.steel, 8), G = fit(o.gold, 7), R = fit(o.rust, 6), { F } = formPath(form, base), white = o.style === "white";
  const GS = gsOf(base);
  const goldOf = gold || ((k) => G[Math.max(0, Math.min(6, Math.round(k)))]);
  const hs = headS(t, GS), tail = tailLen(t);
  return (m, x, y) => {
    const { s, n } = m;
    if (s < 0) {
      if (base !== "nakago") return 0; // 조립 카타나: 나카고는 손잡이 속
      // ── 나카고(katana-blade 와 같은 식): 녹슨 납작한 쇠 — 칼날 쪽 모서리 밝게, 칼등 쪽 어둡게, 야스리메(비스듬한 줄 자국)·녹 얼룩·못 구멍 2개·끝 둥글게(쿠리지리)
      //    마치(칼몸과 만나는 턱): 칼날 쪽은 크게(하마치), 칼등 쪽은 0.6px 만(무네마치). 폭 = 칼 밑동 폭의 54%(끝) → 79%(마치)
      const xs = s + NK, w0 = F.w(0), wn = w0 * (0.535 + 0.256 * (xs / NK));
      const lo = 0.6;
      let hi = 0.6 + wn;
      if (xs < 3) { const q = (3 - xs) / 3, cut = 1 - Math.sqrt(Math.max(0, 1 - q * q)); hi -= wn * 0.5 * cut; }
      if (n < lo || n > hi) return 0;
      const mid = (lo + hi) / 2, hole = (c) => Math.hypot(s - (c - NK), n - mid);
      if (hole(14) < 1.3 || hole(27) < 1.3) return 0; // 못 구멍(메쿠기아나) 2개
      const d = hi - n, fromSpine = n - lo;
      let k = 2.2;
      if (d < 1) k = 4.2; else if (fromSpine < 1) k = 0.6;
      const wall = (c) => hole(c) < 2.2;
      if ((wall(14) && n < mid + 0.3 && s > 13.4 - NK) || (wall(27) && n < mid + 0.3 && s > 26.4 - NK)) k = 4; // 구멍 아래오른쪽 벽 = 빛
      else if (wall(14) || wall(27)) k = 0.4; // 구멍 위왼쪽 벽 = 그늘
      else if (d >= 1 && fromSpine >= 1) {
        if (((Math.floor(s + n * 0.8 + 64) % 3) + 3) % 3 === 0) k -= 1; // 야스리메
        const r = hash(Math.floor((s + 128) / 4), Math.floor((n + 64) / 3), 14) % 8; // 녹 얼룩 = 덩어리 단위
        if (r === 0) k += 0.6; else if (r === 1) k -= 0.6;
        if (s > -5) k += (s + 5) * 0.25; // 마치 가까이는 녹이 옅음
      }
      return R[Math.max(0, Math.min(5, Math.round(k)))];
    }
    const w = edgeW(F, s), b = F.b ? F.b(s) : 0;
    if (base === "nakago" && s < 1) { if (n > w || n < -b) return 0; return T[w - n < 1 ? 6 : 2]; } // 마치 턱 — 칼날 쪽 턱은 빛
    if (base === "habaki" && s < HABAKI) {
      // 하바키: 칼날·칼등을 1px 씩 감싼 금 고리 — 칼날 쪽 끝 흰빛, 칼등 쪽으로 어둡게, 칼 쪽 끝 1px 그늘(katana 와 같은 식)
      const top = w + 1, bot = -b - 1;
      if (n > top || n < bot) return 0;
      const u = (top - n) / (top - bot);
      let k = n > top - 1 ? 6 : n < bot + 1 ? 1 : 5 - 3 * u;
      if (s >= HABAKI - 1 && k < 6) k -= 1;
      return goldOf(k, x, y);
    }
    if (w <= 0 || n < -b) return 0;
    let nn = n, prong = 0, inner = false; // inner = 갈라진 틈에 닿은 줄
    if (F.tip === "fork" && s > L - FK) {
      // 갈라진 끝: 가운데 틈이 벌어지고 두 가지가 위아래로 휘어 나감 — 가지마다 끝으로 좁아져 뾰족
      const g = (s - (L - FK)) / FK, spread = 8.5 * g ** 1.5, mid = w / 2, gap = 0.25 + 1.2 * g, pw = (mid - 0.25) * (1 - g ** 2.5);
      const up = n - spread, lo = n + spread, top = mid + gap + pw, bot = mid - gap - pw;
      if (up >= mid + gap && up <= top) { prong = 1; nn = w - (top - up); inner = up - (mid + gap) < 1; } // 칼날 쪽 가지: 위 끝 = 칼날 선
      else if (lo <= mid - gap && lo >= bot) { prong = 2; nn = lo - bot; inner = mid - gap - lo < 1; } // 칼등 쪽 가지: 아래 끝 = 칼등 선
      else return 0;
    } else if (n > w) return 0;
    const inK = s > L - K && !F.tip;
    let k;
    {
      const d = prong === 2 ? 99 : w - nn, fromSpine = prong === 1 ? 99 : nn + b, dRow = Math.floor(d), sRow = Math.floor(fromSpine);
      const rows = Math.floor(w + b), HB = Math.max(2, Math.min(rows - 3, 3)), SB = rows >= 7 ? 3 : 0;
      const spur = n < 0; // 칼등 바깥 돌기(갈고리·톱니)
      if (white) {
        if (dRow === 0) k = 7;
        else if (sRow === 0) k = 4; // 칼등 윤곽
        else if (spur) k = 5;
        else if (dRow === HB || (SB && sRow === SB && !inK)) k = 5; // 나뉘는 선 = 아래 그늘 면과 같은 색
        else if (SB && sRow < SB && !inK) k = 5;
        else k = 6;
      } else {
        if (dRow === 0) k = 7;
        else if (dRow < HB) k = 6; // 하몬 흰 띠
        else if (spur) k = sRow === 0 ? 0.8 : 1.4; // 돌기: 칼등과 같은 어두운 면, 끝 1px 더 어둡게
        else if (SB && sRow < SB && !inK) k = 1.4;
        else k = 2;
      }
      if (inner && dRow > 0) k = prong === 2 ? (white ? 7 : 5) : (white ? 4 : 0.8); // 틈 쪽 모서리: 아래 가지 윗면 = 빛 · 위 가지 아랫면 = 그늘
      // 칼날 빛줄기: 칼날 선 따라
      if (hs !== null && s > GS && s <= hs) { const Lh = hs - s; if ((Lh < 4 && dRow <= 2) || (Lh < tail && dRow <= 1)) k = 7; }
    }
    return T[Math.max(0, Math.min(7, Math.round(k)))];
  };
}

/** 빛 번짐(머리) · 칼끝 별: 칼등 시작 기준 좌표 → 로컬 좌표 toScreen */
export function drawFormGlint(p, t, o, form, toScreen, base = "nakago") {
  const { F, at } = formPath(form, base), GS = gsOf(base), hs = headS(t, GS), tail = tailLen(t), z = o.zoom ?? 1; // z = 확대해 찍은 판(대각선 큰 판)의 번짐·별 배율
  const edgePt = (s) => { const q = at(s), w = edgeW(F, s); return toScreen(q.x + q.nx * (w - 0.5), q.y + q.ny * (w - 0.5)); };
  if (hs !== null) {
    const fin = Math.min(1, (hs - GS) / 14), ts = Math.max(GS, hs - tail + 2), [ax, ay] = edgePt(ts), [bx, by] = edgePt(hs);
    if (hs - ts > 1) p.glowLine(ax, ay, bx, by, 3.5 * z, hex("#cfe6ff"), 0.55 * fin);
    p.glow(bx, by, 5.5 * z, hex("#ffffff"), 0.9 * fin);
  }
  const arm = sparkArm(seg(((t % meta.duration) + meta.duration) % meta.duration, SPARK[0], SPARK[1]));
  if (arm > 0.3) {
    const q = at(L - 1.5), tipN = F.tip === "fork" ? F.w(L) / 2 + 9.8 : 0.8;
    const [x, y] = toScreen(q.x + q.nx * tipN, q.y + q.ny * tipN);
    sparkle(p, x, y, (1 + arm) * z, hex("#ffffff"), hex("#9fd2ff"), 0.6 * Math.min(1, arm / 5));
  }
}

export function draw(p, t, o) {
  const [W, H] = meta.size, [ox, oy] = meta.origin, { box } = formPath(o.form);
  const sx = -Math.round((box.x0 + box.x1) / 2), sy = -Math.round((box.y0 + box.y1) / 2); // 칼 상자 가운데 = 캔버스 가운데
  const map = formMap(o.form, W, H, ox, oy, sx, sy), px = formPixel(t, o, o.form);
  p.shade(-ox, -oy, W - ox - 1, H - oy - 1, (x, y) => {
    const m = map.get(Math.floor(x + ox) + Math.floor(y + oy) * W);
    return m ? px(m, x, y) : 0;
  });
  drawFormGlint(p, t, o, o.form, (x, y) => [x + sx, y + sy]);
}
