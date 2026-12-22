// 혈 속성 아이콘 시안 공용 (블리치 할로우 어센션 커스텀, 2026-12-22). 방식 = docs/design/icon-draft/HOW.md (뇌 아이콘과 같다):
// pixelfx 에 있는 이펙트를 그대로 불러 48칸에 놓는다(_th.js placed · sky · ground). 색 = PAL.blood(검붉은 피).
import { PAL, fit } from "../../core/index.js";
export const BLOOD = PAL.blood;
/** 8칸 램프(흰 끝 포함) — 8칸을 받는 이펙트용 */
export const BLOOD8 = [...fit(PAL.blood, 7), "#ffe6de"];
/** 6칸 램프 — bleed-burst · bleeding 꼴 */
export const BLOOD6 = ["#350711", "#5e0c1b", "#931327", "#c71e33", "#f2384a", "#ff8a7a"];
/** 불꽃·스파크 램프를 피 색으로 */
export const BLOOD_SPARKS = ["#ffe6de", "#ff9a8a", "#ff5a50", "#a01824"];
/** 바탕 물들이기(밤하늘을 붉게) */
export const RED_SKY = ["#5a0a14", 0.45];
