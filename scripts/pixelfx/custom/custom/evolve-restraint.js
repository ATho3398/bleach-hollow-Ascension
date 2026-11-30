// 절제형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '절제형'(흡수보다 놓아준 쪽) 전용 연출 — 모델 없이 화면 한 장): 밤의 호수 — 하늘에 초승달,
// 잔잔한 수면에 비친 초승달이 일렁이고 둘레에 돌 → 물 한 방울이 '똑' → 깔끔한 파장 세 겹이 '솨악' 퍼지며 고르게 옅어짐(지나갈 때 달그림자가 흔들림) → 걷힘.
// 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "절제형? 안정형? 그 흡수 안하는 진화체. 그건 검정 배경에 잔잔한 수면 있을 잠깐 보여주다가, 물 한방울 똑 떨어지고 파장이 솨악 퍼지면 좋겠네."
// 사용자 2026-11-30 피드백 "수면 파장이 너무 불규칙하고 지저분하게 사라지네. 파장 수 자체도 줄이고, 더 깔끔하게 사라지게 하고, 수면 한부분 끊겨있는거 뭐야.
//   수면을 밤의 호수느낌으로 해볼까? 주변에 돌도 있고, 수면에 초승달도 비추고."
// 방울 = pixelfx water/_lib.js bead, 하늘·물결 점묘 = weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, seg, ease, WHITE } from "../../core/index.js";
import { bead } from "../water/_lib.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 단계 시각(초): 고요한 호수 0~1.2 · 방울 떨어짐 1.2~1.6 · 똑 1.6 · 파장 1.6~3.2 · 걷힘 3.3~3.8
const FALL0 = 1.2, HIT = 1.6, FADE = 3.3, END = 3.8;
const SURF = -10, SY = 0.3; // 수평선 높이(원점 기준), 수면을 낮은 각도로 본 납작함
const MOON = [58, -34, 7]; // 하늘의 초승달 [x, y, 반지름]
const RIPPLES = 3, RGAP = 0.32, RSPEED = 70, RLIFE = 1.4; // 파장 세 겹, 겹 사이 시간, 퍼지는 빠르기(px/초), 한 겹 사는 시간

export const meta = {
  name: "절제형 진화",
  desc: "Restraint evolution (custom): a still night lake under a crescent moon, its reflection rippling between rocks; one drop falls and three clean rings spread and fade.",
  tags: ["custom", "evolve", "water", "drop", "ripple", "night", "moon", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    sky: ["#03040a", "#070a16", "#0c1224", "#131c34"], // 밤하늘(위 → 수평선 쪽 조금 밝게)
    water: ["#020307", "#05080f", "#0a1120", "#122036", "#22395a", "#4b6f96", "#a9c4e0", "#ffffff"], // 물(어둠 → 빛)
    moon: ["#f6efcf", "#d8cfa4", "#9a9270"], // 달(빛 → 그늘)
    rock: ["#05060a", "#0d1018", "#1a1f2b", "#2c3444"], // 돌(그늘 → 달빛 받은 테)
    seed: 4,
  },
};

/** 둘레 돌: [x, 바닥 y, 가로 반지름, 세로 반지름, 물에 잠김] — 왼쪽 물가·오른쪽 물가·물 속 몇 개 */
const ROCKS = [[-100, 49, 26, 20, false], [-78, 49, 14, 9, false], [96, 49, 30, 24, false], [72, 49, 12, 8, false], [-50, 22, 8, 4, true], [44, 30, 6, 3, true], [-20, 40, 5, 2.5, true]];

/** 파장 하나: 납작한 고리(1px 선) — 밝기가 고르게 한 단계씩 내려가며 사라짐(끊어진 점선 없이). k 1 → 0 */
function cleanRing(p, cx, cy, r, sy, k, W) {
  if (k <= 0 || r < 0.6) return;
  const c = k > 0.7 ? W[6] : k > 0.45 ? W[5] : k > 0.22 ? W[4] : W[3];
  const m = Math.max(12, Math.ceil(r * 7));
  for (let i = 0; i < m; i++) {
    const a = (i / m) * Math.PI * 2;
    p.px(cx + Math.cos(a) * r, cy + Math.sin(a) * r * sy, c);
  }
}

export function draw(p, t, o) {
  if (t >= END) return;
  const SK = fit(o.sky, 4), W = fit(o.water, 8), MN = fit(o.moon, 3), RK = fit(o.rock, 4), F = field(o.seed, 128, 64);
  const out = seg(t, FADE, END), hitX = 0, hitY = SURF + 26, age = t - HIT;
  // 지금 퍼지고 있는 파장들 [반지름, 세기]
  const rings = [];
  for (let j = 0; j < RIPPLES; j++) {
    const ag = age - j * RGAP;
    if (ag > 0 && ag < RLIFE) rings.push([4 + ag * RSPEED, 1 - ag / RLIFE]);
  }
  /** 파장이 지나가는 자리의 출렁임 (달그림자 흔들기) */
  const waveAt = (x, y) => {
    let w = 0;
    for (const [r, k] of rings) {
      const d = Math.hypot(x - hitX, (y - hitY) / SY) - r;
      if (Math.abs(d) < 8) w += k * Math.sin(d * 0.8) * (1 - Math.abs(d) / 8);
    }
    return w;
  };

  // ── 1. 밤하늘(위로 갈수록 어둡게, 점묘로 섞음) + 수면(잔물결 점묘). 수평선은 끊김 없는 한 줄
  p.shade(-106, -49, 106, 49, (x, y) => {
    if (y < SURF) {
      const k = ((y + 49) / (SURF + 49)) * 2.6 + (sample(F, x * 0.1 + 20, y * 0.2) - 0.5) * 0.6;
      return SK[Math.max(0, Math.min(3, Math.floor(k + (k % 1 > bayer(x, y) ? 1 : 0))))];
    }
    if (y < SURF + 1) return W[3];
    const depth = (y - SURF) / (49 - SURF), ripple = sample(F, x * 0.12 + t * 0.6, (y - SURF) * 1.6 + t * 0.3);
    const k = Math.max(0, Math.min(3, 0.4 + depth * 0.9 + (ripple - 0.5) * 1.2));
    return W[Math.min(3, Math.floor(k + (k % 1 > bayer(x, y) ? 1 : 0)))];
  });
  // 별
  const rs = rng(o.seed, 3);
  for (let i = 0; i < 22; i++) {
    const x = rs.range(-104, 104), y = rs.range(-48, SURF - 4), tw = rs.next(); // 난수 먼저
    if (Math.hypot(x - MOON[0], y - MOON[1]) < 14) continue;
    if (Math.sin(t * 3 + tw * 9) > -0.6) p.px(x, y, tw > 0.7 ? MN[0] : W[5]);
  }

  // ── 2. 초승달 (밝은 원에서 조금 비켜 겹친 원을 뺌) + 은은한 빛
  const [mx, my, mr] = MOON;
  p.glow(mx, my, 22, MN[1], 0.35);
  p.shade(mx - mr - 1, my - mr - 1, mx + mr + 1, my + mr + 1, (x, y) => {
    const inMoon = Math.hypot(x - mx, y - my) < mr, bite = Math.hypot(x - mx - mr * 0.55, y - my + mr * 0.25) < mr * 0.92;
    if (!inMoon || bite) return 0;
    return Math.hypot(x - mx - mr * 0.55, y - my + mr * 0.25) < mr * 1.12 ? MN[1] : MN[0];
  });

  // ── 3. 수면에 비친 초승달: 달 아래로 길게 늘어난 빛 조각들이 잔물결에 일렁이고, 파장이 지나가면 크게 흔들림
  for (let y = SURF + 2; y < 49; y += 2) {
    const d = (y - SURF) / (49 - SURF), wid = mr * (0.45 + 0.6 * d); // 가는 빛 조각이 두 줄마다
    const sway = Math.sin(y * 0.9 + t * 3.1) * (1 + 2 * d) + waveAt(mx, y) * 4;
    if (sample(F, y * 1.7 + t * 2.5, 70) < 0.5 + 0.08 * d) continue; // 끊긴 빛 조각 — 아래로 갈수록 드문드문
    const half = wid * (0.25 + 0.55 * sample(F, y * 0.8 + 11, t * 1.4 + 5));
    p.line(mx + sway - half, y, mx + sway + half, y, d < 0.3 ? MN[1] : d < 0.65 ? W[6] : W[5]);
  }

  // ── 4. 돌: 물가와 물 속 (어둡게, 달 쪽 테만 밝게). 물 속 돌은 둘레에 잔잔한 물결 테
  for (const [x, by, rx, ry, wet] of ROCKS) {
    p.shade(x - rx - 1, by - ry * 2 - 1, x + rx + 1, by, (px, py) => {
      const dx = (px - x) / rx, dy = (py - by) / (ry * 2), bump = 1 + 0.12 * Math.sin(dx * 7 + x);
      if (dy > 0 || dx * dx + dy * dy > bump * bump) return 0;
      const rim = dx * dx + dy * dy > (bump - 0.18) * (bump - 0.18) && dx > -0.2 && dy < -0.3;
      return rim ? RK[3] : dy < -0.55 ? RK[2] : dy < -0.2 ? RK[1] : RK[0];
    });
    if (wet) p.line(x - rx * 0.7, by, x + rx * 0.7, by, W[4]); // 물 속 돌: 물에 닿는 자리 한 줄만
  }

  // ── 5. 물 한 방울: 위에서 가늘게 떨어짐 → 똑(작은 물기둥·튀는 방울·흰 번쩍)
  if (t >= FALL0 && t < HIT) {
    const u = ease.inQuad(seg(t, FALL0, HIT));
    bead(p, hitX, -52 + (hitY + 52) * u, 0, 300 * (0.3 + u), 3, W);
  }
  if (age >= 0) {
    const col = Math.max(0, Math.sin(Math.min(1, age / 0.35) * Math.PI));
    if (col > 0) {
      for (let k = 0; k < Math.round(6 * col); k++) p.px(hitX, hitY - k, k > 4 * col ? WHITE : W[6]);
      p.glow(hitX, hitY - 2, 6, W[5], 0.5 * col);
    }
    const fl = 1 - seg(age, 0, 0.12);
    if (fl > 0) p.glow(hitX, hitY, 14, W[6], 0.6 * fl);
    const r = rng(o.seed, 9);
    for (let k = 0; k < 6; k++) {
      const vx = r.range(-26, 26), vh = r.range(25, 50), life = (2 * vh) / 160; // 난수 먼저
      if (age > life) continue;
      bead(p, hitX + vx * age, hitY - Math.max(0, vh * age - 80 * age * age), vx, -vh + 160 * age, 1, W);
    }
    // ── 6. 파장 세 겹: 깔끔한 고리가 퍼지며 밝기가 고르게 내려가 사라짐
    for (const [rr, k] of rings) {
      cleanRing(p, hitX, hitY, rr, SY, k, W);
      if (k > 0.5) cleanRing(p, hitX, hitY, rr - 2.5, SY, k - 0.35, W); // 바로 안쪽 옅은 둘째 줄
    }
  }

  // ── 7. 걷힘: 점묘로 검게
  if (out > 0) p.shade(-106, -49, 106, 49, (x, y) => (ease.inQuad(out) > bayer(x, y) ? W[0] : 0));
}
