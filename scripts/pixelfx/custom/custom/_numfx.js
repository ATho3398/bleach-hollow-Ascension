// 데미지·크리티컬 숫자 초안 공용 (블리치 할로우 어센션 커스텀, 효과 아님 — 파일 이름이 _ 로 시작).
// 숫자 글꼴·마감(그라데이션·윗모서리 빛·외곽선·그림자) = pixelfx ui/_lib.js spell·drawWord (MIT, THIRD_PARTY_NOTICES.md).
import { hex, seg, ease } from "../../core/index.js";
import { spell, drawWord } from "../ui/_lib.js";

/** 색 묶음(hex 문자열) → drawWord 스타일 */
export function numStyle(s) {
  return {
    fill: s.fill.map(hex),
    edge: hex(s.edge),
    under: hex(s.under),
    outline: hex(s.outline),
    ow: s.ow ?? 1,
    shadow: s.shadow ? hex(s.shadow) : 0,
    glint: s.glint ? hex(s.glint) : undefined,
  };
}

/**
 * 숫자 한 줄: 가운데 cx, 아래 끝 by, 글꼴 픽셀 하나 = sx×sy px. a = 보이는 정도, flash = 흰 번쩍(0..1), slant = 기울기.
 * clip(x, y) 가 있으면 그 픽셀만 (자르기·반쪽 밀기용 — drawWord 를 감싼 대리 화가로 거름). 돌려주는 값 = 숫자 상자 {x0, y0, w, h}
 */
export function drawNum(p, text, cx, by, sx, sy, st, { a = 1, flash = 0, slant = 0, shine = null, clip = null } = {}) {
  const w = spell(String(text));
  const W = w.w * sx, H = w.h * sy, x0 = cx - W / 2, y0 = by - H;
  const items = w.letters.filter((L) => L.g).map((L) => ({ g: L.g, x: x0 + L.x * sx, y: y0, sx, sy, a, flash, slant }));
  const q = clip ? { dot: (x, y, c, al) => clip(x, y) && p.dot(x, y, c, al) } : p;
  drawWord(q, items, { ...st, shine, shineY: y0 });
  return { x0, y0, w: W, h: H };
}

/** 통통 튀어나오는 크기: 처음 big 배 → 스프링으로 1 */
export const popScale = (t, big = 1.6, k = 22, w = 30) => 1 + (big - 1) * Math.exp(-t * k) * Math.cos(t * w);

/** 끝에 떠오르며 사라짐: [위로 뜬 px, 남은 정도] */
export function liftOut(t, t0, t1, rise = 8) {
  const u = seg(t, t0, t1);
  return [rise * ease.inQuad(u), 1 - u];
}

/** 숫자 각 세로줄의 맨 윗 픽셀: [[x, y], …] (영압이 글씨 윗부분에서 타오르게) */
export function topEdges(text, cx, by, sx, sy) {
  const w = spell(String(text)), x0 = cx - (w.w * sx) / 2, y0 = by - w.h * sy, out = [];
  for (const L of w.letters) {
    if (!L.g) continue;
    for (let gx = 0; gx < L.g.w; gx++) {
      let gy = 0;
      while (gy < L.g.rows.length && !L.g.rows[gy][gx]) gy++;
      if (gy >= L.g.rows.length) continue;
      for (let k = 0; k < sx; k++) out.push([Math.floor(x0 + (L.x + gx) * sx + k), y0 + gy * sy]);
    }
  }
  return out;
}

/** 점 (x, y) 가 (px, py) 를 지나 방향 (dx, dy) 인 선의 어느 쪽인가: +1 / -1 */
export const sideOf = (x, y, px, py, dx, dy) => ((x - px) * dy - (y - py) * dx >= 0 ? 1 : -1);
