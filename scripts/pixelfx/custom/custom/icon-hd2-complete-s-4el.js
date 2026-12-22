// 히든 진화체 아이콘 시안 — 4속성 사신: 불·물·흙·뇌 네 번 베기. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as bolt from "../projectiles/laser-bolt.js";
export const meta = { name: "Icon: hd2 complete-s-4el", desc: "4속성 사신 — projectiles/laser-bolt 네 줄기 칼빛이 한 점에서 엇갈림(불·물·흙·뇌)", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 1.2, loop: true, options: { seed: 2 } };
export const create = T.placed([
  { fx: bolt, x: 18, y: 9, angle: 0.45, length: 40, palette: H.FIRE8 },
  { fx: bolt, x: 18, y: -9, angle: -0.45, length: 40, palette: H.WATER8 },
  { fx: bolt, x: 6, y: 19, angle: 1.25, length: 40, palette: H.EARTH8 },
  { fx: bolt, x: 6, y: -19, angle: -1.25, length: 40, palette: H.VOLT8 },
]);
