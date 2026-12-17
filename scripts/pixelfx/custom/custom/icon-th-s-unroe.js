// 뇌 속성 아이콘 시안 2판 — 운뢰 일섬 (일러스트 · 사신). 사용자 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: lightning/storm-cloud + melee/sword-slash. 색 = PAL.volt(금빛). 공용 = _th.js placed()
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as cloud from "../lightning/storm-cloud.js";
import * as slash from "../melee/sword-slash.js";
export const meta = { name: "Icon: thunder cloud-cut", desc: "A storm cloud bolt cut by a steel-white slash.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: T.GOLD, seed: 8 } };
export const create = T.placed([
  { fx: cloud, x: 4, y: 96, palette: T.GOLD, sparks: T.GOLD_SPARKS },
  { fx: slash, t: 1.62, x: -16, y: 20, radius: 24, palette: ["#1a2440", "#2c4a7a", "#6a8cc8", "#bfe0ff", "#ffffff"] },
], { bg: (p) => T.sky(p) });
