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

// ---- 일러스트 바탕 ----
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 칸 전체 하늘: 위→아래 색 띠, 띠 사이는 4×4 바이어 디더 */
export function sky(p, stops) {
  const S = stops.map(hex), n = S.length - 1;
  p.shade(-24, -24, 24, 24, (x, y) => {
    const f = ((y + 24) / 47) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
    const bx = ((Math.floor(x) % 4) + 4) % 4, by = ((Math.floor(y) % 4) + 4) % 4;
    return u > BAYER[by * 4 + bx] / 16 ? S[i + 1] : S[i];
  });
}
export function stars(p, R, n, ymax = 0, col = "#c8c4e6") {
  const c = hex(col);
  for (let i = 0; i < n; i++) p.px(Math.round(R.range(-22, 22)), Math.round(R.range(-22, ymax)), c);
}
/** 위에서 빛 받는 구름 덩어리(원 여러 개). cols = [테, 그늘, 몸, 빛] */
export function cloud(p, blobs, cols = ["#120e22", "#2c2648", "#463d6c", "#6e6496"]) {
  const [line, dark, mid, light] = cols.map(hex);
  const ins = (x, y) => blobs.some(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 <= r * r);
  let x0 = 99, y0 = 99, x1 = -99, y1 = -99;
  for (const [bx, by, r] of blobs) { x0 = Math.min(x0, bx - r); y0 = Math.min(y0, by - r); x1 = Math.max(x1, bx + r); y1 = Math.max(y1, by + r); }
  p.shade(x0 - 1, y0 - 1, x1 + 1, y1 + 1, (x, y) => {
    if (ins(x, y)) return !ins(x, y - 2) ? light : !ins(x, y + 3) ? dark : mid;
    if (ins(x + 1, y) || ins(x - 1, y) || ins(x, y + 1) || ins(x, y - 1)) return line;
  });
}
