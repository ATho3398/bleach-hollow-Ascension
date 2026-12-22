// 독 속성 아이콘 시안 — 독 ③ 독안개 B (일러스트). backdrop sky(녹빛) + weather/fog + nature/poison-cloud(바닥에 깔린 독기). 사용자 2026-12-22 "안개처럼 흐리고 불규칙하게 … 픽셀 fx 최대한 활용"
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as fog from "../weather/fog.js";
import * as cloud from "../nature/poison-cloud.js";
export const meta = { name: "Icon: poison fog B", desc: "A sickly night thick with drifting green fog, poison gas creeping low.", tags: ["icon", "poison"], ...ICON, fps: 2, duration: 12, loop: true, options: { palette: T.GREEN, seed: 7 } };
export const create = T.placed([
  { fx: fog, x: 30, y: 40, palette: T.GREEN },
  { fx: cloud, x: 0, y: 30, spread: 0.3, palette: T.GREEN },
], { bg: (p) => T.sky(p, ["#173a14", 0.35]) });
