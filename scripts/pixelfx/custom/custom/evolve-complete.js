// 4속성형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '4속성형'(완성) 전용 연출 — 모델 없이 화면 한 장): 화면 가득한 두꺼운 돌벽을
// 네 속성이 차례로 내리쳐 금이 쩌적 번짐 — 번개(금을 타고 전류가 처저적) · 얼음(금에서 얼음 가시가 쩡) · 물(금 틈으로 물줄기가 츄와악) · 불(모든 금이
// 시뻘겋게 달아오름) → 벽이 '쾅' 깨져 조각들이 화면 앞으로 날아오고, 뒤에서 네 빛깔 빛이 쏟아져 화면을 채움. 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-11-30 "4속성은, 각기 다른 칼로 베는 이펙트가 4번 나오는데, 한번 벨 때마다 베는 색이 4속성에 맞춰서 달라지고, 주변에 이펙트도 번개 처저적,
//   얼음 쩡-, 물 츄와악, 불 화악하면서 화면 타올려서 연출 끝나는 이런 느낌으로."
// 사용자 2026-12-01 "완성형은 약간 벽 깨부수는 이펙트로 가보자." — 속성 넷이 차례로 벽을 치고(금·속성 이펙트) 마지막에 벽을 깨부숨.
// 번개 = pixelfx lightning/_lib.js zigzag·stroke, 얼음 가시 = ice/_lib.js blade, 물방울 = water/_lib.js bead·WATER, 돌 결·점묘 = weather/_lib.js field·sample·bayer (MIT).
import { rng, hex, seg, ease, WHITE } from "../../core/index.js";
import { zigzag, stroke } from "../lightning/_lib.js";
import { blade } from "../ice/_lib.js";
import { bead, WATER } from "../water/_lib.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 내리침 넷: [때, 속성, 맞는 자리 x, y] → 깨짐 SMASH → 빛이 채움
const HITS = [
  [0.25, "thunder", -46, -12],
  [0.8, "ice", 44, 10],
  [1.35, "water", -18, 18],
  [1.9, "fire", 10, -6],
];
const SMASH = 2.4, WHITE0 = 3.15, END = 3.6;
const RAMP = {
  // 8단(어두운 → 흰)
  thunder: ["#1a1400", "#4a3a00", "#8a6a00", "#c8a000", "#ffd21a", "#ffe866", "#fff6b8", "#ffffff"],
  ice: ["#06182a", "#0d3550", "#16607e", "#2a92b0", "#5cc6dc", "#9ae8f2", "#d4f8ff", "#ffffff"],
  water: WATER,
  fire: ["#2a0602", "#5a1004", "#9a2006", "#d8400a", "#ff7a1a", "#ffb03a", "#ffe28a", "#ffffff"],
};

export const meta = {
  name: "4속성형 진화",
  desc: "Four-element evolution (custom): lightning, ice, water and fire strike a stone wall in turn, cracking it wider each time, until it bursts apart toward the camera in light.",
  tags: ["custom", "evolve", "wall", "break", "lightning", "ice", "water", "fire", "one-shot", "fullscreen"],
  size: [212, 98],
  origin: [106, 49],
  duration: END,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    stone: ["#08090c", "#15171d", "#22252d", "#30343e", "#424754", "#5a606e", "#7a8190"], // 돌벽(틈 → 그늘 → 빛 받은 모서리)
    seed: 5,
  },
};

// ── 금(균열): 내리침마다 맞은 자리에서 사방으로 들쭉날쭉 뻗는 가지들 (+ 곁가지) — 점 목록, 미리 만들어 둠
const CRACKS = HITS.map(([, , hx, hy], i) => {
  const r = rng(11 + i, 7), out = [];
  const grow = (x, y, a, len, depth) => {
    const pts = [[x, y, 0]];
    let d = 0;
    while (d < len) {
      const st = r.range(3, 6);
      a += r.range(-0.55, 0.55);
      x += Math.cos(a) * st;
      y += Math.sin(a) * st * 0.8;
      d += st;
      pts.push([x, y, d]);
      if (depth < 1 && r.next() < 0.18) grow(x, y, a + r.sign() * r.range(0.5, 1.1), len * r.range(0.3, 0.5), depth + 1);
    }
    out.push(pts);
  };
  const n = 7 + i;
  for (let k = 0; k < n; k++) grow(hx, hy, (k / n) * Math.PI * 2 + r.range(-0.3, 0.3), r.range(30, 70) + i * 10, 0);
  return out;
});

// ── 깨질 조각: 보로노이 칸 (씨앗 = 화면 곳곳 + 가운데 더 촘촘) — 화면 픽셀마다 속한 칸을 미리 계산
const SEEDS = (() => {
  const r = rng(29, 3), s = [];
  for (let k = 0; k < 30; k++) s.push([r.range(-110, 110), r.range(-52, 52)]);
  for (let k = 0; k < 10; k++) s.push([r.range(-40, 40), r.range(-22, 22)]);
  return s.map(([x, y]) => ({ x, y, sp: r.range(60, 150), grow: r.range(1.2, 3.2), spin: r.range(-2.5, 2.5), fall: r.range(20, 60) }));
})();
const CW = 232, CH = 118, CX0 = -116, CY0 = -59; // 칸 지도 범위(화면보다 조금 넓게)
const CELL = (() => {
  const m = new Int16Array(CW * CH);
  for (let j = 0; j < CH; j++)
    for (let i = 0; i < CW; i++) {
      const x = CX0 + i + 0.5, y = CY0 + j + 0.5;
      let best = 0, bd = Infinity;
      SEEDS.forEach((s, k) => {
        const d = (x - s.x) ** 2 + ((y - s.y) * 1.3) ** 2;
        if (d < bd) (bd = d), (best = k);
      });
      m[j * CW + i] = best;
    }
  return m;
})();
const cellAt = (x, y) => {
  const i = Math.floor(x - CX0), j = Math.floor(y - CY0);
  return i < 0 || j < 0 || i >= CW || j >= CH ? -1 : CELL[j * CW + i];
};
const CELL_R = SEEDS.map((s, k) => {
  let r = 0;
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) if (CELL[j * CW + i] === k) r = Math.max(r, Math.hypot(CX0 + i - s.x, CY0 + j - s.y));
  return r + 1;
});

/** 돌벽 색: 엇갈려 쌓은 큰 돌덩이(줄눈 · 돌마다 다른 밝기 · 위·왼 모서리 빛 · 아래 그늘 · 돌 결) — 점묘로 섞음 */
function wallAt(x, y, ST, F) {
  const row = Math.floor((y + 200) / 19), ly = (y + 200) - row * 19, off = row % 2 ? 17 : 0;
  const col = Math.floor((x + off + 340) / 34), lx = x + off + 340 - col * 34;
  if (lx < 1.2 || ly < 1.2) return ST[0]; // 줄눈
  const h = (Math.sin(row * 12.9898 + col * 78.233) * 43758.5453) % 1, base = 2.4 + Math.abs(h) * 1.4;
  let k = base + (sample(F, x * 0.35 + 9, y * 0.35 + 3) - 0.5) * 1.6;
  if (ly < 3 || lx < 3) k += 1.3; // 빛 받은 위·왼 모서리
  if (ly > 16.5 || lx > 31.5) k -= 1.2; // 아래·오른 그늘
  k = Math.max(0, Math.min(6, k));
  const i = Math.floor(k);
  return ST[Math.min(6, i + (k - i > bayer(x, y) ? 1 : 0))];
}

export function draw(p, t, o) {
  if (t >= END) return;
  const ST = o.stone.map(hex), F = field(o.seed, 128, 64), smashed = t >= SMASH, sa = t - SMASH;

  // 화면 흔들림: 내리칠 때마다 짧게, 깨질 때 크게
  let sx = 0, sy = 0;
  for (const [ht] of HITS) {
    const a = t - ht;
    if (a > 0 && a < 0.35) (sx += 3 * Math.exp(-a * 12) * Math.sin(a * 75)), (sy += 2 * Math.exp(-a * 12) * Math.cos(a * 61));
  }
  if (!smashed && t > HITS[3][0] + 0.2) sx += 0.8 * Math.sin(t * 90); // 깨지기 직전 떨림

  if (!smashed) {
    // ── 1. 돌벽
    p.shade(-106, -49, 106, 49, (x, y) => wallAt(x - sx, y - sy, ST, F));

    // ── 2. 금: 내리친 뒤 0.12초에 걸쳐 뻗음. 검은 틈 + 그 속성 색으로 빛나는 테 → 식어서 은은히, 불 뒤엔 모든 금이 시뻘겋게
    const fireHot = seg(t, HITS[3][0], HITS[3][0] + 0.25);
    HITS.forEach(([ht, el], i) => {
      const a = t - ht;
      if (a < 0) return;
      const C = RAMP[el].map(hex), FC = RAMP.fire.map(hex), reach = ease.outCubic(seg(a, 0, 0.12));
      const heat = 1 - seg(a, 0.1, 0.7);
      for (const pts of CRACKS[i]) {
        const L = pts[pts.length - 1][2] * reach;
        for (let q = 1; q < pts.length; q++) {
          const [x0, y0, d0] = pts[q - 1], [x1, y1] = pts[q];
          if (d0 > L) break;
          const tip = d0 / Math.max(1, pts[pts.length - 1][2]);
          const glowC = fireHot > tip * 0.8 ? FC[4 + (Math.sin(t * 20 + q) > 0 ? 1 : 0)] : heat > 0.5 ? C[6] : heat > 0 ? C[4] : C[2];
          p.line(x0 + sx + 0.7, y0 + sy + 0.7, x1 + sx + 0.7, y1 + sy + 0.7, glowC); // 빛나는 테
          p.line(x0 + sx, y0 + sy, x1 + sx, y1 + sy, ST[0]); // 틈
        }
      }
      if (fireHot > 0) p.glow(HITS[3][2] + sx, HITS[3][3] + sy, 50 * fireHot, FC[3], 0.35 * fireHot);
    });

    // ── 3. 속성 이펙트 (내리친 자리)
    HITS.forEach(([ht, el, hx, hy], i) => {
      const a = t - ht;
      if (a < 0 || a > 0.75) return;
      const C = RAMP[el].map(hex), r = rng(o.seed, 40 + i), X = hx + sx, Y = hy + sy;
      // 맞는 순간 번쩍 + 그 속성 빛이 화면을 물들임
      const fl = 1 - seg(a, 0, 0.18);
      if (fl > 0) {
        p.glow(X, Y, 34, C[6], 0.9 * fl);
        p.shade(-106, -49, 106, 49, (x, y) => (fl * 0.35 > bayer(x, y) + 0.05 ? C[2] : 0));
      }
      // 튀는 돌 부스러기
      for (let k = 0; k < 16; k++) {
        const ang = r.next() * Math.PI * 2, sp = r.range(50, 130), s = r.next() < 0.4 ? 2 : 1; // 난수 먼저
        const px = X + Math.cos(ang) * sp * a, py = Y + Math.sin(ang) * sp * a * 0.8 + 150 * a * a;
        if (a < 0.6) p.rect(px, py, s, s, ST[s === 2 ? 5 : 4]);
      }
      if (el === "thunder") {
        // 처저적: 금을 따라 전류가 기어가고, 맞은 자리에서 화면 끝까지 굵은 번개가 뻗음
        for (let q = 0; q < 6; q++) {
          const ang = r.next() * Math.PI * 2, at = r.range(0, 0.35), life = r.range(0.06, 0.13); // 난수 먼저
          const a2 = a - at;
          if (a2 < 0 || a2 > life) continue;
          const b = zigzag(rng(o.seed, 90 + q, Math.floor(t * 30)), X, Y, X + Math.cos(ang) * 140, Y + Math.sin(ang) * 80, 0.3, 0.5);
          stroke(p, b, 1 - a2 / life, C, 1.3, { hero: a2 < 0.03, light: 0.7 });
        }
        for (const pts of CRACKS[i]) {
          const u = (a * 3 + pts.length * 0.13) % 1, q = Math.floor(u * (pts.length - 1));
          if (a < 0.6 && pts[q]) p.glow(pts[q][0] + sx, pts[q][1] + sy, 4, C[6], 0.8);
        }
      } else if (el === "ice") {
        // 쩡: 맞은 자리에서 큰 얼음 가시가 사방으로 솟음 → 부서짐, 둘레에 서리
        const grow = ease.outBack(seg(a, 0.02, 0.14), 2.4), gone = seg(a, 0.45, 0.75);
        for (let q = 0; q < 9; q++) {
          const ang = (q / 9) * Math.PI * 2 + r.range(-0.2, 0.2), L = r.range(22, 46), w = r.range(6, 11); // 난수 먼저
          if (gone < 1) blade(p, X, Y, X + Math.cos(ang) * L * grow, Y + Math.sin(ang) * L * grow * 0.8, w * (1 - gone), C, { glint: a < 0.3 ? 0.55 : -1 });
        }
        const frost = ease.outCubic(seg(a, 0.04, 0.3)) * (1 - gone);
        if (frost > 0)
          p.shade(X - 60, Y - 40, X + 60, Y + 40, (x, y) => {
            const d = Math.hypot(x - X, (y - Y) * 1.4) / (55 * frost), n = sample(F, x * 0.3 + 30, y * 0.3 + 9);
            return d < 1 && 1 - d + n * 0.4 > bayer(x, y) + 0.5 ? C[5] : 0;
          });
        const ping = seg(a, 0.03, 0.06) * (1 - seg(a, 0.06, 0.25));
        if (ping > 0) p.shade(-106, -49, 106, 49, (x, y) => (ping * 0.35 > bayer(x, y) ? C[6] : 0));
      } else if (el === "water") {
        // 츄와악: 금 틈마다 물줄기가 세차게 뿜어져 나옴 (금 끝 쪽에서 바깥으로)
        CRACKS[i].forEach((pts, ci) => {
          for (let q = 0; q < 10; q++) {
            const u = r.range(0.2, 1), sp = r.range(90, 200), spread = r.range(-0.4, 0.4), at = r.range(0, 0.1), s = r.next() < 0.6 ? 3 : 2; // 난수 먼저
            const a2 = a - at, pt = pts[Math.floor(u * (pts.length - 1))], prev = pts[Math.max(0, Math.floor(u * (pts.length - 1)) - 1)];
            if (a2 < 0 || a2 > 0.6 || !pt) continue;
            const ang = Math.atan2(pt[1] - prev[1], pt[0] - prev[0]) + Math.PI / 2 * (ci % 2 ? 1 : -1) * 0.6 + spread;
            const vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp * 0.8;
            bead(p, pt[0] + sx + vx * a2, pt[1] + sy + vy * a2 + 160 * a2 * a2, vx, vy + 320 * a2, s, C, Math.min(1, 1.6 - a2 * 2.6));
          }
        });
      } else {
        // 화악: 맞은 자리에서 불길이 확 터지고 벽 전체가 달아오름 (금은 위에서 시뻘겋게)
        const burst = ease.outCubic(seg(a, 0, 0.12)) * (1 - seg(a, 0.25, 0.7));
        if (burst > 0)
          p.shade(X - 90, Y - 55, X + 90, Y + 55, (x, y) => {
            // 붕옥 불꽃처럼: 맞은 자리에서 사방으로 뻗는 불꽃 혀(각도마다 길이가 다르고 흔들림) 윤곽 하나 → 안쪽으로 색 띠
            const dx = x - X, dy = (y - Y) * 1.5, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
            const up = Math.max(0, -Math.sin(ang)); // 불은 위로 더 길게 솟음
            const tongue = (0.25 + 0.8 * sample(F, ang * 2.3 + 40, t * 5 - d * 0.06) + 0.55 * sample(F, ang * 8 + 80, t * 9 - d * 0.12)) * (0.8 + 0.9 * up);
            const edge = 80 * burst * tongue, k = 1 - d / Math.max(1, edge);
            if (k <= 0) return 0;
            const f = 1 + Math.min(1, k * 1.6) * 5.2 + (sample(F, x * 0.3, y * 0.3 - t * 20) - 0.5), i2 = Math.floor(f);
            return C[Math.max(1, Math.min(7, i2 + (f - i2 > bayer(x, y) ? 1 : 0)))];
          });
      }
    });
  } else {
    // ── 4. 깨짐: 뒤에서 쏟아지는 빛(네 빛깔 빛살이 천천히 돎) → 그 앞으로 벽 조각들이 화면 앞으로 날아오며(커지며 돌며) 흩어짐, 조각 모서리는 달아오름
    const R4 = ["thunder", "ice", "water", "fire"].map((e) => RAMP[e].map(hex));
    const open = ease.outCubic(seg(sa, 0, 0.5));
    p.shade(-106, -49, 106, 49, (x, y) => {
      const d = Math.hypot(x, y * 1.6), ang = Math.atan2(y, x) + sa * 0.8;
      const sector = Math.floor(((ang / (Math.PI * 2)) * 8 + 80) % 4), ray = Math.abs(Math.sin(ang * 4));
      const k = 1.15 - d / (30 + 160 * open) + 0.25 * ray;
      if (k > 0.85) return WHITE;
      const C = R4[sector], f = Math.max(0, k) * 6, i = Math.floor(f);
      return C[Math.min(7, 1 + i + (f - i > bayer(x, y) ? 1 : 0))];
    });
    const FC = RAMP.fire.map(hex);
    const order = SEEDS.map((s, k) => k).sort((a, b) => SEEDS[a].grow - SEEDS[b].grow); // 작게 커지는 것부터(뒤) → 크게(앞)
    for (const k of order) {
      const s = SEEDS[k], dist = Math.hypot(s.x, s.y) + 8, dx = s.x / dist, dy = s.y / dist;
      const mv = s.sp * sa + 40 * sa * sa, sc = 1 + s.grow * sa * sa * 2.2, rot = s.spin * sa;
      const cx = s.x + dx * mv * (0.6 + sc * 0.4), cy = s.y + dy * mv * 0.8 + s.fall * sa * sa;
      const ext = CELL_R[k] * sc + 2;
      if (cx + ext < -106 || cx - ext > 106 || cy + ext < -49 || cy - ext > 49) continue;
      const cr = Math.cos(-rot), sr = Math.sin(-rot);
      p.shade(cx - ext, cy - ext, cx + ext, cy + ext, (x, y) => {
        const qx = (x - cx) / sc, qy = (y - cy) / sc, wx = s.x + qx * cr - qy * sr, wy = s.y + qx * sr + qy * cr;
        if (cellAt(wx, wy) !== k) return 0;
        const edge = cellAt(wx + 1.3, wy) !== k || cellAt(wx - 1.3, wy) !== k || cellAt(wx, wy + 1.3) !== k || cellAt(wx, wy - 1.3) !== k;
        if (edge) return sa < 0.5 ? FC[5] : FC[3]; // 깨진 단면이 달아오름
        return wallAt(wx, wy, ST, F);
      });
    }
    const fl = 1 - seg(sa, 0, 0.15); // 쾅: 번쩍
    if (fl > 0) p.shade(-106, -49, 106, 49, (x, y) => (fl > bayer(x, y) ? WHITE : 0));
  }

  // ── 5. 빛이 화면을 채움 (다음 = 새 진화체)
  const wh = seg(t, WHITE0, END);
  if (wh > 0) p.shade(-106, -49, 106, 49, (x, y) => (ease.inQuad(wh) > bayer(x, y) ? WHITE : 0));
}
