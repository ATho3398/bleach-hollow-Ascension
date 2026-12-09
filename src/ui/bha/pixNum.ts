// 도트 피해 숫자 (GDD 7-12 v6.365, 사용자 2026-12-03 "게임에 넣고, 나머지 3개는 스킨 상점에 넣어. 영옥으로 살 수 있게"):
// 내가 준 피해 숫자를 작은 캔버스에 도트로 그려 띄운다 — 기본 = 심플, 영옥 꾸밈 '숫자 표시'(분류 num)를 입으면 영압·먹·참격.
// 크리티컬은 같은 꾸밈의 크리티컬 짝(심플 · 영압 폭발 · 먹 붓 둘 · 십자 베기). 판정·수치는 그대로, 보이는 모양만.
// 초안 = scripts/pixelfx/custom/custom/dmg-*.js · crit-*.js (pixelfx 로 그린 시안)과 같은 모양을 게임에서 아무 숫자로 다시 그린다.
// 숫자 글꼴(5×7 'big')·글씨 마감(그라데이션·윗모서리 빛·외곽선·그림자) = pixelfx core/font.js · ui/_lib.js drawWord 를 옮김 (MIT, THIRD_PARTY_NOTICES.md).

/** 숫자 표시 모양 (꾸밈 look 키) — 'simple' = 기본 */
export const PIX_NUM_LOOKS = ['simple', 'reiatsu', 'ink', 'slash'] as const;
export type PixNumLook = (typeof PIX_NUM_LOOKS)[number];
export const isPixNumLook = (v: unknown): v is PixNumLook => typeof v === 'string' && (PIX_NUM_LOOKS as readonly string[]).includes(v);

/** 크기 단계별 화면 배율(CSS px / 도트 1칸) */
const ZOOM = { small: 1.3, normal: 1.6, big: 2.0, crit: 1.6, pet: 1.1 } as const; // pet = 펫 피해(C.750): 보통 1.6 × 0.6 ≈ 0.96 → 가장 가까운 정수 1 (도트 1칸 = 1px, 또렷)
export type PixNumSize = keyof typeof ZOOM;

// ── 글꼴: pixelfx 'big' 5×7 의 숫자·부호만
const GLYPH_SRC: Record<string, string> = {
  0: '.###.|#...#|#..##|#.#.#|##..#|#...#|.###.', 1: '.#.|##.|.#.|.#.|.#.|.#.|###',
  2: '.###.|#...#|....#|...#.|..#..|.#...|#####', 3: '#####|...#.|..#..|...#.|....#|#...#|.###.',
  4: '...#.|..##.|.#.#.|#..#.|#####|...#.|...#.', 5: '#####|#....|####.|....#|....#|#...#|.###.',
  6: '..##.|.#...|#....|####.|#...#|#...#|.###.', 7: '#####|....#|...#.|..#..|.#...|.#...|.#...',
  8: '.###.|#...#|#...#|.###.|#...#|#...#|.###.', 9: '.###.|#...#|#...#|.####|....#|...#.|.##..',
  '!': '#|#|#|#|#|.|#', '-': '....|....|....|####|....|....|....', ',': '..|..|..|..|..|.#|#.',
};
interface Glyph { w: number; rows: boolean[][] }
const GLYPHS: Record<string, Glyph> = Object.fromEntries(
  Object.entries(GLYPH_SRC).map(([k, s]) => {
    const rows = s.split('|').map((r) => [...r].map((c) => c === '#'));
    return [k, { w: rows[0]!.length, rows }];
  }),
);
const GH = 7;

/** 화면 글자 → 그릴 수 있는 글자 (− → -). 숫자 아닌 글자가 섞이면 null (DOM 글자로 띄운다) */
export function pixNumText(text: string): string | null {
  const t = text.replace(/−/g, '-').trim();
  return /^-?\d[\d,]*!?$/.test(t) ? t : null;
}

interface Word { w: number; letters: { g: Glyph; x: number }[] }
function spell(text: string): Word {
  const letters: Word['letters'] = [];
  let x = 0;
  for (const ch of text) {
    const g = GLYPHS[ch];
    if (!g) continue;
    letters.push({ g, x });
    x += g.w + 1;
  }
  return { w: Math.max(0, x - 1), letters };
}

// ── 색
type RGB = readonly [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];

// ── 도구: 점묘(4×4 bayer) · 값 노이즈 · 시간 구간 · 이징
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x: number, y: number): number => (BAYER[((Math.floor(y) & 3) << 2) | (Math.floor(x) & 3)]! + 0.5) / 16;
const hash = (x: number, y: number, s: number): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x: number, y: number, s = 1): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const seg = (t: number, a: number, b: number): number => Math.max(0, Math.min(1, (t - a) / (b - a)));
const outCubic = (k: number): number => 1 - (1 - k) ** 3;
const inQuad = (k: number): number => k * k;
const outBack = (k: number, s = 1.7): number => 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
const outExpo = (k: number): number => (k >= 1 ? 1 : 1 - 2 ** (-10 * k));
const popScale = (t: number, big: number, k = 22, w = 30): number => 1 + (big - 1) * Math.exp(-t * k) * Math.cos(t * w);
const rng = (seed: number) => {
  let s = seed % 2147483647 || 1;
  const next = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return { next, range: (a: number, b: number) => a + (b - a) * next() };
};

/** 작은 도트 화판: 원점(ox, oy) 기준 좌표로 그린다 */
class Board {
  readonly buf: Uint8ClampedArray;
  constructor(readonly W: number, readonly H: number, readonly ox: number, readonly oy: number) {
    this.buf = new Uint8ClampedArray(W * H * 4);
  }
  clear(): void {
    this.buf.fill(0);
  }
  dot(x: number, y: number, c: RGB, a = 1): void {
    const px = Math.floor(x + this.ox), py = Math.floor(y + this.oy);
    if (a <= 0 || px < 0 || py < 0 || px >= this.W || py >= this.H) return;
    const i = (py * this.W + px) * 4, b = this.buf, ea = b[i + 3]! / 255, na = a + ea * (1 - a);
    for (let k = 0; k < 3; k++) b[i + k] = (c[k]! * a + b[i + k]! * ea * (1 - a)) / (na || 1);
    b[i + 3] = na * 255;
  }
  /** 더하는 빛 (투명한 곳은 빛 색이 그 세기만큼 보임) */
  light(x: number, y: number, c: RGB, k: number): void {
    const px = Math.floor(x + this.ox), py = Math.floor(y + this.oy);
    if (k <= 0 || px < 0 || py < 0 || px >= this.W || py >= this.H) return;
    const i = (py * this.W + px) * 4, b = this.buf, ea = b[i + 3]! / 255;
    if (ea < 0.02) {
      b[i] = c[0]; b[i + 1] = c[1]; b[i + 2] = c[2]; b[i + 3] = Math.min(255, k * 255);
      return;
    }
    for (let j = 0; j < 3; j++) b[i + j] = Math.min(255, b[i + j]! + c[j]! * k);
    b[i + 3] = Math.min(255, b[i + 3]! + k * 120);
  }
  glow(x: number, y: number, r: number, c: RGB, a: number): void {
    if (a <= 0 || r <= 0) return;
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        const d = Math.hypot(xx + 0.5 - x, yy + 0.5 - y) / r;
        if (d < 1) this.light(xx, yy, c, a * (1 - d) ** 2);
      }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.dot(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c, a);
  }
  circle(x: number, y: number, r: number, c: RGB, a = 1): void {
    for (let yy = Math.floor(y - r); yy <= y + r; yy++)
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) if (Math.hypot(xx + 0.5 - x, yy + 0.5 - y) <= r) this.dot(xx, yy, c, a);
  }
  /** 상자 안 픽셀마다 fn(x, y) → 색(없으면 건너뜀) */
  shade(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => RGB | null): void {
    const ax = Math.max(Math.floor(x0 + this.ox), 0), bx = Math.min(Math.ceil(x1 + this.ox), this.W - 1);
    const ay = Math.max(Math.floor(y0 + this.oy), 0), by = Math.min(Math.ceil(y1 + this.oy), this.H - 1);
    for (let py = ay; py <= by; py++)
      for (let px = ax; px <= bx; px++) {
        const c = fn(px + 0.5 - this.ox, py + 0.5 - this.oy);
        if (c) this.dot(px - this.ox, py - this.oy, c);
      }
  }
  sparkle(x: number, y: number, r: number, c: RGB): void {
    if (r < 0.5) return;
    this.line(x - r, y, x + r, y, c);
    this.line(x, y - r, x, y + r, c);
    this.dot(x, y, WHITE);
  }
}

interface NumStyle { fill: RGB[]; edge: RGB; under: RGB; outline: RGB; ow: number; shadow: RGB | null }
const style = (fill: string[], edge: string, under: string, outline: string, ow = 1, shadow: string | null = '#000000'): NumStyle => ({
  fill: fill.map(hex), edge: hex(edge), under: hex(under), outline: hex(outline), ow, shadow: shadow ? hex(shadow) : null,
});

/** 숫자 한 줄 (가운데 cx, 아래 끝 by, 글꼴 1칸 = s px): 그라데이션·윗모서리 빛·밑면 그늘·외곽선·그림자. clip 이 있으면 그 픽셀만 */
function drawNum(B: Board, w: Word, cx: number, by: number, s: number, st: NumStyle, o: { a?: number; flash?: number; slant?: number; clip?: ((x: number, y: number) => boolean) | null } = {}): { x0: number; y0: number; w: number; h: number } {
  const a = o.a ?? 1, flash = o.flash ?? 0, slant = o.slant ?? 0, clip = o.clip ?? null;
  const W = w.w * s, H = GH * s, x0 = cx - W / 2, y0 = by - H;
  const sl = Math.ceil(slant * GH) + 2, ow = st.ow;
  const bx0 = Math.floor(x0) - ow - 2, bx1 = Math.ceil(x0 + W) + sl + ow + 2, by0 = Math.floor(y0) - ow - 1, by1 = Math.ceil(by) + ow + 2;
  const bw = bx1 - bx0, bh = by1 - by0, ink = new Uint8Array(bw * bh), edge = new Uint8Array(bw * bh), tone = new Float32Array(bw * bh);
  for (const L of w.letters) {
    const g = L.g, lx = x0 + L.x * s;
    for (let py = Math.floor(y0); py < Math.ceil(by); py++) {
      const gy = Math.floor((py + 0.5 - y0) / s);
      if (gy < 0 || gy >= GH) continue;
      const shift = Math.round(((by - py - 0.5) / s) * slant), ry = py + 0.5 - y0 - gy * s, row = g.rows[gy]!;
      for (let px = Math.floor(lx + shift) - 1; px <= Math.ceil(lx + shift + g.w * s); px++) {
        const fx = px + 0.5 - lx - shift, gx = Math.floor(fx / s);
        if (gx < 0 || gx >= g.w || !row[gx]) continue;
        const i = (py - by0) * bw + (px - bx0);
        if (i < 0 || i >= ink.length) continue;
        ink[i] = 1;
        tone[i] = (py + 0.5 - y0) / H;
        const up = gy > 0 ? g.rows[gy - 1]! : null, dn = gy < GH - 1 ? g.rows[gy + 1]! : null;
        const open = (r: boolean[] | null) => !r || (!r[gx] && !r[gx - 1] && !r[gx + 1]);
        edge[i] = (ry < 1 && open(up) ? 1 : 0) | (ry >= s - 1 && open(dn) ? 2 : 0);
      }
    }
  }
  const at = (x: number, y: number) => (x < bx0 || y < by0 || x >= bx1 || y >= by1 ? 0 : ink[(y - by0) * bw + (x - bx0)]!);
  const nF = st.fill.length;
  for (let y = by0; y < by1; y++)
    for (let x = bx0; x < bx1; x++) {
      if (clip && !clip(x + 0.5, y + 0.5)) continue;
      const i = (y - by0) * bw + (x - bx0);
      if (ink[i]) {
        let c = st.fill[Math.min(nF - 1, Math.max(0, Math.floor((1 - tone[i]!) * nF)))]!;
        if (edge[i]! & 1) c = st.edge;
        else if (edge[i]! & 2) c = st.under;
        if (flash > 0.6 || (flash > 0.25 && tone[i]! < 0.5)) c = WHITE;
        B.dot(x, y, c, a);
        continue;
      }
      let n = 0;
      for (let dy = -ow; dy <= ow && !n; dy++) for (let dx = -ow; dx <= ow && !n; dx++) if (ow < 2 || Math.abs(dx) + Math.abs(dy) < 4) n = at(x + dx, y + dy);
      if (n) B.dot(x, y, st.outline, a);
      else if (st.shadow && (at(x - ow, y - 1 - ow) || at(x - ow, y - ow))) B.dot(x, y, st.shadow, a * 0.9);
    }
  return { x0, y0, w: W, h: H };
}

/** 숫자 각 세로줄의 맨 윗 픽셀 (영압이 글씨 윗부분에서 타오르게) */
function topEdges(w: Word, cx: number, by: number, s: number): [number, number][] {
  const x0 = cx - (w.w * s) / 2, y0 = by - GH * s, out: [number, number][] = [];
  for (const L of w.letters)
    for (let gx = 0; gx < L.g.w; gx++) {
      let gy = 0;
      while (gy < GH && !L.g.rows[gy]![gx]) gy++;
      if (gy >= GH) continue;
      for (let k = 0; k < s; k++) out.push([Math.floor(x0 + (L.x + gx) * s + k), y0 + gy * s]);
    }
  return out;
}

const sideOf = (x: number, y: number, px: number, py: number, dx: number, dy: number): number => ((x - px) * dy - (y - py) * dx >= 0 ? 1 : -1);

// ── 모양별 색 (초안과 같음)
const ST = {
  simple: style(['#a8a29c', '#dcd6d0', '#ffffff'], '#ffffff', '#7a746e', '#0e0a0c'),
  reiatsu: style(['#5c9ae0', '#a8d4ff', '#f4fbff'], '#ffffff', '#2c5a9a', '#081226'),
  ink: style(['#c8c0b8', '#ece6de', '#ffffff'], '#ffffff', '#8c847c', '#000000', 1, null),
  slash: style(['#b0a8a2', '#e2dcd6', '#ffffff'], '#ffffff', '#7a726c', '#0e0a0c'),
  critSimple: style(['#e07a10', '#ffc23a', '#fff0a0'], '#ffffff', '#9a3c08', '#1a0804'),
  critReiatsu: style(['#6aa8f0', '#c2e4ff', '#ffffff'], '#ffffff', '#2a5aa8', '#060e24'),
  critInk: style(['#d8d0c8', '#f2ece4', '#ffffff'], '#ffffff', '#a09890', '#9a0e16', 2),
  critCross: style(['#c8361a', '#ff9a2a', '#ffe08a'], '#ffffff', '#7a1408', '#120404', 2),
} as const;
const AURA = ['#1c3a6a', '#3f7fc8', '#8cc8ff', '#e4f4ff'].map(hex);
const AURA5 = ['#0e1e44', '#1f4c9a', '#4f9ae8', '#a8daff', '#ffffff'].map(hex);
const INK = ['#000000', '#141018', '#3e3646', '#6e6678'].map(hex);
const RED = ['#5a0a10', '#b8141c', '#ff4a3a'].map(hex);
const CUT = ['#5a0e14', '#c8282c', '#ff8a7a'].map(hex);
const XCUT = ['#4a080c', '#b8181c', '#ff7a5a', '#ffe0c8'].map(hex);
const GOLD = hex('#ffe68a');

/** CSS 색 글자(#rrggbb · #rgb · rgb(r, g, b)) → RGB. 모르면 null */
export function parseColor(v: string): RGB | null {
  const t = v.trim();
  if (/^#[0-9a-f]{6}$/i.test(t)) return hex(t);
  if (/^#[0-9a-f]{3}$/i.test(t)) return hex(`#${t[1]}${t[1]}${t[2]}${t[2]}${t[3]}${t[3]}`);
  const m = /^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i.exec(t);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** 심플 숫자의 색: 약점 = 주황, 큰 피해에 속성 색이 있으면 그 색, 아니면 흰 */
function simpleStyle(element: string | null | undefined, weak: boolean): NumStyle {
  if (weak) return style(['#c07a10', '#ffb030', '#ffe6a0'], '#ffffff', '#7a4408', '#140a04');
  const e = element ? parseColor(element) : null;
  if (e) {
    return { ...ST.simple, fill: [mix(e, BLACK, 0.3), e, mix(e, WHITE, 0.55)], under: mix(e, BLACK, 0.5) };
  }
  return ST.simple;
}

export interface PixNumSpec {
  look: PixNumLook;
  crit: boolean;
  text: string;
  size: PixNumSize;
  /** 심플 숫자 색 (CSS hex 값, 큰 피해의 속성 색) */
  element?: string | null;
  weak?: boolean;
  seed: number;
}

/** 한 모양의 길이(초)·화판 크기·원점·글꼴 배율 */
export function pixNumFrame(spec: Pick<PixNumSpec, 'look' | 'crit'>): { dur: number; W: number; H: number; ox: number; oy: number } {
  if (spec.crit) return { dur: spec.look === 'simple' ? 0.9 : 1.0, W: 160, H: 100, ox: 80, oy: 62 };
  return { dur: spec.look === 'simple' ? 0.55 : 0.6, W: 96, H: 64, ox: 48, oy: 46 };
}

/** 한 프레임 그리기 (t 초) */
export function drawPixNum(B: Board, spec: PixNumSpec, t: number): void {
  const w = spell(spec.text), { dur } = pixNumFrame(spec);
  if (t >= dur) return;
  const lift = (t0: number, rise: number) => {
    const u = seg(t, t0, dur);
    return [rise * inQuad(u), 1 - u] as const;
  };
  const r = rng(spec.seed);
  if (!spec.crit) {
    if (spec.look === 'simple') {
      const s = 2 * popScale(t, 1.5, 28, 36), [up, a] = lift(0.3, 8);
      drawNum(B, w, 0, -4 - 8 * Math.min(1, t / 0.3) - up, s, simpleStyle(spec.element, !!spec.weak), { a, flash: t < 0.04 ? 1 : 0 });
    } else if (spec.look === 'reiatsu') {
      const s = 2 * popScale(t, 1.4, 28, 36), [up, a] = lift(0.35, 6), by = -4 - 8 * Math.min(1, t / 0.35) - up, live = seg(t, 0, 0.06) * a;
      if (live > 0)
        for (const [x, ty] of topEdges(w, 0, by, s)) {
          const n = noise(x * 0.35 + 7, t * 14, spec.seed), h = (5 + 12 * n * n) * live, lean = Math.sin(t * 9 + x * 0.3) * 0.6;
          for (let k = 1; k <= h; k++) {
            const u = k / h;
            if (u > 0.65 && u - 0.65 > bayer(x, ty - k) * 0.45) continue;
            B.dot(x + Math.round(lean * u * 2), ty - k, u < 0.35 ? AURA[3]! : u < 0.7 ? AURA[2]! : AURA[1]!);
          }
        }
      drawNum(B, w, 0, by, s, ST.reiatsu, { a, flash: t < 0.04 ? 1 : 0 });
    } else if (spec.look === 'ink') {
      const s = 2 * popScale(t, 1.3, 28, 36), [up, a] = lift(0.35, 5), by = -6 - 6 * Math.min(1, t / 0.35) - up, cy = by - 7;
      const brush = outCubic(seg(t, 0, 0.07)), dry = seg(t, 0.3, 0.58), half0 = Math.max(42, (w.w * s) / 2 + 8);
      if (brush > 0 && dry < 1)
        B.shade(-half0 - 4, cy - 22, half0 + 4, cy + 22, (x, y) => {
          const u = (x + half0) / (half0 * 2);
          if (u < 0 || u > brush) return null;
          const mid = cy + 2 - (u - 0.5) * 22, half = 7.5 * Math.sin(Math.PI * Math.min(1, 0.04 + u)) ** 0.45 + 0.8, v = (y - mid) / half;
          if (Math.abs(v) > 1) return null;
          const streak = noise(u * 5, v * 7 + 30, spec.seed);
          if (streak < 0.3 + 0.3 * Math.abs(v) + 0.25 * u * u || dry > bayer(x, y)) return null;
          return v < -0.8 ? INK[3]! : Math.abs(v) > 0.8 ? INK[2]! : streak > 0.65 ? INK[1]! : INK[0]!;
        });
      drawNum(B, w, 0, by, s, ST.ink, { a, flash: t < 0.04 ? 1 : 0 });
    } else {
      const s = 2 * popScale(t, 1.4, 28, 36), by = -8, cy = by - 7, CUT0 = 0.18, CUT1 = 0.23;
      const L = Math.hypot(1, 0.32), ux = 1 / L, uy = -0.32 / L, sp = outCubic(seg(t, CUT1, dur)), fade = 1 - seg(t, CUT1 + 0.1, dur);
      for (const half of [1, -1]) {
        const mx = half * (ux * 6 + uy * 2.5) * sp, my = half * (uy * 6 - ux * 2.5) * sp;
        drawNum(B, w, mx, by + my, s, ST.slash, { a: t < CUT1 ? 1 : fade, flash: t < 0.04 ? 1 : 0, clip: t < CUT1 ? null : (x, y) => sideOf(x - mx, y - my, 0, cy, ux, uy) === half });
      }
      const pr = outCubic(seg(t, CUT0, CUT1)), cool = seg(t, CUT1, 0.5), reach = Math.max(36, (w.w * s) / 2 + 10);
      if (pr > 0 && cool < 1)
        for (let d = -reach; d < -reach + reach * 2 * pr; d += 0.5) {
          const x = ux * d, y = cy + uy * d, head = d > -reach + reach * 2 * pr - 8;
          B.dot(x, y, cool < 0.15 || head ? WHITE : cool < 0.5 ? CUT[2]! : CUT[1]!, 1 - cool * 0.7);
          if (cool < 0.3) B.dot(x, y + 1, CUT[2]!, 0.6);
        }
    }
    return;
  }
  // ── 크리티컬
  if (spec.look === 'simple') {
    const s = 3.2 * popScale(t, 1.9, 20, 32), [up, a] = lift(0.6, 12), sh = t < 0.18 ? Math.round(2 * Math.sin(t * 90) * (1 - t / 0.18)) : 0;
    const b = drawNum(B, w, sh, -4 - up, s, ST.critSimple, { a, flash: t < 0.05 ? 1 : t < 0.09 ? 0.4 : 0, slant: 0.5 });
    [[b.x0 - 2, b.y0], [b.x0 + b.w + 2, b.y0 + 4], [b.x0 + 6, b.y0 + b.h + 2], [b.x0 + b.w - 4, b.y0 - 3]].forEach(([x, y], i) => {
      const g = seg(t, 0.06 + i * 0.05, 0.3 + i * 0.05);
      if (g > 0 && g < 1) B.sparkle(x!, y!, 5 * Math.sin(g * Math.PI), GOLD);
    });
    if (t < 0.12) B.glow(0, -4 - b.h / 2, 40, GOLD, 0.6 * (1 - t / 0.12));
  } else if (spec.look === 'reiatsu') {
    const s = 3.2 * popScale(t, 1.7), [up, a] = lift(0.7, 10), by = -4 - up, cy = by - 11;
    const ro = 46 * outExpo(seg(t, 0, 0.07)) + 14 * seg(t, 0.07, 0.45), ri = ro * outCubic(seg(t, 0.05, 0.45));
    if (ro > 0 && ri < ro - 0.5)
      B.shade(-80, -62, 80, 38, (x, y) => {
        const dx = x / 1.7, dy = y - cy, d = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        const jag = 0.62 + 0.18 * noise(Math.cos(ang) * 5 + 20, Math.sin(ang) * 5 + 20, spec.seed) + 0.55 * Math.abs(Math.sin(ang * 8 + 0.4)) ** 6 + 0.3 * Math.abs(Math.sin(ang * 13 + 1.1)) ** 8;
        const outer = ro * jag, inner = ri * jag;
        if (d > outer || d < inner) return null;
        const k = (d - inner) / Math.max(1, outer - inner);
        if (k > 0.82) return AURA5[4]!;
        if (k > 0.6) return AURA5[3]!;
        const f = 1 + k * 3, i = Math.floor(f);
        return AURA5[Math.min(3, i + (f - i > bayer(x, y) ? 1 : 0))]!;
      });
    const rk = seg(t, 0.03, 0.25);
    if (rk > 0 && rk < 1) {
      const R = 30 + 40 * outCubic(rk);
      B.shade(-R * 1.7 - 2, cy - R - 2, R * 1.7 + 2, cy + R + 2, (x, y) => (Math.abs(Math.hypot(x / 1.7, y - cy) - R) < 1.2 && 1 - rk > bayer(x, y) ? (rk < 0.3 ? WHITE : AURA5[3]!) : null));
    }
    for (let i = 0; i < 26; i++) {
      const ang = r.next() * Math.PI * 2, sp = r.range(90, 190), life = r.range(0.2, 0.4);
      if (t > life) continue;
      const d = sp * t * (1 - t / (life * 2));
      B.dot(Math.cos(ang) * d * 1.7, cy + Math.sin(ang) * d, t < life * 0.5 ? AURA5[4]! : AURA5[3]!, 1 - t / life);
    }
    if (t < 0.08) B.glow(0, cy, 60, AURA5[4]!, 0.8 * (1 - t / 0.08));
    drawNum(B, w, 0, by, s, ST.critReiatsu, { a, flash: t < 0.05 ? 1 : t < 0.1 ? 0.4 : 0, slant: 0.5 });
  } else if (spec.look === 'ink') {
    const s = 3.2 * popScale(t, 1.6), [up, a] = lift(0.65, 10), by = -2 - up, cy = by - 11, dry = seg(t, 0.45, 0.95);
    ([[0, 0.36, 13, 30], [0.09, -0.3, 11, 70]] as const).forEach(([t0, slope, wid, nz]) => {
      const brush = outCubic(seg(t, t0, t0 + 0.07));
      if (brush <= 0 || dry >= 1) return;
      B.shade(-80, -62, 80, 38, (x, y) => {
        const u = (x + 78) / 156;
        if (u < 0 || u > brush) return null;
        const mid = cy + 2 - (u - 0.5) * 156 * slope, half = wid * Math.sin(Math.PI * Math.min(1, 0.04 + u)) ** 0.45 + 1, v = (y - mid) / half;
        if (Math.abs(v) > 1) return null;
        const streak = noise(u * 6, v * 9 + nz, spec.seed);
        if (streak < 0.3 + 0.3 * Math.abs(v) + 0.25 * u * u || dry > bayer(x, y)) return null;
        return v < -0.82 ? INK[3]! : Math.abs(v) > 0.82 ? INK[2]! : streak > 0.65 ? INK[1]! : INK[0]!;
      });
      for (let i = 0; i < 9; i++) {
        const u = r.range(0.35, 1), side = r.next() < 0.5 ? -1 : 1, dist = r.range(10, 24), sz = r.range(0.8, 2.2);
        const k = outCubic(seg(t, t0 + 0.03 + u * 0.05, t0 + 0.15 + u * 0.05));
        if (k <= 0 || dry > 0.8) continue;
        B.circle(-78 + 156 * u + 6 * k, cy + 2 - (u - 0.5) * 156 * slope + side * dist * k, sz, sz > 1.6 ? RED[1]! : RED[2]!);
      }
    });
    const sh = t > 0.09 && t < 0.25 ? Math.round(2 * Math.sin(t * 90) * (1 - (t - 0.09) / 0.16)) : 0;
    drawNum(B, w, sh, by, s, ST.critInk, { a, flash: t < 0.05 ? 1 : t > 0.09 && t < 0.12 ? 0.5 : 0, slant: 0.6 });
  } else {
    const by = -4, cy = by - 11, A0 = 0.32, B0 = 0.4, CL = 0.06, SPLIT = B0 + CL;
    const s = 3.2 * popScale(t, 1.9, 20, 32), sh = t < 0.16 ? Math.round(2 * Math.sin(t * 90) * (1 - t / 0.16)) : 0;
    const ax = 1, ay = 0.55, bx = -1, by2 = 0.55, sp = outCubic(seg(t, SPLIT, dur)), fade = 1 - seg(t, SPLIT + 0.15, dur);
    if (t < SPLIT) drawNum(B, w, sh, by, s, ST.critCross, { flash: t < 0.05 ? 1 : t < 0.09 ? 0.4 : 0, slant: 0.5 });
    else
      for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const nx = sa * ay + sb * by2, ny = sa * -ax + sb * -bx, nl = Math.hypot(nx, ny) || 1, mx = (nx / nl) * 9 * sp, my = (ny / nl) * 9 * sp;
        drawNum(B, w, mx, by + my, s, ST.critCross, { a: fade, slant: 0.5, flash: t < SPLIT + 0.04 ? 0.6 : 0, clip: (x, y) => sideOf(x - mx, y - my, 0, cy, ax, ay) === sa && sideOf(x - mx, y - my, 0, cy, bx, by2) === sb });
      }
    const cutLine = (x0: number, y0: number, x1: number, y1: number, prog: number, cool: number) => {
      if (prog <= 0 || cool >= 1) return;
      const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux;
      for (let d = 0; d < L * prog; d += 0.5) {
        const u = d / L, wd = 2.4 * Math.sin(Math.PI * u) * (1 - cool) + 0.3;
        for (let q = -wd; q <= wd; q += 0.5) {
          const edge = Math.abs(q) > wd - 0.8;
          const c = cool < 0.15 ? (edge ? XCUT[3]! : WHITE) : cool < 0.45 ? (edge ? XCUT[1]! : XCUT[2]!) : edge ? XCUT[0]! : XCUT[1]!;
          B.dot(x0 + ux * d + nx * q, y0 + uy * d + ny * q, c, 1 - cool * 0.5);
        }
      }
    };
    cutLine(-62, cy - 34, 62, cy + 34, outCubic(seg(t, A0, A0 + CL)), seg(t, A0 + 0.15, A0 + 0.55));
    cutLine(62, cy - 34, -62, cy + 34, outCubic(seg(t, B0, B0 + CL)), seg(t, B0 + 0.15, B0 + 0.55));
    const fl = seg(t, SPLIT - 0.02, SPLIT + 0.02) * (1 - seg(t, SPLIT + 0.02, SPLIT + 0.2));
    if (fl > 0) {
      B.glow(0, cy, 46, XCUT[3]!, 0.8 * fl);
      B.sparkle(0, cy, 14 * fl, WHITE);
    }
  }
}

/** 시험·도구용: 화판을 만들어 t 초 프레임을 그린 RGBA 를 돌려준다 */
export function renderPixNumFrame(spec: PixNumSpec, t: number): { W: number; H: number; data: Uint8ClampedArray } {
  const f = pixNumFrame(spec), B = new Board(f.W, f.H, f.ox, f.oy);
  drawPixNum(B, spec, t);
  return { W: f.W, H: f.H, data: B.buf };
}

/**
 * 플로팅 숫자 자리(span)에 도트 숫자 캔버스를 띄우고 30fps 로 재생한다. 자리의 크기는 숫자 상자 크기로 맞춰(이름 글자 쌓기가 그 크기를 쓴다)
 * 캔버스는 그 밖으로 넘쳐 이펙트를 그린다. 돌려주는 함수 = 멈춤. 모션 줄이기면 한 장면만 그린다
 */
/** 그림이 숫자 상자 밖으로 나가는 거리(css px, 0 이상) — 떠오르기·커졌다 줄기 전체 프레임을 미리 그려 칠해진 가장 바깥 점으로 잰다 (C.717, 떠오르는 글자 겹침 검사용).
 *  up = 상자 윗변 위로, down = 아랫변 아래로, left·right = 옆으로. 같은 모양·글자는 한 번만 잰다 */
const REACH = new Map<string, { up: number; down: number; left: number; right: number }>();
export function pixNumReach(spec: PixNumSpec): { up: number; down: number; left: number; right: number } {
  const key = `${spec.look}|${spec.crit}|${spec.size}|${spec.text}|${spec.weak}`;
  const hit = REACH.get(key);
  if (hit) return hit;
  const f = pixNumFrame(spec), z = ZOOM[spec.crit ? 'crit' : spec.size], s = spec.crit ? 3.2 : 2;
  const w = spell(spec.text), boxW = w.w * s * z, boxH = GH * s * z;
  const B = new Board(f.W, f.H, f.ox, f.oy);
  let minX = f.W, maxX = -1, minY = f.H, maxY = -1;
  for (let fr = 0; fr / 30 < f.dur; fr++) {
    B.clear();
    drawPixNum(B, spec, fr / 30);
    for (let y = 0; y < f.H; y++)
      for (let x = 0; x < f.W; x++)
        if (B.buf[(y * f.W + x) * 4 + 3]! > 40) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
  }
  // 캔버스 원점 = 상자 가운데 아래 (playPixNum 과 같음): 캔버스 점 (x, y) → 상자 기준 (x − ox)·z + boxW/2, (y − oy)·z + boxH
  const r = maxX < 0
    ? { up: 0, down: 0, left: 0, right: 0 }
    : {
        up: Math.max(0, -((minY - f.oy) * z + boxH)),
        down: Math.max(0, (maxY + 1 - f.oy) * z),
        left: Math.max(0, -((minX - f.ox) * z + boxW / 2)),
        right: Math.max(0, (maxX + 1 - f.ox) * z + boxW / 2 - boxW),
      };
  REACH.set(key, r);
  return r;
}

export function playPixNum(host: HTMLElement, spec: PixNumSpec, reduced = false): () => void {
  const f = pixNumFrame(spec), z = ZOOM[spec.crit ? 'crit' : spec.size], s = spec.crit ? 3.2 : 2;
  const w = spell(spec.text), boxW = w.w * s * z, boxH = GH * s * z;
  const cv = document.createElement('canvas');
  cv.className = 'bha-pixnum';
  cv.width = f.W;
  cv.height = f.H;
  cv.style.width = `${f.W * z}px`;
  cv.style.height = `${f.H * z}px`;
  // 캔버스 원점(숫자 가운데 아래) = 숫자 상자의 가운데 아래
  cv.style.left = `${boxW / 2 - f.ox * z}px`;
  cv.style.top = `${boxH - f.oy * z}px`;
  host.style.width = `${boxW}px`;
  host.style.height = `${boxH}px`;
  // 그림이 상자 밖으로 나가는 거리 (C.717 겹침 검사 — battleView nudgeFloatGroup·stackFloatGroup 이 읽는다)
  const reach = pixNumReach(spec);
  delete host.dataset.pixDone;
  host.dataset.reachUp = String(Math.ceil(reach.up));
  host.dataset.reachDown = String(Math.ceil(reach.down));
  host.dataset.reachSide = String(Math.ceil(Math.max(reach.left, reach.right)));
  host.append(cv);
  const ctx = cv.getContext('2d');
  if (!ctx) return () => undefined;
  const B = new Board(f.W, f.H, f.ox, f.oy), img = ctx.createImageData(f.W, f.H);
  const paint = (t: number) => {
    B.clear();
    drawPixNum(B, spec, t);
    img.data.set(B.buf);
    ctx.putImageData(img, 0, 0);
  };
  if (reduced) {
    paint(spec.crit ? 0.3 : 0.2);
    return () => undefined;
  }
  let raf = 0, last = -1;
  const t0 = performance.now();
  const tick = (now: number) => {
    const t = (now - t0) / 1000, fr = Math.floor(t * 30);
    if (t >= f.dur) {
      B.clear();
      ctx.clearRect(0, 0, f.W, f.H);
      host.dataset.pixDone = ''; // 다 그렸다 — 겹침 검사에서 뺀다 (C.717)
      return;
    }
    if (fr !== last) {
      last = fr;
      paint(fr / 30);
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}
