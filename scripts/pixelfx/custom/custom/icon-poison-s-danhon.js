// 독 속성 아이콘 시안 — 「단혼」(사신 칠보 독침의 특수 블록) (일러스트). backdrop sky + shadow/necro-skulls(혼을 끊는 해골 불꽃), PAL.poison. 방식 = icon-draft/HOW.md
import { ICON } from "./_icon.js";
import * as T from "./_po.js";
import * as skulls from "../shadow/necro-skulls.js";
export const meta = { name: "Icon: danhon", desc: "Spectral skulls circle a cold green flame under a night sky.", tags: ["icon", "poison"], ...ICON, fps: 10, duration: 3, loop: true, options: { palette: T.GREEN, seed: 6 } };
export const create = T.placed([{ fx: skulls, x: 0, y: 44, palette: T.GREEN, bone: T.BONE }], { bg: (p) => T.sky(p, ["#173a14", 0.2]) });
