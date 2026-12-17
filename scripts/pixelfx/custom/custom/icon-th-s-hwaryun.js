// 뇌 속성 아이콘 시안 — 화륜 베기 (일러스트 · 사신(불+뇌)). 사용자 2026-12-17 "뇌에 어울리는 아이콘 5개랑 스킬이름에 맞는 이미지로 1개씩" · "70%는 이펙트만, 30%는 배경까지 있는 도트 일러스트" · "픽셀 fx 써서 다시그려". 공용 = _th.js
import { ICON } from "./_icon.js";
import * as T from "./_th.js";
import { draw as wheel, meta as wheelMeta } from "./icon-firewheel.js";
export const meta = { name: "Icon: thunder fire-wheel-cut", desc: "A fire wheel on a dark red night, split by a lightning cut.", tags: ["icon", "lightning", "thunder"], ...ICON, fps: 5, duration: 1, loop: true, options: { palette: T.GOLD, seed: 71 } };
export function draw(p, t, o) {
  const C = T.C8(o.palette), R = T.R(o, t), deg = T.deg;
  T.sky(p, ["#12060c", "#26101a", "#3c1a22", "#26101a", "#12060c"]);
  wheel(p, t, { ...wheelMeta.options });
  T.bolt(p, C, R, -22, 20, 22, -20, { jag: 0.22, forks: 0.25, s: 1.0, core: 0.8, light: 0.4 });
}
