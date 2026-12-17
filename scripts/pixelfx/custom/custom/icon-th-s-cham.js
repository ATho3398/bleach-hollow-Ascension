// 뇌 속성 아이콘 시안 2판 — 뇌 참 (이펙트 · 사신). 사용자 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: melee/sword-slash. 색 = PAL.volt(금빛). 공용 = _th.js placed()
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: thunder cut", desc: "Sword slash in gold.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 10, duration: 0.75, loop: true, options: { palette: T.GOLD, seed: 2 } };
export const create = T.placed([
  { fx: slash, x: -14, y: 22, radius: 24, palette: T.GOLD, sparks: T.GOLD_SPARKS },
]);
