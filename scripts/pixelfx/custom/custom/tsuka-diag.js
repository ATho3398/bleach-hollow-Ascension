// 쓰카(손잡이) 대각선 판 (블리치 할로우 어센션 커스텀, 무기 강화 팝업 '손잡이' 확대 칸용 — C.767):
// 무기 탭 메인 카타나(katana)의 손잡이와 같은 생김새(마름모 6개 · 검은 끈 · 흰 사메가와 · 은 후치 · 검은 가시라, 금 메누키 없음)를
// 45° 로 눕혀 찍음 — 가시라 왼쪽 아래 → 후치(코등이 쪽) 오른쪽 위, 칼날 대각선 판(katana-blade-diag)과 같은 방향·같은 zoom 촘촘함.
// 사용자 2026-12-09 "칼날 너무 작고 손잡이 반영 안됨 체크" — 옛 선 그림 대신 도트 그림.
// 연출(가벼운 반짝 한 번): 0.3~1.2초 빛 띠가 가시라 → 후치로 손잡이를 훑고, 1.1~2.0초 후치 끝에서 작은 별이 한 번 → 나머지 가만히(첫 장 = 연출 없음).
import { seg, ease, hex, sparkle } from "../../core/index.js";
import { tsukaFn, meta as base } from "./tsuka.js";

export const meta = {
  ...base,
  name: "쓰카(손잡이) 대각선",
  desc: "Katana tsuka laid diagonally at 45 degrees for a square slot (custom): the same handle as the assembled katana (six diamonds, no menuki), drawn larger, with one light sweep and a small sparkle.",
  tags: [...base.tags.filter((t) => t !== "loop"), "diagonal", "loop"],
  size: [280, 280],
  origin: [140, 140],
  duration: 3.6,
  options: { ...base.options, wraps: 6, menuki: false, len: 170, scale: 2.27, tilt: 45, zoom: 1.6 }, // 카타나 손잡이(길이 50 · 굵기 2/3)와 같은 비율
};

const SWEEP = [0.3, 1.2], SPARK = [1.1, 2.0];

export function draw(p, t, o) {
  const f = tsukaFn(t, { ...o, glint: false }), a = (o.tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), z = o.zoom ?? 1;
  const H = meta.size[0] / 2, L = o.len / 2;
  p.shade(-H, -H, H, H, (x, y) => f((x * c - y * s) / z, (x * s + y * c) / z));
  const toScreen = (u, v) => [(u * c + v * s) * z, (-u * s + v * c) * z];
  const tt = t % meta.duration;
  // 빛 띠: 손잡이 축에 수직인 짧은 번짐 선이 가시라 → 후치로
  const su = seg(tt, SWEEP[0], SWEEP[1]);
  if (su > 0 && su < 1) {
    const u = -L + 2 * L * ease.inOutSine(su), hw = 8 * o.scale, fin = Math.sin(Math.PI * su);
    const [ax, ay] = toScreen(u, -hw), [bx, by] = toScreen(u, hw);
    p.glowLine(ax, ay, bx, by, 4 * z, hex("#e8f0ff"), 0.45 * fin);
  }
  // 후치 끝 작은 별 한 번
  const sp = seg(tt, SPARK[0], SPARK[1]);
  if (sp > 0 && sp < 1) {
    const arm = sp < 0.2 ? 4 * ease.outBack(sp / 0.2, 2) : 4 * (1 - ease.inQuad((sp - 0.2) / 0.8));
    if (arm > 0.3) { const [x, y] = toScreen(L - 2 * o.scale, -6 * o.scale); sparkle(p, x, y, (1 + arm) * z, hex("#ffffff"), hex("#9fd2ff"), 0.5 * Math.min(1, arm / 4)); }
  }
}
