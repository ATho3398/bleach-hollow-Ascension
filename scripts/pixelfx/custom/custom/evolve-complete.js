// 4속성형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '4속성형' 전용 연출 — 모델 없이 화면 한 장): 서로 다른 칼 베기가 네 번,
// 벨 때마다 베기 색이 속성 색으로 바뀌고 둘레 이펙트가 따라옴 — 번개 '처저적' · 얼음 '쩡-' · 물 '츄와악' · 불 '화악'(불길이 화면을 타고 올라 끝).
// 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "4속성은, 각기 다른 칼로 베는 이펙트가 4번 나오는데, 한번 벨 때마다 베는 색이 4속성에 맞춰서 달라지고, 주변에 이펙트도 번개 처저적,
//   얼음 쩡-, 물 츄와악, 불 화악하면서 화면 타올려서 연출 끝나는 이런 느낌으로."
// 번개 = pixelfx lightning/_lib.js zigzag·crackle, 얼음 = ice/_lib.js blade, 물 = water/_lib.js bead·ring·WATER, 불 = fire/_lib.js flameTongue (MIT, THIRD_PARTY_NOTICES.md).
import { rng, hex, seg, ease, WHITE, TAU } from "../../core/index.js";
import { zigzag, crackle } from "../lightning/_lib.js";
import { blade } from "../ice/_lib.js";
import { bead, WATER } from "../water/_lib.js";
import { flameTongue, noiseFor, BIG_LAYERS } from "../fire/_lib.js";

// 베기 네 번: [때, 속성, 호 가운데 x, y(화면 가운데 근처), 기울기(라디안), 반지름]
const SLASHES = [
  [0.25, "thunder", -6, -2, -0.9, 125],
  [0.9, "ice", 6, 4, 2.3, 120],
  [1.55, "water", -4, 4, 0.7, 130],
  [2.2, "fire", 4, -2, -2.4, 135],
];
/** 베기 한 번이 휩쓰는 각도(라디안) — 큰 반지름에 짧게 = 납작하게 화면을 가로지르는 칼 자국 */
const SW = 0.95;
const RISE0 = 2.4, RISE1 = 3.2, END = 3.6; // 불길이 화면을 타고 오름
const RAMP = {
  // 8단(어두운 → 흰): 베기 테두리·이펙트 색
  thunder: ["#1a1400", "#4a3a00", "#8a6a00", "#c8a000", "#ffd21a", "#ffe866", "#fff6b8", "#ffffff"],
  ice: ["#06182a", "#0d3550", "#16607e", "#2a92b0", "#5cc6dc", "#9ae8f2", "#d4f8ff", "#ffffff"],
  water: WATER,
  fire: ["#2a0602", "#5a1004", "#9a2006", "#d8400a", "#ff7a1a", "#ffb03a", "#ffe28a", "#ffffff"],
};

export const meta = {
  name: "4속성형 진화",
  desc: "Four-element evolution (custom): four sword slashes, each in its element's colour — lightning crackles, ice spikes ring out, water sprays, fire roars up and engulfs the screen.",
  tags: ["custom", "evolve", "slash", "lightning", "ice", "water", "fire", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { screen: "#0c0a10", seed: 5 },
};

/** 초승달 베기: 중심 (cx, cy), 반지름 R, 기울기 rot 를 축으로 120° 휩쓸며 prog(0..1)까지 그음. k = 남은 세기(1 → 0 사라짐) */
function slash(p, cx, cy, rot, R, prog, k, C) {
  if (k <= 0 || prog <= 0) return;
  const sweep = SW * prog, a0 = rot - SW / 2, w = 3.2 * k;
  for (let s = 0; s <= sweep; s += 0.015) {
    const u = s / SW, a = a0 + s, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.75;
    const th = w * Math.sin(Math.PI * u) + 0.5; // 가운데가 가장 두꺼운 초승달
    const fresh = Math.max(0, 1 - (sweep - s) / 0.9); // 칼끝 쪽이 밝음
    p.circle(x, y, th + 1, C[3]);
    p.circle(x, y, th * 0.65, k > 0.5 && fresh > 0.3 ? WHITE : C[6]);
    if (s % 0.12 < 0.015) p.glow(x, y, 8 * k, C[4], 0.35 * k);
  }
}

export function draw(p, t, o) {
  if (t >= END) return;
  const BG = hex(o.screen), N = noiseFor(0), n = (rate, seed, off) => N(t, rate, seed, off);
  p.rect(-106, -49, 212, 98, BG);

  SLASHES.forEach(([ts, el, ox, oy, rot, R], i) => {
    if (t < ts) return;
    // 호의 가운데가 (ox, oy) — 화면 가운데를 가로지르는 베기 (호의 중심은 그 반대쪽)
    const cx = ox - Math.cos(rot) * R, cy = oy - Math.sin(rot) * R * 0.75;
    const C = RAMP[el].map(hex), ag = t - ts, prog = ease.outCubic(seg(ag, 0, 0.12)), k = 1 - seg(ag, 0.18, 0.62);
    const r = rng(o.seed, 40 + i);
    // 베기 자리의 점들 (이펙트가 여기서 터짐)
    const along = (u) => {
      const a = rot - SW / 2 + SW * u;
      return [cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.75, a];
    };
    if (el === "thunder") {
      // 번개 처저적: 베기 줄기에서 바깥으로 갈래 번개가 여러 번 번쩍
      for (let q = 0; q < 12; q++) {
        const u = r.next(), len = r.range(26, 56), dir = r.next() * TAU, at = r.range(0.03, 0.42), life = 0.12; // 난수 먼저
        const [x, y] = along(u), a2 = ag - at;
        if (a2 < 0 || a2 > life) continue;
        const b = zigzag(rng(o.seed, 90 + i * 10 + q, Math.floor(ag * 30)), x, y, x + Math.cos(dir) * len, y + Math.sin(dir) * len, 0.35, 0.5);
        crackle(p, b, 1 - a2 / life, C, 0.8);
        if (a2 < 0.04) p.glow(x, y, 14, C[6], 0.5);
      }
    } else if (el === "ice") {
      // 얼음 쩡-: 베기 줄을 따라 얼음 가시가 바깥으로 솟았다 부서짐 + 쩡 하는 흰 번쩍
      const grow = ease.outBack(seg(ag, 0.06, 0.18), 2.2), gone = seg(ag, 0.45, 0.65);
      for (let q = 0; q < 9; q++) {
        const u = (q + 0.5) / 9 + r.range(-0.03, 0.03), L = r.range(20, 40), w = r.range(5, 8);
        const [x, y, a] = along(u), ox = Math.cos(a), oy = Math.sin(a) * 0.75, side = q % 2 ? 1 : -0.6;
        if (grow > 0 && gone < 1) blade(p, x, y, x + ox * L * grow * side, y + oy * L * grow * side, w * (1 - gone), C, { glint: ag < 0.25 ? 0.5 : -1 });
      }
      const ping = seg(ag, 0.06, 0.09) * (1 - seg(ag, 0.09, 0.3)); // 쩡: 가시가 솟는 순간 하얗게 번쩍
      if (ping > 0) for (let q = 0; q < 5; q++) { const [x, y] = along((q + 0.5) / 5); p.glow(x, y, 16, C[6], 0.7 * ping); }
    } else if (el === "water") {
      // 물 츄와악: 베기 방향으로 물보라가 흩뿌려지고 물방울이 떨어짐 + 물결 고리
      for (let q = 0; q < 64; q++) {
        const u = r.next(), sp = r.range(90, 210), spread = r.range(-0.6, 0.6), s = r.next() < 0.5 ? 3 : 2, at = r.range(0, 0.1); // 난수 먼저
        const [x, y, a] = along(u), d = a + Math.PI / 2 + spread, a2 = ag - at;
        if (a2 < 0 || a2 > 0.6) continue;
        const vx = Math.cos(d) * sp, vy = Math.sin(d) * sp * 0.7, X = x + vx * a2, Y = y + vy * a2 + 90 * a2 * a2;
        bead(p, X, Y, vx, vy + 180 * a2, s, C, Math.min(1, 1.6 - a2 * 2.4));
      }
    } else if (el === "fire") {
      // 불 화악: 베기 줄에서 불꽃이 솟구침 → 아래에서 불길이 화면을 타고 올라 덮음
      const H = [...C].reverse(); // 뜨거운 쪽(흰) 먼저
      const burst = seg(ag, 0.03, 0.2) * (1 - seg(ag, 0.5, 0.9));
      for (let q = 0; q < 10; q++) {
        const u = (q + 0.5) / 10, [x, y] = along(u), h = (10 + 14 * Math.abs(Math.sin(q * 1.7))) * burst;
        flameTongue(p, x, y + 4, h, 4, n(2, q, 0) * 3, n, 30 + q, H, BIG_LAYERS);
      }
    }
    slash(p, cx, cy, rot, R, prog, k, C);
    // 벨 때마다 화면이 그 색으로 아주 짧게 번쩍
    const fl = seg(ag, 0, 0.03) * (1 - seg(ag, 0.03, 0.14));
    if (fl > 0) p.rect(-106, -49, 212, 98, C[4], 0.25 * fl);
  });

  // ── 불길이 화면을 타고 올라 덮음 (끝)
  const rise = ease.inQuad(seg(t, RISE0, RISE1));
  if (rise > 0) {
    const C = RAMP.fire.map(hex), H = [...C].reverse();
    p.rect(-106, 49 - 110 * rise * 0.85, 212, 110 * rise, C[1]); // 타오른 뒤의 붉은 어둠
    for (let q = 0; q < 16; q++) {
      const x = -106 + (q + 0.5) * (212 / 16), h = (30 + 100 * rise) * (0.75 + 0.25 * Math.sin(q * 2.3));
      flameTongue(p, x, 52, h, 12, n(1.4, q + 50, 0) * 8, n, 70 + q, H, BIG_LAYERS, 0.8, 2);
    }
    if (rise >= 0.98) p.rect(-106, -49, 212, 98, C[2]);
  }
}
