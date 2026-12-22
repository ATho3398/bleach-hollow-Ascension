// 독 속성 아이콘 시안 — 독 ③ 독연기 (이펙트). spawn/poof 를 그대로 불러 PAL.poison 으로(1·2판 nature/poison-cloud 는 48칸에서 풀처럼 보여 교체). 방식 = icon-draft/HOW.md
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as poof from "../spawn/poof.js";
export const meta = { name: "Icon: poison puff", desc: "A round puff of green poison smoke bursting out.", tags: ["icon", "poison"], ...ICON, fps: 10, duration: 1.6, loop: true, options: { palette: T.GREEN, seed: 21 } };
export const create = T.placed([{ fx: poof, x: 0, y: 26, palette: ["#173a14", "#3f8a1e", "#6cb82a", "#a8e04a", "#e0ff8a", "#f6ffe0"], stars: ["#a8e04a", "#e0ff8a", "#ffffff"] }]);
