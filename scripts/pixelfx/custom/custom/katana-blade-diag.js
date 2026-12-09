// 칼몸 + 나카고 대각선 판 (블리치 할로우 어센션 커스텀, 무기 강화 팝업 '칼날' 확대 칸용):
// katana-blade 와 같은 칼(같은 옵션)을 45° 로 눕혀 찍음 — 나카고 왼쪽 아래 → 칼끝 오른쪽 위, 칼날은 왼쪽 위(빛 쪽).
// 사용자 2026-12-09 "코등이마냥 칼날 강화에 넣으면 되고, 얘도 각도 틀어서 넣어도 돼" — 192×24 가로 판은 정사각 칸에서 너무 작아서.
import { bladeFn, drawGlint, meta as base } from "./katana-blade.js";

export const meta = {
  ...base,
  name: "칼몸 + 나카고 (대각선)",
  desc: "Katana blade with its tang, laid diagonally at 45 degrees for a square slot (custom): same blade and options as katana-blade.",
  tags: [...base.tags, "diagonal"],
  size: [156, 156], // 칼 144 + 칼끝 별 여백
  origin: [78, 78],
  options: { ...base.options, tilt: 45 }, // tilt = 눕힌 각도(도) — angle 은 pixelfx 배치용 예약어
};

export function draw(p, t, o) {
  const f = bladeFn(t, o), a = (o.tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  // 화면 = 칼 좌표를 -tilt 만큼 돌린 것 → 칼 좌표 = 화면을 +tilt 만큼 돌림 (칼 가운데 높이 -2 를 화면 가운데로)
  p.shade(-78, -78, 78, 78, (x, y) => f(x * c - y * s, x * s + y * c - 2));
  // 칼 좌표 (u, v) → 화면: 위 회전의 역(= -tilt 회전), 가운데 높이 -2 되돌림
  drawGlint(p, t, o, (u, v) => [u * c + (v + 2) * s, -u * s + (v + 2) * c]);
}
