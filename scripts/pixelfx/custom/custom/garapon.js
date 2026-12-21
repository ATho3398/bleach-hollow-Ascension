// 가라퐁 45도 (블리치 할로우 어센션 커스텀): 나무 8각 추첨기를 45도 위에서 본 입체. 손잡이를 뒤로 당겼다가
// 두 바퀴 돌리고, 멈추면 아래 구멍에서 구슬이 톡 나와 미끄럼틀을 굴러 받침 접시에 튕기고, 떠올라 빛이 터진 뒤 사라진다.
// 사용자 2026-12-21 "8각형 돌리면 구슬 나오는 일본 뽑기 모션그래픽" → "45도 각도로 하던가". 색 = 사용자 가라퐁 그림(garapon-1217).
// 그리는 법: 기계를 볼록 다면체(8각 기둥·상자)와 구로 두고 화소마다 광선을 쏴 가장 앞 면을 칠한다(정사영, 45도 회전 + 위에서 내려봄).
// 반복(loop): 처음과 끝이 같은 정지 상태라 한 바퀴만 틀면 뽑기 1회 연출. 평면판 = custom/garapon-flat.
import { TAU, WHITE, hex, clamp, smooth, ease, rand, mix } from "../../core/index.js";
import { Layer, glint, pool } from "../pickups/_lib.js";

export const meta = {
  name: "Garapon",
  desc: "A wooden octagonal lottery drum seen at 45 degrees spins twice; a ball drops out, rolls down the chute, bounces in the tray, leaps up and bursts into light.",
  tags: ["custom", "gacha", "lottery", "reward", "loop"],
  size: [152, 120],
  origin: [64, 92],
  duration: 4.6,
  loop: true,
  fps: 30,
  bg: "sky",
  options: {
    palette: ["#332a27", "#4b352a", "#634232", "#775233", "#935c38", "#a56a3e", "#b87f46", "#c68e4d", "#dfa95e", "#ecbc6d", "#f5ca81", "#fcdb94"],
    ball: ["#3a0a12", "#7a1424", "#c0283a", "#f05060", "#ff9aa0", "#ffe0e0"],
    shine: ["#7a4a10", "#c48412", "#f0b424", "#ffe066", "#fff6c4"],
    seed: 1,
  },
};

const INK = hex("#22160f");
const M = ["#3a3a42", "#55555a", "#67737d", "#8b959d", "#a1a5ab", "#bac2c7", "#e2e6e9"].map(hex);

// 시간표
const T_PULL = 0.25, T_SPIN = 0.55, T_STOP = 2.05, T_POP = 2.3, T_ROLL = 2.46, T_OFF = 2.82, T_LAND = 3.0;
const T_HOP = 3.24, T_FLASH = 3.44, T_GONE = 4.1, TURNS = 2;

// ---- 보는 방향: 기계 좌표 (p 오른쪽-앞, q 아래, s 왼쪽-앞 = 북 축) ----
const PHI = Math.PI / 4, ALPHA = 0.5, K = 1.3; // K = 화면 배율
const CP = Math.cos(PHI), SP = Math.sin(PHI), CA = Math.cos(ALPHA), SA = Math.sin(ALPHA);
/** 기계 좌표 → 화면 [X, Y, 깊이(클수록 앞)] */
function proj(p, q, s) {
  const x = p * CP - s * SP, z = p * SP + s * CP;
  return [x * K, (q * CA + z * SA) * K, -q * SA + z * CA];
}
const DIR = [CA * SP, -SA, CA * CP]; // 화면 안쪽→앞 방향(깊이 1당 기계 좌표 변화)
const toWorldN = (n) => [n[0] * CP - n[2] * SP, n[1], n[0] * SP + n[2] * CP];
const LW = (() => { const v = [-0.55, -0.72, 0.42], l = Math.hypot(...v); return v.map((x) => x / l); })();
const lam = (n) => { const w = toWorldN(n); return w[0] * LW[0] + w[1] * LW[1] + w[2] * LW[2]; };

// 볼록 다면체(면 = [n_p, n_q, n_s, h], 안 = n·P ≤ h)와 광선 교차: 가장 앞의 깊이와 그 면 번호
function convexHit(planes, o) {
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
function obb(c, u, e) {
  const pl = [];
  for (let i = 0; i < 3; i++) {
    const d = u[i][0] * c[0] + u[i][1] * c[1] + u[i][2] * c[2];
    pl.push([u[i][0], u[i][1], u[i][2], d + e[i]], [-u[i][0], -u[i][1], -u[i][2], -d + e[i]]);
  }
  return pl;
}
const box = (p0, p1, q0, q1, s0, s1) => obb([(p0 + p1) / 2, (q0 + q1) / 2, (s0 + s1) / 2], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [(p1 - p0) / 2, (q1 - q0) / 2, (s1 - s0) / 2]);
// a→b 막대 (단면 w × t, t 는 s 방향 두께)
function bar(a, b, w, t) {
  const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...v), u1 = v.map((x) => x / l);
  let u3 = Math.abs(u1[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
  const u2 = [u3[1] * u1[2] - u3[2] * u1[1], u3[2] * u1[0] - u3[0] * u1[2], u3[0] * u1[1] - u3[1] * u1[0]];
  const ul = Math.hypot(...u2), U2 = u2.map((x) => x / ul);
  u3 = [u1[1] * U2[2] - u1[2] * U2[1], u1[2] * U2[0] - u1[0] * U2[2], u1[0] * U2[1] - u1[1] * U2[0]];
  return obb([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [u1, U2, u3], [l / 2, w / 2, t / 2]);
}
const faceN = (pl, k) => [pl[k][0], pl[k][1], pl[k][2]];

// ---- 기계 치수 ----
const A = 17, LH = 12, CQ = -35; // 8각 면까지 거리, 북 반길이(s), 북 중심 높이
const HW = A * Math.tan(Math.PI / 8); // 판자 반폭
const BR = 3.5; // 구슬
const CH0 = [1, CQ + A + 4.5], CH1 = [26, -9]; // 미끄럼틀 (p, q) 윗면 위 끝 → 아래 끝
const TRAY = { p0: 27, p1: 40, s0: -6, s1: 6, q: -4 }; // 접시 바닥 윗면 q
const REST = [33.5, TRAY.q - BR];
const chuteQ = (p) => CH0[1] + ((p - CH0[0]) * (CH1[1] - CH0[1])) / (CH1[0] - CH0[0]);
const XB = [-52, 72], YB = [-84, 28]; // 그릴 화면 범위(원점 기준)
const W = XB[1] - XB[0], H = YB[1] - YB[0];
const L = new Layer(W, H);
const ZB = new Float32Array(W * H), IDB = new Int16Array(W * H), CB = new Uint32Array(W * H);

function theta(t) {
  if (t < T_PULL) return 0;
  if (t < T_SPIN) return -0.38 * ease.outCubic((t - T_PULL) / (T_SPIN - T_PULL));
  const goal = TURNS * TAU;
  if (t < T_STOP) {
    const u = (t - T_SPIN) / (T_STOP - T_SPIN), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    return -0.38 + (goal + 0.38 + 0.14) * e;
  }
  const u = t - T_STOP;
  return goal + 0.14 * Math.exp(-u * 9) * Math.cos(u * 26);
}
const omega = (t) => (theta(t + 0.01) - theta(t - 0.01)) / 0.02;

// 구슬 (p, q), 찌그러짐, 회전, 빛·사라짐
function ballAt(t) {
  if (t < T_POP || t >= T_GONE + 0.2) return null;
  if (t < T_ROLL) {
    const u = (t - T_POP) / (T_ROLL - T_POP), p = 1 + 1.5 * u, q0 = CQ + A - BR + 1, q1 = chuteQ(p) - BR;
    return { p, q: q0 + (q1 - q0) * u * u, sq: 0, rot: u * 2 };
  }
  if (t < T_OFF) {
    const u = (t - T_ROLL) / (T_OFF - T_ROLL), e = u * u, p = 2.5 + (CH1[0] - 2.5) * e;
    return { p, q: chuteQ(p) - BR, sq: 0, rot: 2 + e * 9 };
  }
  if (t < T_LAND) {
    const u = (t - T_OFF) / (T_LAND - T_OFF), p = CH1[0] + (REST[0] - CH1[0]) * u, q0 = chuteQ(CH1[0]) - BR;
    return { p, q: q0 + (REST[1] - q0) * u * u - 3 * u * (1 - u), sq: 0, rot: 11 + u * 3 };
  }
  let q = REST[1], sq = 0;
  for (const [b0, d, h] of [[T_LAND, 0.14, 4], [T_LAND + 0.14, 0.08, 1.5]]) {
    const u = (t - b0) / d;
    if (u >= 0 && u < 1) q -= h * 4 * u * (1 - u);
    if (t - b0 >= 0 && t - b0 < 0.035) sq = h > 2 ? 0.22 : 0.12;
  }
  if (t > T_HOP - 0.06 && t < T_HOP) sq = 0.3;
  const lift = 18 * ease.outBack(clamp((t - T_HOP) / (T_FLASH - T_HOP))) + (t > T_FLASH ? Math.sin((t - T_FLASH) * 7) * 1.2 : 0);
  if (t > T_HOP) (q -= lift), (sq = t < T_HOP + 0.06 ? -0.25 : 0);
  return { p: REST[0], q, sq, rot: 14 + clamp((t - T_HOP) / 0.3) * 6.3, glow: t > T_FLASH ? t - T_FLASH : -1, pop: smooth(T_GONE - 0.1, T_GONE + 0.12, t) };
}

// 나무 색: 빛 l(-1..1) → 단계, 결 무늬로 한 단계 어둡게
const woodC = (C, l, dark = 0) => C[clamp(Math.round(5.6 + l * 4.4) - dark, 1, 11)];
const metalC = (l) => M[clamp(Math.round(2.8 + l * 2.8), 0, 6)];

// 장면 물체들 (매 프레임): { planes | sphere, rad(화면 거르기), shade(P, k) }
function scene(C, B, th, jx, jq, hole, b) {
  const objs = [], dq = CQ + jq, dp = jx;
  // 북: 8 판자 + 양쪽 뚜껑
  const drum = [];
  for (let k = 0; k < 8; k++) {
    const g = (k * Math.PI) / 4 + th, n = [Math.cos(g), Math.sin(g), 0];
    drum.push([n[0], n[1], 0, A + n[0] * dp + n[1] * dq]);
  }
  drum.push([0, 0, 1, LH], [0, 0, -1, LH]);
  objs.push({
    planes: drum, c: [dp, dq, 0], rad: 30,
    shade(P, k) {
      const x = P[0] - dp, y = P[1] - dq, s = P[2];
      if (k < 8) {
        // 판자: 이음매·테 근처 밝은 모서리·쇠 띠·구멍
        const g = (k * Math.PI) / 4 + th, tang = -Math.sin(g) * x + Math.cos(g) * y, l = lam(faceN(drum, k));
        if (k === 2 && Math.abs(tang) < 2.6 && Math.abs(s) < 2.6) {
          if (Math.abs(tang) < 1.6 && Math.abs(s) < 1.6) return hole > 0.4 ? mix(C[9], WHITE, (hole - 0.4) * 1.5) : C[0];
          return metalC(l + 0.3);
        }
        if (Math.abs(Math.abs(s) - (LH - 3.2)) < 0.8) return metalC(l);
        if (Math.abs(tang) > HW - 0.7) return woodC(C, l, 3);
        if (Math.abs(s) > LH - 0.9) return woodC(C, l + 0.35);
        return woodC(C, l, rand(k, Math.floor((s + 40) / 3), 5) < 0.18 ? 1 : 0);
      }
      // 뚜껑: 회전하는 판자결, 테 경사, 가운데 쇠 축
      const cs = Math.cos(-th), sn = Math.sin(-th), u = x * cs - y * sn, v = x * sn + y * cs;
      const au = Math.abs(u), av = Math.abs(v), d = A - Math.max(au, av, (au + av) / Math.SQRT2), l = lam(faceN(drum, k));
      if (Math.hypot(x, y) < 3) return metalC(l + 0.4);
      if (d < 1.2) return woodC(C, l + 0.55);
      if (d < 2.6) return woodC(C, l - 0.15);
      const pl = Math.floor((u + 40) / 7), ip = u + 40 - pl * 7;
      if (ip < 0.9) return woodC(C, l, 2);
      return woodC(C, l, rand(pl, Math.floor((v + 40) / 3), 11) < 0.15 ? 1 : 0);
    },
  });
  // 축 + 손잡이 (앞 뚜껑 쪽 s = +LH)
  const axle = box(dp - 1.2, dp + 1.2, dq - 1.2, dq + 1.2, -LH - 4.5, LH + 8);
  objs.push({ planes: axle, c: [dp, dq, -2], rad: 16, shade: (P, k) => metalC(lam(faceN(axle, k)) + 0.2) });
  const ca = th - Math.PI / 2.6, kp = dp + Math.cos(ca) * 12, kq = dq + Math.sin(ca) * 12;
  const arm = bar([dp, dq, LH + 7], [kp, kq, LH + 7], 2.2, 1.8);
  objs.push({ planes: arm, c: [dp, dq, LH + 7], rad: 14, shade: (P, k) => metalC(lam(faceN(arm, k)) + 0.1) });
  const grip = bar([kp, kq, LH + 7.5], [kp, kq, LH + 14], 3.8, 3.8);
  objs.push({ planes: grip, c: [kp, kq, LH + 10], rad: 8, shade: (P, k) => woodC(C, lam(faceN(grip, k)) + 0.25) });
  // 받침대: 양 끝 A 자 다리 + 가로대
  for (const ss of [LH + 2.6, -LH - 2.6]) {
    for (const sg of [-1, 1]) {
      const leg = bar([sg * 15, -3, ss], [sg * 1.5, CQ + 2, ss], 3.2, 2.6);
      objs.push({ planes: leg, c: [sg * 8, -18, ss], rad: 24, shade: (P, k) => woodC(C, lam(faceN(leg, k)), rand(Math.floor(P[1] / 3), sg, 3) < 0.2 ? 1 : 0) });
    }
    const cross = box(-9, 9, -14, -11.5, ss - 1.2, ss + 1.2);
    objs.push({ planes: cross, c: [0, -13, ss], rad: 12, shade: (P, k) => woodC(C, lam(faceN(cross, k)) - 0.1) });
  }
  // 바닥판
  const base = box(-22, 44, -3, 0, -LH - 8, LH + 8);
  objs.push({
    planes: base, c: [11, -1.5, 0], rad: 50,
    shade(P, k) {
      const l = lam(faceN(base, k));
      if (k === 3) { // 윗면: 판자결
        const pl = Math.floor((P[2] + 40) / 6.5), ip = P[2] + 40 - pl * 6.5;
        return ip < 0.8 ? woodC(C, l, 2) : woodC(C, l, rand(pl, Math.floor(P[0] / 5), 7) < 0.2 ? 1 : 0);
      }
      return woodC(C, l - 0.1);
    },
  });
  // 미끄럼틀 (쇠): 바닥 + 양쪽 난간
  const ch = bar([CH0[0], CH0[1] + 0.7, 0], [CH1[0], CH1[1] + 0.7, 0], 1.4, 7);
  objs.push({ planes: ch, c: [14, -18, 0], rad: 22, shade: (P, k) => metalC(lam(faceN(ch, k))) });
  for (const sg of [-1, 1]) {
    const rail = bar([CH0[0], CH0[1] - 0.6, sg * 3.6], [CH1[0], CH1[1] - 0.6, sg * 3.6], 2.2, 1);
    objs.push({ planes: rail, c: [14, -19, sg * 3.6], rad: 22, shade: (P, k) => metalC(lam(faceN(rail, k)) + 0.15) });
  }
  // 미끄럼틀 받침 기둥
  const post = bar([CH1[0] - 1, -3, 0], [CH1[0] - 1, CH1[1] + 1.4, 0], 1.6, 1.6);
  objs.push({ planes: post, c: [CH1[0], -6, 0], rad: 6, shade: (P, k) => metalC(lam(faceN(post, k)) - 0.2) });
  // 접시: 바닥 + 네 벽
  const { p0, p1, s0, s1, q } = TRAY;
  const tray = [box(p0, p1, q, q + 1, s0, s1), box(p0, p0 + 1, q - 3, q + 1, s0, s1), box(p1 - 1, p1, q - 3, q + 1, s0, s1), box(p0, p1, q - 3, q + 1, s0, s0 + 1), box(p0, p1, q - 3, q + 1, s1 - 1, s1)];
  for (const tp of tray) objs.push({ planes: tp, c: [(p0 + p1) / 2, q, 0], rad: 16, shade: (P, k) => metalC(lam(faceN(tp, k)) + 0.2) });
  // 구슬
  if (b) {
    const r = BR * (1 - (b.pop || 0) * 0.9);
    if (r > 0.6) {
      const fl = b.glow >= 0 && b.glow < 0.07;
      objs.push({
        sphere: [b.p, b.q, 0, r], sq: b.sq, c: [b.p, b.q, 0], rad: 7,
        shade(P) {
          const n = [(P[0] - b.p) / r, (P[1] - b.q) / r, P[2] / r];
          if (fl) return lam(n) > -0.2 ? WHITE : B[5];
          if (Math.abs(n[0] * Math.sin(b.rot) + n[1] * Math.cos(b.rot)) < 0.13) return B[1];
          const l = lam(n);
          return l > 0.6 ? B[5] : l > 0.2 ? B[4] : l > -0.3 ? B[3] : B[2];
        },
      });
    }
  }
  return objs;
}

function sphereHit(sp, sq, o) {
  // 찌그러짐: q 방향 누르고 p·s 방향 늘림 (구 좌표를 늘려서 교차)
  const kx = 1 / (1 + sq), kq = 1 / (1 - sq);
  const oc = [(o[0] - sp[0]) * kx, (o[1] - sp[1] - sq * sp[3]) * kq, (o[2] - sp[2]) * kx], d = [DIR[0] * kx, DIR[1] * kq, DIR[2] * kx];
  const a = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], bb = oc[0] * d[0] + oc[1] * d[1] + oc[2] * d[2], c = oc[0] * oc[0] + oc[1] * oc[1] + oc[2] * oc[2] - sp[3] * sp[3];
  const disc = bb * bb - a * c;
  if (disc < 0) return null;
  return { D: (-bb + Math.sqrt(disc)) / a, k: 0 };
}

function render(p, objs) {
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

export function draw(p, t, o) {
  const C = o.palette.map(hex), B = o.ball.map(hex), S = o.shine.map(hex);
  while (C.length < 12) C.push(C[C.length - 1]);
  const th = theta(t), rat = clamp(Math.abs(omega(t)) / 9);
  const jx = Math.round(Math.sin(t * 61) * 1.1 * rat), jq = Math.round(Math.max(0, Math.sin(t * 47)) * -1 * rat) + (t > T_STOP && t < T_STOP + 0.06 ? -1 : 0);
  const hole = t > T_STOP && t < T_ROLL + 0.1 ? smooth(T_STOP, T_POP, t) * (1 - smooth(T_POP + 0.05, T_ROLL + 0.1, t)) : 0;
  const b = ballAt(t);

  render(p, scene(C, B, th, jx, jq, hole, b));

  // 속도선: 앞 뚜껑 둘레 밖의 짧은 호
  if (rat > 0.35)
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 9; k++) {
        const a = th + i * (TAU / 3) + 0.6 - k * 0.08, r = A + 5;
        const [X, Y] = proj(jx + Math.cos(a) * r, CQ + jq + Math.sin(a) * r, LH);
        p.dot(X, Y, k < 3 ? C[11] : C[9], (1 - k / 9) * (rat - 0.3) * 1.4);
      }
  // 덜컹 먼지: 다리 발밑
  if (rat > 0.5)
    for (const [pp, ss] of [[-15, LH + 2.6], [15, LH + 2.6]]) {
      const ph = (t * 3 + (pp > 0 ? 0.5 : 0)) % 1, [X, Y] = proj(pp + Math.sign(pp) * ph * 5, -4 - ph * 4, ss);
      p.disc(X, Y, 1.5 + ph * 2.5, hex("#d8c0a0"), (1 - ph) * 0.35 * rat);
    }
  // 구멍 빛 (북 아래)
  if (hole > 0.05) {
    const [X, Y] = proj(0, CQ + A + 1, 0);
    p.glow(X + 0.5, Y + 0.5, 4 + hole * 8, S[3], hole * 0.6);
  }
  if (!b || !(b.glow >= 0)) return;
  // 공중에서 빛: 빛줄기·고리·불꽃·반짝임·펑
  const [bx, by] = proj(b.p, b.q, 0), g = b.glow, k = (g < 0.08 ? 1 : Math.exp(-(g - 0.08) * 2.2)) * (1 - b.pop);
  const [fx, fy] = proj(b.p, -4, 0);
  pool(p, fx, fy, 24, 6, S[3], 0.5 * k);
  const grow = ease.outCubic(clamp(g / 0.16)), fade = 1 - smooth(0.35, 0.62, g);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + g * 0.9, len = ((i % 2 ? 9 : 18) + (i % 2 ? 0 : 4)) * grow * fade;
    if (len < 1) continue;
    p.line(bx + Math.cos(a) * 6, by + Math.sin(a) * 6, bx + Math.cos(a) * (6 + len), by + Math.sin(a) * (6 + len), (u) => (u < 0.35 ? S[4] : u < 0.7 ? S[3] : S[2]), (u) => (1 - u) * 0.95);
  }
  const rr = 6 + 20 * ease.outQuart(clamp(g / 0.4)), ra = 1 - clamp(g / 0.4);
  if (ra > 0.02) for (let i = 0; i < 64; i++) p.dot(bx + Math.cos((i / 64) * TAU) * rr, by + Math.sin((i / 64) * TAU) * rr, ra > 0.5 ? S[4] : S[3], ra);
  p.glow(bx + 0.5, by + 0.5, 22, S[3], 0.42 * k);
  p.glow(bx + 0.5, by + 0.5, 8, WHITE, 0.18 * k);
  for (let i = 0; i < 14; i++) {
    const life = 0.45 + rand(i, 2, 9) * 0.35, tt = g - rand(i, 3, 9) * 0.05;
    if (tt < 0 || tt > life) continue;
    const a = -Math.PI * (0.05 + 0.9 * rand(i, 4, 9)), sp = 60 + rand(i, 5, 9) * 80;
    const pos = (u) => [bx + Math.cos(a) * sp * u, by + Math.sin(a) * sp * u + 160 * u * u];
    const [x1, y1] = pos(tt), [x0, y0] = pos(Math.max(0, tt - 0.03));
    if (y1 > fy) continue;
    const f = 1 - tt / life;
    p.line(x0, y0, x1, y1, f > 0.6 ? S[4] : f > 0.3 ? S[3] : S[2], (u) => u * f);
    p.light(x1, y1, S[3], 0.3 * f);
  }
  for (const [dx, dy, d] of [[-12, -8, 0.06], [11, -5, 0.16], [-3, -17, 0.28], [13, -15, 0.4], [-14, 6, 0.5]]) {
    const u = (g - d) / 0.28;
    if (u >= 0 && u <= 1) glint(p, bx + dx, by + dy, Math.round(Math.sin(u * Math.PI) * 3), S[3], 0.35);
  }
  if (b.pop > 0 && b.pop < 1) glint(p, bx, by, Math.round(Math.sin(b.pop * Math.PI) * 4), S[4], 0.6);
}
