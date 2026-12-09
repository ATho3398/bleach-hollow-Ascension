// 칼몸 + 나카고(茎, 슴베) 옆면 (블리치 할로우 어센션 커스텀, 무기 탭 '칼날' 부위 그림 초안 — 손잡이·코등이를 뺀 맨 칼 한 자루 + 가끔 지나가는 광택):
// 일본도 실물 사진(사용자 2026-12-09 "이 카타나 손잡이랑 나카고도 픽셀fx써서 그려줄래?")처럼 칼날(하, 刃)이 위 · 칼등(무네, 棟)이 아래, 가운데가 살짝 솟은 휨(소리, 反り).
//  · 나카고(왼쪽): 검붉게 녹슨 쇠 · 비스듬한 줄 자국(야스리메, 鑢目) · 못 구멍(메쿠기아나, 目釘穴) 2개 · 끝(나카고지리) 둥글게 · 칼몸과 만나는 곳 턱(마치, 区)
//  · 칼몸: 위에서부터 칼날 1px(흰 반짝) → 하몬(刃文, 담금질 무늬: 흰 안개 띠, 곧은 일자 = 스구하 — 옵션 wave 로 물결) → 지(地, 고른 짙은 강철) → 시노기지·칼등(조금 더 어두운 면) — 회색 줄 없음
//  · 끝(깃사키, 切先): 칼날 쪽이 둥글게(후쿠라) 내려와 칼등 쪽 끝에서 만남 · 하몬도 끝을 따라 돎(보시)
// 빛 = 위왼쪽, 딱 끊긴 단(디더 없음).
import { fit, seg, ease, hash } from "../../core/index.js";

export const meta = {
  name: "칼몸 + 나카고 옆면",
  desc: "Katana blade with its tang (nakago), side view (custom): edge up, gentle curve, straight misty hamon (suguha), shinogi ridge, rusted tang with file marks and two peg holes.",
  tags: ["custom", "item", "weapon", "katana", "blade", "nakago", "loop"],
  size: [192, 24],
  origin: [96, 12],
  duration: 2.4,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    steel: ["#0b0d12", "#181c24", "#272d37", "#3b434f", "#5d6774", "#93a0ad", "#d6dee6", "#ffffff"], // 강철(그늘 → 빛)
    rust: ["#120806", "#24120a", "#3a1d10", "#552a16", "#703a1f", "#8f532d"], // 나카고 녹
    sori: 3.2, // 휨(가운데가 솟는 픽셀)
    seed: 3,
    wave: 0, // 하몬 물결 세기(0 = 곧은 스구하)
    style: "dark", // "dark" = 흰 띠 + 먹색 면(기본) · "white" = 칼몸 전체 흰빛 + 나뉘는 선만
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
/** 나카고 등쪽 턱(무네마치)은 아주 작게: 등 선을 나카고에서 0.6px 올림 */
const spineLift = (x) => (x < XM ? 0.6 : 0);

export function draw(p, t, o) {
  const T = fit(o.steel, 8), R = fit(o.rust, 6), sori = o.sori, sd = o.seed | 0;
  const sweep = -1.4 + 2.8 * ease.inOutSine(seg(t % meta.duration, 0.3, 1.5));
  const glint = (x, y) => Math.abs((x * 0.18 - y) / 40 - sweep * 0.5) < 0.04;
  // 하몬 경계: 칼날에서 떨어진 거리(px)
  // 사용자 2026-12-09 "칼날 좀만 더 깔끔히(20% 정도)" → 가장 잔 굽이 빼고 진폭 줄임 · 지 결·녹 얼룩 덜 찍음
  // 사용자 2026-12-09 "무늬가 그냥 반듯하면 좋겠어. 일반적인 카타나마냥" → 하몬 = 스구하(直刃, 곧은 일자) 기본, 지 결(먹색 얼룩) 없음. o.wave > 0 이면 옛 물결(미다레)
  const hamon = (x) => 2.1 + o.wave * (0.5 * Math.sin(x * 0.34 + sd) + 0.25 * Math.sin(x * 0.17 + 1.3));

  p.shade(XB - 1, -11, XT + 1, 11, (x, y) => {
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
    const shinogi = w * 0.62; // 칼날에서 시노기 능선까지
    const hb = x > XK ? Math.min(hamon(x), Math.max(1.2, w * 0.5)) : hamon(x);
    // 사용자 2026-12-09 "먹부분 회색줄이랑, 흰부분 사선으로 그어진 회색줄 없애" → 흰 띠 = 한 색, 먹 부분 = 줄 없이 두 면(지·시노기지)만
    // 줄 번호로 나눔: 하몬 = 칼날 쪽 윗줄부터 HB 줄, 시노기 = 칼등 쪽 아랫줄부터 SB 줄 — 경계가 윤곽과 같이 꺾여 사선 회색 줄이 생기지 않음
    const j = Math.floor(y), dRow = j - Math.ceil(top - 0.5), sRow = Math.floor(sy - 0.5) - j;
    const HB = 3, SB = 3, inK = x > XK;
    if (o.style === "white") {
      // 흰 칼날판(사용자 2026-12-09 "먹이 아니라 다 하얗고 그 나뉘는 선만 있는 칼날도"): 칼몸 전체 흰빛 · 하몬 경계·시노기 경계 1px 회색 선만 · 칼등 1px 조금 어둡게(윤곽)
      if (dRow === 0) k = 7;
      else if (sRow === 0) k = 4; // 칼등 윤곽
      else if (dRow === HB || (sRow === SB && !inK)) k = 5; // 나뉘는 선 = 아래 그늘 면과 같은 색 (사용자 "그 회색줄을, 아래 음영이랑 같은 컬러로")
      else if (sRow < SB && !inK) k = 5; // 시노기지(능선 아래 면) = 빛을 등져 한 단 어둡게 (사용자 "빛이 안 비치니까 아랫부분은 살짝 어둡게")
      else k = 6;
    } else {
      if (dRow === 0) k = 7; // 칼날: 흰 반짝
      else if (dRow < HB) k = 6; // 하몬: 흰 띠 한 색
      else if (sRow < SB && !inK) k = 1.4; // 시노기지·칼등: 조금 더 어두운 면
      else k = 2; // 지(地): 짙은 강철
    }
    if (glint(x, y)) k += 2;
    return T[Math.max(0, Math.min(7, Math.round(k)))];
  });
}
