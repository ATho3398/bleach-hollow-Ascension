// 흙 속성 아이콘 시안 2판 — 암반 베기 (일러스트 · 사신). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: melee/heavy-cleave + backdrop. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as cleave from "../melee/heavy-cleave.js";
export const meta = { name: "Icon: earth shinigami-earth-amban", desc: "A heavy cleave cracking the bedrock.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 1.9, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: cleave, x: -44, y: 16, palette: E.EARTH_BLADE, stone: '#69492a' },
], { bg: (p) => { E.sky(p); E.ground(p, 16); } });
