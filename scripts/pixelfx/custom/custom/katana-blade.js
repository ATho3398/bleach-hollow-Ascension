// 칼몸 + 나카고(茎, 슴베) 옆면 (블리치 할로우 어센션 커스텀, 무기 탭 '칼날' 부위 그림 초안 — 손잡이·코등이를 뺀 맨 칼 한 자루 + 가끔 지나가는 광택):
// 일본도 실물 사진(사용자 2026-12-09 "이 카타나 손잡이랑 나카고도 픽셀fx써서 그려줄래?")처럼 칼날(하, 刃)이 위 · 칼등(무네, 棟)이 아래, 가운데가 살짝 솟은 휨(소리, 反り).
//  · 나카고(왼쪽): 검붉게 녹슨 쇠 · 비스듬한 줄 자국(야스리메, 鑢目) · 못 구멍(메쿠기아나, 目釘穴) 2개 · 끝(나카고지리) 둥글게 · 칼몸과 만나는 곳 턱(마치, 区)
//  · 칼몸: 위에서부터 칼날 1px(흰 반짝) → 하몬(刃文, 담금질 무늬: 흰 안개 띠, 곧은 일자 = 스구하 — 옵션 hamon 으로 물결·불규칙) → 지(地, 고른 짙은 강철) → 시노기지·칼등(조금 더 어두운 면) — 회색 줄 없음
//  · 끝(깃사키, 切先): 칼날 쪽이 둥글게(후쿠라) 내려와 칼등 쪽 끝에서 만남 · 하몬도 끝을 따라 돎(보시)
// 빛 = 위왼쪽, 딱 끊긴 단(디더 없음).
import { fit, seg, ease, hash, hex, sparkle } from "../../core/index.js";

export const meta = {
  name: "칼몸 + 나카고 옆면",
  desc: "Katana blade with its tang (nakago), side view (custom): edge up, gentle curve, straight misty hamon (suguha), shinogi ridge, rusted tang with file marks and two peg holes.",
  tags: ["custom", "item", "weapon", "katana", "blade", "nakago", "loop"],
  size: [200, 28], // 칼 192×24 + 칼끝 별 여백
  origin: [100, 14],
  duration: 3.6,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    steel: ["#0b0d12", "#181c24", "#272d37", "#3b434f", "#5d6774", "#93a0ad", "#d6dee6", "#ffffff"], // 강철(그늘 → 빛)
    rust: ["#120806", "#24120a", "#3a1d10", "#552a16", "#703a1f", "#8f532d"], // 나카고 녹
    sori: 3.2, // 휨(가운데가 솟는 픽셀)
    seed: 3,
    style: "dark", // "dark" = 흰 띠 + 먹색 면(기본, 사신) · "white" = 칼몸 전체 흰빛 + 나뉘는 선만(호로)
    hamon: "suguha", // 하몬(흰 띠 경계) 모양: suguha 곧은 일자 · notare 큰 물결 · gunome 둥근 이 반복 · midare 불규칙
    damascus: false, // 다마스커스 강 물결 무늬(칼몸에 흐르는 물결 줄)
    hi: false, // 보히(棒樋): 칼등 쪽 면에 길게 판 홈
  },
};

const XB = -94, XM = -50, XT = 94; // 나카고 끝 · 마치(나카고↔칼몸) · 칼끝
const XK = XT - 13; // 요코테(깃사키 시작)

/** 등(아래쪽) 선의 y — 가운데가 솟은 완만한 휨 */
const spineY = (x, sori) => { const u = (x - XB) / (XT - XB); return 4 - sori * Math.sin(Math.PI * Math.pow(u, 0.9)); };
/** 칼 폭(등에서 칼날까지): 칼몸은 끝으로 갈수록 조금 좁아짐, 나카고는 끝으로 좁아짐(마치에서 칼날 쪽 턱이 더 큼) */
function width(x) {
  if (x < XM) { const u = (x - XB) / (XM - XB); return 4.6 + 2.2 * u; }
  const u = (x - XM) / (XT - XM);
  return 8.6 - 2.2 * u;
}
/** 칼 모양 — 조립 카타나(katana)가 칼과 하바키 자리를 맞추는 데 쓴다 */
export const BLADE = { XB, XM, XT, XK, spineY: (x, sori) => spineY(x, sori), width: (x) => width(x) };
/** 나카고 등쪽 턱(무네마치)은 아주 작게: 등 선을 나카고에서 0.6px 올림 */
const spineLift = (x) => (x < XM ? 0.6 : 0);

/** 하몬 경계 줄 수(칼날 윗줄부터 몇 줄이 흰 띠인가) — x 마다 정수라 경계가 픽셀 줄 단위로만 꺾인다 */
function hamonRows(x, o, rows) {
  const sd = o.seed | 0, max = Math.max(2, rows - 3); // 능선 면(아래 3줄) 바로 앞까지
  let b = 3;
  if (o.hamon === "notare") b = 3.5 + 1.6 * Math.sin((x * Math.PI * 2) / 40 + sd); // 큰 물결(노타레)
  else if (o.hamon === "gunome") { const q = (((((x + 64) / 11) % 1) + 1) % 1 - 0.5) / 0.32; b = Math.abs(q) < 1 ? 2 + 3 * Math.sqrt(1 - q * q) : 2; } // 둥근 이(구노메): 흰 반원이 띄엄띄엄 내려옴
  else if (o.hamon === "midare") {
    // 불규칙(미다레): 길이·높이가 제각각인 굽이 — 칸마다 해시로 높이를 정하고 그 사이를 둥글게 잇는다
    const L = 7, i = Math.floor((x + 128) / L), f = ((x + 128) / L) % 1;
    const hgt = (n) => [2, 2, 3, 3, 4, 6][hash(n, 31 + sd) % 6]; // 낮은 굽이가 잦고 가끔 깊게
    const h0 = hgt(i), h1 = hgt(i + 1), e = (1 - Math.cos(Math.PI * f)) / 2;
    b = h0 + (h1 - h0) * e + (hash(i, 77 + sd) % 3 === 0 ? 1.4 * Math.sin(Math.PI * f) : 0);
  }
  return Math.max(2, Math.min(max, Math.round(b)));
}
/** 다마스커스 강 물결: 칼 길이 방향으로 길게 흐르며 굽이치는 결(강물처럼) — 높이 함수의 등고선 1px. true = 결 */
const damascusLine = (x, y, sd) => {
  const f = y * 0.75 + 2.2 * Math.sin(x * 0.14 + sd) + 0.5 * Math.sin(x * 0.33 + sd * 1.7);
  return (((f % 2.5) + 2.5) % 2.5) < 0.7;
};

/** 칼 한 자루 픽셀 함수 (칼 좌표 x = 나카고 → 칼끝, y = 칼날 위 / 칼등 아래). 대각선 판(katana-blade-diag)도 이것을 돌려 쓴다 */
export function bladeFn(t, o) {
  const T = fit(o.steel, 8), R = fit(o.rust, 6), sori = o.sori, sd = o.seed | 0;
  const hx = glintHead(t); // 칼날 선을 달리는 빛의 머리(칼 x), 없으면 null
  const tail = glintTail(t); // 꼬리 길이: 빠를수록 길게 늘어남
  // 하몬 이력: 사용자 2026-12-09 "칼날 좀만 더 깔끔히" → "무늬가 그냥 반듯하면 좋겠어. 일반적인 카타나마냥"(기본 = 곧은 스구하) → 바리에이션은 hamon 옵션

  return (x, y) => {
    if (x < XB || x > XT) return 0;
    const sy = spineY(x, sori) - spineLift(x);
    let w = width(x), top = sy - w; // top = 칼날 선(위), sy = 칼등 선(아래)
    // 깃사키: 칼날 선이 둥글게 내려와 칼끝(등 쪽)에서 만남
    if (x > XK) { const q = (x - XK) / (XT - XK); top = sy - w * Math.sqrt(Math.max(0, 1 - q * q)); w = sy - top; }
    // 나카고 끝 둥글게(쿠리지리)
    if (x < XB + 3) { const q = (XB + 3 - x) / 3, cut = 1 - Math.sqrt(Math.max(0, 1 - q * q)); top += w * 0.5 * cut; }
    if (y < top || y > sy) return 0;
    const d = y - top; // 칼날 선에서 아래로 떨어진 거리
    const fromSpine = sy - y;

    if (x < XM) {
      // ── 나카고: 녹슨 쇠, 원통 아닌 납작한 판 — 위(칼날 쪽) 모서리 밝게, 아래 어둡게
      if (Math.hypot(x - (XB + 14), y - (top + sy) / 2) < 1.3 || Math.hypot(x - (XB + 27), y - (top + sy) / 2) < 1.3) return 0; // 못 구멍 2개
      const hole = (hx) => Math.hypot(x - hx, y - (top + sy) / 2);
      let k = 2.2;
      if (d < 1) k = 4.2; else if (fromSpine < 1) k = 0.6;
      if ((hole(XB + 14) < 2.2 && y > (top + sy) / 2 - 0.3 && x > XB + 13.4) || (hole(XB + 27) < 2.2 && y > (top + sy) / 2 - 0.3 && x > XB + 26.4)) k = 4; // 구멍 아래오른쪽 벽 = 빛
      else if (hole(XB + 14) < 2.2 || hole(XB + 27) < 2.2) k = 0.4; // 구멍 위왼쪽 벽 = 그늘
      else if (d >= 1 && fromSpine >= 1) {
        if (((Math.floor(x - y * 0.8 + 64) % 3) + 3) % 3 === 0) k -= 1; // 야스리메(비스듬한 줄 자국)
        const n = hash(Math.floor((x + 128) / 4), Math.floor((y + 64) / 3), 11 + sd) % 8; // 녹 얼룩 = 덩어리 단위
        if (n === 0) k += 0.6; else if (n === 1) k -= 0.6;
        if (x > XM - 5) k += (x - (XM - 5)) * 0.25; // 마치 가까이는 녹이 옅음
      }
      return R[Math.max(0, Math.min(5, Math.round(k)))];
    }

    // ── 칼몸
    if (x < XM + 1) return T[d < 1 ? 6 : 2]; // 마치 턱(나카고와 칼몸 경계) — 칼날 쪽 턱은 빛
    let k;
    // 사용자 2026-12-09 "먹부분 회색줄이랑, 흰부분 사선으로 그어진 회색줄 없애" → 흰 띠 = 한 색, 먹 부분 = 줄 없이 두 면(지·시노기지)만
    // 줄 번호로 나눔: 하몬 = 칼날 쪽 윗줄부터 HB 줄, 시노기 = 칼등 쪽 아랫줄부터 SB 줄 — 경계가 윤곽과 같이 꺾여 사선 회색 줄이 생기지 않음
    // 줄 번호 = 칼날 선·칼등 선에서 떨어진 거리의 정수부(축과 나란할 때 픽셀 줄과 같고, 대각선 판에서도 그대로 통함)
    const dRow = Math.floor(d), sRow = Math.floor(fromSpine), rows = Math.floor(w);
    const SB = 3, inK = x > XK, HB = inK ? Math.min(3, hamonRows(x, o, rows)) : hamonRows(x, o, rows);
    const hiOn = o.hi && x > XM + 7 && x < XK - 12 && (sRow === 1 || sRow === 2); // 보히 홈 2줄
    if (o.style === "white") {
      // 흰 칼날판(사용자 2026-12-09 "먹이 아니라 다 하얗고 그 나뉘는 선만 있는 칼날도"): 칼몸 전체 흰빛 · 하몬 경계·시노기 경계 1px 회색 선만 · 칼등 1px 조금 어둡게(윤곽)
      if (dRow === 0) k = 7;
      else if (sRow === 0) k = 4; // 칼등 윤곽
      else if (hiOn) k = sRow === 2 ? 4 : 6; // 홈: 위 벽 그늘 · 아래 벽 빛
      else if (dRow === HB || (sRow === SB && !inK)) k = 5; // 나뉘는 선 = 아래 그늘 면과 같은 색 (사용자 "그 회색줄을, 아래 음영이랑 같은 컬러로")
      else if (sRow < SB && !inK) k = 5; // 시노기지(능선 아래 면) = 빛을 등져 한 단 어둡게 (사용자 "빛이 안 비치니까 아랫부분은 살짝 어둡게")
      else k = 6;
      if (o.damascus && dRow > 0 && sRow > 0 && !hiOn && damascusLine(x, y, sd)) k -= 1; // 물결 결 = 한 단 어둡게
    } else {
      if (dRow === 0) k = 7; // 칼날: 흰 반짝
      else if (dRow < HB) k = 6; // 하몬: 흰 띠 한 색
      else if (hiOn) k = sRow === 2 ? 0.6 : 2.6; // 홈: 위 벽 그늘 · 아래 벽 빛
      else if (sRow < SB && !inK) k = 1.4; // 시노기지·칼등: 조금 더 어두운 면
      else k = 2; // 지(地): 짙은 강철
      if (o.damascus && dRow >= HB && sRow > 0 && !hiOn && damascusLine(x, y, sd)) k += 1; // 물결 결 = 한 단 밝게
    }
    // 칼날 빛줄기: 머리 4px = 칼날 선 + 흰 띠 두 줄까지 흰빛, 꼬리 18px = 칼날 선 바로 아래 줄까지만 (칼 전체가 아니라 칼날을 따라)
    if (hx !== null && x > GS && x <= hx) { const L = hx - x; if ((L < 4 && dRow <= 2) || (L < tail && dRow <= 1)) k = 7; }
    return T[Math.max(0, Math.min(7, Math.round(k)))];
  };
}

// ── 반짝 연출 (사용자 2026-12-09 "칼날도 코등이처럼 반짝 연출 … 칼날따라서 빛 쭉 가다가 끝부분서 반짝! 칼 전체가 빛나는거 말고" ·
//    "너무 빨라. 좀 더 쫀득하게"): 3.6초 반복. 0.6~1.85초 빛줄기가 하바키 뒤 칼날에서 칼끝까지 천천히 출발 → 가운데서 휙(꼬리가 길게 늘어남) → 칼끝 앞에서 감속하며 모임,
//    1.75~2.75초 칼끝 별이 한 번 톡 튀어나와(살짝 넘쳤다 돌아옴) 잠깐 멈췄다 천천히 사그라듦 → 나머지는 가만히(첫 프레임 = 반짝 없음)
const RUN = [0.6, 1.85], SPARK = [1.75, 2.75];
/** 빛줄기 출발점(칼 x): 마치 + 하바키 길이 뒤 — 코등이·하바키 쪽은 빛나지 않고 칼날만 (사용자 12-09 "코등이부터 광택나는거 빼고, 칼날만") */
export const GS = XM + 8;
const runU = (t) => seg(t % meta.duration, RUN[0], RUN[1]);
/** 빛줄기 머리 x(칼 좌표) — 달리는 동안만 */
export function glintHead(t) {
  const u = runU(t);
  return u > 0 && u < 1 ? GS + (XT - 3 - GS) * ease.inOutCubic(u) : null;
}
/** 빛줄기 꼬리 길이(px): 속도에 비례(느릴 때 5 → 가장 빠를 때 26) */
export function glintTail(t) {
  const u = runU(t), v = u < 0.5 ? 12 * u * u : 12 * (1 - u) * (1 - u); // inOutCubic 의 기울기(최대 3)
  return 5 + 7 * v;
}
/** 칼끝 별 크기(팔 길이 0~약 5.6): 한 번만 — 튀어나옴(살짝 넘침) → 잠깐 멈춤 → 천천히 사그라듦 (사용자 12-09 "반짝은 한번만") */
function sparkArm(s) {
  if (s <= 0 || s >= 1) return 0;
  if (s < 0.18) return 5 * ease.outBack(s / 0.18, 2.2);
  if (s < 0.4) return 5;
  return 5 * (1 - ease.inQuad((s - 0.4) / 0.6));
}
/** 빛 번짐·칼끝 별: 칼 좌표 → 화면 좌표 함수 toScreen 으로 찍음(별 팔은 화면 기준 + 모양) */
/** o.zoom(기본 1) = 확대해 찍은 판(katana-blade-diag 큰 판)에서 번짐 반지름·별 크기도 같은 배율로 */
export function drawGlint(p, t, o, toScreen) {
  const hx = glintHead(t), z = o.zoom ?? 1;
  if (hx !== null) {
    const ey = (x) => spineY(x, o.sori) - width(x) + 0.5;
    const tx = Math.max(GS, hx - glintTail(t) + 2), [ax, ay] = toScreen(tx, ey(tx)), [bx, by] = toScreen(hx, ey(hx));
    const fin = Math.min(1, (hx - GS) / 14); // 출발할 때 번짐이 하바키에 안 묻게 서서히
    if (hx - tx > 1) p.glowLine(ax, ay, bx, by, 3.5 * z, hex("#cfe6ff"), 0.55 * fin); // 꼬리 번짐
    p.glow(bx, by, 5.5 * z, hex("#ffffff"), 0.9 * fin); // 머리 번짐
  }
  const arm = sparkArm(seg(t % meta.duration, SPARK[0], SPARK[1]));
  if (arm > 0.3) {
    const a = Math.min(1, arm / 5), [x, y] = toScreen(XT - 1.5, spineY(XT, o.sori) - 0.8);
    sparkle(p, x, y, (1 + arm) * z, hex("#ffffff"), hex("#9fd2ff"), 0.6 * a);
  }
}

export function draw(p, t, o) {
  const f = bladeFn(t, o);
  p.shade(XB - 1, -11, XT + 1, 11, f);
  drawGlint(p, t, o, (x, y) => [x, y]);
}
