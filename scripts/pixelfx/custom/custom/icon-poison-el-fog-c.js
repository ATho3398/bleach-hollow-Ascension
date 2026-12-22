// 독 속성 아이콘 시안 — 독 ③ 독안개 C (이펙트). explosions/smoke-bomb 의 퍼져 나가 흩어지는 연기를 PAL.poison 으로. 사용자 2026-12-22 "안개처럼 흐리고 불규칙하게 … 픽셀 fx 최대한 활용"
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as bomb from "../explosions/smoke-bomb.js";
export const meta = { name: "Icon: poison fog C", desc: "Green poison smoke rolling out and thinning into ragged wisps.", tags: ["icon", "poison"], ...ICON, fps: 6, duration: 5, loop: true, options: { palette: T.GREEN, seed: 3 } };
export const create = T.placed([{ fx: bomb, x: 8, y: 42, palette: T.GREEN.slice(1), canister: ["#0d1a0c", "#173a14", "#265e18", "#3f8a1e", "#6cb82a"], sparks: ["#f6ffe0", "#e0ff8a", "#a8e04a", "#6cb82a"] }]);
