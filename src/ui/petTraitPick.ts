// 펫 공통 특성 고르기 창 (GDD 9-4 — 사용자 2026-12-22 "이것도 사서 끼우는거임. 그거에 맞춰서 펫 공용특성 끼우는 ui도 수정하고"):
// 펫 창의 공통 특성 칸을 누르면 가진 특성이 작은 카드로 한 번에 다 보인다(티어 색 이름 · +n · 가진 수 · 수치 · 장착 표시). 카드 = 고르기(머리 줄에 전체 효과), 아래 줄 = [노멀 전부 판매] · [장착]/[빼기] · [강화 가진 수/필요 수 · 골드].
// 얻는 곳은 뽑기 상점뿐 — 가진 것이 없으면 한 줄 + [뽑기 상점]. 종족 분기 없음 (이름은 종족 설정, 수치는 engine/pet.ts).
import { BALANCE } from '../config/balance';
import { TRADE_CURRENCY_NAME } from '../data/economy';
import { GEAR_GRADES, GEAR_GRADE_NAMES } from '../data/gear';
import { numText } from '../numText';
import { PET_TRAIT_ICONS } from '../data/shop';
import type { FactionConfig } from '../engine/faction';
import { marketOf } from '../engine/faction';
import { petTraitCount, petTraitEnhanceCost, petTraitGroup, petTraitMaterials, petTraitTier, petWearingTrait, PET_TRAIT_KINDS } from '../engine/pet';
import type { SaveData } from '../game';
import { enhancePetTraitWithGold, equipPetTrait, petName, petTraitBrief, petTraitName, petTraitText } from '../inventory';
import { bulkSellSummary, normalPetTraitRows, sellBulk } from '../sell';
import { h, icon } from './bha/dom';
import { ELEMENT_LOGO_IDS, elementDot } from './bha/element';
import { iconArt, itemDialog } from './bha/itemUi';
import { confirmDialog } from './confirmDialog';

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

const PC = BALANCE.provisional.pets.common;

/** 칸 하나에 장착할 특성 고르기. saved = 바로 저장(강화·판매), again = 바뀐 뒤 펫 창을 새 값으로(이 창이 닫힐 때 한 번), leave = 다른 화면으로 가기 전에 펫 창을 닫는다.
 *  sel = 고른 특성(없으면 이 칸 것), instant = 창 안에서 바뀐 뒤 다시 그리기(열림 연출 없음), dirty = 강화·판매를 해서 닫을 때 펫 창을 새로 그려야 함 */
export function openTraitPick(faction: FactionConfig, save: SaveData, petId: string, slot: number, hd: { saved: () => void; again: () => void; leave: () => void; fail: (why: string) => void }, sel?: string, instant = false, dirty = false): void {
  const ps = save.shared.pets;
  const curUid = ps.owned[petId]?.slots[slot] ?? null;
  const picked = ps.traits.find((t) => t.uid === (sel ?? curUid));
  let close: () => void = () => {};
  let quiet = false; // 다시 그리기·장착으로 닫을 때는 onClose 가 펫 창을 건드리지 않는다
  const redraw = (next?: string, touched = dirty): void => { quiet = true; close(); openTraitPick(faction, save, petId, slot, hd, next, true, touched); };
  const equip = (uid: string | null): void => {
    const r = equipPetTrait(save, petId, slot, uid);
    if (!r.ok) return hd.fail(r.reason);
    quiet = true;
    close();
    hd.again();
  };
  const heading = `공통 특성 ${slot + 1}`;

  if (ps.traits.length === 0) {
    close = itemDialog({
      heading, id: `pet-trait-${slot}`, name: '가진 특성이 없습니다', desc: `${marketOf(faction).props.traitShop}에서 얻습니다.`, art: iconArt('i-care-pet'), instant, onClose: () => { if (dirty && !quiet) hd.again(); },
      actions: [{ key: 'pet-trait-shop', label: () => marketOf(faction).props.traitShop, variant: 'primary', onClick: () => { quiet = true; close(); hd.leave(); toShop(); } }],
    });
    return;
  }

  const whereOf = (uid: string): string => {
    const w = petWearingTrait(ps, uid);
    return uid === curUid ? '장착 중' : w === petId ? '이 펫 다른 칸' : w ? `${petName(w, faction)} 장착` : '';
  };
  const grid = h('div', 'bha-ptpick');
  grid.dataset.ptpick = '';
  // 순서는 늘 같게(높은 티어 → 종류 순) — 장착해도 카드 자리가 안 바뀐다
  const tier = (k: string): number => GEAR_GRADES.indexOf(petTraitTier(k));
  const list = [...ps.traits].sort((a, b) => tier(b.kind) - tier(a.kind) || PET_TRAIT_KINDS.indexOf(a.kind) - PET_TRAIT_KINDS.indexOf(b.kind) || b.plus - a.plus);
  for (const t of list) {
    const on = t.uid === picked?.uid;
    const where = whereOf(t.uid);
    const name = `${petTraitName(t.kind, faction.id)} +${t.plus}`;
    const b = h('button', `bha-ptpick__card is-grade-${petTraitTier(t.kind)}${on ? ' is-on' : ''}`) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.trait = t.uid;
    b.setAttribute('aria-pressed', String(on));
    const effect = petTraitBrief(t.kind, t.plus, faction.id);
    const count = `${petTraitCount(ps, t.kind)}개`;
    b.setAttribute('aria-label', [name, GEAR_GRADE_NAMES[petTraitTier(t.kind)], effect, `보유 ${count}`, where].filter(Boolean).join(', '));
    const nums = h('span', 'bha-ptpick__nums');
    nums.append(h('b', 'bha-ptpick__plus', `+${t.plus}`), h('span', '', count));
    b.append(petTraitArt(t.kind, faction.id), nums, h('b', 'bha-ptpick__name', petTraitGroup(t.kind) === 'taken' ? '피해 감소' : petTraitName(t.kind, faction.id)), h('span', 'bha-ptpick__eff', effect));
    if (where) { const m = h('span', 'bha-ptpick__where'); m.append(icon(t.uid === curUid ? 'i-check' : 'i-care-pet')); b.append(m); }
    b.onclick = () => { if (!on) redraw(t.uid); };
    grid.append(b);
  }

  const cost = picked ? petTraitEnhanceCost(picked.plus) : null;
  const have = picked ? petTraitMaterials(ps, picked.uid) : 0;
  const poor = cost === null ? '최대 강화입니다' : have < PC.enhanceSame ? '같은 특성이 모자랍니다' : save.shared.tradeCoins < cost ? `골드 ${cost - save.shared.tradeCoins} 부족` : null;
  const normals = normalPetTraitRows(save, faction);
  const sum = bulkSellSummary(normals, new Set(normals.map((e) => e.key)));
  const actions: Parameters<typeof itemDialog>[0]['actions'] = [
    { key: 'pet-trait-sell', label: () => `${GEAR_GRADE_NAMES.normal} 전부 판매`, variant: 'ghost', disabled: sum.count === 0, note: `판매할 ${GEAR_GRADE_NAMES.normal} 특성이 없습니다`,
      onClick: () => confirmDialog({
        title: `${GEAR_GRADE_NAMES.normal} 특성 ${sum.count}개 판매`, body: `${TRADE_CURRENCY_NAME} +${numText(sum.gold)}. 되돌릴 수 없습니다.`, yes: '판매', no: '아니요',
        onYes: () => { sellBulk(save, faction, normals.map((e) => e.key), 'pet'); hd.saved(); redraw(picked && ps.traits.some((t) => t.uid === picked.uid) ? picked.uid : undefined, true); },
      }) },
  ];
  if (picked) actions.push(
    picked.uid === curUid
      ? { key: 'pet-trait-out', label: () => '빼기', variant: 'ghost', onClick: () => equip(null) }
      : { key: 'pet-trait-in', label: () => '장착', onClick: () => equip(picked.uid) },
    { key: 'pet-trait-enhance', label: () => (cost === null ? '최대 강화' : `강화 ${have}/${PC.enhanceSame}개 · 골드 ${cost}`), variant: 'primary', disabled: poor !== null, note: poor ?? undefined,
      onClick: () => {
        const r = enhancePetTraitWithGold(save, picked.uid);
        if (!r.ok) return hd.fail(r.reason);
        hd.saved();
        redraw(picked.uid, true); // 이어서 강화
      } },
  );
  // 고른 특성의 전체 효과·장착한 곳 = 머리 줄 (카드엔 수치만)
  const info = picked ? h('span', 'bha-ptpick__info', petTraitText(picked.kind, picked.plus, faction.id)) : null;
  close = itemDialog({
    heading: picked ? [heading, GEAR_GRADE_NAMES[petTraitTier(picked.kind)], `보유 ${petTraitCount(ps, picked.kind)}개`, whereOf(picked.uid)].filter(Boolean).join(' · ') : heading, id: `pet-trait-${slot}`, name: picked ? `${petTraitName(picked.kind, faction.id)} +${picked.plus}` : '특성을 고르세요', desc: '', art: picked ? petTraitArt(picked.kind, faction.id) : iconArt('i-care-pet'),
    hero: false, cls: 'bha-ptpickmodal', content: [grid], instant, actions, onClose: () => { if (dirty && !quiet) hd.again(); }, ...(info ? { headExtra: info } : {}),
  });
}
