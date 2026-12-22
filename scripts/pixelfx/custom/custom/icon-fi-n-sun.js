// 불 속성 아이콘 시안 2판 — 작열하는 해(이펙트). 사용자 2026-12-22 "기본 블록 공격모션은 필요 없고, 새로운 도트 그림들이 필요해".
// HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as sun from "../holy/sunburst.js";
export const meta = { name: "Icon: fire n-sun", desc: "A white-hot core in a fire corona, rays turning.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 4, loop: true, options: { seed: 3 } };
export const create = F.placed([
  { fx: sun, x: 0, y: 0, palette: F.PFIRE },
]);
