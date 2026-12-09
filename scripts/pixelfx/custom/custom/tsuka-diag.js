// 쓰카(손잡이) 대각선 판 (블리치 할로우 어센션 커스텀, 무기 강화 팝업 '손잡이' 확대 칸용 — C.767):
// 무기 탭 메인 카타나(katana)의 손잡이와 같은 생김새(마름모 6개 · 검은 끈 · 흰 사메가와 · 은 후치 · 검은 가시라, 금 메누키 없음)를
// 45° 로 눕혀 찍음 — 가시라 왼쪽 아래 → 후치(코등이 쪽) 오른쪽 위, 칼날 대각선 판(katana-blade-diag)과 같은 방향·같은 zoom 촘촘함.
// 사용자 2026-12-09 "칼날 너무 작고 손잡이 반영 안됨 체크" — 옛 선 그림 대신 도트 그림.
// 연출 없음(정지 그림) — C.771 사용자 2026-12-09 "손잡이엔 반짝 넣으라 한적도 없는데 반짝이고" → C.768 의 빛 띠·후치 별 삭제.
import { tsukaFn, meta as base } from "./tsuka.js";

export const meta = {
  ...base,
  name: "쓰카(손잡이) 대각선",
  desc: "Katana tsuka laid diagonally at 45 degrees for a square slot (custom): the same handle as the assembled katana (six diamonds, no menuki), drawn larger, still (no glint).",
  tags: [...base.tags.filter((t) => t !== "loop"), "diagonal"],
  size: [280, 280],
  origin: [140, 140],
  duration: 0.1,
  loop: false,
  options: { ...base.options, wraps: 6, menuki: false, len: 170, scale: 2.27, tilt: 45, zoom: 1.6 }, // 카타나 손잡이(길이 50 · 굵기 2/3)와 같은 비율
};

export function draw(p, t, o) {
  const f = tsukaFn(0, { ...o, glint: false }), a = (o.tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), z = o.zoom ?? 1;
  const H = meta.size[0] / 2;
  p.shade(-H, -H, H, H, (x, y) => f((x * c - y * s) / z, (x * s + y * c) / z));
}
