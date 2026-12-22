// 탈착 특성 티어 표시 (GDD 5-6): 이름을 등급 색으로 + 등급 이름 칩. 색은 등급 색 토큰만 (shop.css .bha-tier)
import { GEAR_GRADE_NAMES } from '../../data/gear';
import { detachEffectText, tierGrade, type DetachTraitDef } from '../../engine/traitShop';
import { h } from './dom';

/** 등급 이름 칩 ('전설') */
export function tierChip(t: Pick<DetachTraitDef, 'tier'>): HTMLElement {
  const g = tierGrade(t.tier);
  const c = h('span', `bha-chip bha-tier is-grade-${g}`, GEAR_GRADE_NAMES[g]);
  c.dataset.traitTier = String(t.tier);
  return c;
}

/** 뽑은 특성 목록 (뽑기 결과 창): 등급 칩 · 이름 · 효과. 넷보다 많으면 두 열에 이름까지만(한 화면에 다 보이게 — 효과는 특성 칸·끼우기 창) */
export function traitGotList(list: readonly DetachTraitDef[]): HTMLElement {
  const box = h('ul', `bha-traitgot${list.length > 4 ? ' is-two' : ''}`);
  box.setAttribute('aria-label', '뽑은 특성');
  for (const t of list) {
    const row = h('li', `bha-traitgot__row is-grade-${tierGrade(t.tier)}`);
    row.append(tierChip(t), h('b', `bha-tiername is-grade-${tierGrade(t.tier)}`, t.name));
    if (list.length <= 4) row.append(h('span', 'bha-traitgot__fx', detachEffectText(t)));
    box.append(row);
  }
  return box;
}
