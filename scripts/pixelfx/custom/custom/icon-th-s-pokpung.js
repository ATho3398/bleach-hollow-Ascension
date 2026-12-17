// 뇌 속성 아이콘 시안 2판 — 폭풍 자기장 (일러스트 · 호로). 사용자 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: ice/blizzard-vortex. 색 = PAL.volt(금빛). 공용 = _th.js placed()
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as vortex from "../ice/blizzard-vortex.js";
export const meta = { name: "Icon: thunder storm-field", desc: "A swirling vortex of gold sparks over a stormy sky.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: T.GOLD, seed: 4 } };
export const create = T.placed([
  { fx: vortex, x: 0, y: 30, palette: T.GOLD },
], { bg: (p) => T.sky(p, ["#3a1a5c", 0.35]) });
