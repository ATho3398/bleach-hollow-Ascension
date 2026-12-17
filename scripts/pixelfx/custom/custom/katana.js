// 카타나 한 자루 옆면 (블리치 할로우 어센션 커스텀): 손잡이(tsuka) + 셋파(切羽, 얇은 받침쇠) + 코등이 옆면 + 셋파 + 하바키(鎺, 칼날 밑동 금 고리) + 칼날(katana-blade).
// 사용자 2026-12-09 "이 칼날과 손잡이 퀄리티 유지하면서 카타나로 그려줄 수 있어? 코등이는 옆면이 보여야하니까 새로 그려야하고"
//  · 손잡이·칼날은 각 이펙트의 픽셀 함수를 그대로 씀(손잡이는 2/3 크기 · 마름모 6개, 나카고는 손잡이 안에 숨음)
//  · 코등이 옆면 = 기본 코등이(금, v0.2 금)를 옆에서 본 두께 3px 판(실물처럼 얇게) — 위 끝 흰 반짝, 아래로 갈수록 어둡게, 손잡이 쪽 면 밝고 칼 쪽 면 어둡게
//  · 반짝 연출 = 칼날과 같음(빛줄기가 칼날 선을 따라 칼끝까지 → 칼끝 별 반짝), 손잡이·코등이는 광택 없음
// 빛 = 위왼쪽, 딱 끊긴 단(디더 없음).
import { fit, seg, ease } from "../../core/index.js";
import { bladeFn, drawGlint, BLADE, meta as bladeMeta } from "./katana-blade.js";
import { tsukaFn, meta as tsukaMeta } from "./tsuka.js";

export const meta = {
  name: "카타나 옆면",
  desc: "A whole katana, side view (custom): wrapped tsuka, gold tsuba seen edge-on with seppa washers, gold habaki, and the katana-blade with its edge glint and tip sparkle.",
  tags: ["custom", "item", "weapon", "katana", "sword", "loop"],
  size: [212, 32],
  origin: [106, 16],
  duration: bladeMeta.duration,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    ...bladeMeta.options,
    ito: tsukaMeta.options.ito, same: tsukaMeta.options.same, silver: tsukaMeta.options.silver,
    gold: ["#1e0f04", "#4a2508", "#8a4e10", "#c98a1e", "#f0c03a", "#ffe88a", "#fffdf0"], // 코등이·셋파·하바키 금(코등이 v0.2 금)
    wraps: 6,
    sweep: true, // 칼날 빛줄기 전에 금 빛(코등이·셋파·하바키)이 왼쪽 아래 → 오른쪽 위로 훑고 감 (사용자 12-09 "이거로 최종 픽스")
  },
};

// 화면 배치(가운데 = 0): 손잡이 -100~-50 · 셋파 -49 · 코등이 -48~-46 · 셋파 -45 · 칼 마치(칼몸 시작) = -44 → 칼끝 100
// 손잡이 = 따로 쓰는 손잡이 그림의 2/3 크기(길이 50 · 굵기 2/3 · 마름모 6개) — 사용자 2026-12-09 "사이즈 잘못잡음. 손잡이 1/3정도는 작아져야함"
const TS_LEN = 50, TS_SC = 2 / 3, TS_CX = -75, SEP1 = -49, TB0 = -48, TB1 = -46, SEP2 = -45;
const BX = -44 - BLADE.XM; // 화면 x = 칼 x + BX
const BY = -2.4; // 칼 y = 화면 y + BY (마치에서 칼 가운데를 손잡이 가운데 높이에)
const TB_H = 12; // 코등이 반 높이(손잡이 굵기의 2.5배쯤)
const HABAKI = 7; // 하바키 길이(칼 x)

// 코등이 훑기(최종, 사용자 12-09 "반짝 하기 전에, 코등이 전체를 왼쪽 아래에서 오른쪽 위로 빛이 훑고가는 연출도 함 해봐바"):
// 0.15~0.75초 금 부분 위로 빛 띠가 왼쪽 아래 → 오른쪽 위로 지나가고, 칼날 빛줄기·칼끝 별은 SWEEP_D 초 늦게 이어짐
const SWEEP = [0.15, 0.75], SWEEP_D = 0.4, SW_CX = -43;

/** 코등이 훑기 박자: { tb = 칼날 연출 시간, gold(k, x, y) = 금 색(훑는 빛 띠 얹음) } — 조립 카타나 모양 변주(katana-forms)도 같이 쓴다 */
export function goldSweep(t, o) {
  const G = fit(o.gold, 7), dur = bladeMeta.duration;
  const tb = o.sweep ? (((t - SWEEP_D) % dur) + dur) % dur : t; // 칼날 연출 시간
  const su = o.sweep ? seg(t % dur, SWEEP[0], SWEEP[1]) : 0;
  const band = su > 0 && su < 1 ? -17 + 34 * ease.inOutSine(su) : null; // 띠 위치(대각선 거리)
  const gold = (k, x, y) => {
    if (band !== null) {
      const d = Math.abs((x - SW_CX - y) / Math.SQRT2 - band);
      if (d < 1.3) k = Math.max(k, 6); else if (d < 2.8) k += 1.6;
    }
    return G[Math.max(0, Math.min(6, Math.round(k)))];
  };
  return { tb, gold };
}

/** 손잡이 + 셋파 2장 + 코등이 옆면 (화면 x < -44). 그 밖이면 undefined */
export function hiltFn(t, o, gold) {
  const tsuka = tsukaFn(t, { ...o, len: TS_LEN, scale: TS_SC, glint: false, menuki: false });
  return (x, y) => {
    if (x >= SEP2 + 1) return undefined;
    // 손잡이
    if (x < SEP1) return tsuka(x - TS_CX, y);
    // 셋파 2장: 1px 금 판, 후치보다 살짝 높게
    if (x < SEP1 + 1 || x >= SEP2) {
      if (Math.abs(y) > 6.5) return 0;
      const k = y < -5.5 ? 6 : y > 5.5 ? 1 : 3.6 - 2.2 * (y / 6.5);
      return gold(k, x, y);
    }
    // 코등이 옆면: 두께 3px 판, 위아래 끝은 모서리 1px 깎음
    if (x >= TB0 && x <= TB1 + 0.99) {
      const col = Math.floor(x) - TB0; // 0 = 손잡이 쪽 면 · 1 = 테두리 · 2 = 칼 쪽 면
      const lim = col === 1 ? TB_H : TB_H - 1;
      if (Math.abs(y) > lim) return 0;
      const v = y / TB_H; // -1 위 … +1 아래
      let k = 4 - 2.4 * v; // 위 밝고 아래 어둡게
      if (col === 0) k += 0.8; else if (col === 2) k -= 1.2; // 손잡이 쪽(빛) · 칼 쪽(그늘)
      if (y < -lim + 1.2) k = col === 2 ? 4.6 : 6; // 위 끝 흰 반짝
      else if (y > lim - 1.2) k = 0.6; // 아래 끝
      return gold(k, x, y);
    }
    return 0;
  };
}
/** 칼 마치(칼몸 시작)의 화면 자리: x = -44, y = 칼등 선 높이 */
export const MACHI = { x: SEP2 + 1, y: BLADE.spineY(BLADE.XM, bladeMeta.options.sori) - BY };

export function draw(p, t, o) {
  const { tb, gold } = goldSweep(t, o);
  const blade = bladeFn(tb, o), hilt = hiltFn(t, o, gold);
  const { XM, spineY, width } = BLADE;
  p.shade(-106, -16, 106, 16, (x, y) => {
    const hc = hilt(x, y);
    if (hc !== undefined) return hc;
    // 칼 (나카고는 손잡이 안이라 안 그림)
    const bx = x - BX, by = y + BY;
    if (bx < XM) return 0;
    if (bx < XM + HABAKI) {
      // 하바키: 칼날·칼등을 1px 씩 감싼 금 고리 — 위 끝 흰빛, 아래로 어둡게, 칼 쪽 끝 1px 그늘(매끈하게, 잔 줄 없음)
      const sy = spineY(bx, o.sori), top = sy - width(bx) - 1, bot = sy + 1;
      if (by < top || by > bot) return 0;
      const u = (by - top) / (bot - top);
      let k = by < top + 1 ? 6 : by > bot - 1 ? 1 : 5 - 3 * u;
      if (bx >= XM + HABAKI - 1 && k < 6) k -= 1;
      return gold(k, x, y);
    }
    return blade(bx, by);
  });
  drawGlint(p, tb, o, (bx, by) => [bx + BX, by - BY]);
}
