// 히든 진화체 아이콘 시안 — 각성형 호로 블록 '새벽 물기' (이펙트). HOW.md 방식(pixelfx 기존 이펙트를 놓기만), 공용 = _hd.js
import { ICON } from "./_icon.js";
import * as T from "./_hd.js";
import * as sun from "../holy/sunburst.js";
import * as bite from "./bite.js";
export const meta = { name: "Icon: dawn bite", desc: "Jaws snap shut in front of a rising dawn sun.", tags: ["icon", "hidden"], ...ICON, fps: 10, duration: 1.2, loop: true, options: { palette: T.DAWN, seed: 3 } };
export const create = T.placed([
  { fx: sun, x: 0, y: 36, palette: T.DAWN, rays: 8 },
  { fx: bite, x: 0, y: 6, palette: T.BONE },
]);
