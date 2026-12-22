// 펫 공통 특성 고르기 창 (GDD 9-4 — 사용자 2026-12-22 "이것도 사서 끼우는거임. 그거에 맞춰서 펫 공용특성 끼우는 ui도 수정하고"):
// 펫 창의 공통 특성 칸을 누르면 가진 특성이 카드로 한 번에 다 보인다(이름 +n · 효과 · 장착한 펫). 카드 = 장착·바꾸기, 아래 줄 = 지금 칸의 [빼기]·[강화].
// 얻는 곳은 뽑기 상점뿐 — 가진 것이 없으면 한 줄 + [뽑기 상점]. 종족 분기 없음 (이름은 종족 설정, 수치는 engine/pet.ts).
import { numText } from '../numText';
import { PET_TRAIT_ICONS } from '../data/shop';
import type { FactionConfig } from '../engine/faction';
import { marketOf } from '../engine/faction';
import { petTraitEnhanceCost, petTraitGroup, petWearingTrait, PET_TRAIT_KINDS } from '../engine/pet';
import type { SaveData } from '../game';
import { enhancePetTraitWithGold, equipPetTrait, petName, petTraitBrief, petTraitName } from '../inventory';
import { h, icon } from './bha/dom';
import { ELEMENT_LOGO_IDS, elementDot } from './bha/element';
import { iconArt, itemDialog } from './bha/itemUi';

/** 공통 특성 그림: 속성 피해 = 속성 로고, 나머지 = 아이콘 (data/shop/gacha.json petTraitIcons) */
export function petTraitArt(kind: string, factionId: string): HTMLElement {
  const el = petTraitGroup(kind) === 'elem' ? kind.slice(5) : null;
  if (el && ELEMENT_LOGO_IDS.includes(el)) {
    const box = h('span', 'bha-pettraitart');
    box.append(elementDot(el, factionId));
    return box;
  }
  return iconArt(PET_TRAIT_ICONS[kind] ?? PET_TRAIT_ICONS.elem!);
}

let toShop: () => void = () => {};
/** 뽑기 상점(펫 특성 뽑기)으로 가는 길 — 화면 이동은 app.ts 가 맡는다 */
export function setPetTraitShop(fn: () => void): void {
  toShop = fn;
}

/** 칸 하나에 장착할 특성 고르기. again = 바뀐 뒤 펫 창을 새 값으로, leave = 다른 화면으로 가기 전에 펫 창을 닫는다 */
export function openTraitPick(faction: FactionConfig, save: SaveData, petId: string, slot: number, hd: { again: () => void; leave: () => void; fail: (why: string) => void }): void {
  const ps = save.shared.pets;
  const curUid = ps.owned[petId]?.slots[slot] ?? null;
  const cur = curUid ? ps.traits.find((t) => t.uid === curUid) : undefined;
  let close: () => void = () => {};
  const done = (r: { ok: true } | { ok: false; reason: string }): void => {
    if (!r.ok) return hd.fail(r.reason);
    close();
    hd.again();
  };
  const heading = `공통 특성 ${slot + 1}`;

  if (ps.traits.length === 0) {
    close = itemDialog({
      heading, id: `pet-trait-${slot}`, name: '가진 특성이 없습니다', desc: `${marketOf(faction).props.traitShop}에서 얻습니다.`, art: iconArt('i-care-pet'),
      actions: [{ key: 'pet-trait-shop', label: () => marketOf(faction).props.traitShop, variant: 'primary', onClick: () => { close(); hd.leave(); toShop(); } }],
    });
    return;
  }

  const grid = h('div', 'bha-ptpick');
  grid.dataset.ptpick = '';
  // 순서는 늘 같게(종류 순) — 장착해도 카드 자리가 안 바뀐다
  const list = [...ps.traits].sort((a, b) => PET_TRAIT_KINDS.indexOf(a.kind) - PET_TRAIT_KINDS.indexOf(b.kind) || b.plus - a.plus);
  for (const t of list) {
    const on = t.uid === curUid;
    const wearer = petWearingTrait(ps, t.uid);
    const where = on ? '장착 중' : wearer === petId ? '이 펫 다른 칸' : wearer ? petName(wearer, faction) : '';
    const name = `${petTraitName(t.kind, faction.id)} +${t.plus}`;
    const b = h('button', `bha-ptpick__card${on ? ' is-on' : ''}`) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.trait = t.uid;
    b.setAttribute('aria-pressed', String(on));
    const effect = petTraitBrief(t.kind, t.plus, faction.id);
    b.setAttribute('aria-label', [name, effect, where].filter(Boolean).join(', '));
    const text = h('span', 'bha-ptpick__text');
    text.append(h('b', 'bha-ptpick__name', name), h('span', 'bha-ptpick__eff', effect));
    if (where) {
      const w = h('span', 'bha-ptpick__where');
      w.append(icon(on ? 'i-check' : 'i-care-pet'), where);
      text.append(w);
    }
    b.append(petTraitArt(t.kind, faction.id), text);
    b.onclick = () => { if (!on) done(equipPetTrait(save, petId, slot, t.uid)); };
    grid.append(b);
  }
  const cost = cur ? petTraitEnhanceCost(cur.plus) : null;
  close = itemDialog({
    heading, id: `pet-trait-${slot}`, name: cur ? `${petTraitName(cur.kind, faction.id)} +${cur.plus}` : '장착할 특성을 고르세요', desc: '', art: cur ? petTraitArt(cur.kind, faction.id) : iconArt('i-care-pet'),
    hero: false, cls: 'bha-ptpickmodal', content: [grid],
    actions: cur ? [
      { key: 'pet-trait-out', label: () => '빼기', variant: 'ghost', onClick: () => done(equipPetTrait(save, petId, slot, null)) },
      { key: 'pet-trait-enhance', label: () => (cost === null ? '최대 강화' : `강화 +${cur.plus + 1} · 골드 ${numText(cost)}`), variant: 'primary', disabled: cost === null || save.shared.tradeCoins < cost,
        note: cost === null ? '최대 강화입니다' : `골드 ${numText(Math.max(0, cost - save.shared.tradeCoins))} 부족`,
        onClick: () => {
          const r = enhancePetTraitWithGold(save, cur.uid);
          if (!r.ok) return hd.fail(r.reason);
          close();
          hd.again();
          openTraitPick(faction, save, petId, slot, hd); // 이어서 강화
        } },
    ] : [],
  });
}
