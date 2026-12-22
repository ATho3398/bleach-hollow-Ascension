// 불 속성 아이콘 시안 2판 — 갈라진 땅(일러스트). 사용자 2026-12-22 "기본 블록 공격모션은 필요 없고, 새로운 도트 그림들이 필요해".
// HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as qk from "../nature/quake.js";
export const meta = { name: "Icon: fire n-quake", desc: "The ground tears open, glowing molten deep inside.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 3, loop: true, options: { seed: 12 } };
export const create = F.placed([
  { fx: qk, x: 0, y: 12, reach: 40 },
], { bg: (p) => { F.sky(p, ["#5a1420", 0.3]); F.ground(p, 12); } });
