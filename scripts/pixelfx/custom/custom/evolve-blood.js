// 혈 진화 (블리치 할로우 어센션 커스텀, 4단계 혈 진화체 전용 연출 — 모델 없이 화면 한 장): 한지를 바른 나무 살 일본식 문(쇼지) — 문 위로 칼 궤적이
// '촥' 지나가며 그 궤적을 따라 피가 칼날 방향으로 튀어 시작 → 문 곳곳이 점점 빠르게 '촤촤자자작' 베이며 궤적마다 피가 화면에 흩뿌려지다 → 다 가리며 끝.
// 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "혈은, 그 일본식 문 있지. 한지같은 종이로 막혀있고 나무 살 달린. 그 문에 뒤에 그림자고 칼로 베는 이펙트가 보이고 문에 피가 촥 튀면서 시작,
//   그 후 문 곳곳이 점점 빠르게 촤촤자자작 베이면서 피가 화면에 튀다가 완전히 가리면서 끝."
// 사용자 2026-11-30 피드백 "어느 피가 저렇게 동그랗게 튀냐... 사진처럼 칼날 방향으로 흩뿌려지듯 튀어야지" · "흡혈을 사람이 베는 모션은 필요 없어. 그냥 칼 궤적만 보이면 돼.
//   그리고 피 시작점이 네모낳잖아. 고치고, 베는궤적에 맞춰서 피가 튀어야지."
// 사용자 2026-12-01 "혈 지금 좋은데, 그 문짝만, 좀 더 문스럽게 해줘. 양문 여닫이면, 손잡이도 있고, 열리는 구간도 있고, 문틀도 있고 할거아냐. 그런거"
//   → 문틀(위 인방·아래 문턱 홈·양옆 기둥) + 문짝 두 장(굵은 울거미·창살·아래 굽널) + 가운데 맞닿는 틈 + 둥근 손잡이(히키테) 둘.
// 한지 결·점묘 = pixelfx weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, seg, ease, WHITE } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 단계 시각(초): 문 0~0.6 · 첫 베기(크게) 0.6 · 연달아 베기 1.15~3.0(점점 빠르게) · 피가 화면을 덮음 2.9~3.4
const FIRST = 0.6, CUT0 = 1.15, COVER0 = 2.9, COVER1 = 3.4, END = 3.6;
const SWEEP = 0.14; // 칼 궤적 하나가 지나가는 시간
/** 베기들: [때, 호 중심 x, y, 반지름, 시작 각, 휩쓰는 각(부호 = 방향)] — 첫 베기 + 점점 빨라지는 연달아 베기 */
const CUTS = (() => {
  const out = [[FIRST, 70, 70, 120, -2.1, -1.0]], r = rng(7, 300);
  for (let t = CUT0, gap = 0.3; t < 3.05; t += gap, gap = Math.max(0.035, gap * 0.8)) {
    // 호의 가운데가 문 위 고른 자리(mx, my)에 오게: 중심 = 그 자리에서 반지름만큼 반대쪽
    const R = r.range(70, 150), a = r.range(0, Math.PI * 2), mx = r.range(-85, 85), my = r.range(-38, 38), sw = (r.next() < 0.5 ? 1 : -1) * r.range(0.7, 1.0);
    out.push([t, mx - Math.cos(a) * R, my - Math.sin(a) * R * 0.8, R, a - sw / 2, sw]);
  }
  return out;
})();

export const meta = {
  name: "혈 진화",
  desc: "Blood evolution (custom): sword arcs sweep across a paper shoji door, flinging blood along each stroke; cuts come faster and faster until blood covers the screen.",
  tags: ["custom", "evolve", "blood", "slash", "shoji", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    paper: ["#b9a888", "#d6c6a4", "#e8dbbd", "#f4ead2"], // 한지(그늘 → 뒤에서 비친 밝은 곳)
    wood: ["#1c120b", "#3a2516", "#5a3a22", "#7a5534"], // 나무 살·문짝(그늘 → 빛)
    frame: ["#0c0805", "#1e140c", "#2f2014", "#46301c"], // 문틀(문짝보다 짙게)
    handle: ["#120c06", "#5c4418", "#a07c30", "#e0c070"], // 손잡이(옻칠 속 → 놋쇠 테 → 반짝)
    blood: ["#1e0204", "#4a070c", "#7c0e14", "#a8161c", "#d02a26", "#ff5a48"], // 피(마른 어둠 → 막 튄 붉음)
    seed: 7,
  },
};

/** 문 짜임 (원점 기준): 문틀 = 위 인방 · 아래 문턱 · 양옆 기둥, 문짝 두 장 = 가운데 틈에서 맞닿음, 울거미(테) 굵기, 굽널(아래 나무판) 높이 */
const FX = 99, FT = -43, SILL = 42; // 기둥 안쪽 x · 인방 아래 y · 문턱 위 y
const STILE = 4, GAP = 1; // 울거미 굵기 · 가운데 틈 반폭
const KICK = 27; // 굽널 윗선 y (그 아래는 나무판)
/** 창살: 각 문짝 안쪽(울거미 안) 세로 살 x · 가로 살 y */
const LAT_X = [-80, -61, -42, -23, 23, 42, 61, 80], LAT_Y = [-22, -4, 14];

/** 호 위의 점과 칼이 나아가는 방향(접선) — u 0..1 */
function arcAt(cut, u) {
  const [, cx, cy, R, a0, sw] = cut, a = a0 + sw * u, s = Math.sign(sw);
  return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R * 0.8, tx: -Math.sin(a) * s, ty: Math.cos(a) * 0.8 * s };
}

/**
 * 궤적을 따라 튄 피: 궤적 위에 얇게 번진 피 자국(가운데 굵고 양 끝 뾰족) + 궤적 곳곳에서 칼이 나아가는 방향으로 흩날린 방울들
 * (멀리 날수록 작고 길쭉, 조금씩 바깥으로 퍼짐). k = 펼쳐진 정도 0..1, scale = 굵기·거리 배율(화면 앞은 크게)
 */
function bloodAlong(p, F, cut, k, scale, B, seed) {
  if (k <= 0) return;
  const r = rng(seed, 77), W = 2.2 * scale;
  // 1) 궤적 위 자국 (원을 이어 그려 끝이 둥글고 가늘게 — 네모 없음)
  for (let u = 0; u <= Math.min(1, k * 1.2); u += 0.008) {
    const { x, y } = arcAt(cut, u), th = W * Math.sin(Math.PI * u) * (0.6 + 0.8 * sample(F, u * 30 + seed * 7, seed));
    if (th < 0.4) continue;
    p.circle(x, y, th, sample(F, x * 0.7, y * 0.7 + seed) > 0.6 ? B[2] : B[3]);
  }
  // 2) 흩날린 방울: 궤적 위 출발점에서 칼 방향(접선)으로, 바깥쪽으로 조금씩 퍼지며
  for (let i = 0; i < 55; i++) {
    const u = r.range(0.1, 0.95), dist = r.range(4, 42) * scale, spread = r.range(-0.35, 0.35), size = r.range(0.5, 1.8) * scale, hot = r.next() < 0.2; // 난수 먼저
    if (dist / (42 * scale) > k * 1.15) continue;
    const o = arcAt(cut, u), c = Math.cos(spread), s = Math.sin(spread);
    const dx = o.tx * c - o.ty * s, dy = o.tx * s + o.ty * c, px = o.x + dx * dist, py = o.y + dy * dist;
    const len = size * (1 + dist / (12 * scale)); // 멀리 날수록 길쭉
    for (let q = -len; q <= len; q += 0.6) p.circle(px + dx * q, py + dy * q, Math.max(0.5, size * (1 - Math.abs(q) / (len + 0.01))), hot ? B[4] : B[3]);
  }
}

export function draw(p, t, o) {
  if (t >= END) return;
  const PA = fit(o.paper, 4), WD = fit(o.wood, 4), B = fit(o.blood, 6), F = field(o.seed, 128, 64);
  const FB = [B[1], B[2], B[3], B[4], B[5], B[5]]; // 화면 앞 피는 한 단계 밝게

  // ── 1. 한지: 뒤에서 비친 빛(가운데 밝게) + 가로 섬유 결 — 점묘로 색 사이를 섞음
  p.shade(-106, -49, 106, 49, (x, y) => {
    const fib = sample(F, x * 0.35 + 7, y * 1.4 + 3);
    const k = 2.2 - Math.hypot(x / 90, y / 60) * 1.2 + (fib - 0.5) * 1.4;
    return PA[Math.max(0, Math.min(3, Math.floor(k + (k % 1 > bayer(x, y) ? 1 : 0))))];
  });

  // ── 2. 문에 남은 피(궤적마다 종이에 스밈) — 나무 살보다 뒤
  CUTS.forEach((cut, i) => {
    if (t >= cut[0]) bloodAlong(p, F, cut, ease.outCubic(seg(t, cut[0] + SWEEP * 0.3, cut[0] + SWEEP + 0.1)), i === 0 ? 1.4 : 0.8, B, 10 + i);
  });

  // ── 3. 문 짜임: 창살 → 굽널 → 울거미(문짝 테) → 가운데 틈 → 손잡이 → 문틀(인방·문턱·기둥) — 나무는 결(노이즈)과 모서리 빛·그늘로 도톰하게
  const FR = fit(o.frame, 4), HD = fit(o.handle, 4);
  const grain = (x, y, C, lit) => C[Math.max(0, Math.min(3, lit + (sample(F, x * 0.25 + 3, y * 1.6 + 50) > 0.62 ? -1 : 0)))];
  for (const x of LAT_X) p.shade(x - 1, FT + STILE, x + 1, KICK, (px, py) => (px < x ? WD[2] : WD[1])); // 세로 살(왼쪽 모서리 빛)
  for (const y of LAT_Y)
    p.shade(-FX + STILE, y - 1, FX - STILE, y + 1, (px, py) => (Math.abs(px) < GAP + STILE ? 0 : py < y ? WD[2] : WD[1])); // 가로 살(윗 모서리 빛)
  // 굽널: 세로로 이은 널빤지(이음 골 · 가는 세로 결) + 윗선 그늘
  p.shade(-FX, KICK, FX, SILL, (x, y) => {
    if (Math.abs(x) < GAP + STILE) return 0;
    if (y < KICK + 1) return WD[0];
    const m = (((x + 200) % 13) + 13) % 13;
    if (m < 1) return WD[0]; // 널 이음 골
    if (m < 2) return WD[3]; // 골 옆 빛
    return sample(F, x * 0.9 + 11, y * 0.08 + 5) > 0.6 ? WD[1] : WD[2];
  });
  // 울거미: 문짝마다 바깥 테(왼쪽·위 모서리 빛, 오른쪽·아래 그늘)
  for (const [l, r] of [[-FX, -GAP], [GAP, FX]]) {
    p.shade(l, FT, r, SILL, (x, y) => {
      const dl = x - l, dr = r - x, dt = y - FT, db = SILL - y, dk = Math.abs(y - KICK);
      const onStile = dl < STILE || dr < STILE || dt < STILE || db < 2 || dk < 1.5;
      if (!onStile) return 0;
      const lit = dl < 1 || dt < 1 ? 3 : dr < 1 || db < 1 ? 0 : 2;
      return grain(x, y, WD, lit);
    });
  }
  // 가운데 맞닿는 틈 (문이 열리는 곳): 새까만 틈 + 그 틈으로 새는 가는 빛
  p.shade(-GAP, FT, GAP, SILL, (x, y) => (x === 0 && sample(F, 3, y * 0.4 + t * 2) > 0.7 ? PA[1] : WD[0]));
  // 손잡이 둘(히키테): 틈 양옆, 세로로 긴 타원 — 놋쇠 테 · 옻칠 속 · 윗 반짝
  for (const hx of [-GAP - STILE - 5, GAP + STILE + 5]) {
    p.shade(hx - 4, -8, hx + 4, 8, (x, y) => {
      const e = ((x - hx) / 3.2) ** 2 + (y / 6) ** 2;
      if (e > 1) return 0;
      if (e > 0.55) return y < -2 ? HD[3] : x < hx ? HD[2] : HD[1];
      return y < -3 && x < hx ? HD[1] : HD[0];
    });
  }
  // 문틀: 위 인방(아래로 그림자) · 아래 문턱(미닫이 홈 두 줄) · 양옆 기둥
  p.shade(-106, -49, 106, FT, (x, y) => (y > FT - 1 ? FR[0] : y < -48 ? FR[3] : grain(x, y, FR, 2)));
  p.shade(-106, FT, 106, FT + 1.5, (x, y) => (0.6 > bayer(x, y) ? FR[0] : 0)); // 인방 그림자
  p.shade(-106, SILL, 106, 49, (x, y) => (y < SILL + 1 ? FR[3] : Math.abs(y - (SILL + 3)) < 0.6 || Math.abs(y - (SILL + 5)) < 0.6 ? FR[0] : grain(x, y, FR, 2)));
  for (const sx of [-1, 1])
    p.shade(sx < 0 ? -106 : FX, FT, sx < 0 ? -FX : 106, SILL, (x, y) => {
      const inner = sx < 0 ? -FX - x : x - FX; // 문짝 쪽 모서리까지 거리
      return inner < 1 ? (sx < 0 ? FR[0] : FR[3]) : grain(y * 0.3, x, FR, sx < 0 ? 2 : 1);
    });

  // ── 4. 칼 궤적: 호를 따라 '촥' 그어지는 흰 칼빛(앞이 밝고 뒤로 꼬리) → 찢긴 종이 틈으로 남음
  CUTS.forEach((cut, i) => {
    if (t < cut[0]) return;
    const ag = t - cut[0], prog = ease.outCubic(Math.min(1, ag / SWEEP)), fade = 1 - seg(ag, SWEEP, SWEEP + 0.18);
    for (let u = 0; u <= prog; u += 0.01) {
      const a = arcAt(cut, u), b = arcAt(cut, Math.min(prog, u + 0.01));
      p.line(a.x, a.y, b.x, b.y, B[0]);
      p.px(a.x + a.ty * 1.2, a.y - a.tx * 1.2, PA[3]);
    }
    if (fade > 0) {
      const w = (i === 0 ? 3 : 2) * fade;
      for (let u = Math.max(0, prog - 0.5); u <= prog; u += 0.01) {
        const tail = (u - (prog - 0.5)) / 0.5, { x, y } = arcAt(cut, u);
        p.circle(x, y, Math.max(0.5, w * tail), tail > 0.7 ? WHITE : PA[3]);
      }
      const tip = arcAt(cut, prog);
      p.glow(tip.x, tip.y, 14, B[5], 0.5 * fade);
    }
  });

  // ── 5. 화면 앞으로 튄 피: 칼 궤적에 맞춰 더 크게 흩뿌려짐 (덮을 때 점점 커져 서로 이어짐)
  const cover = ease.inCubic(seg(t, COVER0, COVER1));
  CUTS.forEach((cut, i) => {
    if (t < cut[0] + SWEEP * 0.5) return;
    bloodAlong(p, F, cut, ease.outCubic(seg(t, cut[0] + SWEEP * 0.5, cut[0] + SWEEP + 0.15)), (i === 0 ? 2.4 : 1.6) * (1 + 1.4 * cover), FB, 100 + i);
  });

  // ── 6. 피가 화면을 다 가림: 붉은 막이 점묘로 차오름 → 끝에 짙은 피
  if (cover > 0) p.shade(-106, -49, 106, 49, (x, y) => (cover > bayer(x, y) * 0.9 + 0.05 ? (cover > 0.85 ? B[1] : B[2]) : 0));
}
