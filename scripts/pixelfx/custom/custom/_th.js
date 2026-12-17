// 뇌 속성 아이콘 시안 공용 (블리치 할로우 어센션 커스텀). 사용자 2026-12-17 "픽셀 fx 써서 다시그려".
// 번개 줄기·잔전류·바닥 그을음은 pixelfx lightning/_lib(zigzag · stroke · crackle · scorch)을 그대로 쓰고,
// 베기 줄기 = painter.arc, 빛 = painter.glow. 색 = PAL.volt(금빛 번개 — 게임의 뇌 속성 금색), 불 = 불 고리 아이콘과 같은 램프.
// 아이콘 칸 = _icon.js(48×48, 가운데가 원점). 한 프레임 = 정지 그림 후보, 프레임마다 잔전류가 다시 튄다.
import { fit, PAL, TAU, hex } from "../../core/index.js";
import { zigzag, stroke, crackle, scorch, frameRng } from "../lightning/_lib.js";
export { TAU, hex, zigzag, stroke, crackle, scorch };

export const GOLD = PAL.volt;
export const FIRE = ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#fff3a6", "#ffffff"];
export const C8 = (pal) => fit(pal, 8);
export const frame = (t, fps = 5) => Math.floor(t * fps + 1e-6);
/** 프레임마다 바뀌는 난수(잔전류) */
export const R = (o, t, salt = 0) => frameRng(o.seed, frame(t), salt);
/** 프레임과 무관한 난수(별·배경) */
export const R0 = (o, salt = 0) => frameRng(o.seed, 0, 900 + salt);
const deg = (d) => (d * Math.PI) / 180;
export { deg };

/** 굵은 번개 한 줄기(halo · 몸 · 흰 심 · 빛) */
export function bolt(p, C, R, x0, y0, x1, y1, { jag = 0.3, forks = 0.3, s = 1, k = 1, core, light = 0.55 } = {}) {
  const b = zigzag(R, x0, y0, x1, y1, jag, forks);
  stroke(p, b, k, C, s, { core, light });
  return b;
}
/** 가는 잔전류 */
export function zap(p, C, R, x0, y0, x1, y1, { jag = 0.35, forks = 0.25, k = 0.9, glow = 0.4 } = {}) {
  const b = zigzag(R, x0, y0, x1, y1, jag, forks);
  crackle(p, b, k, C, glow);
  return b;
}
/** 반짝임(십자) */
export function twinkle(p, C, x, y, n = 1, k = 0.35) {
  x = Math.round(x); y = Math.round(y);
  for (let i = 1; i <= n; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(x + dx * i, y + dy * i, i === n && n > 1 ? C[5] : C[6]);
  p.px(x, y, C[7]);
  p.glow(x, y, 3 + n * 2, C[4], k);
}
/** 양 끝이 가는 초승달 베기 줄기: 어두운 테 · 몸 · 바깥쪽 흰 날 · 빛 */
export function crescent(p, C, cx, cy, r, a0, a1, wmax, { glow = 0.45, power = 0.9, a = 1 } = {}) {
  const w = (u) => 0.3 + wmax * Math.pow(Math.sin(Math.PI * u), power);
  p.arc(cx, cy, r + 1, (u) => (w(u) > 0.6 ? w(u) + 1.6 : 0), a0, a1, C[2], a);
  p.arc(cx, cy, r, w, a0, a1, (u, v) => (v > 0.7 ? C[7] : v > 0.38 ? C[6] : C[5]), a);
  for (let i = 1; i < 8; i++) {
    const t = i / 8, ang = a0 + (a1 - a0) * t, rr = r - wmax * 0.5;
    p.glow(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 9, C[4], glow * Math.sin(Math.PI * t) * a);
  }
}
/** 2차 곡선을 따라 밑동 폭 w → 끝 0 인 송곳니 꼴 */
export function hornPts(p0, pc, p1, w, power = 0.8) {
  const cen = [];
  for (let k = 0; k <= 24; k++) {
    const t = k / 24;
    cen.push([t, (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * pc[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * pc[1] + t * t * p1[1]]);
  }
  const L = [], Rt = [];
  cen.forEach(([t, x, y], i) => {
    const a = cen[Math.max(i - 1, 0)], b = cen[Math.min(i + 1, cen.length - 1)];
    const dx = b[1] - a[1], dy = b[2] - a[2], n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n, h = (w / 2) * (1 - t) ** power;
    L.push([x + nx * h, y + ny * h]); Rt.push([x - nx * h, y - ny * h]);
  });
  return { L, R: Rt, pts: [...L, ...Rt.reverse()] };
}
/** 송곳니: 어두운 테 · 몸 · 한쪽 빛 · 끝 반짝 */
export function fang(p, C, p0, pc, p1, w, { glow = 0.35, light = "L" } = {}) {
  const out = hornPts(p0, pc, p1, w + 2.4, 0.7), body = hornPts(p0, pc, p1, w), hi = hornPts(p0, pc, p1, w * 0.55);
  p.poly(out.pts, C[2]);
  p.poly(body.pts, C[5]);
  p.poly(hi.pts, C[6]);
  const edge = light === "L" ? body.L : body.R;
  p.polyline(edge.slice(1, 15), C[7]);
  p.glow(p1[0], p1[1], 7, C[4], glow);
  p.glow((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 12, C[4], glow * 0.6);
}
/** 빛 구슬 */
export function orb(p, C, x, y, r, k = 0.8) {
  p.glow(x, y, r * 3.4, C[4], 0.5 * k);
  p.glow(x, y, r * 1.5, C[6], 0.55 * k);
  p.circle(x, y, r + 1, C[2]);
  p.circle(x, y, r, (d) => (d < 0.34 ? C[7] : d < 0.62 ? C[6] : d < 0.86 ? C[5] : C[4]));
  p.circle(x - r * 0.32, y - r * 0.32, Math.max(1, r * 0.3), C[7]);
}
/** 기운 타원 선(궤도·진) */
export function orbit(p, c, cx, cy, rx, ry, rot = 0, a0 = 0, a1 = TAU, a = 1) {
  let prev = null;
  const cr = Math.cos(rot), sr = Math.sin(rot);
  for (let i = 0; i <= 96; i++) {
    const t = a0 + ((a1 - a0) * i) / 96, x = rx * Math.cos(t), y = ry * Math.sin(t), q = [cx + x * cr - y * sr, cy + x * sr + y * cr];
    if (prev) p.line(prev[0], prev[1], q[0], q[1], c, a);
    prev = q;
  }
}

// ---- 일러스트 바탕 — 전부 pixelfx 것 ----
// 하늘·바닥 = core/scene.js backdrop("sky" 밤하늘·별 / "ground" 돌바닥). 구름 = lightning/storm-cloud 의 구름(메타볼 덩어리,
// 위는 빛·아래는 어두운 배, 안에서 번쩍이는 빛)을 아이콘 칸 크기로 옮긴 것. 달 = weather/clouds 의 달.
// The billow field, its slope-and-height shading and the light from discharges inside are adapted from pixelfx
// lightning/storm-cloud and weather/clouds (after Sprite Fusion's open-source lightning and fog,
// https://www.spritefusion.com/pixel-art-vfx), MIT License, Copyright (c) 2026 Hugo Duprez.
import { backdrop, tileNoise, smooth, clamp as clampN, mix as mixC, WHITE } from "../../core/index.js";
const SKYBG = backdrop("sky", 48, 48), GROUNDBG = {};
/** 칸 전체 밤하늘(pixelfx backdrop "sky"). tint = [색, 세기] 로 물들일 수 있다 */
export function sky(p, tint) {
  const tc = tint ? hex(tint[0]) : 0;
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) p.px(x - 24, y - 24, tint ? mixC(SKYBG[y * 48 + x], tc, tint[1]) : SKYBG[y * 48 + x]);
}
/** gy 아래 바닥(pixelfx backdrop "ground") */
export function ground(p, gy) {
  const k = gy + 24, B = (GROUNDBG[k] ??= backdrop("ground", 48, 48, k));
  for (let y = k; y < 48; y++) for (let x = 0; x < 48; x++) p.px(x - 24, y - 24, B[y * 48 + x]);
}
export const CLOUD = ["#09070f", "#120f1e", "#1b182e", "#252640", "#323758", "#464d78", "#646b9c"];
const TH = 0.35, VIS = Math.sqrt(1 - Math.sqrt(TH));
/**
 * 폭풍 구름(storm-cloud 방식). billows = [[x, y, 보이는 반지름], ...], top·base = 구름 위·평평한 밑 y,
 * lit = Map(billow 번호 → 안쪽 번쩍임 세기), C = 번개 램프(빛 받은 칸), K = 구름 램프, ph = 0..1 (뭉게뭉게 움직임)
 */
export function stormCloud(p, C, billows, { top, base, lit = new Map(), K = CLOUD, seed = 8, ph = 0 } = {}) {
  const Kc = K.map(hex), ramp = [...Kc, C[3], C[4], C[5], C[6]], n = Kc.length;
  const B = billows.map(([x, y, v], i) => ({ x: x + 1.2 * Math.sin(6.283 * (ph + i * 0.37)), y, r: v / VIS, k: lit.get(i) ?? 0 }));
  for (let py = -24; py < 24; py++)
    for (let px = -24; px < 24; px++) {
      const cx = px + 0.5, cy = py + 0.5;
      let F = 0, GX = 0, GY = 0, L = 0;
      for (const b of B) {
        const dx = cx - b.x, dy = cy - b.y, r2 = b.r * b.r, d2 = (dx * dx + dy * dy) / r2;
        if (d2 >= 1) continue;
        const u = 1 - d2, c = u * u;
        F += c; GX += (-4 * u * dx) / r2; GY += (-4 * u * dy) / r2;
        if (b.k) L += b.k * (0.25 + 0.75 * c);
      }
      if (F < TH - 0.06) continue;
      const bs = base + 1.2 * tileNoise(cx * 0.12 + 9 * ph, 3, 9, 0, seed + 5);
      F = F * (1 - smooth(bs - 3, bs, cy)) + 0.05 * tileNoise(cx * 0.21 + 18 * ph, cy * 0.21, 18, 0, seed);
      if (F < TH) continue;
      const gl = Math.hypot(GX, GY) || 1, lam = -(GX * 0.42 + GY * 0.9) / gl, edge = Math.min(1, gl * 5) * (F < TH + 0.08 ? 1 : 0.55);
      const h = 1 - 2 * clampN((cy - top) / (base - top));
      let i = 2.7 + 2.2 * h + 1.3 * lam * edge + 0.4 * tileNoise(cx * 0.16 + 12 * ph, cy * 0.16, 12, 0, seed + 9);
      if (F < TH + 0.05 && lam > 0.3 && h > -0.5) i += 1;
      if (cy > bs - 3) i -= 1;
      i = clampN(Math.round(i), 0, n - 1);
      const LL = L * (0.7 + 0.6 * tileNoise(cx * 0.2 - 14 * ph, cy * 0.2, 14, 0, seed + 3));
      if (LL > 0.12) i = Math.min(ramp.length - 1, i + Math.round(LL * 5.5));
      p.px(px, py, ramp[i]);
    }
  for (const b of B) if (b.k) p.glow(b.x, b.y, b.r * VIS * 2, C[4], 0.35 * b.k);
}
export const MOON = ["#0c0c18", "#16172a", "#232540", "#363a5a", "#545a80", "#8088ae", "#bcc4e2", "#f2f4ff"];
/** 달(weather/clouds 의 달: 옅은 원판 · 어두운 바다 · 빛 받는 쪽 밝은 테 · 달무리) */
export function moon(p, MX, MY, MR) {
  const C = fit(MOON, 8), k = MR / 12;
  p.shade(MX - MR - 1, MY - MR - 1, MX + MR + 1, MY + MR + 1, (x, y, out) => {
    const dx = (x - MX) / k, dy = (y - MY) / k, d = Math.hypot(dx, dy) / 12;
    if (d > 1) return;
    const sea = (dx + 4) ** 2 + (dy + 2) ** 2 < 14 || (dx - 3) ** 2 + (dy - 4) ** 2 < 9 || (dx - 5) ** 2 + (dy + 5) ** 2 < 4;
    out.c = d > 0.86 ? (dx + dy < 0 ? C[6] : WHITE) : sea ? C[5] : d < 0.5 && dx + dy < 0 ? WHITE : C[7];
  });
  p.glow(MX, MY, MR * 4, C[4], 0.14); p.glow(MX, MY, MR * 1.8, C[6], 0.25);
}

// ---- 기존 pixelfx 이펙트를 그대로 불러 칸에 놓기 (블록 아이콘 규칙: README "pixelfx 에 있는 이펙트·그림을 그대로 불러 48×48 칸에") ----
import { chain } from "../../core/index.js";
/** 금빛으로 바꿀 때 쓰는 불꽃·스파크 램프 */
export const GOLD_SPARKS = ["#ffffff", "#fff08a", "#ffd23c", "#e8a218"];
/**
 * cues = chain 큐(이펙트·자리·옵션). bg(p, t, o) = 뒤에 먼저 깔 것(하늘 등), top(p, t, o) = 위에 더할 것(잔전류 등).
 */
export function placed(cues, { bg, top } = {}) {
  const mk = chain(cues);
  return (o) => {
    const c = mk(o);
    let t = 0;
    return {
      update(dt) { t += dt; c.update(dt); },
      drawBack(p) { if (bg) bg(p, t, o); c.drawBack(p); },
      draw(p) { c.draw(p); if (top) top(p, t, o); },
    };
  };
}
