// 칼몸 + 나카고 대각선 판 (블리치 할로우 어센션 커스텀, 무기 강화 팝업 '칼날' 확대 칸용):
// katana-blade 와 같은 칼(같은 옵션)을 45° 로 눕혀 찍음 — 나카고 왼쪽 아래 → 칼끝 오른쪽 위, 칼날은 왼쪽 위(빛 쪽).
// 사용자 2026-12-09 "코등이마냥 칼날 강화에 넣으면 되고, 얘도 각도 틀어서 넣어도 돼" — 192×24 가로 판은 정사각 칸에서 너무 작아서.
// C.767 (사용자 2026-12-09 "칼날 너무 작고"): 팝업 확대 칸(약 262px)을 대각선 기준 85~90% 채우게 zoom 배로 크게 찍은 판 240×240 —
// 칼 모양 함수를 zoom 배 촘촘히 짚어 그대로 큰 원본(게임은 1배 = 정수 배율로 띄움). zoom 1 = 옛 156 판과 같은 칼.
import { bladeFn, drawGlint, meta as base } from "./katana-blade.js";

export const meta = {
  ...base,
  name: "칼몸 + 나카고 (대각선)",
  desc: "Katana blade with its tang, laid diagonally at 45 degrees for a square slot (custom): same blade and options as katana-blade, drawn zoom times larger.",
  tags: [...base.tags, "diagonal"],
  size: [280, 280], // 칼 약 (144 × zoom) + 칼끝 별 여백
  origin: [140, 140],
  options: { ...base.options, tilt: 45, zoom: 1.68 }, // tilt = 눕힌 각도(도) — angle 은 pixelfx 배치용 예약어 · zoom = 확대 배율
};

export function draw(p, t, o) {
  const f = bladeFn(t, o), a = (o.tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), z = o.zoom ?? 1;
  const H = meta.size[0] / 2;
  // 화면 = 칼 좌표를 -tilt 만큼 돌리고 zoom 배 → 칼 좌표 = 화면 / zoom 을 +tilt 만큼 돌림 (칼 가운데 높이 -2 를 화면 가운데로)
  p.shade(-H, -H, H, H, (x, y) => f((x * c - y * s) / z, (x * s + y * c) / z - 2));
  // 칼 좌표 (u, v) → 화면: 위의 역
  drawGlint(p, t, o, (u, v) => [(u * c + (v + 2) * s) * z, (-u * s + (v + 2) * c) * z]);
}
