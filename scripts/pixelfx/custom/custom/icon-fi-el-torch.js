// 불 속성 아이콘 시안 — 불 ① 횃불 불꽃(이펙트). HOW.md 방식: pixelfx 이펙트를 그대로 불러 48칸에 놓음(공용 _fi.js → _th.js placed).
import { ICON } from "./_icon.js";
import * as F from "./_fi.js";
import * as torch from "../fire/torch.js";
export const meta = { name: "Icon: fire el-torch", desc: "A torch flame licking upward, bracket out of frame.", tags: ["icon", "fire"], ...ICON, fps: 10, duration: 2, loop: true, options: { seed: 4 } };
export const create = F.placed([
  { fx: torch, x: 0, y: 34 },
]);
