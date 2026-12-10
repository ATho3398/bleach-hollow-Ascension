// 블록 아이콘 후보 — 불꽃 그림 ⑤ 혼불 (사용자 2026-12-11 "불꽃 이펙트 관련해서 그냥 느낌 있게 아이콘에 들어갈 그림으로 5개 짜봐. 각각 다르게"). = fire/spirit-flame 을 48칸에 맞게 줄여 놓은 것. 정지 그림 한 프레임.
import { chain } from "../../core/index.js";
import * as src from "../fire/spirit-flame.js";
import { ICON } from "./_icon.js";
export const meta = { name: "Icon: fire spirit", desc: "fire/spirit-flame sized for a 48px square.", tags: ["icon", "fire"], ...ICON, fps: 5, duration: 3, loop: true, options: { seed: 4 } };
export const create = (o) => chain([{ fx: src, x: 0, y: 22, palette: ['#1a0604', '#4a1712', '#8a1f17', '#c9281f', '#f2561d', '#ff8a2a', '#ffc23d', '#ffe26b', '#ffffff'] }])(o);
