// 히든 진화체 아이콘 시안 — 4속성 호로: 불·물·흙·뇌 네 구슬. 방식 = docs/design/icon-draft/HOW.md (pixelfx 이펙트를 불러 48칸에 놓기, _th.js placed)
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import * as H from "./_hd2.js";
import * as orb from "../water/water-orb.js";
export const meta = { name: "Icon: hd2 complete-h-4el", desc: "4속성 호로 — 불·물·흙·뇌 water/water-orb 네 개", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 3.0, loop: true, options: { seed: 2 } };
const K = 44;
export const create = T.placed([
  { fx: orb, x: 0, y: -12 + K, radius: 8, palette: H.FIRE8 },
  { fx: orb, x: 12, y: 0 + K, radius: 8, palette: H.WATER8 },
  { fx: orb, x: 0, y: 12 + K, radius: 8, palette: H.EARTH8 },
  { fx: orb, x: -12, y: 0 + K, radius: 8, palette: H.VOLT8 },
]);
