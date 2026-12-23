// 탈착 특성 티어 표시 (GDD 5-6): 이름을 등급 색으로 + 등급 이름 칩. 색은 등급 색 토큰만 (shop.css .bha-tier)
import { GEAR_GRADE_NAMES } from '../../data/gear';
import { tierGrade, type DetachTraitDef } from '../../engine/traitShop';
import { h } from './dom';

/** 등급 이름 칩 ('전설') */
export function tierChip(t: Pick<DetachTraitDef, 'tier'>): HTMLElement {
  const g = tierGrade(t.tier);
  const c = h('span', `bha-chip bha-tier is-grade-${g}`, GEAR_GRADE_NAMES[g]);
  c.dataset.traitTier = String(t.tier);
  return c;
}
