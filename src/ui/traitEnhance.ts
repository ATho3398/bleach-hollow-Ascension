// 탈착 특성 강화 (GDD 5-6, 사용자 2026-12-22 "+1 강화할 때 재료가 같은 특성 이랑 골드"): 가진 특성 고르기 → 강화 창(지금 → 다음 효과, 재료 가진 수 / 필요 수, 골드).
// 판정·차감은 src/shop.ts enhanceTrait. 상태 화면 특성 칸의 [특성 강화]가 연다.
import { numText } from '../numText';
import { GEAR_GRADE_NAMES } from '../data/gear';
import { TRADE_CURRENCY_NAME } from '../data/economy';
import { detachAt, detachEffectText, detachName, getDetachTrait, ownedTraits, tierGrade, traitEnhanceCost, traitSpare } from '../engine/traitShop';
import type { SaveData } from '../game';
import { enhanceTrait, enhanceTraitLock } from '../shop';
import { h } from './bha/dom';
import { iconArt, itemDialog } from './bha/itemUi';
import { tierChip } from './bha/traitTier';
import { pickDialog } from './pickDialog';

/** 가진 특성 목록: 지금 강화할 수 있는 것 먼저, 그다음 티어 높은 순 */
export function openTraitEnhanceList(save: SaveData, changed: () => void): void {
  const bag = save.shared.traits;
  const ready = (id: string): number => (enhanceTraitLock(save, id) === null ? 1 : 0);
  const ids = ownedTraits(bag).sort((a, b) => ready(b) - ready(a) || getDetachTrait(b)!.tier - getDetachTrait(a)!.tier);
  pickDialog({
    title: '특성 강화',
    body: '강화할 특성을 고르세요. 같은 특성 1개와 골드를 씁니다.',
    options: ids.map((id) => {
      const t = getDetachTrait(id)!;
      const max = traitEnhanceCost(t, bag[id]!.plus) === null;
      return { key: id, label: `${detachName(t, bag[id]!.plus)} · ${max ? '최대 강화' : `재료 ${traitSpare(bag, id)} / 1`}`, lead: tierChip(t), onPick: () => openTraitEnhance(save, id, changed) };
    }),
  });
}

/** 강화 창. 강화하면 새 값으로 그 자리에서 다시 연다 */
export function openTraitEnhance(save: SaveData, id: string, changed: () => void, instant = false): void {
  const t = getDetachTrait(id)!;
  const { plus } = save.shared.traits[id]!;
  const cost = traitEnhanceCost(t, plus);
  const lock = enhanceTraitLock(save, id);
  const line = (label: string, text: string, key: string): HTMLElement => {
    const p = h('p', 'bha-small');
    p.dataset.traitUp = key;
    p.append(h('b', '', `${label} `), text);
    return p;
  };
  const content = [
    line('지금', detachEffectText(detachAt(t, plus)), 'now'),
    ...(cost === null ? [] : [line(`+${plus + 1}`, detachEffectText(detachAt(t, plus + 1)), 'next'), line('재료', `${t.name} ${traitSpare(save.shared.traits, id)} / 1`, 'mat')]),
  ];
  const close = itemDialog({
    heading: '특성 강화', id: `trait-enhance:${id}`, name: `${detachName(t, plus)} (${GEAR_GRADE_NAMES[tierGrade(t.tier)]})`, desc: '', art: iconArt('i-slot'), content, instant,
    actions: [{ key: 'trait-enhance', variant: 'primary', label: () => (cost === null ? '최대 강화' : `강화 · ${TRADE_CURRENCY_NAME} ${numText(cost)}`), disabled: lock !== null, note: lock ?? undefined, onClick: () => {
      if (!enhanceTrait(save, id).ok) return;
      close();
      changed();
      openTraitEnhance(save, id, changed, true); // 이어서 강화
    } }],
  });
}
