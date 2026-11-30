// 사냥꾼 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '사냥꾼' 전용 연출 — 모델 없이 화면 한 장): 나무 숲 속, 길고 뾰족한 풀이 빠르게
// 가로로 '샤아아악' 흘러가다가 한 자리에서 멈춤(관성으로 조금 지나쳤다가 카메라가 되돌아와 자리 잡음) → 바람에 '스스슥' 눕는 풀 사이로 눈동자가 번쩍 →
// 검은 형체가 달려들어 화면 전체를 가림. 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "사냥꾼은, 나무 배경에 우거진 수풀 빠르게 횡스크롤로 샤아아악 보여주다가, 한 지점에서 멈추고(그 관성으로 조금 지나갓다가 다시
//   카메라가 위치잡는 연출 있어야됨) 수풀 사이의 눈동자 빛났다가 검은 형체가 달려들어 화면 전체를 가리게."
// 사용자 2026-11-30 "사냥꾼도 잘 바꿨는데, 저거 좀 더 괴수처럼 안되나??" → "괴물은 저런 느낌보단, 동물형 괴수 느낌이면 좋겠어. rwby의 늑대 느낌이라던가. 검은 실루엣은 좋아 지금. 그리고 지금 눈이 반짝이 더 확실히 보여야할 듯? 그리고 더 갑자기 덮쳐야하고"
// 사용자 2026-11-30 피드백 "풀은 그 뾰족하고 바람불면 스스슥 하는 그 풀인데. 긴 잔디같은? 나무도 지금 저거 그냥 갈색 기둥이잖아 fx이용해서 만든거 맞아?"
// 나무 가지 = pixelfx weather/_lib.js tree(가지 치는 길), 잎 = pixelfx nature/_lib.js drawLeaf, 안개·껍질 무늬 = weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, hex, seg, ease, mix } from "../../core/index.js";
import { tree, field, sample, bayer } from "../weather/_lib.js";
import { drawLeaf } from "../nature/_lib.js";

// 단계 시각(초): 횡스크롤 0~1.1 · 멈춤(지나쳤다 되돌아옴) 1.1~2.0 · 눈 번쩍 2.15 · 달려듦 2.75~3.2 · 가린 채 ~3.6
// 덮침은 0.2초에 확 (사용자 2026-11-30 "더 갑자기 덮쳐야하고")
const RUN = 1.1, EYES = 2.15, LUNGE0 = 2.95, LUNGE1 = 3.15, END = 3.6;
const V = 420, K = 5; // 스크롤 빠르기(px/초), 멈출 때 되돌아오는 빠르기(클수록 빨리 자리 잡음)
const STOP = V * RUN; // 멈추는 자리(세계 좌표)

export const meta = {
  name: "사냥꾼 진화",
  desc: "Hunter evolution (custom): tall grass races past through a forest, overshoots and settles; red eyes flare in the grass, then a black wolf-beast pounces, jaws open.",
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
    eye: ["#ffffff", "#ffd0b0", "#ff3a2a", "#a3100c"], // 눈 빛(흰 심 → 붉은 눈 → 짙은 테) — 늑대 괴수의 붉은 눈
    seed: 8,
  },
};

/** 카메라 x(세계 좌표): 일정하게 달리다가, 멈출 자리를 관성으로 지나쳤다 되돌아와 자리 잡음 (x = STOP + V·s·e^(−K·s)) */
export function cameraX(t) {
  if (t < RUN) return V * t;
  const s = t - RUN;
  return STOP + V * s * Math.exp(-K * s);
}
/** 바람 물결의 위상: 달릴 땐 빠르게(5.5/초), 멈춘 뒤엔 점점 느려져 0.4배로 — 빠르기를 적분한 꼴이라 끊김 없이 */
function windPhase(t) {
  if (t < RUN) return 5.5 * t;
  const s = t - RUN;
  return 5.5 * RUN + 5.5 * (0.6 * s + (0.4 * (1 - Math.exp(-2.2 * s))) / 2.2);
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
    // 지나가는 바람 물결 + 잔떨림 — 카메라가 멈추면 살짝 흔들리다 거의 멈춘 듯 느리게 (사용자 2026-11-30 "카메라 정지했을 때 수풀이 너무 흔들려. 살짝만 흔들리다가 거의 정지면 좋겠어(완전은 아니고 자연스럽게 천천히 움직이게)")
    // 멈춘 뒤에도 살랑살랑 (사용자 2026-11-30 "멈췄을 때 풀 너무 안움직인다. 조금씩은 살랑살랑 움직여야지") — 0.2 → 0.5배, 물결 빠르기 0.6배
    const calm = seg(t, RUN, RUN + 1.1), amp = 4.5 * (1 - 0.5 * ease.outCubic(calm));
    const wind = amp * Math.sin(windPhase(t) - wx * 0.05 + ph * 0.6) + 2.5 * speed * Math.sin(t * 13 - wx * 0.12);
    const drag = -14 * speed * par; // 달릴 때 뒤로 젖혀짐
    blade(p, x, y0 + r.range(0, 3), h, w, own + wind + drag, G);
  }
}

export function draw(p, t, o) {
  if (t >= END) return;
  const SK = fit(o.sky, 4), BK = fit(o.bark, 5), LF = fit(o.leaf, 4), G = fit(o.grass, 5), EY = fit(o.eye, 4), FOG = hex(o.fog), BLACK = hex("#030405");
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

  // ── 4. 풀 사이 붉은 두 눈: 멈춘 자리 가운데 (세계 x = STOP). 켜지는 순간 크게 번쩍(십자 빛) — 눈은 늑대 머리 좌표에 붙어 있어 덮칠 때도 같은 자리
  //    (사용자 2026-11-30 "rwby의 늑대 느낌" + 참고 그림: 길고 뾰족한 귀·좁은 머리·작은 붉은 눈·붉게 젖은 주둥이·목 갈기·넓은 어깨·긴 팔과 발톱)
  const eyeOn = seg(t, EYES, EYES + 0.05), flash = seg(t, EYES, EYES + 0.05) * (1 - seg(t, EYES + 0.05, EYES + 0.45));
  const lunge = ease.inQuad(seg(t, LUNGE0, LUNGE1));
  const hs = 50 + 380 * lunge, hx = STOP - cam, hy = 24 - 0.42 * hs * lunge; // 머리 가운데·크기(몸 전체 비율의 기준) — 덮치며 머리가 위로, 몸이 화면을 채움
  const EYE = [[-0.075, -0.04], [0.075, -0.04]];
  const eyes = (glow) => {
    for (const [dx, dy] of EYE) {
      const x = hx + dx * hs, y = hy + dy * hs, w = 0.03 * hs + 0.9, h = Math.max(0.6, 0.011 * hs);
      if (glow) p.glow(x, y, 7 + 10 * flash, EY[2], (0.55 + 0.6 * flash) * eyeOn * (1 - lunge)); // 빛 번짐은 덮칠수록 꺼짐
      const tilt = dx < 0 ? -0.45 : 0.45; // 바깥 끝이 올라간 눈
      for (let q = -w; q <= w; q += 0.5) {
        const u = q / w, yy = y + q * tilt * 0.5, hh = h * (1 - u * u) + 0.4;
        p.line(x + q, yy - hh, x + q, yy + hh, Math.abs(u) < 0.3 ? EY[0] : Math.abs(u) < 0.6 ? EY[1] : EY[2]);
      }
      if (glow && flash > 0) {
        const L = 4 + 16 * flash;
        p.line(x - L, y, x + L, y, EY[0]);
        p.line(x, y - L * 0.6, x, y + L * 0.6, EY[0]);
        p.line(x - L * 0.35, y - L * 0.35, x + L * 0.35, y + L * 0.35, EY[1]);
        p.line(x - L * 0.35, y + L * 0.35, x + L * 0.35, y - L * 0.35, EY[1]);
      }
    }
  };

  // ── 5. 가운데 풀 줄(눈을 숨기는 키 큰 풀) → 앞 풀(가장 빠름, 가장 길다) + 달릴 때 바람 줄
  grassRow(p, t, cam, 1, o.seed + 4, 50, 22, 34, 2.6, G, speed);
  if (eyeOn > 0) eyes(true); // 가운데 풀 앞·앞 풀 뒤 — 듬성한 앞 풀 사이로 보이게
  grassRow(p, t, cam, 1.6, o.seed + 5, 54, 26, 44, 5, [G[0], G[1], G[2], G[3], mix(G[4], hex("#ffffff"), 0.1)], speed);
  if (speed > 0.15) {
    const rr = rng(o.seed, Math.floor(t * 30));
    for (let k = 0; k < 10; k++) {
      const y = rr.range(-45, 45), x = rr.range(-106, 106), L = 20 + 40 * speed;
      p.line(x, y, x + L, y, G[3], 0.3 * speed);
    }
  }

  // ── 6. 늑대 괴수가 확 덮침(0.2초): 참고 그림 같은 검은 실루엣 — 좁은 머리·길고 뾰족한 귀 둘·목의 텁수룩한 갈기·떡 벌어진 어깨·
  //    길게 늘어진 팔과 갈고리 발톱. 주둥이는 붉게 젖어 핏물이 흘러내림. 화면 전체를 가림
  if (lunge > 0) {
    const RED = hex("#d01818"), RED2 = hex("#7a0a0a");
    p.shade(-106, -49, 106, 49, (x, y) => {
      const dx = (x - hx) / hs, dy = (y - hy) / hs, ax = Math.abs(dx);
      // 머리: 좁고 위아래로 긴 타원, 아래로 주둥이
      const head = (dx * dx) / 0.024 + ((dy - 0.02) * (dy - 0.02)) / 0.045 < 1;
      // 귀: 머리 위 양쪽에서 길고 뾰족하게 (살짝 바깥으로)
      const eu = (-dy - 0.08) / 0.42, ear = eu > 0 && eu < 1 && Math.abs(ax - (0.1 + 0.05 * eu)) < 0.065 * (1 - eu);
      // 목 갈기: 턱 아래 양옆으로 삐죽삐죽 (참고 그림의 털)
      const fur = dy > 0.06 && dy < 0.42 && ax < 0.16 + 0.12 * ((dy - 0.06) / 0.36) + 0.07 * Math.max(0, Math.sin(dy * 70 + ax * 20));
      // 어깨·몸: 목에서 넓은 어깨(둥근 근육)로, 아래는 몸통
      const sh = dy > 0.3 && ((ax - 0.48) ** 2) / 0.07 + ((dy - 0.48) ** 2) / 0.025 < 1; // 어깨 근육 둘
      const torso = dy > 0.32 && dy < 2.4 && ax < 0.42 + 0.12 * Math.min(1, (dy - 0.32) / 0.3);
      // 팔: 어깨 바깥에서 아래로 길게(조금 벌어짐), 끝에 길쭉한 손가락·발톱 넷
      const armC = 0.62 + 0.18 * Math.max(0, dy - 0.45), arm = dy > 0.4 && dy < 1.55 && Math.abs(ax - armC) < 0.13 - 0.03 * (dy - 0.4);
      const fy = dy - 1.55, fingers = fy >= 0 && fy < 0.32 && [-0.09, -0.03, 0.03, 0.09].some((o) => Math.abs(ax - (0.82 + o * (1 + fy * 2))) < 0.022 * (1 - fy / 0.32) + 0.004);
      // 붉게 젖은 주둥이 + 흘러내리는 핏물
      // 크게 벌어진 붉은 아가리 (사용자 2026-11-30 "늑대 입만 더 키우자. 확 키워도 돼"): 주둥이 아래 넓게, 위아래 송곳니, 핏물 줄기 길게
      const muz = ((dx * dx) / 0.016 + ((dy - 0.14) ** 2) / 0.0075) < 1;
      const fangT = dy < 0.1 && [-0.075, -0.035, 0.035, 0.075].some((o) => Math.abs(dx - o) < 0.014 * (0.1 - dy + 0.06) / 0.06 && dy > 0.065);
      const fangB = dy > 0.17 && [-0.055, 0.055].some((o) => Math.abs(dx - o) < 0.013 * (dy - 0.17 + 0.01) / 0.05 && dy < 0.22);
      if (fangT || fangB) return hex("#e8dfc8");
      const DRIPS = [[-0.09, 0.14, 0.01], [-0.045, 0.24, 0.009], [0.0, 0.1, 0.008], [0.05, 0.2, 0.01], [0.095, 0.12, 0.008]]; // [x, 길이, 굵기]
      const drip = DRIPS.some(([ox, len, w]) => Math.abs(dx - ox) < w * (1 - (dy - 0.18) / (len + 0.03)) + 0.003 && dy > 0.16 && dy < 0.18 + len * (0.4 + 0.6 * lunge));
      if (muz || drip) return muz && Math.abs(dy - 0.14) < 0.035 && Math.abs(dx) < 0.07 ? RED2 : RED; // 아가리 속은 더 짙게
      return head || ear || fur || sh || torso || arm || fingers ? BLACK : 0;
    });
    if (lunge < 0.9) eyes(false); // 실루엣 위로 다시 눈 — 다 가리기 직전에 꺼짐
  }
  if (t >= LUNGE1) p.rect(-106, -49, 212, 98, BLACK); // 다 가림
}
