// 흙 속성 아이콘 시안 2판 추가 — 흙 ⑩ 뿌리 묶기 (이펙트). 사용자 2026-12-22 "땅은 좋다. 이제 그 넓은 초원 그리고 거기 지진난거처럼 땅 갈라진거 그려진 장면도 그리고, 후보 5개만 더그려봐"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: nature/root-snare(흙빛). 색 = PAL.earth. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as roots from "../nature/root-snare.js";
export const meta = { name: "Icon: earth el-roots", desc: "Roots heaving out of the soil and coiling shut.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 2.0, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: roots, x: 0, y: 12, palette: E.EARTH, glow: E.EARTH_GLOW },
]);
