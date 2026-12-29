// 코등이 공용 (블리치 할로우 어센션 커스텀, 효과 아님 — 파일 이름이 _ 로 시작). 규칙서 docs/design/tsuba/RULES.md v0.1 를 코드로:
// 고정 규격(64×64 · 원점 가운데 · 칼날 구멍·받침 고정 · 바깥 한계 29.5 · 외곽 20~29.5) + 외곽 계열 + 재질 램프 + 문양 기법(양각·음각·투각·나나코·상감).
// 한 장 = spec 하나 → drawTsuba(p, t, spec). 점묘 = pixelfx weather/_lib.js bayer (MIT, THIRD_PARTY_NOTICES.md).
import { hex, seg, ease } from "../../core/index.js";
import { bayer } from "../weather/_lib.js";

export const LIMIT = 29.5, RMIN = 20;
const LX = -0.6, LY = -0.75; // 빛: 왼쪽 위

/** 재질 7단 램프(그늘 → 빛) — 규칙서 4-1 */
export const MATERIALS = {
  gold1: ["#3a2408", "#6a4410", "#9a6a1c", "#c8912a", "#e8b844", "#ffd970", "#fff2b8"], // v0.1 원형 1차판 금(번호 58~113 그대로 재현용)
  gold: ["#1e0f04", "#4a2508", "#8a4e10", "#c98a1e", "#f0c03a", "#ffe88a", "#fffdf0"], // v0.2: 그늘을 더 깊게·빛을 흰빛까지 (사용자 12-08 "금은 대비가 쎄잖아")
  silver: ["#1a1c24", "#343844", "#555b6a", "#7c8494", "#a8b0be", "#d2d8e2", "#f6f8fc"],
  iron: ["#0e0d11", "#1d1a22", "#2c2833", "#3e3946", "#544e5e", "#706a7c", "#9a94a6"],
  shakudo: ["#07080e", "#11141f", "#1b2032", "#283049", "#3a4566", "#55648e", "#8496c4"],
  copper: ["#2a0e06", "#4e1c0c", "#7a3216", "#a84e24", "#d07038", "#ee9a5c", "#ffd0a4"],
  bronze: ["#0e1a14", "#1a2e22", "#2a4434", "#3c5e48", "#567c62", "#7ea086", "#b6d0b8"],
  bone: ["#2a241c", "#4a4134", "#6e6450", "#968a70", "#bcb092", "#ded4b8", "#f8f2e0"],
  obsidian: ["#0a0608", "#1a0c10", "#30121a", "#4c1620", "#701c26", "#a02a2c", "#e0503a"],
};

// ── 고정: 칼날 구멍 · 받침 · 보조 구멍 자리
export function nakago(x, y) {
  if (y < -8.5 || y > 8) return false;
  const u = (y + 8.5) / 16.5, half = 2.1 - 0.8 * u;
  if (y < -6.6) return x * x + (y + 6.6) ** 2 < half * half;
  return Math.abs(x) < half;
}
export const seppa = (x, y) => (x / 5.6) ** 2 + (y / 10.6) ** 2 < 1;
/** 보조 구멍(히츠아나): (±13, 0) 자리, 반달(왼쪽)·표주박(오른쪽) */
export function hitsu(x, y) {
  const dl = x + 13, dr = x - 13;
  if (dl * dl / 3.2 + (y * y) / 16 < 1 && dl < 0.8) return true;
  return dr * dr + (y + 2) ** 2 < 3 || dr * dr * 1.2 + (y - 2.2) ** 2 < 4;
}

// ── 외곽 계열 (규칙서 3절): 방향 a(라디안) → 반지름. 모두 RMIN ~ LIMIT 안으로 자름
const clampR = (r) => Math.max(RMIN, Math.min(LIMIT, r));
export const OUTLINES = {
  /** 원형 */
  round: ({ r = 27 }) => () => clampR(r),
  /** 목과형: 귀 n개(4·8), 대각 오목 깊이 dent */
  mokko: ({ r = 28.5, lobes = 4, dent = 0.14 }) => (a) => clampR(r * (1 - dent + dent * Math.sqrt(Math.abs(Math.cos((lobes / 2) * a))))),
  /** 각형: 변 n개, 모서리 둥글기 round(0~1), 돌림 rot */
  poly: ({ r = 28, sides = 8, round = 0.3, rot = 0, notch = 0 }) => (a) => {
    const k = Math.PI / sides, t = ((((a - rot) % (2 * k)) + 2 * k) % (2 * k)) - k; // 변 가운데 기준 각
    const flat = (r * Math.cos(k)) / Math.cos(t); // 다각형
    let v = flat * (1 - round) + ((r * (1 + Math.cos(k))) / 2) * round;
    if (notch) { // 이 빠진 자리(실패형): 좌우 거울로만 — 위아래는 다르게
      const ax = Math.atan2(Math.sin(a), Math.abs(Math.cos(a)));
      for (const [c, w] of [[-1.05, 0.13], [-0.2, 0.09], [0.55, 0.16], [1.3, 0.1]]) if (Math.abs(ax - c) < w) v -= notch * (1 - Math.abs(ax - c) / w);
    }
    return clampR(v);
  },
  /** 이중 고리형: 원형 외곽 + 반지름 gap 에 폭 gapW 고리 투각, 살 spokes 개(굵기 spokeW) — 투각은 drawTsuba 가 ringHole 로 */
  ring: ({ r = 28 }) => () => clampR(r),
  /** 국화형: 꽃잎 n장 물결, 깊이 depth */
  kiku: ({ r = 28.5, petals = 12, depth = 2.2 }) => (a) => clampR(r - depth * (1 - Math.abs(Math.cos((petals / 2) * a)) ** 0.6)),
  /** 불꽃·가시형: 혀 n개(위가 길게), 길이 len, 휨 없음(좌우 대칭) */
  flame: ({ r = 22.5, tongues = 8, len = 6.5, sharp = 3, lopsided = 0 }) => (a) => {
    const c = Math.abs(Math.cos((tongues / 2) * a)) ** sharp; // 혀 = 뾰족
    const lo = 0.25 + lopsided * 0.5;
    const up = 1 - lo + lo * Math.max(0, -Math.sin(a)); // 위쪽 혀가 더 김 (lopsided = 폭주형, 좌우 대칭만)
    const jag = lopsided ? 1 - lopsided * 0.35 * (0.5 + 0.5 * Math.cos(5 * Math.abs(a) + 1)) : 1; // 혀 길이 들쭉날쭉(좌우 거울)
    return clampR(r + len * c * up * jag);
  },
  /** 만(卍)·바람개비형(히든 전용): 팔 arms 개가 한 방향으로 휘어 감김(회전 대칭) */
  manji: ({ r = 22.5, arms = 4, len = 6.8 }) => (a) => {
    const f = ((((a * arms) / (Math.PI * 2)) % 1) + 1) % 1;
    const saw = f < 0.72 ? (f / 0.72) ** 2.2 : ((1 - f) / 0.28) ** 0.7;
    return clampR(r + len * saw);
  },
  /** 방패·장구형: 가로:세로 비 ratio(>1 가로로 넓음), 허리 waist */
  oval: ({ r = 28, ratio = 0.82, waist = 0 }) => (a) => {
    const rx = ratio >= 1 ? r : r * ratio, ry = ratio >= 1 ? r / ratio : r;
    const base = 1 / Math.sqrt((Math.cos(a) / rx) ** 2 + (Math.sin(a) / ry) ** 2);
    return clampR(base - waist * Math.abs(Math.cos(a)) ** 4);
  },
};

/**
 * 코등이 한 장. spec = {
 *   outline: { family, ...변수 }, rim: { kind: 'round'|'flat'|'double'|'none', w }, mat: 재질 키, inlay: 상감 색(hex),
 *   hitsu: 보조 구멍 쓰나, layers: [{ mask(x, y) → bool, tech: 'relief'|'incise'|'pierce'|'inlay'|'nanako', zone: 'inner'|'outer'|'any' }]
 * }  — layers 는 앞에서부터 칠하고, 뒤 것이 덮음. 투각(pierce)은 바깥 문양대(r ≥ 14)에서만 먹힘.
 */
/** 이중 고리형 투각: 고리 틈(반지름 gap ± gapW/2)에서 살 자리를 뺀 곳 */
export function ringHole({ gap = 19.5, gapW = 3, spokes = 4, spokeW = 3, off }, x, y) {
  const d = Math.hypot(x, y);
  if (Math.abs(d - gap) > gapW / 2) return false;
  const a = Math.atan2(y, x), step = (Math.PI * 2) / spokes, o = off ?? (spokes % 4 === 2 ? Math.PI / 2 : 0);
  let da = ((((a - o) % step) + step * 1.5) % step) - step / 2; // 가장 가까운 살까지 각
  return Math.abs(d * Math.sin(da)) > spokeW / 2;
}

export function drawTsuba(p, t, spec, dur = 2.4) {
  const M = MATERIALS[spec.mat].map(hex), IN = spec.inlay ? hex(spec.inlay) : M[6];
  const edgeR = spec.edge ?? OUTLINES[spec.outline.family](spec.outline); // spec.edge = 세로로 돌린 외곽(tsuba.js rot, C.990)
  const rimW = spec.rim?.kind === "none" ? 0 : spec.rim?.w ?? 2.6;
  const pierce = spec.layers.filter((L) => L.tech === "pierce");
  const isHole = (x, y) => {
    const d = Math.hypot(x, y);
    if (d > edgeR(Math.atan2(y, x)) || nakago(x, y) || (spec.hitsu && hitsu(x, y))) return true;
    if (d < 14 || seppa(x, y) || d > edgeR(Math.atan2(y, x)) - rimW - 1) return false; // 투각은 바깥 문양대에서만, 테두리와 1px 떨어져
    if (spec.outline.family === "ring" && (spec.ringHole ? spec.ringHole(x, y) : ringHole(spec.outline, x, y))) return true;
    return pierce.some((L) => L.mask(x, y));
  };
  const sweep = -1.4 + 2.8 * ease.inOutSine(seg(t % dur, 0.3, 1.5));

  p.shade(-LIMIT - 1, -LIMIT - 1, LIMIT + 1, LIMIT + 1, (x, y) => {
    if (isHole(x, y)) return 0;
    const d = Math.hypot(x, y), er = edgeR(Math.atan2(y, x));
    // 구멍(칼날·보조·투각·외곽 안쪽 오목) 둘레 = 금속 두께: 아래·왼쪽 벽 밝게, 위·오른쪽 어둡게
    const inner = (dx, dy) => isHole(x + dx, y + dy) && Math.hypot(x + dx, y + dy) < edgeR(Math.atan2(y + dy, x + dx));
    if (inner(0, -1.2) || inner(1.2, 0)) return M[5];
    if (inner(0, 1.2) || inner(-1.2, 0)) return M[1];
    const nx = x / (d || 1), ny = y / (d || 1), face = nx * LX + ny * LY;
    let k;
    if (rimW > 0 && d > er - rimW) {
      const u = (d - (er - rimW)) / rimW;
      if (spec.rim.kind === "flat") k = 3.6 + (u > 0.7 ? 1.2 * -face : 0);
      else if (spec.rim.kind === "double") k = u > 0.42 && u < 0.58 ? 1.4 : 3.6 + 1.8 * face * (u < 0.5 ? -1 : 1);
      else k = 3.6 + 2 * face * (u < 0.5 ? -1 : 1) + (u > 0.85 ? -1 : 0);
    } else {
      k = 3;
      if (rimW > 0 && d > er - rimW - 1 && face > -0.2) k = 2;
      if (seppa(x, y)) k = !seppa(x - 1, y - 1) ? 5 : !seppa(x + 1, y + 1) ? 2 : 3.6;
      for (const L of spec.layers) {
        if (L.tech === "pierce") continue;
        if (L.zone === "inner" && (d >= 14.5 || seppa(x, y))) continue;
        if (L.zone === "outer" && d < 14) continue;
        const m = L.mask;
        if (L.tech === "relief") {
          if (m(x, y)) k = !m(x - 1, y - 1) ? 5.6 : !m(x + 1, y + 1) ? 2.2 : 4.3;
          else if (m(x - 1, y - 1)) k = 1.7;
        } else if (L.tech === "incise") {
          if (m(x, y)) k = !m(x - 1, y - 1) ? 0.6 : !m(x + 1, y + 1) ? 5 : 1.3;
        } else if (L.tech === "nanako") {
          if (m(x, y) && k === 3) {
            const gy = Math.floor(y + 64), gx = Math.floor(x + 64) + (Math.floor(gy / 3) % 2 ? 1 : 0);
            if (gy % 3 === 0 && gx % 3 === 0) k = 2.2;
          }
        } else if (L.tech === "inlay" && m(x, y)) return IN;
      }
    }
    const band = (x - y) / 57 - sweep * 0.5;
    if (Math.abs(band) < 0.06) k += 1.4;
    k = Math.max(0, Math.min(6, k));
    const i = Math.floor(k);
    return M[Math.min(6, i + (k - i > bayer(x, y) ? 1 : 0))];
  });
}

// ── 자주 쓰는 모양 도구 (모두 |x|·|y| 거울 대칭으로 쓰기 쉽게)
export const polar = (x, y) => [Math.hypot(x, y), Math.atan2(y, x)];
/** 각 a 가 n 갈래 중 어느 갈래 가운데에서 얼마나 떨어졌나 (0 = 갈래 가운데, 1 = 갈래 사이) */
export const spoke = (a, n, off = 0) => {
  const f = ((((a - off) / (Math.PI * 2)) * n + 0.5) % 1 + 1) % 1;
  return Math.abs(f - 0.5) * 2;
};

// ── v0.2 자유 실루엣 그리기 (도형 식 = _tsuba-shapes.js)
const N = 64;
const gridCache = new Map();
/** 도형 → 칸(몸/빈칸) + 바깥까지 거리(체비셰프·대각 √2 두 번 쓸기) */
function rasterize(spec) {
  if (gridCache.has(spec)) return gridCache.get(spec);
  const body = new Uint8Array(N * N), dist = new Float32Array(N * N);
  const core = (x, y) => (x / 7) ** 2 + (y / 12) ** 2 < 1; // 받침 둘레 최소 몸 — 어떤 도형이든 받침은 붙어 있다
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i - 31.5, y = j - 31.5;
    body[j * N + i] = Math.hypot(x, y) <= LIMIT && (spec.shape(x, y) || core(x, y)) ? 1 : 0;
  }
  const INF = 1e9;
  for (let k = 0; k < N * N; k++) dist[k] = body[k] ? INF : 0;
  const D = Math.SQRT2, at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? 0 : dist[j * N + i]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; if (body[k]) dist[k] = Math.min(dist[k], at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + D, at(i + 1, j - 1) + D); }
  for (let j = N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--) { const k = j * N + i; if (body[k]) dist[k] = Math.min(dist[k], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + D, at(i - 1, j + 1) + D); }
  const g = { body, dist, at };
  gridCache.set(spec, g);
  return g;
}
const idx = (x, y) => [Math.floor(x + 32), Math.floor(y + 32)];

/** 몸까지 거리(바깥·도형 창 = 0) — 문양이 외곽을 따라 줄을 긋는 데 쓴다 */
export function distAt(spec, x, y) { const g = rasterize(spec), [i, j] = idx(x, y); return g.at(i, j); }

/**
 * spec = { shape, rim: { kind: round|flat|double|none, w }, mat, inlay(hex), hitsu, layers: [{ mask, tech, zone }] }
 * layers 기법은 _tsuba.js drawTsuba 와 같다. 투각(pierce)은 테두리에서 1px 떨어진 몸 안에서만, 받침 제외.
 */
export function drawShapeTsuba(p, t, spec, dur = 2.4) {
  const M = MATERIALS[spec.mat].map(hex), IN = spec.inlay ? hex(spec.inlay) : M[6];
  const g = rasterize(spec), rimW = spec.rim?.kind === "none" ? 0 : spec.rim?.w ?? 2.4;
  const pierce = spec.layers.filter((L) => L.tech === "pierce");
  const D = (x, y) => { const [i, j] = idx(x, y); return g.at(i, j); };
  const isHole = (x, y) => {
    if (D(x, y) === 0 || nakago(x, y) || (spec.hitsu && hitsu(x, y))) return true;
    if (seppa(x, y) || D(x, y) <= rimW + 1.5) return false;
    return pierce.some((L) => L.mask(x, y));
  };
  const sweep = -1.4 + 2.8 * ease.inOutSine(seg(t % dur, 0.3, 1.5));

  // 금속 질감 (사용자 2026-12-08 "금 같지 않아. 금은 대비가 쎄잖아. 재질감 느껴지게"):
  //  · 몸판 = 반사 띠 — 왼쪽 위는 밝고, 가운데 대각에 어두운 '수평선' 띠, 오른쪽 아래는 반사광으로 조금 다시 밝음(광택 금속 도트 공식)
  //  · 가장자리 = 경사(빛 쪽은 흰 하이라이트까지, 반대쪽은 가장 어두운 단) · 테 안쪽 = 그늘 고랑
  //  · 디더 없이 딱 끊긴 단(번짐 없이 또렷하게)
  const env = (x, y) => { // 딱 끊긴 단 — 왼쪽 위 밝음 · 대각 어두운 수평선 띠 · 오른쪽 아래 반사광
    const s = (x + y) / 40;
    return s < -0.62 ? 5 : s < -0.12 ? 4 : s < 0.1 ? 2 : s < 0.7 ? 3 : 3.6;
  };
  p.shade(-32, -32, 32, 32, (x, y) => {
    if (isHole(x, y)) return 0;
    const d = D(x, y);
    // 작은 구멍(칼날·보조·투각) 둘레 = 금속 두께 1px: 빛 받는 벽 흰빛, 그늘 벽 가장 어둡게
    const small = (dx, dy) => D(x + dx, y + dy) > 0 && isHole(x + dx, y + dy);
    if (small(0, -1) || small(1, 0)) return M[5];
    if (small(0, 1) || small(-1, 0)) return M[0];
    // 바깥 쪽 법선 = 거리 내리막
    let gx = D(x + 1, y) - D(x - 1, y), gy = D(x, y + 1) - D(x, y - 1);
    const gl = Math.hypot(gx, gy) || 1; gx /= -gl; gy /= -gl;
    const face = gx * LX + gy * LY; // +1 = 빛 쪽 가장자리
    const lit = (slope) => { const v = slope * face; return v > 0.62 ? 6 : 3.2 + 3.4 * v; }; // 경사 밝기: 빛 쪽 끝은 흰 반짝
    let k, dith = false;
    if (rimW > 0 && d <= rimW) {
      const u = 1 - (d - 0.5) / rimW; // 1 = 바깥 끝
      if (spec.rim.kind === "flat") k = u > 0.66 ? lit(1) : 4 + 0.9 * face; // 바깥 경사 + 평평한 윗면
      else if (spec.rim.kind === "double") k = u > 0.42 && u < 0.6 ? 0.8 : lit(u >= 0.6 ? 1 : -0.8);
      else k = lit(u >= 0.5 ? 1 : -0.9); // 둥근 테: 바깥 반 = 빛, 안쪽 반 = 반대
    } else {
      k = env(x, y); dith = true;
      if (rimW === 0 && d <= 1.6) { k = lit(1); dith = false; } // 테 없음: 가장자리 경사 한 줄
      else if (rimW > 0 && d <= rimW + 1.2) { k = face > -0.3 ? 1.2 : Math.min(k, 2.4); dith = false; } // 테 안쪽 고랑 그늘
      if (seppa(x, y)) { k = !seppa(x - 1, y - 1) ? 6 : !seppa(x + 1, y + 1) ? 0.8 : env(x, y) + 0.4; dith = !(k === 6 || k === 0.8); }
      for (const L of spec.layers) {
        if (L.tech === "pierce") continue;
        if (L.zone === "inner" && (Math.hypot(x, y) >= 14.5 || seppa(x, y))) continue;
        if (L.zone === "outer" && Math.hypot(x, y) < 14) continue;
        const m = L.mask;
        if (L.tech === "relief") {
          if (m(x, y)) { k = !m(x - 1, y - 1) ? 6 : !m(x + 1, y + 1) ? 1.4 : env(x, y) + 0.7; dith = false; }
          else if (m(x - 1, y - 1)) { k = 0.9; dith = false; } // 드리운 그림자
        } else if (L.tech === "incise") {
          if (m(x, y)) { k = !m(x - 1, y - 1) ? 0.3 : !m(x + 1, y + 1) ? 5.4 : 1.1; dith = false; }
        } else if (L.tech === "nanako") {
          if (m(x, y) && dith) {
            const gy2 = Math.floor(y + 64), gx2 = Math.floor(x + 64) + (Math.floor(gy2 / 3) % 2 ? 1 : 0);
            if (gy2 % 3 === 0 && gx2 % 3 === 0) { k = Math.max(0.8, k - 1.8); dith = false; }
            else if (gy2 % 3 === 1 && (gx2 + 1) % 3 === 1) { k = Math.min(6, k + 0.8); dith = false; } // 점마다 아래오른쪽 빛
          }
        } else if (L.tech === "inlay" && m(x, y)) return IN;
      }
    }
    if (Math.abs((x - y) / 57 - sweep * 0.5) < 0.05) k += 1.8; // 지나가는 광택
    k = Math.max(0, Math.min(6, k));
    const i = Math.floor(k);
    return M[Math.min(6, Math.round(k))]; // 금속은 번짐 없이 딱 끊긴 단
  });
}
