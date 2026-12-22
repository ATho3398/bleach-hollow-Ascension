// 음식·약품 64칸 시안(2026-12-22) 공용: pixelfx pickups 의 방식(Layer + pillow 부피 음영 + 1칸 외곽선 +
// glint·blobShadow·cycle 입자)으로 물건을 짓는다. 김(steam)은 pickups/potion 의 연기 줄기 방식을 그대로 따른다
// (Sprite Fusion, MIT, Hugo Duprez). 효과 파일이 아니다(이름이 _ 로 시작).
import { cycle, clamp, TAU, WHITE, hex, mix, fract } from "../../core/index.js";
import { Layer, pillow, glint, blobShadow } from "../pickups/_lib.js";

export { glint, blobShadow, WHITE, mix, hex, TAU, clamp, cycle };
export const ITEM = { size: [64, 64], origin: [32, 60], bg: "dark", fps: 30 };
export const INK = hex("#120d14");
export const L = new Layer(64, 64);
export const R = (list) => list.map(hex);

// 거리 함수(음수 = 안)
export const sdCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;
export const sdEllipse = (x, y, cx, cy, rx, ry) => (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
export function sdBox(x, y, cx, cy, hw, hh, r = 0) {
  const qx = Math.abs(x - cx) - hw + r, qy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
export function sdSeg(x, y, ax, ay, bx, by, r) {
  const px = x - ax, py = y - ay, dx = bx - ax, dy = by - ay, h = clamp((px * dx + py * dy) / (dx * dx + dy * dy));
  return Math.hypot(px - dx * h, py - dy * h) - r;
}
export function sdPoly(x, y, v, r = 0) {
  let d = Infinity, s = 1;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const [ax, ay] = v[j], [bx, by] = v[i], ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
    const h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey));
    d = Math.min(d, Math.hypot(wx - ex * h, wy - ey * h));
    const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * d - r;
}
export const hash = (x, y) => fract(Math.sin(Math.floor(x) * 12.9898 + Math.floor(y) * 78.233) * 43758.5453);

/** 빛 b(-0.3..1) → 램프 칸(어두운 → 밝은). edge 칸 안쪽 1칸은 한 단계 어둡게. */
export function shade(C, b, e, edgeDark = true) {
  let k = Math.floor(((b + 0.25) / 1.2) * C.length);
  if (edgeDark && e < 1.2) k -= 1;
  return C[clamp(k, 0, C.length - 1)];
}

/** 물건 하나를 Layer 에 pillow 로 짓고 외곽선 → 프레임에. parts = [{ sdf, color(b,e,x,y), bevel, clip }] 순서대로 덮어 그림. */
export function build(p, parts, box = [-32, -60, 31, 3]) {
  L.begin(box[0], box[1]);
  for (const s of parts) pillow(L, box[0], box[1], box[2], box[3], s.sdf, s.color, { bevel: s.bevel ?? 4, clip: s.clip });
  L.outline(INK).draw(p);
}

const STEAM = hex("#e8e4f0"), STEAM2 = hex("#b9b3c8");
/** 김: 가는 줄기가 흔들리며 올라가다 흐려짐(potion 의 연기 줄기). xs = 나오는 곳 x 들, y0 = 시작 y. */
export function steam(p, t, dur, xs, y0, seed = 3, { n = 6, rise = 13, sway = 3, k0 = 1.3 } = {}) {
  cycle(t, dur, n, seed, (g) => g.range(1.3, 1.9), (age, life, r) => {
    const x0 = xs[Math.floor(r.range(0, xs.length))] + r.range(-1.5, 1.5), f = r.range(2.5, 4), ph0 = r.range(0, TAU), side = r.sign();
    const at = (a) => [x0 + Math.sin(a * f + ph0) * (0.6 + a * sway) * side, y0 - a * rise];
    for (let i = 0; i < 10; i++) {
      const a = age - i * 0.05;
      if (a < 0) break;
      const [x, y] = at(a);
      if (y < -56) continue;
      const k = (1 - a / life) * Math.min(1, a / 0.2) * (1 - i / 10) * k0;
      p.dot(x, y, i < 3 ? STEAM : STEAM2, k);
      if (i < 4) p.dot(x + 1, y, STEAM2, k * 0.7);
      if (i === 0) p.glow(x, y, 3, STEAM, 0.15 * k);
    }
  });
}
