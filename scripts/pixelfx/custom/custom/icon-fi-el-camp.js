// 불 속성 아이콘 시안 — 불 ⑤ 모닥불(일러스트). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as camp from "../fire/campfire.js";
export const meta = { name: "Icon: fire el-camp", desc: "A campfire on a night floor under the stars.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 3, loop: true, options: { seed: 3 } };
export const create = F.placed([
  { fx: camp, x: 0, y: 17, height: 15 },
], { bg: (p) => { F.sky(p); F.ground(p, 15); } });
