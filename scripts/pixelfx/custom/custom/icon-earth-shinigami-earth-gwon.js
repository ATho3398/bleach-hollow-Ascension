// 흙 속성 아이콘 시안 2판 — 흙 권 (이펙트 · 사신). 방식 = docs/design/icon-draft/HOW.md: pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: impacts/blunt-hit + custom/punch. 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as hit from "../impacts/blunt-hit.js";
import * as punch from "./punch.js";
export const meta = { name: "Icon: earth shinigami-earth-gwon", desc: "Stone fist.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 0.9, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: hit, t: 0.1, x: 2, y: 10, palette: E.EARTH_BLADE, warm: '#dcb47c', dust: '#8e6638', clod: '#47321e', height: 30 },
  { fx: punch, x: 0, y: 0, palette: E.EARTH },
]);
