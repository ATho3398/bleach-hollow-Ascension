// 혈 진화 (블리치 할로우 어센션 커스텀, 4단계 혈 진화체 전용 연출 — 모델 없이 화면 한 장): 한지를 바른 나무 살 일본식 문(쇼지) 뒤에 칼을 든 그림자 →
// 그림자가 베는 빛이 종이 너머로 보이고 문에 피가 '촥' 튀며 시작 → 문 곳곳이 점점 빠르게 '촤촤자자작' 베이며 피가 화면 앞으로 튀다 → 피가 화면을 다 가리며 끝.
// 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "혈은, 그 일본식 문 있지. 한지같은 종이로 막혀있고 나무 살 달린. 그 문에 뒤에 그림자고 칼로 베는 이펙트가 보이고 문에 피가 촥 튀면서 시작,
//   그 후 문 곳곳이 점점 빠르게 촤촤자자작 베이면서 피가 화면에 튀다가 완전히 가리면서 끝."
// 한지 결·점묘 = pixelfx weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, hex, seg, ease, WHITE, TAU } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 단계 시각(초): 그림자가 칼을 듦 0~0.75 · 첫 베기·피 촥 0.8 · 연달아 베기 1.25~3.0(점점 빠르게) · 피가 화면을 덮음 2.9~3.4
const RAISE = 0.75, FIRST = 0.8, CUT0 = 1.25, COVER0 = 2.9, COVER1 = 3.4, END = 3.6;
/** 연달아 베기 시각: 0.32초 간격에서 매번 0.8배로 빨라짐 */
const CUTS = (() => {
  const out = [];
  for (let t = CUT0, gap = 0.32; t < 3.05; t += gap, gap = Math.max(0.035, gap * 0.8)) out.push(t);
  return out;
})();

export const meta = {
  name: "혈 진화",
  desc: "Blood evolution (custom): behind a paper shoji door a shadow swings a sword and blood splashes the paper; cuts rip across faster and faster, spraying blood until it covers the screen.",
  tags: ["custom", "evolve", "blood", "slash", "shoji", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    paper: ["#b9a888", "#d6c6a4", "#e8dbbd", "#f4ead2"], // 한지(그늘 → 뒤에서 비친 밝은 곳)
    wood: ["#1c120b", "#3a2516", "#5a3a22", "#7a5534"], // 나무 살(그늘 → 빛)
    shadow: "#6e5c48", // 종이에 비친 그림자
    blood: ["#1e0204", "#4a070c", "#7c0e14", "#a8161c", "#d02a26", "#ff5a48"], // 피(마른 어둠 → 막 튄 붉음)
    seed: 7,
  },
};

/** 문 살: 세로 살 x 좌표들, 가로 살 y 좌표들 (원점 기준) */
const VX = [-106, -78, -52, -26, 0, 26, 52, 78, 105], HY = [-49, -28, -7, 14, 35, 48];

/**
 * 피 흩뿌림 (사용자 2026-11-30 "어느 피가 저렇게 동그랗게 튀냐... 사진처럼 칼날 방향으로 흩뿌려지듯 튀어야지" + 참고 그림):
 * (x, y) 에서 칼날 방향 dir 로 — 굵은 본줄기(시작이 굵고 끝으로 가늘어지며 가장자리가 들쭉날쭉) + 그 방향으로 원뿔처럼 퍼지며 흩날린 방울들
 * (멀수록 작고 옆으로 더 퍼짐, 방울은 날아간 방향으로 길쭉). L = 길이, k = 펼쳐진 정도 0..1, B = 피 색, seed = 모양.
 */
function spray(p, F, x, y, dir, L, k, B, seed) {
  if (k <= 0) return;
  const ux = Math.cos(dir), uy = Math.sin(dir), nx = -uy, ny = ux, r = rng(seed, 77), W = L * 0.065;
  const reach = L * k;
  // 본줄기: 방향을 따라 굵기가 줄고 노이즈로 가장자리가 찢김
  for (let s = 0; s < reach * 0.75; s += 0.6) {
    const u = s / (L * 0.75), half = W * Math.pow(1 - u, 1.4) * (0.45 + 1.1 * sample(F, s * 0.9 + seed * 9, seed * 5)); // 빠르게 가늘어지고 마디마다 굵기가 출렁
    const wob = (sample(F, s * 0.15 + seed * 3, 40) - 0.5) * W * 0.8;
    for (let q = -half; q <= half; q += 0.6) {
      const px = x + ux * s + nx * (q + wob), py = y + uy * s + ny * (q + wob);
      p.px(px, py, Math.abs(q) > half - 0.8 ? B[2] : sample(F, px * 0.7, py * 0.7 + seed) > 0.58 ? B[2] : B[3]);
    }
  }
  // 흩날린 방울: 앞으로 갈수록 작고 옆으로 퍼짐, 날아간 방향으로 길쭉
  for (let i = 0; i < 70; i++) {
    const d = r.range(0.1, 1.25), side = (r.next() + r.next() - 1) * (0.15 + 0.55 * d), size = Math.max(0.5, W * r.range(0.08, 0.4) * (1.25 - d * 0.8)); // 난수 먼저
    const s = d * L;
    if (s > reach * 1.1) continue;
    const px = x + ux * s + nx * side * L * 0.5, py = y + uy * s + ny * side * L * 0.5;
    const len = size * (1 + d * 1.6);
    for (let q = -len; q <= len; q += 0.6) p.circle(px + ux * q, py + uy * q, Math.max(0.5, size * (1 - Math.abs(q) / (len + 0.01)) ), i % 5 ? B[3] : B[4]);
  }
}

export function draw(p, t, o) {
  if (t >= END) return;
  const PA = fit(o.paper, 4), WD = fit(o.wood, 4), SH = hex(o.shadow), B = fit(o.blood, 6), F = field(o.seed, 128, 64);

  // ── 1. 한지: 뒤에서 비친 빛(가운데 밝게) + 종이 결 — 점묘로 색 사이를 섞음. 그림자가 비침
  const raise = ease.inOutSine(seg(t, 0, RAISE)), swing = ease.outCubic(seg(t, FIRST - 0.05, FIRST + 0.12));
  const shadowArm = -1.9 + 1.1 * raise + 2.4 * swing; // 칼 든 팔 각도(위로 들었다 비스듬히 내리벰)
  p.shade(-106, -49, 106, 49, (x, y) => {
    const fib = sample(F, x * 0.35 + 7, y * 1.4 + 3); // 가로로 긴 섬유 결
    let k = 2.2 - Math.hypot(x / 90, y / 60) * 1.2 + (fib - 0.5) * 1.4;
    // 그림자: 오른쪽 뒤에 선 사람(머리·어깨·몸) + 칼 든 팔
    const sx = x - 30, sy = y;
    const head = Math.hypot(sx, sy + 26) < 7, body = sy > -20 && sy < 50 && Math.abs(sx) < 11 + (sy + 20) * 0.18;
    const ca = Math.cos(shadowArm), sa = Math.sin(shadowArm), ax = sx + 6, ay = sy + 14, along = ax * ca + ay * sa, across = -ax * sa + ay * ca;
    const arm = along > 0 && along < 20 && Math.abs(across) < 2.5, sword = along >= 20 && along < 62 && Math.abs(across) < 1.1;
    if (head || body || arm || sword) return SH;
    const i = Math.max(0, Math.min(3, Math.floor(k + (k % 1 > bayer(x, y) ? 1 : 0))));
    return PA[i];
  });

  // ── 2. 첫 베기: 그림자의 칼이 지나간 자리로 종이 너머 흰 베기 빛 + 피가 종이에 '촥'
  const slashK = seg(t, FIRST - 0.02, FIRST + 0.04) * (1 - seg(t, FIRST + 0.04, FIRST + 0.3));
  if (slashK > 0) {
    for (let k = 0; k < 40; k++) {
      const u = k / 40, a = -1.9 + 1.1 + 2.4 * u * 0.9, r = 52 + 6 * Math.sin(u * Math.PI);
      const x = 30 + Math.cos(a) * r * 0.9 - 6, y = Math.sin(a) * r * 0.7 - 14;
      p.circle(x, y, 1.6 * slashK, WHITE);
      p.glow(x, y, 6, PA[3], 0.4 * slashK);
    }
  }
  const firstSplat = ease.outCubic(seg(t, FIRST, FIRST + 0.16));
  spray(p, F, 22, -22, 2.45, 70, firstSplat, B, 1); // 칼이 지나간 방향(오른쪽 위 → 왼쪽 아래)으로 '촥'
  spray(p, F, 14, -10, 2.2, 40, firstSplat, B, 2);
  // 흘러내림: 큰 얼룩 아래로 피 줄기
  if (t > FIRST + 0.2) {
    const dl = Math.min(1, (t - FIRST - 0.2) / 2.2);
    for (const [x, y0, len] of [[4, 4, 26], [12, 2, 18], [-16, 12, 14], [-10, 12, 22]]) p.line(x, y0, x, y0 + len * dl, B[2]);
  }

  // ── 3. 나무 살 (종이 위, 피보다 앞 — 피는 종이에 스민 것)
  for (const x of VX) {
    p.rect(x - 1.5, -49, 3, 98, WD[1]);
    p.rect(x - 1.5, -49, 1, 98, WD[3]);
  }
  for (const y of HY) {
    p.rect(-106, y - 1.5, 212, 3, WD[1]);
    p.rect(-106, y - 1.5, 212, 1, WD[2]);
  }

  // ── 4. 연달아 베기: 문 곳곳이 비스듬히 갈라짐(흰 번쩍 → 찢긴 틈) + 틈에서 피가 화면 앞으로 튀어 얼룩으로 남음 — 점점 빠르게
  const fg = []; // 화면 앞 피 흩뿌림 [x, y, 방향, 길이, 시드, 생긴 때]
  CUTS.forEach((tc, i) => {
    if (t < tc) return;
    const r = rng(o.seed, 300 + i), cx = r.range(-90, 90), cy = r.range(-40, 40), a = r.range(-0.9, 0.9) + (i % 2 ? Math.PI / 2 * 0.7 : 0), len = r.range(50, 120);
    const ux = Math.cos(a), uy = Math.sin(a), ag = t - tc, grow = Math.min(1, ag / 0.05);
    const x0 = cx - ux * len / 2, y0 = cy - uy * len / 2, x1 = x0 + ux * len * grow, y1 = y0 + uy * len * grow;
    // 찢긴 틈: 검붉은 틈 + 밝은 찢긴 종이 가장자리
    p.line(x0 - uy, y0 + ux, x1 - uy, y1 + ux, PA[3]);
    p.line(x0, y0, x1, y1, B[1]);
    p.line(x0 + uy, y0 - ux, x1 + uy, y1 - ux, B[0]);
    const fl = 1 - seg(ag, 0, 0.1);
    if (fl > 0) {
      p.line(x0, y0 - 1, x1, y1 - 1, WHITE);
      p.glow((x0 + x1) / 2, (y0 + y1) / 2, 18, B[5], 0.5 * fl);
    }
    // 틈에서 튄 피 → 칼날 방향(베기 방향)으로 화면 앞에 흩뿌려짐
    const mx = (x0 + x1) / 2 + r.range(-15, 15), my = (y0 + y1) / 2 + r.range(-10, 10), sl = r.range(40, 75), sd = 20 + i * 3;
    if (ag > 0.03) fg.push([mx - ux * sl * 0.4, my - uy * sl * 0.4, a, sl, sd, tc + 0.03]);
  });
  // 화면 앞 흩뿌림: 닿는 순간 칼날 방향으로 쫙 펼쳐지고, 덮을 때 점점 길고 굵어져 서로 이어짐
  const cover = ease.inCubic(seg(t, COVER0, COVER1));
  for (const [x, y, a, L, sd, t0] of fg) spray(p, F, x, y, a, L * (1 + 1.5 * cover), ease.outCubic(seg(t, t0, t0 + 0.08)), [B[1], B[2], B[3], B[4], B[5], B[5]], sd);

  // ── 5. 피가 화면을 다 가림: 붉은 막이 점묘로 차오름 → 끝에 짙은 피
  if (cover > 0) p.shade(-106, -49, 106, 49, (x, y) => (cover > bayer(x, y) * 0.9 + 0.05 ? (cover > 0.85 ? B[1] : B[2]) : 0));
}
