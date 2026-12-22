// 45도 입체 그리기 (블리치 할로우 어센션 커스텀 공용, 효과 아님): 기계 좌표(p 오른쪽-앞, q 아래, s 왼쪽-앞)의
// 볼록 다면체·구를 정사영(45도 회전 + 위에서 내려봄)으로 화소마다 광선을 쏴 가장 앞 면을 칠한다. custom/garapon · garapon-stall 이 같이 쓴다.
import { hex, clamp } from "../../core/index.js";
import { Layer } from "../pickups/_lib.js";

export const INK = hex("#22160f");
export const M = ["#3a3a42", "#55555a", "#67737d", "#8b959d", "#a1a5ab", "#bac2c7", "#e2e6e9"].map(hex);
// ---- 보는 방향: 기계 좌표 (p 오른쪽-앞, q 아래, s 왼쪽-앞 = 북 축) ----
export const PHI = Math.PI / 4, ALPHA = 0.5, K = 1.3; // K = 화면 배율
export const CP = Math.cos(PHI), SP = Math.sin(PHI), CA = Math.cos(ALPHA), SA = Math.sin(ALPHA);
/** 기계 좌표 → 화면 [X, Y, 깊이(클수록 앞)] */
export function proj(p, q, s) {
  const x = p * CP - s * SP, z = p * SP + s * CP;
  return [x * K, (q * CA + z * SA) * K, -q * SA + z * CA];
}
export const DIR = [CA * SP, -SA, CA * CP]; // 화면 안쪽→앞 방향(깊이 1당 기계 좌표 변화)
const toWorldN = (n) => [n[0] * CP - n[2] * SP, n[1], n[0] * SP + n[2] * CP];
const LW = (() => { const v = [-0.55, -0.72, 0.42], l = Math.hypot(...v); return v.map((x) => x / l); })();
export const lam = (n) => { const w = toWorldN(n); return w[0] * LW[0] + w[1] * LW[1] + w[2] * LW[2]; };

// 볼록 다면체(면 = [n_p, n_q, n_s, h], 안 = n·P ≤ h)와 광선 교차: 가장 앞의 깊이와 그 면 번호
export function convexHit(planes, o) {
  let lo = -1e9, hi = 1e9, hk = -1;
  for (let k = 0; k < planes.length; k++) {
    const n = planes[k], f0 = n[0] * o[0] + n[1] * o[1] + n[2] * o[2] - n[3], fd = n[0] * DIR[0] + n[1] * DIR[1] + n[2] * DIR[2];
    if (Math.abs(fd) < 1e-9) { if (f0 > 0) return null; continue; }
    const tt = -f0 / fd;
    if (fd > 0) { if (tt < hi) (hi = tt), (hk = k); } else if (tt > lo) lo = tt;
  }
  return hi >= lo && hk >= 0 ? { D: hi, k: hk } : null;
}
// 방향 상자: 중심 c, 서로 수직인 단위축 u[3], 반길이 e[3]
export function obb(c, u, e) {
  const pl = [];
  for (let i = 0; i < 3; i++) {
    const d = u[i][0] * c[0] + u[i][1] * c[1] + u[i][2] * c[2];
    pl.push([u[i][0], u[i][1], u[i][2], d + e[i]], [-u[i][0], -u[i][1], -u[i][2], -d + e[i]]);
  }
  return pl;
}
export const box = (p0, p1, q0, q1, s0, s1) => obb([(p0 + p1) / 2, (q0 + q1) / 2, (s0 + s1) / 2], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [(p1 - p0) / 2, (q1 - q0) / 2, (s1 - s0) / 2]);
// a→b 막대 (단면 w × t, t 는 s 방향 두께)
export function bar(a, b, w, t) {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...v), u1 = v.map((x) => x / l);
  let u3 = Math.abs(u1[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const u2 = [u3[1] * u1[2] - u3[2] * u1[1], u3[2] * u1[0] - u3[0] * u1[2], u3[0] * u1[1] - u3[1] * u1[0]];
  const ul = Math.hypot(...u2), U2 = u2.map((x) => x / ul);
  u3 = [u1[1] * U2[2] - u1[2] * U2[1], u1[2] * U2[0] - u1[0] * U2[2], u1[0] * U2[1] - u1[1] * U2[0]];
  return obb([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [u1, U2, u3], [l / 2, w / 2, t / 2]);
}
export const faceN = (pl, k) => [pl[k][0], pl[k][1], pl[k][2]];

/** 나무 색: 빛 l(-1..1) → 단계 (C = 12단계 나무), dark = 몇 단계 더 어둡게 */
export const woodC = (C, l, dark = 0, base = 5.6) => C[clamp(Math.round(base + l * 4.4) - dark, 1, C.length - 1)];
export const metalC = (l) => M[clamp(Math.round(2.8 + l * 2.8), 0, 6)];

export function sphereHit(sp, sq, o) {
  // 찌그러짐: q 방향 누르고 p·s 방향 늘림 (구 좌표를 늘려서 교차)
  const kx = 1 / (1 + sq), kq = 1 / (1 - sq);
  const oc = [(o[0] - sp[0]) * kx, (o[1] - sp[1] - sq * sp[3]) * kq, (o[2] - sp[2]) * kx], d = [DIR[0] * kx, DIR[1] * kq, DIR[2] * kx];
  const a = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], bb = oc[0] * d[0] + oc[1] * d[1] + oc[2] * d[2], c = oc[0] * oc[0] + oc[1] * oc[1] + oc[2] * oc[2] - sp[3] * sp[3];
  const disc = bb * bb - a * c;
  if (disc < 0) return null;
  return { D: (-bb + Math.sqrt(disc)) / a, k: 0 };
}


/** 화면 범위 XB·YB(원점 기준 px) 안을 그리는 그림판. objs = { planes | sphere(+sq), c, rad, shade(P, k) } */
export class IsoRenderer {
  constructor(XB, YB) {
    this.XB = XB; this.YB = YB; this.W = XB[1] - XB[0]; this.H = YB[1] - YB[0];
    this.L = new Layer(this.W, this.H);
    const n = this.W * this.H;
    this.ZB = new Float32Array(n); this.IDB = new Int16Array(n); this.CB = new Uint32Array(n);
  }
  render(p, objs) {
    const { XB, YB, W, H, L, ZB, IDB, CB } = this;
  ZB.fill(-1e9), IDB.fill(-1), CB.fill(0);
  const boxes = objs.map((ob) => {
    const [X, Y] = proj(...ob.c);
    return [(X - ob.rad * K) / K, (X + ob.rad * K) / K, (Y - ob.rad * K) / K, (Y + ob.rad * K) / K];
  });
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const X = (i + XB[0] + 0.5) / K, Y = (j + YB[0] + 0.5) / K;
      // 화면점 (X, Y, 깊이 0) → 기계 좌표
      const x = X, y = Y * CA, z = Y * SA, o = [x * CP + z * SP, y, -x * SP + z * CP];
      let best = -1e9, bi = -1, bk = 0;
      for (let n = 0; n < objs.length; n++) {
        const bx = boxes[n];
        if (X < bx[0] || X > bx[1] || Y < bx[2] || Y > bx[3]) continue;
        const ob = objs[n], h = ob.sphere ? sphereHit(ob.sphere, ob.sq, o) : convexHit(ob.planes, o);
        if (h && h.D > best) (best = h.D), (bi = n), (bk = h.k);
      }
      if (bi < 0) continue;
      const P = [o[0] + DIR[0] * best, o[1] + DIR[1] * best, o[2] + DIR[2] * best], k = j * W + i;
      ZB[k] = best, IDB[k] = bi, CB[k] = objs[bi].shade(P, bk);
    }
  // 물체 사이 경계: 뒤에 있는 쪽 화소를 먹선으로
  L.begin(XB[0], YB[0]);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (IDB[k] < 0) continue;
      let c = CB[k];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
        const kk = jj * W + ii;
        if (IDB[kk] >= 0 && IDB[kk] !== IDB[k] && ZB[kk] > ZB[k] + 1.5) { c = INK; break; }
      }
      L.set(i + XB[0], j + YB[0], c);
    }
  L.outline(INK).draw(p);
}

}
