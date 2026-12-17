// 뇌 속성 아이콘 시안 2판 — 질주 송곳니 (이펙트 · 호로). 사용자 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: custom/bite + projectiles/laser-bolt. 색 = PAL.volt(금빛). 공용 = _th.js placed()
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as bite from "./bite.js";
import * as bolt from "../projectiles/laser-bolt.js";
export const meta = { name: "Icon: thunder dash-fang", desc: "Fangs snapping shut on a dash streak.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 30, duration: 0.6, loop: true, options: { palette: T.GOLD, seed: 3 } };
export const create = T.placed([
  { fx: bolt, x: -2, y: 1, palette: T.GOLD },
  { fx: bite, x: 3, y: 0, palette: T.GOLD },
]);
