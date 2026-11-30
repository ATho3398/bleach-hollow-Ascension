// 사냥꾼 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '사냥꾼' 전용 연출 — 모델 없이 화면 한 장): 나무 숲 속, 길고 뾰족한 풀이 빠르게
// 가로로 '샤아아악' 흘러가다가 한 자리에서 멈춤(관성으로 조금 지나쳤다가 카메라가 되돌아와 자리 잡음) → 바람에 '스스슥' 눕는 풀 사이로 눈동자가 번쩍 →
// 검은 형체가 달려들어 화면 전체를 가림. 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "사냥꾼은, 나무 배경에 우거진 수풀 빠르게 횡스크롤로 샤아아악 보여주다가, 한 지점에서 멈추고(그 관성으로 조금 지나갓다가 다시
//   카메라가 위치잡는 연출 있어야됨) 수풀 사이의 눈동자 빛났다가 검은 형체가 달려들어 화면 전체를 가리게."
// 사용자 2026-11-30 피드백 "풀은 그 뾰족하고 바람불면 스스슥 하는 그 풀인데. 긴 잔디같은? 나무도 지금 저거 그냥 갈색 기둥이잖아 fx이용해서 만든거 맞아?"
// 나무 가지 = pixelfx weather/_lib.js tree(가지 치는 길), 잎 = pixelfx nature/_lib.js drawLeaf, 안개·껍질 무늬 = weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, hex, seg, ease, mix } from "../../core/index.js";
import { tree, field, sample, bayer } from "../weather/_lib.js";
import { drawLeaf } from "../nature/_lib.js";

// 단계 시각(초): 횡스크롤 0~1.1 · 멈춤(지나쳤다 되돌아옴) 1.1~2.0 · 눈 번쩍 2.15 · 달려듦 2.75~3.2 · 가린 채 ~3.6
const RUN = 1.1, EYES = 2.15, LUNGE0 = 2.75, LUNGE1 = 3.2, END = 3.6;
const V = 420, K = 5; // 스크롤 빠르기(px/초), 멈출 때 되돌아오는 빠르기(클수록 빨리 자리 잡음)
const STOP = V * RUN; // 멈추는 자리(세계 좌표)

export const meta = {
  name: "사냥꾼 진화",
  desc: "Hunter evolution (custom): tall pointed grass races past through a forest, overshoots and settles; eyes flare in the windswept grass, then a black shape lunges.",
  tags: ["custom", "evolve", "hunter", "forest", "grass", "scroll", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    sky: ["#081210", "#0d1a16", "#13241d", "#1a3026"], // 숲 안쪽 어둠(깊은 → 앞쪽)
    fog: "#2c4a3e", // 나무 사이 옅은 안개
    bark: ["#0c0907", "#1c140f", "#2e2118", "#45311f", "#5e4429"], // 나무껍질(그늘 → 빛)
    leaf: ["#0a1a10", "#143222", "#1f4a2e", "#2f6a3c"], // 잎 [테, 그늘, 몸, 빛]
    grass: ["#0b1a0f", "#173a1e", "#25572a", "#3d7a37", "#6fa84a"], // 풀(뿌리 → 끝)
    eye: ["#fff6c8", "#ffd23a", "#ff7a1a"], // 눈동자 빛
    seed: 8,
  },
};

/** 카메라 x(세계 좌표): 일정하게 달리다가, 멈출 자리를 관성으로 지나쳤다 되돌아와 자리 잡음 (x = STOP + V·s·e^(−K·s)) */
export function cameraX(t) {
  if (t < RUN) return V * t;
  const s = t - RUN;
  return STOP + V * s * Math.exp(-K * s);
}
/** 카메라 빠르기 0..1 (풀이 뒤로 눕는 정도·바람 줄) */
const speedOf = (t) => (t < RUN ? 1 : Math.max(0, Math.exp(-K * (t - RUN)) * (1 - K * (t - RUN))));

/** 층 하나: 세계 좌표를 시차(par)로 흘려 화면에 — 칸(cell)마다 같은 난수로 같은 모양 */
function layer(cam, par, cell, seed, fn) {
  const cx = cam * par, i0 = Math.floor((cx - 140) / cell), i1 = Math.floor((cx + 140) / cell);
  for (let i = i0; i <= i1; i++) fn(rng(seed, i + 1000), i * cell - cx, i);
}

/** 나무 한 그루: 껍질 무늬(세로 결, 노이즈로 끊김) · 빛 받는 쪽/그늘 쪽 · 뿌리가 벌어진 밑동 · 가지(tree) · 위쪽 잎 뭉치(drawLeaf). near = 가까운 나무 */
function trunk(p, x, w, r, BK, LF, F, i, near) {
  const top = -52, base = 40;
  for (let y = top; y <= base; y++) {
    const flare = y > base - 10 ? ((y - (base - 10)) / 10) ** 2 * w * 0.6 : 0; // 밑동이 벌어짐
    const x0 = Math.round(x - flare), x1 = Math.round(x + w + flare);
    for (let px = x0; px < x1; px++) {
      const u = (px - x0) / Math.max(1, x1 - x0);
      const grain = sample(F, i * 13 + (px - x0) * 3.1, (y - top) * 0.35); // 세로로 긴 껍질 결
      let k = u < 0.25 ? 3 : u > 0.72 ? 1 : 2; // 왼쪽 빛, 오른쪽 그늘
      if (grain > 0.56) k -= 1; // 깊은 골
      if (grain < 0.4 && u < 0.5) k += 1; // 볼록한 결에 빛
      if (!near) k = Math.max(0, k - 1);
      p.px(px, y, BK[Math.max(0, Math.min(4, k))]);
    }
  }
  // 가지: 줄기 옆에서 위·바깥으로 갈라지는 길 (pixelfx tree)
  const nb = near ? 2 : 1;
  for (let b = 0; b < nb; b++) {
    const side = r.next() < 0.5 ? -1 : 1, by = r.range(-30, -8), len = r.range(16, 30) * (near ? 1 : 0.7);
    const sx = side < 0 ? x : x + w;
    for (const seg2 of tree(r, sx, by, sx + side * len, by - len * 0.7, 0.25, 0.5)) {
      const c = BK[near ? (seg2.w > 0.7 ? 2 : 1) : 1];
      for (let k = 1; k < seg2.pts.length; k++) {
        const [ax, ay] = seg2.pts[k - 1], [bx, by2] = seg2.pts[k];
        p.line(ax, ay, bx, by2, c);
        if (seg2.w > 0.7 && near) p.line(ax, ay + 1, bx, by2 + 1, BK[1]);
      }
      // 가지 끝에 잎 몇 장
      const [ex, ey] = seg2.pts[seg2.pts.length - 1];
      for (let q = 0; q < (near ? 3 : 2); q++) drawLeaf(p, ex + r.range(-3, 3), ey + r.range(-3, 2), r.range(5, 8), 2.2, r.range(0, 6.28), r.range(-0.6, 0.6), LF);
    }
  }
  // 위쪽 잎 뭉치 (화면 위로 이어지는 수관)
  const nl = near ? 10 : 6;
  for (let q = 0; q < nl; q++) drawLeaf(p, x + w / 2 + r.range(-w * 1.6, w * 1.6), top + 2 + r.range(0, 10), r.range(6, 9), 2.6, r.range(0.3, 2.8), r.range(-0.5, 0.5), LF);
}

/**
 * 풀잎 한 장: 길고 뾰족(밑이 넓고 끝으로 가늘어짐), 끝이 lean 만큼 휜다(바람·스크롤). 왼쪽 면 밝게·오른쪽 어둡게, 끝은 가장 밝게.
 * G = [뿌리, 그늘, 몸, 빛, 끝]
 */
function blade(p, x, y, h, w, lean, G) {
  for (let r = 0; r <= h; r++) {
    const u = r / h, cx = x + lean * u * u, half = w * Math.pow(1 - u, 0.8);
    const yy = Math.round(y - r);
    if (half < 0.35) {
      p.px(cx, yy, G[4]);
      continue;
    }
    for (let px = Math.round(cx - half); px <= Math.round(cx + half); px++) {
      const side = px < cx ? 3 : 2;
      p.px(px, yy, u < 0.15 ? G[1] : u > 0.8 ? G[4] : px === Math.round(cx + half) ? G[1] : G[side]);
    }
  }
}

/** 풀 한 줄: 세계 좌표로 촘촘히 — 바람 물결이 왼쪽에서 오른쪽으로 지나가며 '스스슥' 눕고, 카메라가 달리면 뒤로 젖혀짐 */
function grassRow(p, t, cam, par, seed, y0, hmin, hmax, gap, G, speed) {
  const cx = cam * par, i0 = Math.floor((cx - 120) / gap), i1 = Math.floor((cx + 120) / gap);
  for (let i = i0; i <= i1; i++) {
    const r = rng(seed, i + 500), wx = i * gap + r.range(-gap * 0.4, gap * 0.4), x = wx - cx;
    const h = r.range(hmin, hmax), w = r.range(1.2, 2.2), own = r.range(-3, 3), ph = r.next();
    const wind = 4.5 * Math.sin(t * 5.5 - wx * 0.05 + ph * 0.6) + 2.5 * Math.sin(t * 13 - wx * 0.12); // 지나가는 바람 물결 + 잔떨림
    const drag = -14 * speed * par; // 달릴 때 뒤로 젖혀짐
    blade(p, x, y0 + r.range(0, 3), h, w, own + wind + drag, G);
  }
}

export function draw(p, t, o) {
  if (t >= END) return;
  const SK = fit(o.sky, 4), BK = fit(o.bark, 5), LF = fit(o.leaf, 4), G = fit(o.grass, 5), EY = fit(o.eye, 3), FOG = hex(o.fog), BLACK = hex("#030405");
  const F = field(o.seed, 128, 64), cam = cameraX(t), speed = speedOf(t);

  // ── 1. 숲 안쪽 어둠: 노이즈 안개를 깔고 점묘(bayer)로 섞어 띠 없이
  p.shade(-106, -49, 106, 49, (x, y) => {
    const v = (y + 49) / 98, n = sample(F, (x + cam * 0.12) * 0.25 + 40, y * 0.25 + 10);
    const k = Math.min(3, Math.max(0, v * 2.6 + (n - 0.5) * 1.6));
    const i = Math.floor(k);
    return SK[Math.min(3, i + (k - i > bayer(x, y) ? 1 : 0))];
  });

  // ── 2. 먼 나무(느리게, 어둡게) → 안개 → 가까운 나무(빠르게, 껍질·가지·잎)
  layer(cam, 0.3, 30, o.seed + 1, (r, x, i) => trunk(p, x, r.range(5, 8), r, BK, [LF[0], LF[0], LF[1], LF[1]], F, i, false));
  p.shade(-106, -49, 106, 49, (x, y) => {
    const n = sample(F, (x + cam * 0.4) * 0.18 + 90, y * 0.3 + 30), a = (n - 0.42) * 2.2 * (0.6 + 0.4 * Math.sin(t * 0.8));
    return a > bayer(x, y) ? FOG : 0; // 옅은 안개 점묘
  });
  layer(cam, 0.65, 58, o.seed + 2, (r, x, i) => trunk(p, x, r.range(10, 15), r, BK, LF, F, i + 50, true));

  // ── 3. 땅 + 뒤쪽 풀 줄
  p.rect(-106, 38, 212, 12, SK[0]);
  grassRow(p, t, cam, 0.85, o.seed + 3, 42, 10, 18, 2.2, [G[0], G[0], G[1], G[2], G[3]], speed);

  // ── 4. 풀 사이 눈동자: 멈춘 자리 가운데 (세계 x = STOP) — 번쩍 켜지고, 달려들 때 커짐. 앞 풀이 살짝 가림
  const ex = STOP - cam, ey = 24;
  const eyeOn = seg(t, EYES, EYES + 0.06);
  const lunge = ease.inCubic(seg(t, LUNGE0, LUNGE1));
  const eyes = (glow) => {
    const sc = 1 + 5 * lunge;
    for (const s of [-1, 1]) {
      const x = ex + s * 6 * sc, y = ey - 2 * lunge * 10;
      if (glow) p.glow(x, y, 6 + 4 * eyeOn, EY[2], 0.5 * eyeOn * (1 - lunge)); // 빛 번짐은 달려들수록 꺼짐(검게 가린 뒤 남지 않게)
      p.ellipse(x, y, 2.6 * sc, 1.2 * sc, EY[1]);
      p.ellipse(x, y, 1.3 * sc, 0.7 * sc, EY[0]);
    }
  };
  if (eyeOn > 0) eyes(true);

  // ── 5. 가운데 풀 줄(눈을 숨기는 키 큰 풀) → 앞 풀(가장 빠름, 가장 길다) + 달릴 때 바람 줄
  grassRow(p, t, cam, 1, o.seed + 4, 50, 22, 34, 2.6, G, speed);
  grassRow(p, t, cam, 1.6, o.seed + 5, 54, 26, 44, 5, [G[0], G[1], G[2], G[3], mix(G[4], hex("#ffffff"), 0.1)], speed);
  if (speed > 0.15) {
    const rr = rng(o.seed, Math.floor(t * 30));
    for (let k = 0; k < 10; k++) {
      const y = rr.range(-45, 45), x = rr.range(-106, 106), L = 20 + 40 * speed;
      p.line(x, y, x + L, y, G[3], 0.3 * speed);
    }
  }

  // ── 6. 검은 형체가 달려듦: 눈 자리에서 머리·어깨 실루엣이 확 커지며 화면 전체를 가림 (눈은 그 위에 계속 빛남)
  if (lunge > 0) {
    const s = 6 + 160 * lunge, cx = ex, cy = ey + 10 * lunge;
    p.shade(-106, -49, 106, 49, (x, y) => {
      const dx = (x - cx) / s, dy = (y - cy) / s;
      const head = dx * dx / 1.1 + dy * dy / 0.75 < 1; // 머리
      const ear = (dy < -0.4 && dy > -1.25 && Math.abs(Math.abs(dx) - 0.55) < (dy + 1.25) * 0.35); // 뾰족 귀 둘
      const body = dy > 0.2 && dy < 2.2 && Math.abs(dx) < 1.0 + 0.6 * dy; // 어깨·몸 (형체와 함께 커짐)
      return head || ear || body ? BLACK : 0;
    });
    if (lunge < 0.92) eyes(false); // 실루엣 위로 다시 눈 — 다 가리기 직전에 꺼짐
  }
  if (t >= LUNGE1) p.rect(-106, -49, 212, 98, BLACK); // 다 가림
}
