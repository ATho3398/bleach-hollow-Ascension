// 4속성형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '4속성형' 전용 연출 — 모델 없이 화면 한 장): 화면을 가로지르는 큼지막한 칼 베기가 네 번,
// 벨 때마다 그 속성의 큰 띠(검기)가 화면 전체를 휩쓸고 둘레 이펙트도 화면 가득 — 번개 '처저적'(화면 곳곳에 굵은 번개) · 얼음 '쩡-'(큰 얼음 가시 + 가장자리부터
// 서리) · 물 '츄와악'(우키요에 물결 줄무늬 + 하얀 물거품 끝 + 물보라) · 불 '화악'(붕옥 불꽃처럼 한 덩어리로 이어진 불길) → 불길이 화면을 타고 올라 끝.
// 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "4속성은, 각기 다른 칼로 베는 이펙트가 4번 나오는데, 한번 벨 때마다 베는 색이 4속성에 맞춰서 달라지고, 주변에 이펙트도 번개 처저적,
//   얼음 쩡-, 물 츄와악, 불 화악하면서 화면 타올려서 연출 끝나는 이런 느낌으로."
// 사용자 2026-11-30 피드백 "4속성은, 화면 전체에 이펙트가 뜨면 좋겠어. 속성별 이펙트도, 귀멸의 칼날처럼 더 화려하고 큼지막하면 좋겠고. 불도 지금 저게 불이니.
//   붕옥같은거 불꽃 잘 만들었잖아. 왜 저렇게 다 개체를 나눠놨어."
// 불 = 붕옥 불꽃(docs/art-samples/hogyoku-flame/flame.py)처럼 한 장의 열 지도를 색 단계로 끊어 칠함(외곽선 없는 한 덩어리).
// 번개 = pixelfx lightning/_lib.js zigzag·stroke, 얼음 가시 = ice/_lib.js blade, 물방울 = water/_lib.js bead·WATER, 노이즈·점묘 = weather/_lib.js field·sample·bayer (MIT).
import { rng, hex, seg, ease, WHITE } from "../../core/index.js";
import { zigzag, stroke } from "../lightning/_lib.js";
import { blade } from "../ice/_lib.js";
import { bead, WATER } from "../water/_lib.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 베기 네 번: [때, 속성, 호 가운데 x, y, 기울기(호 가운데 방향, 라디안), 반지름] — 큰 반지름 = 화면을 가로지르는 납작한 호
const SLASHES = [
  [0.15, "thunder", 0, -4, -1.2, 200],
  [0.85, "ice", 0, 4, 1.9, 190],
  [1.55, "water", 0, 2, -0.7, 210],
  [2.2, "fire", 0, 0, 2.6, 200],
];
const SW = 0.62, BAND = 24; // 호가 휩쓰는 각도, 띠 반폭(가운데 가장 굵음)
const SWEEP = 0.12, HOLD = 0.4, GONE = 0.65; // 띠가 그어지는 시간 · 머무는 시간 · 사라지는 끝
const RISE0 = 2.45, RISE1 = 3.25, END = 3.6; // 불길이 화면을 타고 오름
const RAMP = {
  // 8단(어두운 → 흰)
  thunder: ["#1a1400", "#4a3a00", "#8a6a00", "#c8a000", "#ffd21a", "#ffe866", "#fff6b8", "#ffffff"],
  ice: ["#06182a", "#0d3550", "#16607e", "#2a92b0", "#5cc6dc", "#9ae8f2", "#d4f8ff", "#ffffff"],
  water: WATER,
  fire: ["#2a0602", "#5a1004", "#9a2006", "#d8400a", "#ff7a1a", "#ffb03a", "#ffe28a", "#ffffff"],
};

export const meta = {
  name: "4속성형 진화",
  desc: "Four-element evolution (custom): four huge screen-wide sword arcs — lightning strikes everywhere, ice spikes and frost, a woodblock-print wave, a solid sheet of flame that engulfs the screen.",
  tags: ["custom", "evolve", "slash", "lightning", "ice", "water", "fire", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { screen: "#0b0910", seed: 5 },
};

/** 베기 호: 가운데 (ox, oy), 가운데 방향 rot, 반지름 R → 호 중심·시작 각 */
const arcOf = ([, , ox, oy, rot, R]) => ({ cx: ox - Math.cos(rot) * R, cy: oy - Math.sin(rot) * R * 0.75, R, a0: rot - SW / 2 });

/** 화면 점 (x, y) 의 그 띠 안 좌표: u = 호를 따라 0..1, v = 가로질러 -1..1 (바깥이 +). 띠 밖이면 null */
function bandUV(arc, x, y, prog) {
  const dx = x - arc.cx, dy = (y - arc.cy) / 0.75, r = Math.hypot(dx, dy);
  let d = Math.atan2(dy, dx) - arc.a0;
  d = ((d % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  const u = d / SW;
  if (u < 0 || u > prog) return null;
  const half = BAND * Math.pow(Math.sin(Math.PI * Math.min(1, u)), 0.55) + 0.5; // 양 끝 뾰족, 가운데 굵게
  const v = (r - arc.R) / half;
  return Math.abs(v) > 1 ? null : { u, v };
}

/** 단계 색 고르기: k(0..1) → 램프 색 (점묘로 경계를 섞음) */
const tone = (C, k, x, y, lo = 2) => {
  const f = lo + Math.max(0, Math.min(1, k)) * (C.length - 1 - lo), i = Math.floor(f);
  return C[Math.min(C.length - 1, i + (f - i > bayer(x, y) ? 1 : 0))];
};

export function draw(p, t, o) {
  if (t >= END) return;
  const BG = hex(o.screen), F = field(o.seed, 128, 64);
  p.rect(-106, -49, 212, 98, BG);

  SLASHES.forEach((sl, i) => {
    const [ts, el] = sl;
    if (t < ts || t > ts + GONE + 0.5) return;
    const C = RAMP[el].map(hex), ag = t - ts, prog = ease.outCubic(Math.min(1, ag / SWEEP)), arc = arcOf(sl);
    const live = 1 - seg(ag, SWEEP + HOLD, SWEEP + GONE); // 띠가 남아 있는 정도 (점묘로 사라짐)
    const r = rng(o.seed, 40 + i);

    // ── 속성 바탕: 그 속성 색으로 화면 전체가 물듦 (벨 때 확 → 가라앉음)
    const tint = seg(ag, 0, 0.05) * (1 - seg(ag, 0.05, 0.5)) * (el === "fire" ? 0.6 : 0.45);
    if (tint > 0) p.shade(-106, -49, 106, 49, (x, y) => (tint > bayer(x, y) ? C[1] : 0));

    // ── 화면 전체 둘레 이펙트 (띠 뒤)
    if (el === "thunder") {
      // 처저적: 화면 곳곳에 굵은 번개가 위에서 아래로 연달아 꽂힘
      for (let q = 0; q < 9; q++) {
        const x0 = r.range(-100, 100), x1 = x0 + r.range(-40, 40), at = r.range(0.02, 0.45), life = r.range(0.07, 0.14); // 난수 먼저
        const a2 = ag - at;
        if (a2 < 0 || a2 > life) continue;
        const b = zigzag(rng(o.seed, 90 + q, Math.floor(t * 30)), x0, -52, x1, 52, 0.28, 0.55);
        stroke(p, b, 1 - a2 / life, C, 1.3, { hero: a2 < 0.03, light: 0.7 });
      }
    } else if (el === "ice") {
      // 쩡-: 가장자리부터 서리가 화면 안쪽으로 번짐 (점묘, 결은 노이즈)
      const frost = ease.outCubic(seg(ag, 0.06, 0.4)) * live;
      if (frost > 0)
        p.shade(-106, -49, 106, 49, (x, y) => {
          const corner = Math.hypot(106 - Math.abs(x), (49 - Math.abs(y)) * 1.8), n = sample(F, x * 0.3 + 30, y * 0.3 + 9); // 네 귀퉁이에서
          const edge = corner, reach = 55 * frost * (0.4 + n);
          return edge > reach ? 0 : tone(C, 1 - edge / Math.max(1, reach), x, y, 3);
        });
    }

    // ── 검기 띠: 화면을 가로지르는 큰 호, 속성마다 결이 다름
    if (live > 0)
      p.shade(-106, -49, 106, 49, (x, y) => {
        const b = bandUV(arc, x, y, prog);
        if (!b) return 0;
        const { u, v } = b, head = Math.max(0, 1 - (prog - u) / 0.25); // 칼끝 쪽 밝음
        if (live < 1 && live < bayer(x, y)) return 0; // 사라질 때 점묘로
        if (el === "thunder") {
          const zig = Math.abs(v - 0.35 * Math.sin(u * 60 + t * 40)) < 0.25; // 띠 속 지그재그 전류
          return zig || head > 0.7 ? WHITE : tone(C, 1 - Math.abs(v) * 0.7, x, y);
        }
        if (el === "ice") {
          const facet = Math.floor(sample(F, x * 0.25 + 50, y * 0.25) * 4) / 3; // 각진 결정 면
          return Math.abs(v) > 0.85 ? C[6] : tone(C, 0.35 + 0.5 * facet + 0.3 * head - 0.2 * Math.abs(v), x, y);
        }
        if (el === "water") {
          // 우키요에 물결: 띠를 가로지르는 줄무늬가 흘러가고, 바깥 끝은 손가락처럼 말린 흰 거품
          const stripe = Math.sin(v * 9 - u * 30 + t * 18), foamEdge = v > 0.55 + 0.25 * Math.abs(Math.sin(u * 40 + t * 10));
          if (foamEdge) return Math.sin(u * 80) > -0.2 ? WHITE : C[6];
          return stripe > 0.55 ? C[6] : stripe > -0.1 ? C[4] : C[3];
        }
        // 불: 붕옥 불꽃처럼 한 장의 열 — 띠 가운데가 가장 뜨겁고, 바깥(+v)으로 불꽃 혀가 핥아 오름
        const lick = 0.35 * Math.max(0, Math.sin(u * 23 + t * 14)) + 0.25 * sample(F, u * 40 - t * 6, v * 3 + 20);
        const k = 1 - Math.max(0, Math.abs(v) - (v > 0 ? lick : 0)) + 0.25 * head;
        return k < 0.2 ? 0 : tone(C, k, x, y, 1);
      });

    // ── 띠 앞 이펙트
    if (el === "ice") {
      // 큰 얼음 가시가 띠를 따라 양쪽으로 솟구침 (쩡) → 부서짐
      const grow = ease.outBack(seg(ag, 0.05, 0.16), 2.4), gone = 1 - live;
      for (let q = 0; q < 12; q++) {
        const u = (q + 0.5) / 12 + r.range(-0.02, 0.02), L = r.range(28, 52), w = r.range(8, 13), side = q % 2 ? 1 : -1; // 난수 먼저
        const a = arc.a0 + SW * u, x = arc.cx + Math.cos(a) * arc.R, y = arc.cy + Math.sin(a) * arc.R * 0.75;
        if (grow > 0 && gone < 0.9) blade(p, x, y, x + Math.cos(a) * L * grow * side, y + Math.sin(a) * 0.75 * L * grow * side, w * (1 - gone), C, { glint: ag < 0.3 ? 0.55 : -1 });
      }
      const ping = seg(ag, 0.05, 0.08) * (1 - seg(ag, 0.08, 0.3));
      if (ping > 0) p.shade(-106, -49, 106, 49, (x, y) => (ping * 0.8 > bayer(x, y) ? C[7] : 0)); // 쩡: 화면이 하얗게 번쩍
    } else if (el === "water") {
      // 츄와악: 띠를 따라 큰 물보라가 칼 방향으로 쏟아짐
      for (let q = 0; q < 90; q++) {
        const u = r.next(), sp = r.range(110, 260), spread = r.range(-0.5, 0.5), at = r.range(0, 0.12), s = r.next() < 0.6 ? 3 : 2; // 난수 먼저
        const a2 = ag - at;
        if (a2 < 0 || a2 > 0.7 || u > prog) continue;
        const a = arc.a0 + SW * u, x = arc.cx + Math.cos(a) * arc.R, y = arc.cy + Math.sin(a) * arc.R * 0.75, d = a + Math.PI / 2 + spread;
        const vx = Math.cos(d) * sp, vy = Math.sin(d) * sp * 0.75;
        bead(p, x + vx * a2, y + vy * a2 + 120 * a2 * a2, vx, vy + 240 * a2, s, C, Math.min(1, 1.7 - a2 * 2.4));
      }
    }
    // 벨 때 칼끝 번쩍
    if (ag < SWEEP + 0.05) {
      const a = arc.a0 + SW * prog, x = arc.cx + Math.cos(a) * arc.R, y = arc.cy + Math.sin(a) * arc.R * 0.75;
      p.glow(x, y, 26, C[6], 0.8);
    }
  });

  // ── 불길이 화면을 타고 올라 덮음: 붕옥 불꽃처럼 한 장의 열 지도(불꽃 혀 높이 = 가우스 혀들의 최대, 위로 갈수록 일렁임) → 색 단계
  const rise = ease.inQuad(seg(t, RISE0, RISE1));
  if (rise > 0) {
    // 붕옥 불꽃과 같은 방식: 불길 윤곽(몸통 윗면 + 가늘고 높은 불꽃 혀들, 혀는 좌우로 흔들리며 오르내림) 하나를 정하고,
    // 윤곽에서 안쪽으로 들어갈수록 빨강 테 → 주황 → 노랑 → 흰 심지로 색 띠가 윤곽을 따라감 (외곽선 없는 한 덩어리)
    const C = RAMP.fire.map(hex), ph = t * 8;
    const TONGUES = [];
    for (let q = 0; q < 15; q++) TONGUES.push([-106 + (q + 0.5) * (212 / 15), 6 + (q * 37 % 5), 0.7 + ((q * 53) % 7) / 10, q * 1.3]);
    const tongue = (x) => {
      let h = 0;
      for (const [c, w, hh, q] of TONGUES) {
        const cc = c + 3 * Math.sin(ph + q), amp = hh * (0.75 + 0.25 * Math.sin(2.3 * ph + q * 1.7));
        h = Math.max(h, amp * Math.exp(-(((x - cc) / w) ** 2)));
      }
      return h;
    };
    const base = 52 - 150 * rise, TH = 30 + 40 * rise; // 몸통 윗면, 불꽃 혀 높이
    p.shade(-106, -49, 106, 49, (x, y) => {
      const xs = x - 2.5 * Math.sin(0.3 * y + 2 * ph) * Math.min(1, Math.max(0, (base - y) / 30)); // 위로 갈수록 일렁
      const surf = base - TH * tongue(xs) - 2 * Math.sin(xs * 0.35 + ph * 1.5); // 불길 윗면(혀 포함)
      const depth = y - surf; // 윗면에서 안쪽(아래)으로 들어간 깊이
      if (depth < 0) return 0;
      const k = depth / 34 + 0.12 * (sample(F, x * 0.3 + 7, (y + t * 70) * 0.12) - 0.5);
      return tone(C, Math.min(0.62, k), x, y, 1); // 깊은 안쪽은 주황~노랑까지 (하얗게 바래지 않게)
    });
  }
}
