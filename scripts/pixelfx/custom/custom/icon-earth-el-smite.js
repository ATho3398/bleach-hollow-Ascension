// 흙 속성 아이콘 시안 2판 추가 — 흙 ⑧ 돌 파편 (이펙트). 사용자 2026-12-22 "땅은 좋다. 이제 그 넓은 초원 그리고 거기 지진난거처럼 땅 갈라진거 그려진 장면도 그리고, 후보 5개만 더그려봐"
// = pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓은 것: holy/smite(흙빛). 색 = PAL.earth·stone. 공용 = _earth.js(_th.js placed)
import { ICON } from "./_icon.js";
import * as E from "./_earth.js";
import * as smite from "../holy/smite.js";
export const meta = { name: "Icon: earth el-smite", desc: "A hammer of force cracking the floor, stone chips flying.", tags: ["icon", "earth"], ...ICON, fps: 10, duration: 1.6, loop: true, options: { palette: E.EARTH, seed: 7 } };
export const create = E.placed([
  { fx: smite, x: 0, y: 16, palette: E.EARTH_BLADE, stone: '#69492a' },
]);
