// 뇌 속성 아이콘 시안 2판 — 전광 일섬 (일러스트 · 사신). 사용자 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: weather/clouds(달밤) + melee/sword-slash. 색 = PAL.volt(금빛). 공용 = _th.js placed()
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as clouds from "../weather/clouds.js";
import * as bolt from "../projectiles/laser-bolt.js";
export const meta = { name: "Icon: thunder flash-cut", desc: "Night clouds past the moon, one gold sword flash.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 10, duration: 0.5, loop: true, options: { palette: T.GOLD, seed: 5 } };
export const create = T.placed([
  { fx: clouds, x: -80, y: 116 },
  { fx: bolt, x: 28, y: 4, angle: -0.18, length: 56, palette: T.GOLD },
], { bg: (p) => T.sky(p) });
