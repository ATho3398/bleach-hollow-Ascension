// 블록 아이콘 후보 — 불꽃 그림 ① 불 회오리 (사용자 2026-12-11 "불꽃 이펙트 관련해서 그냥 느낌 있게 아이콘에 들어갈 그림으로 5개 짜봐. 각각 다르게"). = fire/fire-tornado 을 48칸에 맞게 줄여 놓은 것. 정지 그림 한 프레임.
import { chain } from "../../core/index.js";
import * as src from "../fire/fire-tornado.js";
import { ICON } from "./_icon.js";
export const meta = { name: "Icon: fire tornado", desc: "fire/fire-tornado sized for a 48px square.", tags: ["icon", "fire"], ...ICON, fps: 5, duration: 2, loop: true, options: { seed: 4 } };
export const create = (o) => chain([{ fx: src, x: 0, y: 22, height: 40 }])(o);
