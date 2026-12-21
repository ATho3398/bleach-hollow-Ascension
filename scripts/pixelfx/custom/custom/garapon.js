// 가라퐁 (블리치 할로우 어센션 커스텀): 나무 8각 추첨기 정면. 손잡이를 뒤로 당겼다가 두 바퀴 돌리고,
// 멈추면 아래 구멍에서 구슬이 톡 나와 미끄럼틀을 굴러 받침 접시에 튕기며 떨어진다. 빛이 터지고 구슬이 반짝 사라진다.
// 사용자 2026-12-21 "8각형 돌리면 구슬 나오는 일본 뽑기 모션그래픽 하나 뽑아볼래". 색 = 사용자 가라퐁 그림(garapon-1217).
// 반복(loop): 처음과 끝이 같은 정지 상태라 한 바퀴만 틀면 뽑기 1회 연출.
import { TAU, WHITE, hex, clamp, smooth, ease, rand, mix } from "../../core/index.js";
import { Layer, glint, pool, blobShadow } from "../pickups/_lib.js";

export const meta = {
  name: "Garapon",
  desc: "A wooden octagonal lottery drum spins twice with a rattle; a ball pops out, rolls down the chute, bounces in the tray, leaps up and bursts into light.",
  tags: ["custom", "gacha", "lottery", "reward", "loop"],
  size: [144, 112],
  origin: [76, 104],
  duration: 4.6,
  loop: true,
  fps: 30,
  bg: "ground",
  options: {
    // 나무 (어두운 → 밝은) — 사용자 그림 색
    palette: ["#332a27", "#4b352a", "#634232", "#775233", "#935c38", "#a56a3e", "#b87f46", "#c68e4d", "#dfa95e", "#ecbc6d", "#f5ca81", "#fcdb94"],
    // 구슬 (어두운 → 밝은)
    ball: ["#3a0a12", "#7a1424", "#c0283a", "#f05060", "#ff9aa0", "#ffe0e0"],
    // 터지는 빛
    shine: ["#7a4a10", "#c48412", "#f0b424", "#ffe066", "#fff6c4"],
    seed: 1,
  },
};

const INK = hex("#22160f");
const M = ["#3a3a42", "#55555a", "#67737d", "#8b959d", "#a1a5ab", "#bac2c7", "#e2e6e9"].map(hex);
const LX = -0.6, LY = -0.8; // 빛 = 왼쪽 위

// 시간표
const T_PULL = 0.25, T_SPIN = 0.55, T_STOP = 2.05, T_POP = 2.3, T_ROLL = 2.46, T_OFF = 2.82, T_LAND = 3.0, T_REST = 3.22;
const T_HOP = 3.24, T_FLASH = 3.44, T_GONE = 4.1, TURNS = 2;

// 기계 치수 (바닥 = y 0)
const DX = 2, DY = -54, A = 24; // 북 중심, 8각 내접 반지름(면까지 거리)
const R = A / Math.cos(Math.PI / 8); // 꼭짓점까지
const HOLE = A - 4; // 구멍 = 북 로컬 (0, HOLE) — 정지하면 맨 아래
const CH0 = [DX - 1, DY + A + 5], CH1 = [-30, -13]; // 미끄럼틀 위 끝 → 아래 끝 (윗면)
const BR = 4.5; // 구슬 반지름
const TRAY = { x0: -44, x1: -26, y: -8 }; // 받침 접시(바닥면 y)
const BALL_REST = [-35, TRAY.y - BR + 1];

const L = new Layer(136, 112);

// 북 회전각: 당김 → 가속 → 두 바퀴 → 살짝 넘쳤다 돌아옴
function theta(t) {
  if (t < T_PULL) return 0;
  if (t < T_SPIN) return -0.38 * ease.outCubic((t - T_PULL) / (T_SPIN - T_PULL));
  const goal = TURNS * TAU;
  if (t < T_STOP) {
    const u = (t - T_SPIN) / (T_STOP - T_SPIN);
    const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    return -0.38 + (goal + 0.38 + 0.14) * e;
  }
  const u = t - T_STOP;
  return goal + 0.14 * Math.exp(-u * 9) * Math.cos(u * 26);
}
const omega = (t) => (theta(t + 0.01) - theta(t - 0.01)) / 0.02;

// 미끄럼틀 윗면 y(x)
const chuteY = (x) => CH0[1] + ((x - CH0[0]) * (CH1[1] - CH0[1])) / (CH1[0] - CH0[0]);

// 구슬 위치·찌그러짐·회전 (없으면 null)
function ballAt(t) {
  if (t < T_POP || t >= T_GONE + 0.2) return null;
  const hx = DX, hy = DY + HOLE;
  if (t < T_ROLL) {
    // 구멍에서 톡 튀어나와 미끄럼틀 위로 떨어짐
    const u = (t - T_POP) / (T_ROLL - T_POP), x = hx - 1.5 * u, y0 = hy, y1 = chuteY(hx - 1.5) - BR;
    return { x, y: y0 + (y1 - y0) * u * u - 5 * Math.sin(u * Math.PI) * (1 - u * 0.4), sq: 0, rot: u * 2 };
  }
  if (t < T_OFF) {
    // 미끄럼틀을 굴러 내려감 (점점 빨라짐)
    const u = (t - T_ROLL) / (T_OFF - T_ROLL), e = u * u, x = (CH0[0] - 1.5) + (CH1[0] - CH0[0] + 1.5) * e;
    return { x, y: chuteY(x) - BR, sq: u < 0.12 ? 0.25 : 0, rot: 2 + e * 9 };
  }
  if (t < T_LAND) {
    // 끝에서 떨어져 접시로
    const u = (t - T_OFF) / (T_LAND - T_OFF), x = CH1[0] + (BALL_REST[0] - CH1[0]) * u, y0 = chuteY(CH1[0]) - BR;
    return { x, y: y0 + (BALL_REST[1] - y0) * u * u - 3 * u * (1 - u), sq: 0, rot: 11 + u * 3 };
  }
  // 튕김 두 번 → 위로 떠올라 공중에서 빛 → 펑
  const bounce = [[T_LAND, 0.14, 4], [T_LAND + 0.14, 0.08, 1.5]];
  let y = BALL_REST[1], sq = 0;
  for (const [b0, d, h] of bounce) {
    const u = (t - b0) / d;
    if (u >= 0 && u < 1) y -= h * 4 * u * (1 - u);
    if (t - b0 >= 0 && t - b0 < 0.035) sq = h > 2 ? 0.22 : 0.12;
  }
  if (t > T_HOP - 0.06 && t < T_HOP) sq = 0.3; // 뛰기 전 웅크림
  const lift = 20 * ease.outBack(clamp((t - T_HOP) / (T_FLASH - T_HOP))) + (t > T_FLASH ? Math.sin((t - T_FLASH) * 7) * 1.2 : 0);
  if (t > T_HOP) y -= lift, (sq = t < T_HOP + 0.06 ? -0.25 : 0);
  const g = t > T_FLASH ? t - T_FLASH : -1;
  return { x: BALL_REST[0], y, sq, rot: 14 + clamp((t - T_HOP) / 0.3) * 6.3, glow: g, pop: smooth(T_GONE - 0.1, T_GONE + 0.12, t) };
}

// 8각 거리: 북 로컬 좌표(u, v)에서 면까지 남은 거리와 가장 가까운 면의 바깥 방향(로컬)
function octa(u, v) {
  const au = Math.abs(u), av = Math.abs(v), ad = (au + av) / Math.SQRT2;
  const m = Math.max(au, av, ad);
  let nx, ny;
  if (m === au) (nx = Math.sign(u)), (ny = 0);
  else if (m === av) (nx = 0), (ny = Math.sign(v));
  else (nx = Math.sign(u) / Math.SQRT2), (ny = Math.sign(v) / Math.SQRT2);
  return { d: A - m, nx, ny };
}

function seg(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, w = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy));
  return Math.hypot(px - ax - vx * w, py - ay - vy * w);
}

function paintDrum(p, C, th, sx, sy, hole) {
  const cx = DX + sx, cy = DY + sy, cs = Math.cos(th), sn = Math.sin(th);
  L.begin(-68, -100);
  // 뒤판(두께): 오른쪽 아래로 밀린 어두운 8각
  L.fill(cx - R - 1, cy - R - 1, cx + R + 7, cy + R + 7, (x, y) => {
    const qx = x - cx - 4, qy = y - cy - 4, u = qx * cs + qy * sn, v = -qx * sn + qy * cs, o = octa(u, v);
    if (o.d < 0) return 0;
    return o.d < 1.2 ? C[1] : o.d < 3 ? C[3] : C[4];
  });
  // 앞판: 테두리 경사(빛 방향) + 나무 판자결 + 구멍
  L.fill(cx - R - 1, cy - R - 1, cx + R + 1, cy + R + 1, (x, y) => {
    const qx = x - cx, qy = y - cy, u = qx * cs + qy * sn, v = -qx * sn + qy * cs, o = octa(u, v);
    if (o.d < 0) return 0;
    // 면의 바깥 방향을 화면 방향으로
    const wx = o.nx * cs - o.ny * sn, wy = o.nx * sn + o.ny * cs, l = wx * LX + wy * LY;
    if (o.d < 1.3) return l > 0.35 ? C[11] : l > -0.2 ? C[9] : l > -0.6 ? C[6] : C[4];
    if (o.d < 3.2) return l > 0.35 ? C[10] : l > -0.2 ? C[8] : C[6];
    // 구멍(금속 테 + 어두운 입, 안에서 빛이 샘)
    const hu = u, hv = v - HOLE;
    if (Math.abs(hu) < 4 && Math.abs(hv) < 2.6) {
      if (Math.abs(hu) < 2.6 && Math.abs(hv) < 1.4) return hole > 0.5 ? mix(C[9], WHITE, (hole - 0.5) * 1.6) : hole > 0.15 ? C[6] : C[0];
      return hv < 0 ? M[5] : M[2];
    }
    // 판자: 로컬 u 를 따라 8칸마다 이음매 (돌면 같이 돈다)
    const plank = Math.floor((u + 40) / 8), inPlank = (u + 40) - plank * 8;
    if (inPlank < 0.9) return C[5];
    const g = (-qx * 0.6 - qy * 0.8) / A;
    let k = g > 0.42 ? 9 : g < -0.5 ? 7 : 8;
    if (inPlank > 7) k -= 1;
    if (rand(plank, Math.floor((v + 40) / 3), 11) < 0.16) k -= 1;
    return C[k];
  });
  L.outline(INK).draw(p);
}

function paintCrank(p, C, th, sx, sy) {
  const cx = DX + sx, cy = DY + sy, a = th - Math.PI / 4, kx = cx + Math.cos(a) * 15, ky = cy + Math.sin(a) * 15;
  L.begin(-68, -100);
  // 팔(금속)
  L.fill(Math.min(cx, kx) - 3, Math.min(cy, ky) - 3, Math.max(cx, kx) + 3, Math.max(cy, ky) + 3, (x, y) => {
    const d = seg(x, y, cx, cy, kx, ky);
    if (d > 1.6) return 0;
    const side = (x - cx) * -Math.sin(a) + (y - cy) * Math.cos(a);
    return side < -0.3 ? M[5] : side > 0.6 ? M[2] : M[4];
  });
  // 가운데 축(금속 원)
  L.fill(cx - 6, cy - 6, cx + 6, cy + 6, (x, y) => {
    const d = Math.hypot(x - cx, y - cy);
    if (d > 4.6) return 0;
    if (d < 1.5) return M[1];
    const l = ((x - cx) * LX + (y - cy) * LY) / 4.6;
    return l > 0.3 ? M[6] : l > -0.2 ? M[4] : M[2];
  });
  // 손잡이(나무 공)
  L.fill(kx - 4, ky - 4, kx + 4, ky + 4, (x, y) => {
    const d = Math.hypot(x - kx, y - ky);
    if (d > 3.3) return 0;
    const l = ((x - kx) * LX + (y - ky) * LY) / 3.3;
    return l > 0.45 ? C[11] : l > -0.1 ? C[9] : C[6];
  });
  L.outline(INK).draw(p);
}

function paintChute(p, C) {
  L.begin(-68, -100);
  L.fill(CH1[0] - 1, CH0[1] - 1, CH0[0] + 2, CH1[1] + 4, (x, y) => {
    if (x < CH1[0] || x > CH0[0] + 1) return 0;
    const top = chuteY(x), dy = y - top;
    if (dy < 0 || dy > 3) return 0;
    return dy < 1 ? M[5] : dy < 2 ? M[3] : M[1];
  });
  // 위쪽 받침(북에 붙은 쇠)
  L.fill(CH0[0] - 2, CH0[1] - 3, CH0[0] + 3, CH0[1] + 3, (x, y) => (x > CH0[0] - 1 && y > CH0[1] - 2 ? (x < CH0[0] + 1 ? M[4] : M[2]) : 0));
  L.outline(INK).draw(p);
}

// 접시: 뒤 테(구슬 뒤) / 앞 테(구슬 앞)
function paintTray(p, front) {
  L.begin(-68, -100);
  const { x0, x1, y } = TRAY;
  if (!front) {
    L.fill(x0, y - 4, x1, y, (x, yy) => (yy < y - 3 ? (x < (x0 + x1) / 2 ? M[5] : M[4]) : M[1]));
  } else {
    L.fill(x0, y - 2, x1, y + 1, (x, yy) => {
      if ((x < x0 + 1 || x > x1 - 1) && yy < y - 1) return 0;
      return yy < y - 1 ? M[6] : yy < y ? M[4] : M[2];
    });
  }
  L.outline(INK).draw(p);
}

function paintBall(p, B, b, flash) {
  const r = BR * (1 - (b.pop || 0) * 0.9);
  if (r < 0.6) return;
  const rx = r * (1 + b.sq), ry = r * (1 - b.sq), cy = b.y + (r - ry);
  L.begin(-68, -100);
  L.fill(b.x - rx - 1, cy - ry - 1, b.x + rx + 1, cy + ry + 1, (x, y) => {
    const nx = (x - b.x) / rx, ny = (y - cy) / ry, d = nx * nx + ny * ny;
    if (d > 1) return 0;
    if (flash) return d < 0.5 ? WHITE : B[5];
    const l = nx * LX + ny * LY;
    // 구슬 띠(돌면서 이동) — 반으로 갈리는 캡슐 이음매
    const seam = Math.abs(nx * Math.sin(b.rot) + ny * Math.cos(b.rot)) < 0.14;
    if (seam) return B[1];
    return l > 0.55 ? B[5] : l > 0.15 ? B[4] : l > -0.35 ? B[3] : B[2];
  });
  L.outline(INK).draw(p);
}

export function draw(p, t, o) {
  const C = o.palette.map(hex), B = o.ball.map(hex), S = o.shine.map(hex);
  while (C.length < 12) C.push(C[C.length - 1]);
  const th = theta(t), w = Math.abs(omega(t));
  // 덜컹: 빨리 돌수록 북이 흔들림
  const rat = clamp(w / 9);
  const sx = Math.round(Math.sin(t * 61) * 1.2 * rat), sy = Math.round(Math.max(0, Math.sin(t * 47)) * -1 * rat);
  const stopJolt = t > T_STOP && t < T_STOP + 0.06 ? -1 : 0;

  // 바닥 그림자·빛 웅덩이
  blobShadow(p, 2, 50, 0.8, 0);
  // 구멍 빛: 멈출 때부터 차오르다 구슬이 나오며 터짐
  const hole = t > T_STOP && t < T_ROLL + 0.1 ? smooth(T_STOP, T_POP, t) * (1 - smooth(T_POP + 0.05, T_ROLL + 0.1, t)) : 0;

  // 다리·바닥판
  {
    L.begin(-68, -100);
    const legs = [[-17, -5, DX - 3, DY + 4], [21, -5, DX + 3, DY + 4]];
    L.fill(-30, -60, 34, -5, (x, y) => {
      for (const [ax, ay, bx, by] of legs) {
        const d = seg(x, y, ax, ay, bx + sx, by);
        if (d < 2.6) {
          const mid = ax + ((y - ay) * (bx - ax)) / (by - ay);
          return d < 0.8 ? C[7] : x < mid ? C[8] : C[5];
        }
      }
      if (y > -26 && y < -21 && x > -14 && x < 18) return y < -24 ? C[8] : y < -22 ? C[6] : C[4];
      return 0;
    });
    L.fill(-47, -8, 47, -1, (x, y) => {
      if (Math.abs(x) > 46 - (y < -6 ? 1 : 0)) return 0;
      if (y < -6) return x < -18 ? C[11] : x < 22 ? C[10] : C[9];
      if (y < -3) return rand(x >> 2, 3, 7) < 0.2 ? C[6] : C[7];
      return y < -1 ? C[5] : C[3];
    });
    L.outline(INK).draw(p);
  }

  // 속도선: 빨리 돌 때 테두리 밖에 짧은 호
  if (rat > 0.35) {
    for (let i = 0; i < 3; i++) {
      const a0 = th + i * (TAU / 3) + 0.6;
      for (let k = 0; k < 10; k++) {
        const a = a0 - k * 0.07, rr = R + 3 + (i % 2);
        p.dot(DX + sx + Math.cos(a) * rr, DY + sy + Math.sin(a) * rr, k < 3 ? C[11] : C[9], (1 - k / 10) * (rat - 0.3) * 1.4);
      }
    }
  }

  paintChute(p, C);
  paintDrum(p, C, th, sx, sy + stopJolt, hole);
  paintCrank(p, C, th, sx, sy + stopJolt);
  if (hole > 0.05) p.glow(DX + 0.5, DY + HOLE + 0.5, 4 + hole * 8, S[3], hole * 0.6);

  // 덜컹거릴 때 발밑 먼지
  if (rat > 0.5) {
    for (const fx of [-17, 21]) {
      const ph = (t * 3 + (fx > 0 ? 0.5 : 0)) % 1;
      p.disc(fx + (fx > 0 ? 1 : -1) * ph * 6, -6 - ph * 4, 1.5 + ph * 2.5, hex("#d8c0a0"), (1 - ph) * 0.35 * rat);
    }
  }

  paintTray(p, false);
  const b = ballAt(t);
  const fl = b && b.glow >= 0 && b.glow < 0.07;
  if (b) {
    // 공중에서 빛: 하얀 번쩍 → 도는 빛줄기 → 퍼지는 고리 → 바닥 빛 웅덩이
    if (b.glow >= 0) {
      const g = b.glow, k = (g < 0.08 ? 1 : Math.exp(-(g - 0.08) * 2.2)) * (1 - b.pop);
      pool(p, b.x, -7, 26, 4, S[3], 0.55 * k);
      const grow = ease.outCubic(clamp(g / 0.16)), fade = 1 - smooth(0.35, 0.62, g);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + g * 0.9;
        const len = (i % 2 ? 9 : 18) * grow * fade + (i % 2 ? 0 : 4) * grow * fade;
        if (len < 1) continue;
        const r0 = 7;
        p.line(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0, b.x + Math.cos(a) * (r0 + len), b.y + Math.sin(a) * (r0 + len),
          (u) => (u < 0.35 ? S[4] : u < 0.7 ? S[3] : S[2]), (u) => (1 - u) * 0.95);
      }
      // 고리
      const rr = 6 + 22 * ease.outQuart(clamp(g / 0.4)), ra = 1 - clamp(g / 0.4);
      if (ra > 0.02)
        for (let i = 0; i < 64; i++) {
          const a = (i / 64) * TAU;
          p.dot(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr, ra > 0.5 ? S[4] : S[3], ra);
        }
      p.glow(b.x + 0.5, b.y + 0.5, 22, S[3], 0.42 * k);
      p.glow(b.x + 0.5, b.y + 0.5, 8, WHITE, 0.18 * k);
    }
    paintBall(p, B, b, fl);
  }
  paintTray(p, true);

  // 불꽃 튀김 (빛 터질 때) — 정해진 궤적
  if (b && b.glow >= 0) {
    const g = b.glow;
    for (let i = 0; i < 14; i++) {
      const life = 0.45 + rand(i, 2, 9) * 0.35, tt = g - rand(i, 3, 9) * 0.05;
      if (tt < 0 || tt > life) continue;
      const a = -Math.PI * (0.05 + 0.9 * rand(i, 4, 9)), sp = 60 + rand(i, 5, 9) * 80;
      const pos = (q) => [b.x + Math.cos(a) * sp * q, b.y + Math.sin(a) * sp * q + 160 * q * q];
      const [x1, y1] = pos(tt), [x0, y0] = pos(Math.max(0, tt - 0.03));
      if (y1 > -9) continue;
      const fade = 1 - tt / life;
      p.line(x0, y0, x1, y1, fade > 0.6 ? S[4] : fade > 0.3 ? S[3] : S[2], (u) => u * fade);
      p.light(x1, y1, S[3], 0.3 * fade);
    }
    // 반짝임: 구슬 위 별
    const tw = [[-12, -8, 0.06], [11, -5, 0.16], [-3, -17, 0.28], [13, -15, 0.4], [-14, 6, 0.5]];
    for (const [dx, dy, d] of tw) {
      const u = (g - d) / 0.28;
      if (u < 0 || u > 1) continue;
      glint(p, b.x + dx, b.y + dy, Math.round(Math.sin(u * Math.PI) * 3), S[3], 0.35);
    }
    // 사라질 때 펑: 하얀 별
    if (b.pop > 0 && b.pop < 1) glint(p, b.x, b.y, Math.round(Math.sin(b.pop * Math.PI) * 4), S[4], 0.6);
  }
}
