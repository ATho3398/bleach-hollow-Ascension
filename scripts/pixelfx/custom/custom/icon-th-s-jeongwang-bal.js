// 뇌 속성 아이콘 시안 2판 — 전광 발톱 (이펙트 · 호로). 사용자 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: melee/double-slash + lightning/zap-hit. 색 = PAL.volt(금빛). 공용 = _th.js placed()
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as dbl from "../melee/double-slash.js";
import * as zap from "../lightning/zap-hit.js";
export const meta = { name: "Icon: thunder flash-claw", desc: "Two claw swipes crossing in an X.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { palette: T.GOLD, seed: 6 } };
export const create = T.placed([
  { fx: zap, x: 6, y: 0, palette: T.GOLD },
  { fx: dbl, x: -34, y: 26, palette: T.GOLD, sparks: T.GOLD_SPARKS },
]);
