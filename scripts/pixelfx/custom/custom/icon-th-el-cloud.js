// 뇌 속성 아이콘 시안 2판 — 뇌 ③ 먹구름 (일러스트). 사용자 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: lightning/storm-cloud + backdrop sky. 색 = PAL.volt(금빛). 공용 = _th.js placed()
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as cloud from "../lightning/storm-cloud.js";
export const meta = { name: "Icon: thunder cloud", desc: "The storm cloud boiling overhead, lit from inside, a bolt cracking down.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: T.GOLD, seed: 8 } };
export const create = T.placed([
  { fx: cloud, x: 4, y: 96, palette: T.GOLD, sparks: T.GOLD_SPARKS },
], { bg: (p) => T.sky(p) });
