// 코등이 실루엣 도형 (블리치 할로우 어센션 커스텀, 효과 아님 — 파일 이름이 _ 로 시작). 규칙서 v0.2: 외곽은 원 기반 r(θ) 가 아니라 자유 도형.
// 도형 = (x, y) → bool (원점 = 가운데, 오른쪽 +x, 아래 +y). 합치기·빼기·거울로 막대·별·틀·뿔·날개 같은 실루엣을 만든다.
// 사용자 2026-12-08 (블리치 코등이 사진 4장) "지금처럼 원형에 구멍만 바꾸지 말고 이런 느낌으로 다양하게 해줘" — 실루엣 자체가 달라야 함.
// 그리기 = _tsuba.js drawShapeTsuba(이 파일은 가져오는 것 없음 — 배정 표·검사 스크립트가 vendor 없이 읽을 수 있게).

const TAU = Math.PI * 2;
// ── 기본 도형
export const circle = (cx, cy, r) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
export const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
/** 둥근 모서리 사각: 가운데 (cx, cy), 반폭 hw·반높이 hh, 모서리 반지름 rr */
export const box = (cx, cy, hw, hh, rr = 0) => (x, y) => {
  const qx = Math.abs(x - cx) - hw + rr, qy = Math.abs(y - cy) - hh + rr;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) < rr;
};
/** 다각형(꼭짓점 [[x,y],...], 짝홀 규칙) */
export const poly = (pts) => (x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
/** n 각 별: 바깥 ro · 안 ri, 첫 꼭짓점 각 rot(기본 = 위) */
export const star = (cx, cy, n, ro, ri, rot = -Math.PI / 2) => poly(Array.from({ length: n * 2 }, (_, k) => {
  const r = k % 2 ? ri : ro, a = rot + (k * Math.PI) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}));
/** 굵은 선분(캡슐) */
export const capsule = (x0, y0, x1, y1, r) => (x, y) => {
  const dx = x1 - x0, dy = y1 - y0, u = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
  return (x0 + dx * u - x) ** 2 + (y0 + dy * u - y) ** 2 < r * r;
};
/** 고리(두께 w) */
export const ring = (cx, cy, r, w) => (x, y) => Math.abs(Math.hypot(x - cx, y - cy) - r) < w / 2;
/** 방향마다 반지름 r(a) 인 도형 */
export const radial = (rf) => (x, y) => Math.hypot(x, y) < rf(Math.atan2(y, x));
// ── 합치기
export const union = (...fs) => (x, y) => fs.some((f) => f(x, y));
export const sub = (a, ...bs) => (x, y) => a(x, y) && !bs.some((b) => b(x, y));
export const inter = (...fs) => (x, y) => fs.every((f) => f(x, y));
/** 좌우 거울(오른쪽 반만 그리면 됨) · 4분면 거울 · 회전 n 겹 */
export const mx = (f) => (x, y) => f(Math.abs(x), y);
export const m4 = (f) => (x, y) => f(Math.abs(x), Math.abs(y));
export const rot = (f, a) => (x, y) => f(x * Math.cos(-a) - y * Math.sin(-a), x * Math.sin(-a) + y * Math.cos(-a));
/** 도형 f 를 (cx, cy) 로 옮기고 a 만큼 돌림 */
export const place = (f, cx, cy, a = 0) => (x, y) => { const dx = x - cx, dy = y - cy, c = Math.cos(-a), s = Math.sin(-a); return f(dx * c - dy * s, dx * s + dy * c); };
export const spin = (f, n) => (x, y) => { for (let k = 0; k < n; k++) if (rot(f, (k * TAU) / n)(x, y)) return true; return false; };
/** 가장자리 톱니: 도형 f 를 (x 또는 y 방향) 진폭 amp·간격 per 로 깎음 */
export const serrate = (f, amp, per, axis = "y") => (x, y) => {
  const t = Math.abs(((((axis === "y" ? x : y) / per) % 1) + 1) % 1 - 0.5) * 2; // 0 = 이 가운데, 1 = 이 사이
  const s = Math.sign(axis === "y" ? y : x) || 1;
  return axis === "y" ? f(x, y + s * amp * t) : f(x + s * amp * t, y);
};

