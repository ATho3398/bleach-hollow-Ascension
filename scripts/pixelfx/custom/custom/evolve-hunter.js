// 사냥꾼 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '사냥꾼' 전용 연출 — 모델 없이 화면 한 장): 나무 숲 배경에 우거진 수풀이 빠르게
// 가로로 '샤아아악' 흘러가다가 한 자리에서 멈춤(관성으로 조금 지나쳤다가 카메라가 되돌아와 자리 잡음) → 수풀 사이 눈동자가 번쩍 →
// 검은 형체가 달려들어 화면 전체를 가림. 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "사냥꾼은, 나무 배경에 우거진 수풀 빠르게 횡스크롤로 샤아아악 보여주다가, 한 지점에서 멈추고(그 관성으로 조금 지나갓다가 다시
//   카메라가 위치잡는 연출 있어야됨) 수풀 사이의 눈동자 빛났다가 검은 형체가 달려들어 화면 전체를 가리게."
import { fit, rng, hex, seg, ease } from "../../core/index.js";

// 단계 시각(초): 횡스크롤 0~1.1 · 멈춤(지나쳤다 되돌아옴) 1.1~2.0 · 눈 번쩍 2.15 · 달려듦 2.75~3.2 · 가린 채 ~3.6
const RUN = 1.1, EYES = 2.15, LUNGE0 = 2.75, LUNGE1 = 3.2, END = 3.6;
const V = 420, K = 5; // 스크롤 빠르기(px/초), 멈출 때 되돌아오는 빠르기(클수록 빨리 자리 잡음)
const STOP = V * RUN; // 멈추는 자리(세계 좌표)

export const meta = {
  name: "사냥꾼 진화",
  desc: "Hunter evolution (custom): dense undergrowth races past through a forest, overshoots and settles; eyes flare between the bushes, then a black shape lunges over the screen.",
  tags: ["custom", "evolve", "hunter", "forest", "scroll", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    sky: ["#0d1a17", "#14261f", "#1d3529"], // 숲 안쪽 어둠(위 → 아래)
    trunk: ["#120d0b", "#231812", "#3a281c"], // 먼 나무 → 가까운 나무
    leaf: ["#08110c", "#0f2016", "#173322", "#22492f", "#33643d", "#4f8a4f"], // 수풀(어두운 → 밝은)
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

/** 층 하나: 세계 좌표를 시차(par)로 흘려 화면에 — 칸(cell)마다 같은 난수로 같은 모양 */
function layer(p, cam, par, cell, seed, fn) {
  const cx = cam * par, i0 = Math.floor((cx - 130) / cell), i1 = Math.floor((cx + 130) / cell);
  for (let i = i0; i <= i1; i++) fn(rng(seed, i + 1000), i * cell - cx);
}

/** 수풀 덩이: 동그란 잎 뭉치 여러 개 (어두운 테 → 밝은 위쪽) */
function bush(p, x, y, s, L, r) {
  const n = 5 + Math.floor(r.next() * 4);
  for (let k = 0; k < n; k++) {
    const bx = x + r.range(-1, 1) * s, by = y - r.range(0, 0.8) * s, br = s * r.range(0.45, 0.8);
    p.circle(bx, by, br + 1, L[0]);
    p.circle(bx, by, br, L[1]);
    p.circle(bx - br * 0.2, by - br * 0.25, br * 0.7, L[2]);
    p.circle(bx - br * 0.35, by - br * 0.45, br * 0.35, L[3]);
  }
}

export function draw(p, t, o) {
  if (t >= END) return;
  const SK = fit(o.sky, 3), TR = fit(o.trunk, 3), LF = fit(o.leaf, 6), EY = fit(o.eye, 3), BLACK = hex("#030405");
  const cam = cameraX(t), speed = t < RUN ? 1 : Math.min(1, Math.abs(V * Math.exp(-K * (t - RUN)) * (1 - K * (t - RUN))) / V);

  // ── 1. 숲 안쪽 어둠 (위 → 아래 조금 밝게)
  p.rect(-106, -49, 212, 34, SK[0]);
  p.rect(-106, -15, 212, 34, SK[1]);
  p.rect(-106, 19, 212, 31, SK[2]);

  // ── 2. 먼 나무 (느리게) → 가까운 나무 (빠르게)
  layer(p, cam, 0.25, 26, o.seed + 1, (r, x) => {
    const w = r.range(4, 7);
    p.rect(x, -49, w, 98, TR[0]);
  });
  layer(p, cam, 0.55, 44, o.seed + 2, (r, x) => {
    const w = r.range(7, 12);
    p.rect(x, -49, w, 98, TR[1]);
    p.rect(x + w - 2, -49, 2, 98, TR[0]); // 그늘진 쪽
    p.rect(x + 1, -49, 1, 98, TR[2]); // 빛 받는 쪽
  });

  // ── 3. 가운데 수풀 줄 (멈추는 자리에 눈이 숨어 있음) + 땅
  p.rect(-106, 30, 212, 20, LF[0]);
  layer(p, cam, 1, 30, o.seed + 3, (r, x) => bush(p, x, 32, r.range(9, 13), LF.slice(0, 4), r));

  // ── 4. 수풀 사이 눈동자: 멈춘 자리 가운데 (세계 x = STOP) — 번쩍 켜지고, 달려들 때 커짐
  const ex = STOP - cam, ey = 18;
  const eyeOn = seg(t, EYES, EYES + 0.06);
  const lunge = ease.inCubic(seg(t, LUNGE0, LUNGE1));
  if (eyeOn > 0) {
    const sc = 1 + 5 * lunge;
    for (const s of [-1, 1]) {
      const x = ex + s * 6 * sc, y = ey - 2 * lunge * 10;
      p.glow(x, y, 6 + 4 * eyeOn, EY[2], 0.5 * eyeOn * (1 - lunge)); // 빛 번짐은 달려들수록 꺼짐(검게 가린 뒤 남지 않게)
      p.ellipse(x, y, 2.6 * sc, 1.2 * sc, EY[1]);
      p.ellipse(x, y, 1.3 * sc, 0.7 * sc, EY[0]);
    }
  }

  // ── 5. 앞 수풀 (가장 빠름, 화면 아래·위 가장자리를 스침) + 빠를 때 바람 줄
  layer(p, cam, 1.7, 38, o.seed + 4, (r, x) => bush(p, x, 52, r.range(14, 20), [LF[0], LF[1], LF[2], LF[3]], r));
  layer(p, cam, 1.9, 60, o.seed + 5, (r, x) => { if (r.next() < 0.6) bush(p, x, -42, r.range(10, 15), [LF[0], LF[0], LF[1], LF[2]], r); });
  if (speed > 0.15) {
    const rr = rng(o.seed, Math.floor(t * 30));
    for (let k = 0; k < 10; k++) {
      const y = rr.range(-45, 45), x = rr.range(-106, 106), L = 20 + 40 * speed;
      p.line(x, y, x + L, y, LF[4], 0.35 * speed);
    }
  }

  // ── 6. 검은 형체가 달려듦: 눈 자리에서 머리·어깨 실루엣이 확 커지며 화면 전체를 가림 (눈은 그 위에 계속 빛남)
  if (lunge > 0) {
    const s = 6 + 160 * lunge, cx = ex, cy = ey + 10 * lunge;
    p.shade(-106, -49, 106, 49, (x, y) => {
      const dx = (x - cx) / s, dy = (y - cy) / s;
      const head = dx * dx / 1.1 + dy * dy / 0.75 < 1; // 머리
      const ear = (dy < -0.4 && dy > -1.25 && Math.abs(Math.abs(dx) - 0.55) < (dy + 1.25) * 0.35); // 뾰족 귀 둘
      const body = dy > 0.2 && dy < 2.2 && Math.abs(dx) < 1.0 + 0.6 * dy; // 어깨·몸 (형체와 함께 커짐 — 처음부터 아래를 덮지 않게)
      return head || ear || body ? BLACK : 0;
    });
    // 실루엣 위로 다시 눈 (가장 앞) — 다 가리기 직전에 꺼짐
    const sc = 1 + 5 * lunge;
    if (lunge < 0.92) {
      for (const sd of [-1, 1]) {
        const x = ex + sd * 6 * sc, y = ey - 2 * lunge * 10;
        p.ellipse(x, y, 2.6 * sc, 1.2 * sc, EY[1]);
        p.ellipse(x, y, 1.3 * sc, 0.7 * sc, EY[0]);
      }
    }
  }
  if (t >= LUNGE1) p.rect(-106, -49, 212, 98, BLACK); // 다 가림
}
