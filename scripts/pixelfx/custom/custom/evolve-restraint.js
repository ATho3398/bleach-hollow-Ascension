// 절제형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '절제형'(흡수보다 놓아준 쪽) 전용 연출 — 모델 없이 화면 한 장): 밤의 일본 정원 클로즈업 —
// 크게 잡은 대나무 물대롱(가케이) 끝, 잘린 단면 안쪽으로 물이 흐르고 입술에 물방울이 맺혀 부풀다 → '똑' 떨어지면 카메라가 방울을 따라 아래로 →
// 달빛 비친 연못 수면에 '팍' — 물 왕관이 솟고 가운데 물기둥이 튀어 올랐다 떨어지며 큰 파장이 퍼짐 → 고요히 걷힘. 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "절제형? 안정형? 그 흡수 안하는 진화체. 그건 검정 배경에 잔잔한 수면 있을 잠깐 보여주다가, 물 한방울 똑 떨어지고 파장이 솨악 퍼지면 좋겠네."
// 사용자 2026-11-30 피드백 "… 밤의 호수느낌 … 수면에 초승달도 비추고" · "물 파동이 수면을 넘어가잖아 … 일본 가정집에 있는 호수 … 대나무에서 물 한방울 똑 떨어지는거로"
// 사용자 2026-11-30 피드백 "퀄이 너무 떨어졌다. 호수랑 대나무에 확 클로즈업 해라. 아님 대나무에 클로즈업 했다가, 물 떨어지는거에 맞춰서 카메라 이동하고,
//   수면에 파장 팍 튀는거로 하던가."
// 사용자 2026-11-30 피드백 "절제형 돌 엎애고, 대나무는, 기둥에 그 둥근 표현이 없잖아. 그리고 날카롭게 깎여있어야지 대나무가.. 그리고 물 방울 떨어지는걸
//   카메라가 따라가야함. 지금은 먼저 카메라가 내려가고 그 뒤에 물방울이 떨어짐"
// 방울 = pixelfx water/_lib.js bead, 배경·물결 점묘 = weather/_lib.js field·sample·bayer (MIT, THIRD_PARTY_NOTICES.md).
import { fit, rng, seg, ease, WHITE } from "../../core/index.js";
import { bead } from "../water/_lib.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 단계 시각(초): 대롱 클로즈업·물방울 맺힘 0~1.3 · 떨어짐(카메라가 방울에 붙어 따라 내려감) 1.3~2.05 · 팍 2.05 · 파장 2.05~3.6 · 걷힘 3.6~4.1
const SWELL0 = 0.35, DROP = 1.3, HIT = 2.05, FADE = 3.6, END = 4.1;
// 세계 좌표(원점 = 처음 화면 가운데, 아래로 +): 깎인 대롱의 뾰족한 끝(방울이 맺히는 곳) · 수면 맨 끝(먼 물가) · 방울이 닿는 수면 자리
const TIP = [-8, 2], HORIZON = 150, HITW = [-8, 176], CAM_END = 182; // 카메라는 끝에 수면 쪽(세계 y 182 가 화면 가운데)
// 대롱: 오른쪽 밖에서 왼쪽 아래로 살짝 기운 원통 — 반지름 R, 끝은 비스듬히 길게 깎임(윗면이 CUT 만큼 먼저 끝나 아래 끝이 뾰족)
const PR = 15, CUT = 50, PLEN = 175;
const UL = Math.hypot(1, 0.32), UX = -1 / UL, UY = 0.32 / UL; // 축 방향(끝 쪽)
const DNX = UY, DNY = -UX; // 아래쪽 법선
const PEX = TIP[0] - DNX * PR, PEY = TIP[1] - DNY * PR; // 축 끝(뾰족한 끝의 축 위 자리)
const PSX = PEX - UX * PLEN, PSY = PEY - UY * PLEN; // 축 시작(화면 오른쪽 밖)
const NODES = [PLEN - CUT - 40, PLEN - CUT - 96]; // 마디 자리(축 위 거리)
const MOONX = 46; // 수면에 비친 달 자리(가로)

export const meta = {
  name: "절제형 진화",
  desc: "Restraint evolution (custom): close on a sharply cut bamboo spout at night; a drop swells and falls, the camera rides it down to a moonlit pond that bursts into a crown splash.",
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
    seed: 4,
  },
};

/** 떨어지는 방울의 세계 y */
const dropY = (t) => TIP[1] + 4 + (HITW[1] - TIP[1] - 4) * ease.inQuad(seg(t, DROP, HIT));
/**
 * 카메라(세계 y = 화면 가운데): 방울에 붙어 따라 내려감 — 방울의 화면 자리를 처음(입술 아래) → 끝(가운데 살짝 위)으로 천천히 옮기고
 * 나머지는 카메라가 메움. 방울보다 먼저 내려가지 않는다. 수면에 닿으면 멈추며 짧게 출렁.
 */
function camY(t) {
  if (t >= HIT) {
    return CAM_END; // 사용자 2026-12-03 "물 떨어지고, 수면이 아니라 카메라가 위아래로 흔들리는게 어색해" — 닿은 뒤 카메라 출렁 없앰(옛: CAM_END + 5·e^(-7t)·sin(24t))
  }
  const u = seg(t, DROP, HIT);
  if (u <= 0) return 0;
  const y0 = TIP[1] + 4, y1 = HITW[1] - CAM_END; // 방울의 화면 자리: 처음 · 끝
  return dropY(t) - (y0 + (y1 - y0) * ease.inOutSine(u));
}

export function draw(p, t, o) {
  if (t >= END) return;
  const NT = fit(o.night, 4), W = fit(o.water, 8), MN = fit(o.moon, 2), BB = fit(o.bamboo, 7), F = field(o.seed, 128, 64);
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

  // ── 2. 수면: 먼 물가 물빛 한 줄 + 수면에 비친 달 (길게 늘어난 빛 조각, 파장 지나가면 흔들림)
  const hy = sy(HORIZON);
  if (hy < 55) {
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

  // ── 3. 대나무 물대롱 클로즈업: 둥근 원통 음영(위·앞에서 달빛, 아래로 갈수록 그늘 — 점묘로 매끈하게) + 윤기 줄 + 볼록한 마디 + 세로 결
  //      + 끝은 비스듬히 날카롭게 깎임(윗면이 먼저 끝나 아래가 뾰족) — 깎인 면엔 밝은 섬유 테 · 빈 속 · 바닥을 타고 끝으로 흐르는 물
  const psy = sy(PSY);
  if (sy(PEY) > -80) {
    p.shade(-106, -49, 106, 49, (x, y) => {
      const rx = x - PSX, ry = y - psy, a = rx * UX + ry * UY, v = (rx * DNX + ry * DNY) / PR; // a = 축 위 거리, v = -1 위 · +1 아래
      if (a < 0 || v < -1 || v > 1) return 0;
      const cut = PLEN - CUT * (1 - v) / 2; // 깎인 선: 위(v -1)는 일찍, 아래(v +1)는 끝까지
      if (a > cut) return 0;
      const w = Math.sqrt(1 - v * v), face = 15 * w; // 깎인 면이 보이는 폭(살짝 위에서 내려다봄)
      if (a > cut - face) {
        const f = (cut - a) / face; // 0 = 깎인 선 · 1 = 면의 안쪽 끝
        if (f < 0.22 || f > 0.8 || Math.abs(v) > 0.8) return v < 0.1 ? BB[6] : BB[5]; // 깎인 섬유 테(밝은 연둣빛)
        if (v > 0.25) return Math.sin(t * 14 + a * 0.9) > 0.15 ? W[6] : W[5]; // 바닥을 타고 흐르는 물
        return f > 0.62 ? BB[1] : BB[0]; // 빈 속
      }
      // 둥근 원통: 면의 기울기(v)로 달빛 세기 — 위·앞이 밝고 아래로 그늘, 맨 아래엔 수면 반사광 살짝
      let k = 5.2 * (0.7 * w - 0.6 * v + 0.05) + (v > 0.84 ? 0.9 : 0);
      if (Math.abs(v + 0.52) < 0.07) k += 1.4; // 윤기 줄
      for (const n of NODES) {
        const d = a - n;
        if (Math.abs(d) < 1.1) k -= 1.8; // 마디 골
        else if (d > 0 && d < 3.2) k += 0.9 * w; // 마디 위 볼록한 띠
        else if (d < 0 && d > -2.4) k += 0.4 * w;
      }
      k += (sample(F, a * 0.05 + 3, v * 9 + 40) - 0.5) * 0.9; // 세로 결
      if (Math.abs(v) > 0.93) k -= 1.2; // 윤곽
      k = Math.max(0, Math.min(6, k));
      const i = Math.floor(k);
      return BB[Math.min(6, i + (k - i > bayer(x, y) ? 1 : 0))];
    });
    p.px(TIP[0], sy(TIP[1]), W[6]); // 젖은 끝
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
