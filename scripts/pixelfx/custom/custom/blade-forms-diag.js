// 칼날 모양 변주 대각선 판 (블리치 할로우 어센션 커스텀, 무기 강화 팝업 '칼날' 확대 칸용):
// blade-forms 와 같은 칼(나카고 포함, 같은 옵션)을 45° 로 눕혀 찍음 — 나카고 왼쪽 아래 → 칼끝 오른쪽 위. 게임의 기본 칼날(katana-blade-diag 156×156)과 같은 틀·각도.
// 사용자 2026-12-17 "지금 게임에 칼날 강화 안에 나카고는 사선으로 배치돼있는거 알아 몰라. 그거 각도 맞춰서 그려."
// 모양마다 돌린 칼의 상자 가운데를 틀 가운데에 맞춤(7자·사모·초승달처럼 한쪽으로 치우친 모양도 칸 가운데).
// 게임 칼날 칸(C.768 katana-blade-diag 큰 판)과 같은 크기: zoom 1.68 배로 촘촘히 짚어 280×280 에 찍음(zoom 1 = 옛 156 판).
import { meta as base, formPath, formMap, formPixel, drawFormGlint } from "./blade-forms.js";

export const meta = {
  ...base,
  name: "칼날 모양 변주 (대각선)",
  desc: "Blade shape variants laid diagonally at 45 degrees with the tang for a square slot (custom): same blades and options as blade-forms.",
  tags: [...base.tags, "diagonal"],
  size: [280, 280],
  origin: [140, 140],
  options: { ...base.options, tilt: 45, zoom: 1.68 }, // tilt = 눕힌 각도(도) — angle 은 pixelfx 배치용 예약어
};

/** 돌린 칼(나카고·칼날 폭 포함)의 화면 상자 가운데가 (0, 0) 에 오게 하는 칼등 시작 자리 (sx, sy) — 칼 좌표(돌리기 전) */
function centerOf(form, tilt) {
  const { F, pts } = formPath(form), a = (tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const q of pts) {
    const w = q.s < 0 ? F.w(0) : F.w(q.s), b = q.s < 0 ? 0 : F.b ? F.b(q.s) : 0;
    for (const n of [-b, w]) {
      const u = q.x + q.nx * n, v = q.y + q.ny * n, X = u * c + v * s, Y = -u * s + v * c; // 칼 좌표 → 화면(-tilt 회전)
      x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
    }
  }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; // 이 화면 점을 0 으로 → 칼 좌표로 되돌려 칼등 시작을 그만큼 반대로
  return [-Math.round(cx * c - cy * s), -Math.round(cx * s + cy * c), Math.max(x1 - x0, y1 - y0)];
}
/** 칸 맞춤 배율 (C.922): 돌린 상자의 긴 변이 곧은 칼(katana)보다 길면(초승달·7자·사모·갈래) 그만큼 zoom 을 줄여 기본 칼날과 같은 칸 크기 안에 */
const fitZoom = (form, tilt, zoom) => zoom * Math.min(1, centerOf("katana", tilt)[2] / centerOf(form, tilt)[2]);

export function draw(p, t, o) {
  const [W, H] = meta.size, [ox, oy] = meta.origin, tilt = o.tilt;
  const [sx, sy] = centerOf(o.form, tilt), a = (tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), z = fitZoom(o.form, tilt, o.zoom ?? 1);
  const map = formMap(o.form, W, H, ox, oy, sx, sy, tilt, z), px = formPixel(t, o, o.form);
  p.shade(-ox, -oy, W - ox - 1, H - oy - 1, (x, y) => {
    const m = map.get(Math.floor(x + ox) + Math.floor(y + oy) * W);
    return m ? px(m, x, y) : 0;
  });
  // 칼 좌표 (u, v) → 화면: 칼등 시작 자리 더하고 -tilt 회전
  drawFormGlint(p, t, { ...o, zoom: z }, o.form, (u, v) => { const X = u + sx, Y = v + sy; return [(X * c + Y * s) * z, (-X * s + Y * c) * z]; });
}
