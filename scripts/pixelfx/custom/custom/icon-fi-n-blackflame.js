// 불 속성 아이콘 시안 2판 — 검은 심 불꽃(이펙트). 사용자 2026-12-22 "기본 블록 공격모션은 필요 없고, 새로운 도트 그림들이 필요해".
// HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as sf from "../shadow/shadow-flames.js";
export const meta = { name: "Icon: fire n-blackflame", desc: "Inside-out fire: a black heart wrapped in red flame.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 2.4, loop: true, options: { seed: 12 } };
export const create = F.placed([
  { fx: sf, x: 0, y: 22, palette: ["#0a0406", "#1f0b10", "#4a1118", "#8c1d1c", "#cc3a1a", "#f2701f", "#ffae35", "#fff8d6"] },
]);
