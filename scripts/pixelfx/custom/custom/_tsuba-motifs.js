// 코등이 문양 사전 (블리치 할로우 어센션 커스텀, 효과 아님 — 파일 이름이 _ 로 시작). 규칙서 docs/design/tsuba/RULES.md 4-4절을 코드로.
// motif(spec, ctx) → { mask(x, y) → bool, zone: 'inner'|'outer'|'any' }. 배정 표(_tsuba-specs.js)의 motifs[].m 이름으로 고른다.
// 대칭: 모양이 스스로 대칭이 아닌 것(금·번개·구름·도모에·거품 등)은 |x|·|y| 로 접어 그려 4분면 거울 대칭을 지킨다(바람개비 소용돌이만 회전 대칭 — 히든 전용).
import { seppa } from "./_tsuba.js";

const TAU = Math.PI * 2;
const polar = (x, y) => [Math.hypot(x, y), Math.atan2(y, x)];
/** 각 a 에서 가장 가까운 살(n 갈래, off 부터)까지 각 차 — 부호 있음 */
const nearAng = (a, n, off = 0) => { const s = TAU / n; return ((((a - off) % s) + s * 1.5) % s) - s / 2; };
/** n 갈래 가운데 각 목록 */
const spokes = (n, off = 0) => Array.from({ length: n }, (_, k) => off + (k * TAU) / n);
/** (x, y) 를 각 c 방향 축 기준 지역 좌표 (u = 바깥쪽, v = 옆) 로 */
const local = (x, y, c, at) => { const cs = Math.cos(c), sn = Math.sin(c); return [x * cs + y * sn - at, -x * sn + y * cs]; };
/** 4분면 접기: 첫 사분면(0 ~ 90°) 안에 m 개를 고르게(축은 피함) 놓은 각 */
const quadAngles = (n) => { const m = Math.max(1, Math.round(n / 4)); return Array.from({ length: m }, (_, k) => ((k + 0.5) * (Math.PI / 2)) / m); };
const tri = (t) => 1 - 4 * Math.abs((((t % 1) + 1) % 1) - 0.5); // -1 ~ 1 삼각파
const noSeppa = (f) => (x, y) => !seppa(x, y) && f(x, y);

/** 지역 좌표에서 꺾인 선(금·번개): 길이 r0→r1, 진폭 amp, 마디 per, 굵기 w, 끝으로 갈수록 가늘게 taper */
function jagLine(n, r0, r1, amp, per, w, taper) {
  const cs = quadAngles(n);
  return (x, y) => {
    const ax = Math.abs(x), ay = Math.abs(y);
    for (const c of cs) {
      const [u, v] = local(ax, ay, c, 0);
      if (u < r0 || u > r1) continue;
      const k = (u - r0) / (r1 - r0), path = amp * tri((u - r0) / per) * Math.min(1, k * 3);
      const ww = taper ? w * (1 - 0.55 * k) : w;
      if (Math.abs(v - path) < ww) return true;
    }
    return false;
  };
}

export const MOTIFS = {
  /** 연꽃 꽃잎(뾰족 끝) n장 — 받침 둘레 */
  lotus: ({ n = 8, r0 = 6.5, r1 = 14, off = Math.PI / 2 }) => ({ zone: "inner", mask: noSeppa((x, y) => {
    const [d, a] = polar(x, y); if (d < r0 || d > r1) return false;
    const u = (d - r0) / (r1 - r0), c = Math.abs(nearAng(a, n, off)) / (Math.PI / n);
    return c < 0.86 * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.75)) ** 0.8 && c < 0.86;
  }) }),
  /** 국화 꽃잎(둥근 끝) n장, 꽃잎 사이 금은 바탕 — 기준 그림 tsuba-front */
  kiku: ({ n = 16, r0 = 6.5, r1 = 13.8 }) => ({ zone: "inner", mask: noSeppa((x, y) => {
    const [d, a] = polar(x, y); if (d < r0) return false;
    const c = Math.abs(nearAng(a, n, Math.PI / 2)) / (Math.PI / n);
    return c < 0.8 && d < r1 - 2.2 * c * c;
  }) }),
  /** 동심 고리 */
  rings: ({ at = [12], w = 0.7 }) => ({ zone: "any", mask: noSeppa((x, y) => { const d = Math.hypot(x, y); return at.some((r) => Math.abs(d - r) < w); }) }),
  /** 계단 고리(굵은 띠 여러 겹) */
  steps: ({ at = [10, 14], w = 0.95 }) => ({ zone: "any", mask: noSeppa((x, y) => { const d = Math.hypot(x, y); return at.some((r) => Math.abs(d - r) < w); }) }),
  /** 물결 고리(세이가이하 줄): 반지름 at + amp·cos(n·a) */
  wave: ({ at = 18, amp = 1.2, n = 8, w = 1, phase = 0 }) => ({ zone: "any", mask: noSeppa((x, y) => {
    const [d, a] = polar(x, y); return Math.abs(d - (at + amp * Math.cos(n * a + phase * Math.PI))) < w;
  }) }),
  /** 초승달 투각(바깥으로 열림) */
  crescent: ({ n = 4, at = 20, size = 3.6, off = Math.PI / 4 }) => ({ zone: "outer", mask: (x, y) =>
    spokes(n, off).some((c) => { const [u, v] = local(x, y, c, at); return u * u + v * v < size * size && (u - size * 0.55) ** 2 + v * v > (size * 0.85) ** 2; }) }),
  /** 둥근 구멍(호로 구멍) */
  holes: ({ n = 4, at = 20, r = 3.4, off = 0 }) => ({ zone: "outer", mask: (x, y) => spokes(n, off).some((c) => { const [u, v] = local(x, y, c, at); return u * u + v * v < r * r; }) }),
  /** 점(상감) */
  dots: ({ n = 8, at = 18, r = 1, off = 0 }) => ({ zone: "any", mask: (x, y) => spokes(n, off).some((c) => { const [u, v] = local(x, y, c, at); return u * u + v * v < r * r + 0.3; }) }),
  /** 이빨: 삼각 n개. 기본은 안쪽을 향함(밑변 r1, 끝 r0), outward 면 바깥을 향함 */
  fangs: ({ n = 8, r0 = 7, r1 = 14, outward = false, off = 0 }) => ({ zone: r1 <= 14.5 ? "inner" : r0 >= 14 ? "outer" : "any", mask: noSeppa((x, y) => {
    const [d, a] = polar(x, y); if (d < r0 || d > r1) return false;
    const u = outward ? (r1 - d) / (r1 - r0) : (d - r0) / (r1 - r0), c = Math.abs(nearAng(a, n, off)) / (Math.PI / n);
    return c < 0.82 * u;
  }) }),
  /** 갈라진 금(가면 금·깨진 벽): 꺾인 가는 선, 끝으로 가늘게 */
  cracks: ({ n = 4, r0 = 7, r1 = 22 }) => ({ zone: "any", mask: noSeppa(jagLine(n, r0, r1, 1, 2.8, 0.62, true)) }),
  /** 번개(지그재그 굵은 선) */
  zigzag: ({ n = 4, r0 = 7, r1 = 15 }) => ({ zone: "any", mask: noSeppa(jagLine(n, r0, r1, 1.6, 4.2, 0.85, false)) }),
  /** 빛살(곧은 가는 선) */
  rays: ({ n = 12, r0 = 7, r1 = 14, w = 0.55, off = 0 }) => ({ zone: "any", mask: noSeppa((x, y) => {
    const [d, a] = polar(x, y); if (d < r0 || d > r1) return false; return Math.abs(d * Math.sin(nearAng(a, n, off))) < w;
  }) }),
  /** 불꽃 혀(안쪽 넓고 바깥 뾰족) — 견본 tsuba-h-fire */
  tongues: ({ n = 8, r0 = 6.5, r1 = 13.8, w = 0.55 }) => ({ zone: "inner", mask: (x, y) => {
    const [d, a] = polar(x, y); if (d < r0 || d > r1) return false; const u = (d - r0) / (r1 - r0);
    return Math.abs(nearAng(a, n, 0)) / (Math.PI / n) < w * 2 * (1 - u) ** 0.8;
  } }),
  /** 외곽을 따라 안쪽 inset 에 가는 줄 */
  edgeLine: ({ inset = 2.4, w = 0.55 }, { edge }) => ({ zone: "outer", mask: (x, y) => { const [d, a] = polar(x, y); return Math.abs(d - (edge(a) - inset)) < w; } }),
  /** 물방울(끝이 가운데를 향함) */
  drops: ({ n = 4, at = 18, r = 2, off = Math.PI / 4 }) => ({ zone: "any", mask: noSeppa((x, y) => spokes(n, off).some((c) => {
    const [u, v] = local(x, y, c, at); if (u * u + v * v < r * r) return true; return u < 0 && u > -r * 2.2 && Math.abs(v) < r * (1 + u / (r * 2.2));
  })) }),
  /** 바위 마름모(대각 네 곳) — 견본 tsuba-s-earth */
  diamonds: ({ at = 9.4, size = 3.4 }) => ({ zone: "inner", mask: (x, y) => Math.abs(Math.abs(x) - at) + Math.abs(Math.abs(y) - at) < size }),
  /** 산 삼각(대각 바깥, 꼭짓점이 테두리 쪽) — 견본 tsuba-s-earth */
  mountains: ({ at = 16.2, len = 6.4, half = 3.4 }) => ({ zone: "outer", mask: (x, y) => {
    const u = (Math.abs(x) + Math.abs(y)) / Math.SQRT2 - at, v = (Math.abs(x) - Math.abs(y)) / Math.SQRT2; return u > 0 && u < len && Math.abs(v) < half * (1 - u / len);
  } }),
  /** 갑각 판(풍뎅이): 고리 띠를 n 칸으로 나눔 */
  plates: ({ n = 8, r0 = 15, r1 = 24 }) => ({ zone: "outer", mask: (x, y) => {
    const [d, a] = polar(x, y); if (d < r0 || d > r1) return false; return Math.abs(d * Math.sin(nearAng(a, n, Math.PI / n))) > 1;
  } }),
  /** 벽돌 틈 투각(엇갈린 가로 슬롯) */
  bricks: ({ at = 19, band = 4.5, h = 3.4, len = 4.2 }) => ({ zone: "outer", mask: (x, y) => {
    const d = Math.hypot(x, y); if (Math.abs(d - at) > band) return false;
    const ay = Math.abs(y), row = Math.floor(ay / h), fy = ay - row * h; if (fy < 1.2 || fy > h - 0.6) return false;
    const ax = Math.abs(x) + (row % 2 ? len / 2 : 0), fx = ax % len; return fx > 1.1;
  } }),
  /** 귀갑(거북 등 육각) 선 — 바깥 문양대 */
  kikko: ({ cell = 6 }) => ({ zone: "outer", mask: (x, y) => {
    // 납작 육각 격자: 가장 가까운 중심 찾고 경계(중심 거리 비 ≥ 0.82)면 선
    const q = ((2 / 3) * x) / cell, r = ((-1 / 3) * x + (Math.sqrt(3) / 3) * y) / cell;
    let rx = Math.round(q), rz = Math.round(r); const ry = Math.round(-q - r);
    const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry - (-q - r));
    if (dx > dz && dx > dy) rx = -ry - rz; else if (dz > dy) rz = -rx - ry;
    const cx = cell * 1.5 * rx, cy = cell * Math.sqrt(3) * (rz + rx / 2), lx = Math.abs(x - cx), ly = Math.abs(y - cy);
    const hd = Math.max(ly / (Math.sqrt(3) / 2), lx + ly / Math.sqrt(3)); return hd > cell * 0.84;
  } }),
  /** 구름 소용돌이(대각 네 곳, 기준 그림 당초 말림) */
  clouds: ({ at = 10.5, size = 3.6 }) => ({ zone: "inner", mask: noSeppa((x, y) => {
    const ax = Math.abs(x), ay = Math.abs(y), c = at / Math.SQRT2, dx = ax - c, dy = ay - c, d = Math.hypot(dx, dy); if (d > size) return false;
    let a = Math.atan2(dy, dx) + Math.PI * 0.75; a = ((a % TAU) + TAU) % TAU;
    for (let k = 0; k < 2; k++) { const th = a + TAU * k, rs = 0.6 + (size / (TAU * 1.4)) * th; if (th > TAU * 1.4) break; if (Math.abs(d - rs) < 0.6) return true; }
    return false;
  }) }),
  /** 도모에풍 물마루(머리 원 + 축 쪽으로 휘는 꼬리) 투각 — 접어서 거울 쌍 */
  tomoe: ({ n = 8, at = 20, r = 2 }) => ({ zone: "outer", mask: (x, y) => quadAngles(n).some((c) => {
    const [u, v] = local(Math.abs(x), Math.abs(y), c, at); if (u * u + v * v < r * r) return true;
    const tv = v + r * 0.2, tu = u - 0.6; return tv < 0 && tv > -r * 2.4 && Math.abs(tu - 0.25 * tv * tv / r) < r * (1 + tv / (r * 2.4)) * 0.75;
  }) }),
  /** 장지문(쇼지) 격자 투각 */
  shoji: ({ cell = 4.5, bar = 1.2, band = [14, 30] }) => ({ zone: "outer", mask: (x, y) => {
    const d = Math.hypot(x, y); if (d < band[0] || d > band[1]) return false;
    const ax = Math.abs(x) + cell / 2, ay = Math.abs(y); return ax % cell > bar && ay % (cell * 1.3) > bar;
  } }),
  /** 칠보(七宝) 꽃: 축 네 곳에 뾰족 타원 4장 투각 */
  shippo: ({ at = 20, r = 3.6 }) => ({ zone: "outer", mask: (x, y) => spokes(4, 0).some((c) => {
    const [u, v] = local(x, y, c, at);
    for (const [pu, pv] of [[r * 0.55, 0], [-r * 0.55, 0], [0, r * 0.55], [0, -r * 0.55]]) {
      const along = pu !== 0 ? (u - pu) / (r * 0.5) : (v - pv) / (r * 0.5), side = pu !== 0 ? v : u;
      if (Math.abs(along) < 1 && Math.abs(side) < 1.1 * (1 - along * along)) return true;
    }
    return false;
  }) }),
  /** 당초 덩굴(대각 네 곳 말림) — 기준 그림 tsuba-front */
  vine: ({ at = 21.5 }) => ({ zone: "outer", mask: (x, y) => {
    const ax = Math.abs(x), ay = Math.abs(y), c = at / Math.SQRT2, dx = ax - c, dy = ay - c, d = Math.hypot(dx, dy); if (d > 6.2) return false;
    let a = Math.atan2(dy, dx) + Math.PI * 0.75; a = ((a % TAU) + TAU) % TAU;
    for (let k = 0; k < 2; k++) { const th = a + TAU * k, rs = 1 + 0.62 * th; if (th > Math.PI * 2.8) break; if (Math.abs(d - rs) < 0.75) return true; }
    return false;
  } }),
  /** 비늘(우로코 삼각) 선 */
  scales: ({ cell = 5 }) => ({ zone: "outer", mask: (x, y) => {
    const h = cell * 0.87, ay = Math.abs(y), row = Math.floor(ay / h), t = ay / h - row;
    const f = ((Math.abs(x) / cell + (row % 2) * 0.5) % 1) - 0.5; return t < 0.16 || Math.abs(Math.abs(f) * 2 - (1 - t)) < 0.14;
  } }),
  /** 거품(크고 작은 동그라미 선) — 접어서 */
  bubbles: ({ at = 19 }) => ({ zone: "outer", mask: (x, y) => {
    const ax = Math.abs(x), ay = Math.abs(y);
    return [[at, 0.25, 2.4], [at + 2.5, 0.75, 1.6], [at - 1.5, 1.15, 2], [at + 1, 1.45, 1.3]].some(([r, c, s]) => Math.abs(Math.hypot(ax - r * Math.cos(c), ay - r * Math.sin(c)) - s) < 0.6);
  } }),
  /** 소용돌이 혀(바람개비 — 회전 대칭, 히든 전용) */
  swirl: ({ n = 4, r0 = 6.5, r1 = 14 }) => ({ zone: "inner", mask: noSeppa((x, y) => {
    const [d, a] = polar(x, y); if (d < r0 || d > r1) return false; const u = (d - r0) / (r1 - r0);
    return Math.abs(nearAng(a - 1.1 * u, n, 0)) / (Math.PI / n) < 0.9 * (1 - u) ** 0.7;
  }) }),
  /** 삼잎(아사노하)풍 별: 바깥 문양대에 양끝 뾰족한 잎 n 장 투각 */
  asanoha: ({ n = 12, r0 = 15.5, r1 = 24, w = 1.5 }) => ({ zone: "outer", mask: (x, y) => {
    const [d, a] = polar(x, y); if (d < r0 || d > r1) return false; const u = (d - r0) / (r1 - r0);
    return Math.abs(d * Math.sin(nearAng(a, n, Math.PI / n))) < w * Math.sin(Math.PI * u);
  } }),
  /** 무지개 띠: 위·아래·양옆 부채꼴 안에서만 고리 */
  arcs: ({ at = [18, 21, 24], w = 0.85, span = 0.55 }) => ({ zone: "outer", mask: (x, y) => {
    const [d, a] = polar(x, y); return Math.abs(nearAng(a, 4, 0)) / (Math.PI / 4) < span && at.some((r) => Math.abs(d - r) < w);
  } }),
  /** 매화(꽃잎 다섯, 한 장이 바깥을 향함) — 축 네 곳 */
  ume: ({ at = 21, s = 1.5 }) => ({ zone: "outer", mask: (x, y) => spokes(4, 0).some((c) => {
    const [u, v] = local(x, y, c, at); if (u * u + v * v < 0.5) return false; // 꽃술 자리(바탕)
    for (let k = 0; k < 5; k++) { const th = (k * TAU) / 5; if ((u - 1.9 * Math.cos(th)) ** 2 + (v - 1.9 * Math.sin(th)) ** 2 < s * s) return true; }
    return false;
  }) }),
  /** 대나무 마디: 축 네 곳에 축과 수직으로 놓인 줄기(마디 = 홈) */
  bamboo: ({ at = 20, half = 8, w = 1.5, node = 5 }) => ({ zone: "outer", mask: (x, y) => spokes(4, 0).some((c) => {
    const [u, v] = local(x, y, c, at); if (Math.abs(u) > w || Math.abs(v) > half) return false; return Math.abs(((Math.abs(v) + node / 2) % node) - node / 2) > 0.5;
  }) }),
  /** 팽팽한 실: 가로 한 줄(받침·칼날 구멍 위로는 안 지남) */
  line: ({ w = 0.6 }) => ({ zone: "any", mask: noSeppa((x, y) => Math.abs(y) < w) }),
  /** 별(십자 반짝) */
  stars: ({ n = 4, at = 10.5, off = Math.PI / 4, len = 1.8 }) => ({ zone: "any", mask: noSeppa((x, y) => spokes(n, off).some((c) => {
    const [u, v] = local(x, y, c, at); return (Math.abs(u) < 0.5 && Math.abs(v) < len) || (Math.abs(v) < 0.5 && Math.abs(u) < len);
  })) }),
  /** 눈(아몬드 윤곽 + 눈동자): at = 0 이면 칼날 구멍을 눈동자 삼아 세로로 큰 눈 하나, 아니면 작은 눈 n 개를 축 위에 가로로 */
  eye: ({ at = 0, n = 4 }) => {
    const almond = (u, v, L, H, w) => { const k = 1 - (u / L) ** 2; if (k <= 0) return false; return Math.abs(Math.abs(v) - H * k) < w; };
    return { zone: "any", mask: (x, y) => {
      if (!at) return !seppa(x, y) && almond(y, x, 13.5, 7.5, 0.6);
      return spokes(n, 0).some((c) => { const [u, v] = local(x, y, c, at); return almond(v, u, 3.8, 2, 0.55) || u * u + v * v < 0.9; });
    } };
  },
  /** 꽃잎 구멍(타원, 바깥 방향 길쭉) 투각 */
  petalHoles: ({ n = 8, at = 20, len = 3.4, w = 1.5, off = Math.PI / 8 }) => ({ zone: "outer", mask: (x, y) => spokes(n, off).some((c) => { const [u, v] = local(x, y, c, at); return (u / len) ** 2 + (v / w) ** 2 < 1; }) }),
  /** 외곽(도형 창 포함)을 따라 안쪽 at px 에 줄 — 실루엣 모양 그대로 따라감 */
  inset: ({ at = 3.5, w = 1 }, { dist }) => ({ zone: "any", mask: (x, y) => { if (seppa(x, y)) return false; const d = dist(x, y); return d >= at && d < at + w; } }),
  /** 가로 마디 줄(대나무 마디): every px 마다 */
  hbars: ({ every = 9, w = 0.6, off = 4.5 }) => ({ zone: "any", mask: noSeppa((x, y) => Math.abs(((Math.abs(y) + off) % every) - every / 2) < w) }),
  /** 나나코(점 바탕) */
  nanako: () => ({ zone: "any", mask: () => true }),
};
