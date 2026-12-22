// 히든 진화체 아이콘 시안 — 폭주형 호로 해방 '프레네시'(광란) (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as crit from "../impacts/crit-hit.js";
import * as dbl from "../melee/double-slash.js";
export const meta = { name: "Icon: frenesi", desc: "A blood-red crit burst torn through by an X of slashes.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 1, loop: true, options: { palette: T.RAGE, seed: 9 } };
export const create = T.placed([
  { fx: crit, x: 0, y: 16, palette: T.RAGE },
  { fx: dbl, x: -34, y: 26, palette: T.RAGE, sparks: T.RAGE_SPARKS },
]);
