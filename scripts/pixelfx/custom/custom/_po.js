// 독 속성 아이콘 시안 공용 (블리치 할로우 어센션 커스텀). 방식 = docs/design/icon-draft/HOW.md (뇌 아이콘과 같다).
// pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓는다(_th.js placed · sky · ground). 색 = PAL.poison(독 녹색) + 흰 심.
import { PAL, fit } from "../../core/index.js";
export { placed, sky, ground } from "./_th.js";
/** 독 램프 8칸(PAL.poison 7 + 흰색) */
export const GREEN = [...PAL.poison, "#f6ffe0"];
export const G7 = fit(PAL.poison, 7);
/** 거품·김·광택 같은 보조 램프도 독 녹색으로 */
export const SHEEN = ["#173a14", "#3f8a1e", "#6cb82a", "#e0ff8a"];
export const BONE = ["#0d1a0c", "#265e18", "#6cb82a", "#c8f0a0", "#f6ffe0"];
/** 안개·연기용 독 램프: 어두운 녹 → 탁한 연두(흰 심 없이, 흐리게) — 2026-12-22 독안개 */
export const FOG = ["#081208", "#0d1a0c", "#173a14", "#265e18", "#3f8a1e", "#6cb82a", "#a8e04a", "#d8f8a0"];
