// 절제형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '절제형'(흡수보다 놓아준 쪽) 전용 연출 — 모델 없이 화면 한 장): 밤의 일본 정원 —
// 대나무 울타리 너머 초승달, 둥근 돌로 둘러싼 작은 연못에 달그림자가 일렁임. 연못 위로 뻗은 대나무 물대롱(가케이) 끝에 물방울이 맺혀 부풀다가 '똑' →
// 깔끔한 파장 세 겹이 연못 안에서만 '솨악' 퍼지며 고르게 옅어짐(지나갈 때 달그림자가 흔들림) → 걷힘. 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "절제형? 안정형? 그 흡수 안하는 진화체. 그건 검정 배경에 잔잔한 수면 있을 잠깐 보여주다가, 물 한방울 똑 떨어지고 파장이 솨악 퍼지면 좋겠네."
// 사용자 2026-11-30 피드백 "수면 파장이 너무 불규칙하고 지저분하게 사라지네. 파장 수 자체도 줄이고, 더 깔끔하게 사라지게 하고 … 밤의 호수느낌 … 수면에 초승달도 비추고."
// 사용자 2026-11-30 피드백 "물 파동이 수면을 넘어가잖아. 저거만 고치고, 돌이 저런 식 말고, 호수를 두르고있는 작은 어디 일본 가정집에 있는 호수 말한거.
//   그 대나무에서 똑똑 물 떨어지는 그거 있잖아. 그거도 있고. 그 대나무에서 물 한방울 똑 떨어지는거로 하자."
// 방울 = pixelfx water/_lib.js bead, 하늘·물결·이끼 점묘 = weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, seg, ease, WHITE } from "../../core/index.js";
import { bead } from "../water/_lib.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 단계 시각(초): 고요한 정원 0~0.9 · 대롱 끝 물방울 맺힘 0.9~1.45 · 떨어짐 1.45~1.7 · 똑 1.7 · 파장 1.7~3.3 · 걷힘 3.35~3.85
const SWELL = 0.9, DROP = 1.45, HIT = 1.7, FADE = 3.35, END = 3.85;
const SKY = -26, FENCE = -6; // 하늘 아래 끝(대나무 울타리 윗선), 울타리 아래 끝(정원 땅 시작)
const POND = { cx: -6, cy: 22, rx: 70, ry: 18 }; // 연못 (원점 기준, 낮은 각도로 본 타원)
const MOON = [64, -38, 6]; // 초승달 [x, y, 반지름]
const SPOUT = { x0: 106, y0: -18, x1: 26, y1: -6, r: 2.6 }; // 대나무 물대롱: 오른쪽 위 울타리 쪽에서 연못 위로 비스듬히
const HITP = [24, 20]; // 물방울이 떨어지는 수면 자리 (대롱 끝 바로 아래)
const RIPPLES = 3, RGAP = 0.32, RSPEED = 52, RLIFE = 1.4; // 파장 세 겹

export const meta = {
  name: "절제형 진화",
  desc: "Restraint evolution (custom): a small night garden pond ringed with stones under a crescent moon; a drop swells at a bamboo spout, falls, and three clean rings spread across the pond.",
  tags: ["custom", "evolve", "water", "drop", "ripple", "night", "garden", "bamboo", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    sky: ["#03040a", "#070a16", "#0c1224"], // 밤하늘
    water: ["#020307", "#05080f", "#0a1120", "#122036", "#22395a", "#4b6f96", "#a9c4e0", "#ffffff"], // 물(어둠 → 빛)
    moon: ["#f6efcf", "#d8cfa4"], // 달
    bamboo: ["#0d140b", "#1c2a14", "#2e4320", "#4a6630", "#6f8f48"], // 대나무(그늘 → 빛)
    moss: ["#05080a", "#0a120f", "#111c16", "#182820"], // 정원 땅·이끼(어둠 → 빛)
    stone: ["#08090c", "#14171d", "#22262e", "#353b46", "#4c5462"], // 돌(그늘 → 달빛 받은 위)
    seed: 4,
  },
};

/** 연못 안인가 (타원), 가장자리까지의 정규 거리 */
const pondD = (x, y) => Math.hypot((x - POND.cx) / POND.rx, (y - POND.cy) / POND.ry);

/** 파장 하나: 납작한 고리(1px) — 연못 안쪽만, 밝기가 고르게 한 단계씩 내려가며 사라짐. k 1 → 0 */
function cleanRing(p, cx, cy, r, sy, k, W) {
  if (k <= 0 || r < 0.6) return;
  const c = k > 0.7 ? W[6] : k > 0.45 ? W[5] : k > 0.22 ? W[4] : W[3];
  const m = Math.max(12, Math.ceil(r * 7));
  for (let i = 0; i < m; i++) {
    const a = (i / m) * Math.PI * 2, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * sy;
    if (pondD(x, y) < 0.94) p.px(x, y, c); // 수면 밖으로 넘어가지 않게
  }
}

export function draw(p, t, o) {
  if (t >= END) return;
  const SK = fit(o.sky, 3), W = fit(o.water, 8), MN = fit(o.moon, 2), BB = fit(o.bamboo, 5), MS = fit(o.moss, 4), ST = fit(o.stone, 5), F = field(o.seed, 128, 64);
  const out = seg(t, FADE, END), age = t - HIT, SY = POND.ry / POND.rx;
  const rings = [];
  for (let j = 0; j < RIPPLES; j++) {
    const ag = age - j * RGAP;
    if (ag > 0 && ag < RLIFE) rings.push([3 + ag * RSPEED, 1 - ag / RLIFE]);
  }
  const waveAt = (x, y) => {
    let w = 0;
    for (const [r, k] of rings) {
      const d = Math.hypot(x - HITP[0], (y - HITP[1]) / SY) - r;
      if (Math.abs(d) < 8) w += k * Math.sin(d * 0.8) * (1 - Math.abs(d) / 8);
    }
    return w;
  };

  // ── 1. 밤하늘 · 대나무 울타리 · 이끼 낀 정원 땅 · 연못 물
  p.shade(-106, -49, 106, 49, (x, y) => {
    if (y < SKY) {
      const k = ((y + 49) / (SKY + 49)) * 1.8 + (sample(F, x * 0.1 + 20, y * 0.2) - 0.5) * 0.5;
      return SK[Math.max(0, Math.min(2, Math.floor(k + (k % 1 > bayer(x, y) ? 1 : 0))))];
    }
    if (y < FENCE) {
      // 대나무 울타리: 세로 대나무(마디·빛 받는 왼쪽) + 가로로 묶은 대 두 줄
      const bx = ((x % 7) + 7) % 7, node = Math.abs(((y + (Math.floor(x / 7) * 5) % 9) % 9 + 9) % 9) < 1;
      if (Math.abs(y - (SKY + 5)) < 1 || Math.abs(y - (FENCE - 5)) < 1) return BB[2];
      if (bx === 6) return MS[0];
      return node ? BB[1] : bx < 2 ? BB[2] : BB[1];
    }
    const d = pondD(x, y);
    if (d < 1) {
      // 연못 물: 가장자리 어둡고 가운데 잔물결 점묘
      const ripple = sample(F, x * 0.12 + t * 0.6, (y - POND.cy) * 1.6 + t * 0.3);
      const k = Math.max(0, Math.min(3, 1.2 + (1 - d) * 1.0 + (ripple - 0.5) * 1.2));
      return W[Math.min(3, Math.floor(k + (k % 1 > bayer(x, y) ? 1 : 0)))];
    }
    const moss = sample(F, x * 0.35 + 60, y * 0.35);
    const k = Math.max(0, Math.min(3, 0.6 + (y - FENCE) / 70 + (moss - 0.5) * 2));
    return MS[Math.min(3, Math.floor(k + (k % 1 > bayer(x, y) ? 1 : 0)))];
  });
  // 별
  const rs = rng(o.seed, 3);
  for (let i = 0; i < 16; i++) {
    const x = rs.range(-104, 104), y = rs.range(-48, SKY - 3), tw = rs.next(); // 난수 먼저
    if (Math.hypot(x - MOON[0], y - MOON[1]) < 12) continue;
    if (Math.sin(t * 3 + tw * 9) > -0.6) p.px(x, y, tw > 0.7 ? MN[0] : W[5]);
  }
  // 초승달 + 은은한 빛
  const [mx, my, mr] = MOON;
  p.glow(mx, my, 20, MN[1], 0.35);
  p.shade(mx - mr - 1, my - mr - 1, mx + mr + 1, my + mr + 1, (x, y) => {
    const inMoon = Math.hypot(x - mx, y - my) < mr, bite = Math.hypot(x - mx - mr * 0.55, y - my + mr * 0.25) < mr * 0.92;
    return inMoon && !bite ? MN[0] : 0;
  });

  // ── 2. 연못에 비친 초승달: 연못 안, 달 아래 쪽에 끊긴 빛 조각이 일렁 (파장이 지나가면 크게 흔들림)
  const rx = mx * 0.55;
  for (let y = POND.cy - POND.ry + 4; y < POND.cy + POND.ry - 2; y += 2) {
    const d = (y - (POND.cy - POND.ry)) / (POND.ry * 2), sway = Math.sin(y * 0.9 + t * 3.1) * (1 + 1.5 * d) + waveAt(rx, y) * 4;
    if (sample(F, y * 1.7 + t * 2.5, 70) < 0.5 + 0.08 * d) continue;
    const half = mr * (0.4 + 0.5 * d) * (0.3 + 0.6 * sample(F, y * 0.8 + 11, t * 1.4 + 5));
    for (let x = Math.round(rx + sway - half); x <= Math.round(rx + sway + half); x++) if (pondD(x, y) < 0.95) p.px(x, y, d < 0.4 ? MN[1] : W[6]);
  }

  // ── 3. 연못을 두른 둥근 돌 (뒤쪽 줄은 작게, 앞쪽 줄은 크게 — 달 쪽 위가 밝음)
  const stones = [];
  const rr = rng(o.seed, 21);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rr.range(-0.08, 0.08), front = Math.sin(a) > 0, s = rr.range(0.8, 1.3) * (front ? 1.25 : 0.75); // 난수 먼저
    stones.push([POND.cx + Math.cos(a) * (POND.rx + 4 * s), POND.cy + Math.sin(a) * (POND.ry + 2.5 * s), 7 * s, 4 * s, a]);
  }
  stones.sort((A, B) => A[1] - B[1]); // 뒤(위)부터
  for (const [x, y, srx, sry] of stones) {
    p.shade(x - srx - 1, y - sry - 1, x + srx + 1, y + sry + 1, (px, py) => {
      const dx = (px - x) / srx, dy = (py - y) / sry, dd = dx * dx + dy * dy;
      if (dd > 1) return 0;
      const lit = dy < -0.35 && dx > -0.5 ? (dd > 0.6 ? 4 : 3) : dy < 0.1 ? 2 : dd > 0.7 ? 0 : 1;
      return ST[lit];
    });
  }

  // ── 4. 대나무 물대롱(가케이): 오른쪽 울타리 쪽 받침대에서 연못 위로 비스듬히 — 끝은 비스듬히 잘린 단면
  const { x0, y0, x1, y1, r: pr } = SPOUT, L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux;
  p.rect(84, y0 + 2, 3, 30, BB[1]); // 받침대
  p.rect(84, y0 + 2, 1, 30, BB[2]);
  for (let s = 0; s <= L; s += 0.5) {
    const cx = x0 + ux * s, cy = y0 + uy * s, node = Math.abs(((s % 22) + 22) % 22) < 1.2;
    for (let q = -pr; q <= pr; q += 0.5) p.px(cx + nx * q, cy + ny * q, node ? BB[1] : q < -pr * 0.4 ? BB[4] : q < pr * 0.3 ? BB[3] : BB[1]);
  }
  p.circle(x1, y1, pr * 0.8, BB[0]); // 잘린 단면(속 빔)

  // ── 5. 물방울: 대롱 끝에 맺혀 부풀다 → 떨어짐 → 똑 (작은 물기둥·튀는 방울·흰 번쩍)
  const tipX = x1 - 1, tipY = y1 + pr * 0.6;
  if (t >= SWELL && t < DROP) {
    const sw = ease.inQuad(seg(t, SWELL, DROP)), rD = 0.8 + 1.4 * sw;
    p.circle(tipX, tipY + rD * 0.6, rD, W[5]);
    p.px(tipX - rD * 0.3, tipY + rD * 0.3, WHITE);
  }
  if (t >= DROP && t < HIT) {
    const u = ease.inQuad(seg(t, DROP, HIT));
    bead(p, tipX + (HITP[0] - tipX) * u, tipY + 2 + (HITP[1] - tipY - 2) * u, 0, 260 * (0.3 + u), 3, W);
  }
  if (age >= 0) {
    const col = Math.max(0, Math.sin(Math.min(1, age / 0.35) * Math.PI));
    if (col > 0) {
      for (let k = 0; k < Math.round(5 * col); k++) p.px(HITP[0], HITP[1] - k, k > 3 * col ? WHITE : W[6]);
      p.glow(HITP[0], HITP[1] - 2, 6, W[5], 0.5 * col);
    }
    const fl = 1 - seg(age, 0, 0.12);
    if (fl > 0) p.glow(HITP[0], HITP[1], 12, W[6], 0.6 * fl);
    const r = rng(o.seed, 9);
    for (let k = 0; k < 6; k++) {
      const vx = r.range(-22, 22), vh = r.range(22, 44), life = (2 * vh) / 160; // 난수 먼저
      if (age > life) continue;
      bead(p, HITP[0] + vx * age, HITP[1] - Math.max(0, vh * age - 80 * age * age), vx, -vh + 160 * age, 1, W);
    }
    // ── 6. 파장 세 겹: 연못 안에서만 깔끔하게 퍼지며 고르게 옅어짐
    for (const [rad, k] of rings) {
      cleanRing(p, HITP[0], HITP[1], rad, SY, k, W);
      if (k > 0.5) cleanRing(p, HITP[0], HITP[1], rad - 2.5, SY, k - 0.35, W);
    }
  }

  // ── 7. 걷힘: 점묘로 검게
  if (out > 0) p.shade(-106, -49, 106, 49, (x, y) => (ease.inQuad(out) > bayer(x, y) ? W[0] : 0));
}
