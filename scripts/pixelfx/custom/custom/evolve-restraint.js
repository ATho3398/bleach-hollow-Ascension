// 절제형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '절제형'(흡수보다 놓아준 쪽) 전용 연출 — 모델 없이 화면 한 장): 밤의 일본 정원 클로즈업 —
// 크게 잡은 대나무 물대롱(가케이) 끝, 잘린 단면 안쪽으로 물이 흐르고 입술에 물방울이 맺혀 부풀다 → '똑' 떨어지면 카메라가 방울을 따라 아래로 →
// 달빛 비친 연못 수면에 '팍' — 물 왕관이 솟고 가운데 물기둥이 튀어 올랐다 떨어지며 큰 파장이 퍼짐 → 고요히 걷힘. 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "절제형? 안정형? 그 흡수 안하는 진화체. 그건 검정 배경에 잔잔한 수면 있을 잠깐 보여주다가, 물 한방울 똑 떨어지고 파장이 솨악 퍼지면 좋겠네."
// 사용자 2026-11-30 피드백 "… 밤의 호수느낌 … 수면에 초승달도 비추고" · "물 파동이 수면을 넘어가잖아 … 일본 가정집에 있는 호수 … 대나무에서 물 한방울 똑 떨어지는거로"
// 사용자 2026-11-30 피드백 "퀄이 너무 떨어졌다. 호수랑 대나무에 확 클로즈업 해라. 아님 대나무에 클로즈업 했다가, 물 떨어지는거에 맞춰서 카메라 이동하고,
//   수면에 파장 팍 튀는거로 하던가."
// 방울 = pixelfx water/_lib.js bead, 배경·물결 점묘 = weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, seg, ease, WHITE } from "../../core/index.js";
import { bead } from "../water/_lib.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 단계 시각(초): 대롱 클로즈업·물방울 맺힘 0~1.3 · 떨어짐 + 카메라 따라 내려감 1.3~1.85 · 팍 1.85 · 파장 1.85~3.4 · 걷힘 3.4~3.9
const SWELL0 = 0.35, DROP = 1.3, HIT = 1.85, FADE = 3.4, END = 3.9;
// 세계 좌표(원점 = 처음 화면 가운데, 아래로 +): 대롱 끝 입술 아래 · 수면 맨 끝(먼 물가) · 방울이 닿는 수면 자리
const TIP = [-8, 2], HORIZON = 150, HITW = [-8, 176], CAM_END = 182; // 카메라는 끝에 수면 쪽(세계 y 182 가 화면 가운데)
const PIPE = { x0: 120, y0: -46, r: 11 }; // 대롱: 오른쪽 위 밖에서 TIP 쪽으로, 반지름
const MOONX = 46; // 수면에 비친 달 자리(가로)

export const meta = {
  name: "절제형 진화",
  desc: "Restraint evolution (custom): close on a bamboo spout in a night garden; a drop swells and falls, the camera follows it down to a moonlit pond that bursts into a crown splash and rings.",
  tags: ["custom", "evolve", "water", "drop", "splash", "ripple", "night", "bamboo", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    night: ["#03050a", "#060b12", "#0a141c", "#102028"], // 뒤 정원 어둠(흐릿한 대나무·잎)
    water: ["#020307", "#05080f", "#0a1120", "#122036", "#22395a", "#4b6f96", "#a9c4e0", "#ffffff"], // 물(어둠 → 빛)
    moon: ["#f6efcf", "#d8cfa4"], // 달빛
    bamboo: ["#0b1408", "#18260f", "#2a3f18", "#3f5a22", "#5a7a30", "#86a84a", "#c2d88a"], // 대나무(그늘 → 빛 → 반짝)
    stone: ["#06070a", "#101318", "#1d2128", "#2e343e", "#454d5a"], // 돌(그늘 → 달빛 받은 위)
    seed: 4,
  },
};

/** 카메라: 방울이 떨어지는 동안 따라 내려감 (세계 y = 화면 가운데) */
const camY = (t) => CAM_END * ease.inOutCubic(seg(t, DROP + 0.05, HIT));
/** 떨어지는 방울의 세계 y */
const dropY = (t) => TIP[1] + 4 + (HITW[1] - TIP[1] - 4) * ease.inQuad(seg(t, DROP, HIT));

export function draw(p, t, o) {
  if (t >= END) return;
  const NT = fit(o.night, 4), W = fit(o.water, 8), MN = fit(o.moon, 2), BB = fit(o.bamboo, 7), ST = fit(o.stone, 5), F = field(o.seed, 128, 64);
  const cam = camY(t), out = seg(t, FADE, END), age = t - HIT;
  const sy = (wy) => wy - cam; // 세계 y → 화면 y

  // ── 파장들 (팍 뒤): 세 겹 [반지름, 세기] — 크게, 납작한 원
  const rings = [];
  for (let j = 0; j < 3; j++) {
    const ag = age - 0.08 - j * 0.26;
    if (ag > 0 && ag < 1.5) rings.push([6 + ag * 95, 1 - ag / 1.5]);
  }
  const RSY = 0.26;
  const waveAt = (x, y) => {
    let w = 0;
    for (const [r, k] of rings) {
      const d = Math.hypot(x - HITW[0], (y - HITW[1]) / RSY) - r;
      if (Math.abs(d) < 10) w += k * Math.sin(d * 0.6) * (1 - Math.abs(d) / 10);
    }
    return w;
  };

  // ── 1. 바탕: 위쪽 = 흐릿한 밤 정원(대나무 울타리·잎이 초점 밖으로 번진 점묘), 아래쪽 = 연못 수면(달빛 비친 잔물결)
  p.shade(-106, -49, 106, 49, (x, y) => {
    const wy = y + cam;
    if (wy < HORIZON) {
      const blur = sample(F, x * 0.06 + 3, wy * 0.04), fence = 0.5 + 0.5 * Math.sin(x * 0.42 + Math.sin(wy * 0.02) * 0.5); // 흐릿한 세로 대
      const k = Math.max(0, Math.min(3, 0.5 + blur * 1.6 + fence * 0.7 - Math.max(0, (wy - 60) / 120)));
      return NT[Math.min(3, Math.floor(k + (k % 1 > bayer(x, y) ? 1 : 0)))];
    }
    const depth = (wy - HORIZON) / 60, rip = sample(F, x * 0.08 + t * 0.4 + waveAt(x, wy) * 0.6, (wy - HORIZON) * 0.7 + t * 0.25);
    let k = 1.0 + depth * 0.8 + (rip - 0.5) * 1.6 + waveAt(x, wy) * 0.9;
    k = Math.max(0, Math.min(4, k));
    return W[Math.min(4, Math.floor(k + (k % 1 > bayer(x, y) ? 1 : 0)))];
  });
  // 흐릿한 달빛 동그라미(초점 밖 빛망울) 몇 개 — 위쪽 정원
  const bk = rng(o.seed, 5);
  for (let i = 0; i < 6; i++) {
    const x = bk.range(-100, 100), wy = bk.range(-50, 110), r = bk.range(4, 9); // 난수 먼저
    const y = sy(wy);
    if (y < -60 || y > 60 || wy > HORIZON - 6) continue;
    p.glow(x, y, r * 2, NT[3], 0.25);
    p.ring(x, y, r, 1, NT[3], 0.5);
  }

  // ── 2. 수면: 먼 물가 돌(어두운 둥근 덩이, 위만 달빛) + 수면에 비친 달 (길게 늘어난 빛 조각, 파장 지나가면 흔들림)
  const hy = sy(HORIZON);
  if (hy < 55) {
    const sr = rng(o.seed, 21);
    for (let i = 0; i < 9; i++) {
      const x = -110 + i * 26 + sr.range(-6, 6), rx = sr.range(12, 20), ry = sr.range(5, 9); // 난수 먼저
      p.shade(x - rx - 1, hy - ry * 1.6, x + rx + 1, hy + 2, (px, py) => {
        const dx = (px - x) / rx, dy = (py - hy) / (ry * 1.6);
        if (dx * dx + dy * dy > 1 || dy > 0.12) return 0;
        return dy < -0.6 && dx > -0.4 ? ST[4] : dy < -0.25 ? ST[3] : dy < 0 ? ST[2] : ST[1];
      });
    }
    p.line(-106, hy + 1, 106, hy + 1, W[4]); // 물가 물빛 한 줄
    for (let wy = HORIZON + 3; wy < HORIZON + 110; wy += 2) {
      const y = sy(wy);
      if (y < -49 || y > 49) continue;
      const d = (wy - HORIZON) / 100, sway = Math.sin(wy * 0.5 + t * 3.1) * (1 + 3 * d) + waveAt(MOONX, wy) * 7;
      if (sample(F, wy * 0.9 + t * 2.5, 70) < 0.48 + 0.06 * d) continue;
      const half = (3 + 9 * d) * (0.35 + 0.65 * sample(F, wy * 0.6 + 11, t * 1.4 + 5));
      p.line(MOONX + sway - half, y, MOONX + sway + half, y, d < 0.3 ? MN[0] : d < 0.6 ? MN[1] : W[6]);
    }
  }

  // ── 3. 대나무 물대롱 클로즈업: 원통(빛 받는 위·띠 모양 결·그늘진 아래) + 마디(볼록한 띠) + 비스듬히 잘린 끝 단면(속이 빈 대롱, 안쪽 벽, 젖은 입술)
  const tx = TIP[0], ty = sy(TIP[1] - 8); // 대롱 축 끝(입술 위쪽)
  if (ty > -80) {
    const L = Math.hypot(PIPE.x0 - tx, PIPE.y0 - (TIP[1] - 8)), ux = (tx - PIPE.x0) / L, uy = (TIP[1] - 8 - PIPE.y0) / L, nx = -uy, ny = ux, R = PIPE.r;
    for (let s = 0; s <= L; s += 0.5) {
      const cx = PIPE.x0 + ux * s, cy = sy(PIPE.y0) + uy * s, nodeD = Math.abs(((s + 30) % 46) - 23);
      const node = nodeD < 1.6, ridge = nodeD < 2.6 && !node;
      for (let q = -R; q <= R; q += 0.5) {
        const v = q / R; // -1 = 위(달빛), +1 = 아래(그늘)
        let k = v < -0.7 ? 5 : v < -0.35 ? 4 : v < 0.2 ? 3 : v < 0.65 ? 2 : 1;
        if (node) k -= 2;
        if (ridge && v < 0) k += 1;
        if (Math.abs(v + 0.55) < 0.06 && !node) k = 6; // 위쪽 반짝 줄
        if (sample(F, s * 0.4, v * 6 + 40) > 0.64) k -= 1; // 세로 결
        p.px(cx + nx * q, cy + ny * q, BB[Math.max(0, Math.min(6, k))]);
      }
    }
    // 잘린 단면: 축에 비스듬한 타원 — 바깥 테(밝은 연두) · 안쪽 벽 · 빈 속(어둠) · 바닥에 흐르는 물
    p.shade(tx - R - 3, ty - R - 3, tx + R + 3, ty + R + 3, (x, y) => {
      const dx = x - tx, dy = y - ty, a = dx * ux + dy * uy, b = dx * nx + dy * ny; // 축 방향 a, 가로 b
      const e = (a / (R * 0.45)) ** 2 + (b / R) ** 2;
      if (e > 1) return 0;
      if (e > 0.72) return b < 0 ? BB[6] : BB[4]; // 테
      if (e > 0.5) return BB[1]; // 안쪽 벽
      return b > R * 0.35 ? (Math.sin(t * 12 + a) > 0 ? W[5] : W[4]) : BB[0]; // 아래쪽엔 흐르는 물, 나머지 빈 속
    });
  }

  // ── 4. 물방울: 입술 아래 맺혀 부풀며 아래로 늘어짐(눈물 모양) → 떨어짐(카메라가 따라감) → 팍
  const lipX = TIP[0], lipY = sy(TIP[1]);
  if (t >= SWELL0 && t < DROP) {
    const sw = ease.inQuad(seg(t, SWELL0, DROP)), r = 1.2 + 3.6 * sw, hang = 1 + 4 * sw * sw;
    p.shade(lipX - r - 1, lipY - 1, lipX + r + 1, lipY + hang + r * 2 + 1, (x, y) => {
      const cy = lipY + hang + r, dx = x - lipX, dy = y - cy;
      const neck = y < cy && Math.abs(dx) < r * (0.35 + 0.65 * (y - lipY) / (cy - lipY + 0.01)); // 입술에서 이어지는 목
      if (!(dx * dx + dy * dy < r * r || neck)) return 0;
      return dx < -r * 0.3 && dy < -r * 0.2 ? W[7] : dx > r * 0.35 || dy > r * 0.5 ? W[4] : W[5];
    });
    p.glow(lipX, lipY + hang + r, r * 3, W[5], 0.3 * sw);
  }
  if (t >= DROP && t < HIT) {
    const y = sy(dropY(t)), v = 40 + 400 * seg(t, DROP, HIT);
    p.circle(lipX, y, 3.6, W[5]);
    p.circle(lipX - 1, y - 1, 1.6, W[7]);
    p.line(lipX, y - 4 - v * 0.02, lipX, y - 4, W[4]); // 떨어지는 꼬리
  }

  // ── 5. 팍: 물 왕관(둘레에 솟는 뾰족한 물 가시들) + 가운데 물기둥이 솟았다 무너짐(끝에 방울) + 튀는 방울들 + 큰 파장
  if (age >= 0) {
    const hx = HITW[0], hy2 = sy(HITW[1]);
    // 왕관
    const cu = seg(age, 0, 0.4);
    if (cu < 1) {
      const cr = 6 + 20 * ease.outCubic(cu), ch = 18 * Math.sin(Math.PI * Math.min(1, cu * 1.3)); // 큼지막하게 '팍'
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, bx = hx + Math.cos(a) * cr, by = hy2 + Math.sin(a) * cr * RSY, front = Math.sin(a) > 0;
        const h = ch * (0.6 + 0.4 * Math.abs(Math.sin(i * 2.3)));
        for (let k = 0; k < h; k += 0.5) p.px(bx + Math.cos(a) * k * 0.25, by - k, k > h - 1.5 ? WHITE : front ? W[6] : W[5]);
        if (h > 3 && cu < 0.6) p.circle(bx + Math.cos(a) * h * 0.25, by - h - 1.2, 0.9, W[7]); // 가시 끝 방울
      }
    }
    // 가운데 물기둥 (되튀어 오름)
    const ju = seg(age, 0.12, 0.6);
    if (ju > 0 && ju < 1) {
      const jh = 30 * Math.sin(Math.PI * ju);
      for (let k = 0; k < jh; k += 0.5) p.circle(hx, hy2 - k, 2.4 * (1 - k / (jh + 4)) + 0.7, k > jh - 2 ? W[7] : W[6]);
      p.circle(hx, hy2 - jh - 2, 2, W[6]);
      p.px(hx - 1, hy2 - jh - 3, WHITE);
    }
    // 튀는 방울
    const r = rng(o.seed, 9);
    for (let k = 0; k < 22; k++) {
      const vx = r.range(-90, 90), vh = r.range(50, 140), s = r.next() < 0.5 ? 3 : 2; // 난수 먼저
      const life = (2 * vh) / 320;
      if (age > life) continue;
      bead(p, hx + vx * age, hy2 - Math.max(0, vh * age - 160 * age * age), vx, -vh + 320 * age, s, W);
    }
    // 번쩍
    const fl = 1 - seg(age, 0, 0.12);
    if (fl > 0) p.glow(hx, hy2, 22, W[6], 0.7 * fl);
    // 큰 파장: 1~2px 고리, 수면(물가 아래)에만, 밝기가 고르게 내려가 사라짐
    for (const [rad, k] of rings) {
      const c = k > 0.7 ? W[6] : k > 0.45 ? W[5] : k > 0.2 ? W[4] : W[3];
      const m = Math.max(24, Math.ceil(rad * 7));
      for (let i = 0; i < m; i++) {
        const a = (i / m) * Math.PI * 2, x = hx + Math.cos(a) * rad, y = hy2 + Math.sin(a) * rad * RSY;
        if (y <= sy(HORIZON) + 2) continue; // 수면 밖(물가 위)으로 안 넘어감
        p.px(x, y, c);
        if (k > 0.55 && Math.sin(a) > 0) p.px(x, y + 1, W[5]); // 가까운 쪽은 두껍게
      }
    }
  }

  // ── 6. 걷힘: 점묘로 검게
  if (out > 0) p.shade(-106, -49, 106, 49, (x, y) => (ease.inQuad(out) > bayer(x, y) ? W[0] : 0));
}
