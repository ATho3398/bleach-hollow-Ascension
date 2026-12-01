// 각성형 진화 (블리치 할로우 어센션 커스텀, 바스트로데 특수 진화 '각성형'(노멀 — 쓰러졌다 다시 일어남) 전용 연출 — 모델 없이 화면 한 장):
// 화면 가득한 두꺼운 돌벽을 맨주먹 같은 충격이 세 번 — 칠 때마다 하얀 충격파 고리·먼지·부스러기와 함께 금이 쩌적 번지고 점점 세짐 →
// 셋째에 모든 금이 하얗게 달아오르며 벽이 떨림 → '쾅' 깨져 조각들이 화면 앞으로 날아오고 뒤에서 하얀 빛살이 쏟아져 화면을 채움. 속성 색 없이 흰·상아빛만.
// 화면 바탕을 이 이펙트가 직접 칠한다.
// 사용자 2026-12-01 "완성형은 약간 벽 깨부수는 이펙트로 가보자." → 같은 날 정정 "그 벽 연출은, 각성형 말한거였어. 노멀 각성 있잖아. 4속은 나중에 내가 레퍼런스 줄테니까 일단 빼고, 벽 연출 다시잡어."
// 돌 결·점묘 = pixelfx weather/_lib.js field·sample·bayer (MIT).
import { rng, hex, seg, ease, WHITE } from "../../core/index.js";
import { field, sample, bayer } from "../weather/_lib.js";

// 충격 셋: [때, 세기(0..1), 맞는 자리 x, y] → 깨짐 SMASH → 빛이 채움
const HITS = [
  [0.3, 0.55, -42, -8],
  [0.9, 0.75, 40, 10],
  [1.45, 1, -4, 2],
];
const SMASH = 2.05, WHITE0 = 2.75, END = 3.2;
const NORMAL = ["#1a1812", "#3a352a", "#5e5646", "#8a8068", "#b3a793", "#d8cfba", "#f3eee2", "#ffffff"]; // 노멀(흙빛 그늘 → 상아 → 흰)

export const meta = {
  name: "각성형 진화",
  desc: "Awakened evolution (custom): three bare-force blows crack a stone wall wider each time, white shockwaves and dust, until it bursts toward the camera in white light.",
  tags: ["custom", "evolve", "wall", "break", "impact", "shockwave", "one-shot", "fullscreen"],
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
  const n = 7 + i * 2;
  for (let k = 0; k < n; k++) grow(hx, hy, (k / n) * Math.PI * 2 + r.range(-0.3, 0.3), r.range(30, 70) + i * 18, 0);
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
  const ST = o.stone.map(hex), C = NORMAL.map(hex), F = field(o.seed, 128, 64), smashed = t >= SMASH, sa = t - SMASH;
  const last = HITS[HITS.length - 1];

  // 화면 흔들림: 칠 때마다(셀수록 크게), 마지막 뒤엔 깨지기 직전 떨림
  let sx = 0, sy = 0;
  for (const [ht, pw] of HITS) {
    const a = t - ht;
    if (a > 0 && a < 0.4) (sx += 4 * pw * Math.exp(-a * 11) * Math.sin(a * 75)), (sy += 3 * pw * Math.exp(-a * 11) * Math.cos(a * 61));
  }
  if (!smashed && t > last[0] + 0.25) sx += 1.0 * Math.sin(t * 95) * seg(t, last[0] + 0.25, SMASH);

  if (!smashed) {
    // ── 1. 돌벽
    p.shade(-106, -49, 106, 49, (x, y) => wallAt(x - sx, y - sy, ST, F));

    // ── 2. 금: 친 뒤 0.12초에 걸쳐 뻗음. 검은 틈 + 하얗게 빛나는 테 → 식어 상아빛으로, 마지막 충격 뒤엔 모든 금이 하얗게 달아오름
    const hot = seg(t, last[0], last[0] + 0.3);
    HITS.forEach(([ht], i) => {
      const a = t - ht;
      if (a < 0) return;
      const reach = ease.outCubic(seg(a, 0, 0.12)), heat = 1 - seg(a, 0.1, 0.6);
      for (const pts of CRACKS[i]) {
        const L = pts[pts.length - 1][2] * reach;
        for (let q = 1; q < pts.length; q++) {
          const [x0, y0, d0] = pts[q - 1], [x1, y1] = pts[q];
          if (d0 > L) break;
          const tip = d0 / Math.max(1, pts[pts.length - 1][2]);
          const glowC = hot > tip * 0.8 ? C[6 + (Math.sin(t * 24 + q) > 0.3 ? 1 : 0)] : heat > 0.5 ? C[7] : heat > 0 ? C[5] : C[3];
          p.line(x0 + sx + 0.7, y0 + sy + 0.7, x1 + sx + 0.7, y1 + sy + 0.7, glowC); // 빛나는 테
          p.line(x0 + sx, y0 + sy, x1 + sx, y1 + sy, ST[0]); // 틈
        }
      }
    });
    if (hot > 0) p.glow(last[2] + sx, last[3] + sy, 30 + 50 * hot, C[5], 0.3 * hot);

    // ── 3. 충격 (맞은 자리): 번쩍 + 하얀 충격파 고리 둘 + 사방으로 뻗는 집중선 + 먼지 + 돌 부스러기
    HITS.forEach(([ht, pw, hx, hy], i) => {
      const a = t - ht;
      if (a < 0 || a > 0.8) return;
      const r = rng(o.seed, 40 + i), X = hx + sx, Y = hy + sy;
      const fl = 1 - seg(a, 0, 0.16);
      if (fl > 0) {
        p.glow(X, Y, 24 + 22 * pw, C[7], 0.95 * fl);
        p.shade(-106, -49, 106, 49, (x, y) => (fl * 0.3 * pw > bayer(x, y) + 0.04 ? C[5] : 0)); // 화면이 하얗게 번쩍
      }
      // 충격파 고리: 납작한 타원 테두리가 퍼지며 점묘로 옅어짐
      for (const [lag, sp, w] of [[0, 210, 2.2], [0.06, 140, 1.4]]) {
        const ra = a - lag;
        if (ra <= 0 || ra > 0.45) continue;
        const R = 6 + sp * pw * ease.outCubic(ra / 0.45) * 0.6, k = 1 - ra / 0.45;
        p.shade(X - R - 3, Y - R * 0.75 - 3, X + R + 3, Y + R * 0.75 + 3, (x, y) => {
          const d = Math.abs(Math.hypot(x - X, (y - Y) / 0.75) - R);
          return d < w && k > bayer(x, y) * 0.9 ? (d < w * 0.5 ? C[7] : C[5]) : 0;
        });
      }
      // 집중선: 맞은 자리에서 바깥으로 짧게 뻗는 흰 선
      if (a < 0.22)
        for (let q = 0; q < 14; q++) {
          const ang = r.next() * Math.PI * 2, r0 = r.range(12, 26), len = r.range(14, 34) * pw; // 난수 먼저
          const g = a / 0.22, s0 = r0 + 40 * g, s1 = s0 + len * (1 - g);
          p.line(X + Math.cos(ang) * s0, Y + Math.sin(ang) * s0 * 0.75, X + Math.cos(ang) * s1, Y + Math.sin(ang) * s1 * 0.75, q % 3 ? C[6] : WHITE);
        }
      // 먼지: 둥근 연기가 퍼지며 옅어짐 (점묘)
      for (let q = 0; q < 8; q++) {
        const ang = r.next() * Math.PI * 2, sp = r.range(25, 60), rr = r.range(4, 8); // 난수 먼저
        const px = X + Math.cos(ang) * sp * a, py = Y + Math.sin(ang) * sp * a * 0.6 - 10 * a, k = (1 - a / 0.8) * 0.7;
        p.shade(px - rr * 2, py - rr * 2, px + rr * 2, py + rr * 2, (x, y) => (Math.hypot(x - px, y - py) < rr * (1 + a) && k > bayer(x, y) ? ST[4] : 0));
      }
      // 튀는 돌 부스러기
      for (let k = 0; k < 18; k++) {
        const ang = r.next() * Math.PI * 2, sp = r.range(60, 150) * pw, s = r.next() < 0.4 ? 2 : 1; // 난수 먼저
        const px = X + Math.cos(ang) * sp * a, py = Y + Math.sin(ang) * sp * a * 0.8 + 160 * a * a;
        if (a < 0.65) p.rect(px, py, s, s, ST[s === 2 ? 6 : 5]);
      }
    });
  } else {
    // ── 4. 깨짐: 뒤에서 쏟아지는 하얀 빛(빛살이 천천히 돎) → 그 앞으로 벽 조각들이 화면 앞으로 날아오며(커지며 돌며) 흩어짐, 조각 단면은 하얗게 달아오름
    const open = ease.outCubic(seg(sa, 0, 0.5));
    p.shade(-106, -49, 106, 49, (x, y) => {
      const d = Math.hypot(x, y * 1.6), ang = Math.atan2(y, x) + sa * 0.6, ray = Math.abs(Math.sin(ang * 6));
      const k = 1.15 - d / (30 + 160 * open) + 0.3 * ray;
      if (k > 0.8) return WHITE;
      const f = Math.max(0, k) * 6, i = Math.floor(f);
      return C[Math.min(7, 2 + i + (f - i > bayer(x, y) ? 1 : 0))];
    });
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
        if (edge) return sa < 0.5 ? C[7] : C[5]; // 깨진 단면이 하얗게 달아오름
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
