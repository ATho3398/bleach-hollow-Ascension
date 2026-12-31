// 펫 화면 (GDD 9-4): 가방 장비 탭과 같은 틀(bha/wear.ts) — 가운데 = 펫 그림·이름·친밀도, 왼쪽 = 못 바꾸는 칸(고유 특성·펫 공격력·펫 공격 속도), 오른쪽 = 공통 특성 착용 3칸,
//  오른쪽 반 = 가진 공통 특성 바둑판, 카드 = 상세 창(petTraitPick.ts). 가방 [펫] 탭 카드·장비 탭 펫 카드를 누르면 뜬다.
// 종족 무관 — 이름은 종족 설정 petNames·statName, 수치는 engine/pet.ts.
import { numText } from '../numText';
import { BALANCE } from '../config/balance';
import { GEAR_GRADES, GEAR_GRADE_NAMES } from '../data/gear';
import { marketOf, type FactionConfig } from '../engine/faction';
import { affinityOf, petAttackOf, petTraitCount, petTraitGroup, petTraitTier, petUniqTracks, petUpgradeCostTo, petUpMax, petWearingTrait, PET_TRAIT_KINDS, PET_UP_KEYS, type PetUpKey } from '../engine/pet';
import { bulkPick } from './bha/bulkEnhance';
import { evoExtraPetPower } from '../data/evolution/uniques';
import type { SaveData } from '../game';
import { ownBlockOf } from '../home';
import { extraFxLines } from './uniqueText';
import {
  choosePet, choosePet2, equipPetTrait, petAffinityProgress, petAffinityText, petName, petSlotOf, petTraitName, petUniqueName,
  petUniqueText, upgradePetBulk,
} from '../inventory';
import { currencyChip } from './bha/corner';
import { button, h } from './bha/dom';
import { iconArt, itemDialog } from './bha/itemUi';
import { lazyGrid } from './bha/lazyGrid';
import { showToast } from './bha/nest';
import type { PetArtFaction } from './bha/pet';
import { blockButton, openWearPage, sortButton, wearCard, wearCol, wearDrag, wearFigure, wearFoot, wearKeys, wearLeft, wearRestore, wearRight, wearSlot, wearTarget, type WearSort } from './bha/wear';
import { goPetTraitShop, normalTraitSale, openTrait, petTraitArt, traitCompareRows, traitSlotIndex, traitSlotKey, traitSlotName, type TraitHost } from './petTraitPick';

const PX = BALANCE.provisional.pets;
const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

/** 강화 축 이름 (C.820 GDD 9-4 v6.538 — 사용자 2026-12-10 "펫 공격력, 펫 공격속도로 이름 바꾸고"): 고유 특성 = 수치·속도 한 축 */
export function petUpName(_id: string, key: PetUpKey): string {
  return key === 'atk' ? '펫 공격력' : key === 'spd' ? '펫 공격 속도' : '고유 특성';
}
/** 고정 칸 아이콘 */
const UP_ICONS: Record<PetUpKey, string> = { uniq: 'i-rare', atk: 'i-attack', spd: 'i-speed' };

const upArt = (key: PetUpKey): HTMLElement => {
  const a = iconArt(UP_ICONS[key]);
  a.classList.add('bha-itemart--fiticon');
  return a;
};

type Faction = FactionConfig & PetArtFaction;

type PetCarryUp = { id: string; level: number; up: Record<PetUpKey, number> };
/** 축 하나의 효과 글 (같은 엔진 값 — petAttackOf·petUniqueText). 펫 공격력 = '피해 56%', 펫 공격 속도 = '2초마다', 고유 특성 = 설명 그대로 */
export function petUpValue(carry: PetCarryUp, key: PetUpKey, faction: { id: string }): string {
  if (key === 'atk') return `피해 ${pct(petAttackOf(carry)?.fraction ?? 0)}`;
  if (key === 'spd') return `${Math.round((petAttackOf(carry)?.seconds ?? 0) * 100) / 100}초마다`;
  return petUniqueText(carry, faction);
}
const withUp = (carry: PetCarryUp, key: PetUpKey, lv: number): PetCarryUp => ({ ...carry, up: { ...carry.up, [key]: lv } });
/** 이 펫에서 이 축을 강화할 수 있나 (고유 특성 = 옛 수치·속도 축이 하나라도 있을 때 — 요루이치·까마귀 = 속도만, 콘 = 수치만) */
const canUp = (id: string, key: PetUpKey): boolean => key !== 'uniq' || petUniqTracks(id) > 0;

/** 공통 특성 분류 탭 */
type TraitTab = 'all' | 'elem' | 'stat' | 'etc';
const TRAIT_TABS: readonly [TraitTab, string][] = [['all', '전체'], ['elem', '속성'], ['stat', '능력치'], ['etc', '특수']];
const traitTabOf = (kind: string): TraitTab => { const g = petTraitGroup(kind); return g === 'elem' ? 'elem' : g === 'stat' || g === 'flat' ? 'stat' : 'etc'; };

export function openPetDetail(faction: Faction, save: SaveData, id: string, art: () => HTMLElement, changed: () => void): void {
  const o = save.shared.pets.owned[id];
  if (!o) return;
  const ps = save.shared.pets;
  const ui: { tab: TraitTab; sort: WearSort; slot: string | null; focus: string | null } = { tab: 'all', sort: 'grade', slot: null, focus: null };
  const locked = save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : null;
  const fail = (why: string): void => { showToast({ eyebrow: '펫', title: why }, 0, 2400); };
  const slot = petSlotOf(save, id);
  const on = slot !== 0;
  const second = `2번째 칸: 피해 ${Math.round(evoExtraPetPower(save.evolution.formId, save.factionId ?? '') * 100)}% · 특성은 1번째 칸만`;
  let reopen: (uid: string) => void = () => {};

  openWearPage({
    id: 'pet', title: petName(id, faction), chips: () => [currencyChip('trade', save.shared.tradeCoins)],
    build: (page, signal) => {
      const carry: PetCarryUp = { id, level: affinityOf(o.laps), up: o.up };
      // 착용할 칸은 늘 하나 골라져 있다 (처음 = 빈 칸 → 첫 칸)
      const picked = ui.slot = wearTarget([ui.slot], Array.from({ length: PX.common.slots }, (_, i) => traitSlotKey(i)), (s) => !o.slots[traitSlotIndex(s)]);
      const redraw = (focus: string | null): void => { ui.focus = focus; page.draw(); };
      const saved = (focus: string | null): void => { changed(); redraw(focus); };
      const wear = (s: string, uid: string | null): void => {
        const r = equipPetTrait(save, id, traitSlotIndex(s), uid);
        if (!r.ok) return fail(r.reason);
        ui.slot = s;
        saved(`slot:${s}`);
      };
      const extra = extraFxLines('pets', id, faction, ownBlockOf(save)); // 패치 툴로 붙인 효과 (C.1003, 기본 없음)
      const enhance = (): void => openPetBulk(faction, save, id, art, () => saved('act:pet-enhance'));

      // ── 왼쪽: 고정 3칸(강화만) · 펫 · 공통 특성 3칸 ──
      const fixed = (key: PetUpKey): HTMLButtonElement => {
        const can = canUp(id, key), max = petUpMax(key), lv = o.up[key];
        const openInfo = (): void => {
          const lines = [
            can ? `바꿀 수 없음 · 강화 +${lv}/${max}` : '바꿀 수 없음 · 강화 없음',
            `효과: ${petUpValue(carry, key, faction)}`,
            ...(can ? [lv < max ? `강화 +${lv + 1}: ${petUpValue(withUp(carry, key, lv + 1), key, faction)}` : '최대 강화'] : []),
            ...(key === 'uniq' ? extra.map((t) => `추가 효과: ${t}`) : []),
            ...(slot === 2 ? [second] : []),
          ];
          const close: () => void = itemDialog({
            heading: petUpName(id, key), id: `pet-up-${key}`, name: key === 'uniq' ? petUniqueName(id, faction.id) : petUpName(id, key), desc: lines.join('\n'), art: iconArt(UP_ICONS[key]),
            actions: [{ key: 'pet-enhance', label: () => '펫 강화', variant: 'primary', disabled: locked !== null, note: locked ?? undefined, onClick: () => { close(); enhance(); } }],
          });
        };
        const b = wearSlot({
          slot: `up-${key}`, label: petUpName(id, key), name: petUpName(id, key), icon: UP_ICONS[key], art: upArt(key), plus: can ? `+${lv}` : undefined, fixed: true,
          aria: `${petUpName(id, key)}${can ? ` +${lv}` : ''}: ${petUpValue(carry, key, faction)}`,
          onClick: openInfo,
        });
        b.dataset.petUpRow = key;
        return b;
      };
      const colL = wearCol((['uniq', 'atk', 'spd'] as const).map(fixed), '고정');
      const colR = wearCol(Array.from({ length: PX.common.slots }, (_, i) => {
        const t = ps.traits.find((x) => x.uid === o.slots[i]);
        const key = traitSlotKey(i);
        return wearSlot({
          slot: key, label: traitSlotName(key), icon: 'i-care-pet', on: picked === key,
          ...(t ? { name: petTraitName(t.kind, faction.id), art: petTraitArt(t.kind, faction.id, true), grade: petTraitTier(t.kind), plus: `+${t.plus}` } : {}),
          aria: `공통 특성 ${i + 1}: ${t ? `${petTraitName(t.kind, faction.id)} +${t.plus}` : '비어 있음'}`,
          onClick: () => { ui.slot = key; ui.tab = 'all'; redraw(`slot:${key}`); },
        });
      }), '착용');
      const pic = h('span', 'bha-eqfigure__art');
      pic.append(art());
      const gauge = h('div', 'bha-gauge');
      gauge.dataset.petAffinity = '';
      const fill = h('i', '');
      fill.style.right = `${Math.round((1 - petAffinityProgress(save, id)) * 1000) / 10}%`;
      gauge.append(fill);
      const { left, doll } = wearLeft(colL, wearFigure(pic, [h('b', '', petName(id, faction)), h('small', '', petAffinityText(save, id)), gauge, ...extra.map((t) => h('small', '', t))]), colR, locked ?? (slot === 2 ? second : null));

      // ── 오른쪽: 가진 공통 특성 ──
      const host = (): TraitHost => ({
        petId: id, picked, locked, onWear: (uid, s) => wear(s, uid), onTakeOff: (s) => wear(s, null),
        onEnhanced: (uid) => { saved(`item:${uid}`); reopen(uid); },
      });
      reopen = (uid) => openTrait(faction, save, uid, host(), true);
      const tier = (k: string): number => GEAR_GRADES.indexOf(petTraitTier(k));
      const kind = (k: string): number => PET_TRAIT_KINDS.indexOf(k);
      type Trait = (typeof ps.traits)[number];
      const sorts: Record<WearSort, (a: Trait, b: Trait) => number> = {
        grade: (a, b) => tier(b.kind) - tier(a.kind) || kind(a.kind) - kind(b.kind) || b.plus - a.plus,
        kind: (a, b) => kind(a.kind) - kind(b.kind) || b.plus - a.plus,
        plus: (a, b) => b.plus - a.plus || tier(b.kind) - tier(a.kind) || kind(a.kind) - kind(b.kind),
      };
      const at = (uid: string): number => o.slots.indexOf(uid);
      const list = ps.traits.filter((t) => ui.tab === 'all' || traitTabOf(t.kind) === ui.tab).sort((a, b) => Number(at(b.uid) >= 0) - Number(at(a.uid) >= 0) || sorts[ui.sort](a, b));
      const curTrait = ps.traits.find((x) => x.uid === o.slots[traitSlotIndex(picked)]);
      const cards = list.map((t) => ({ key: t.uid, make: () => {
        // 효과가 한 가지로 견줄 수 있을 때만(빈 칸이거나 같은 종류) 카드에 ▲▼ — 종류가 다르면 상세 창에 둘 다 적는다
        const rows = traitCompareRows(curTrait, t, faction.id);
        const mine = at(t.uid), other = mine < 0 ? petWearingTrait(ps, t.uid) : null;
        return wearCard({
          id: t.uid, name: `${petTraitName(t.kind, faction.id)} +${t.plus}`, art: petTraitArt(t.kind, faction.id, true), grade: petTraitTier(t.kind), nums: mine >= 0 ? [] : [`×${petTraitCount(ps, t.kind)}`], drag: 'trait',
          badge: mine >= 0 ? `${mine + 1}번 착용` : other ? petName(other, faction) : undefined, state: mine >= 0 ? 'worn' : undefined, ...(mine < 0 && rows.length === 1 ? { change: { delta: rows[0]!.delta, text: rows[0]!.change } } : {}),
          onClick: () => openTrait(faction, save, t.uid, host()),
        });
      } }));
      const shopName = marketOf(faction).props.traitShop;
      const lazy = lazyGrid(cards, ps.traits.length === 0 ? `공통 특성이 없습니다. ${shopName}에서 얻습니다.` : '비어 있음');
      const { right, tabs } = wearRight(TRAIT_TABS.map(([t, label]) => ({ id: t, label, count: ps.traits.filter((x) => t === 'all' || traitTabOf(x.kind) === t).length })), ui.tab, (t) => { ui.tab = t as TraitTab; redraw(null); }, '공통 특성 분류', traitSlotName(picked), lazy.grid, signal);

      // ── 아래 줄 ──
      const buttons: HTMLButtonElement[] = [];
      if (ps.traits.length === 0) {
        const shop = button({ label: shopName, size: 'small', variant: 'primary', onClick: () => { page.close(); goPetTraitShop(); } });
        shop.dataset.act = 'pet-trait-shop';
        buttons.push(shop);
      } else {
        const sale = normalTraitSale(faction, save, () => saved('act:pet-trait-sell'));
        const sell = button({ label: `${GEAR_GRADE_NAMES.normal} 전부 판매`, size: 'small', onClick: sale.ask });
        sell.dataset.act = 'pet-trait-sell';
        blockButton(sell, sale.count === 0 ? `판매할 ${GEAR_GRADE_NAMES.normal} 특성이 없습니다` : null, fail);
        buttons.push(sortButton(ui.sort, (s) => { ui.sort = s; redraw('act:sort'); }), sell);
      }
      // 데리고 가기/두고 가기 = 화면을 닫고 목록으로 (C.772)
      const go = button({ label: on ? '두고 가기' : '데리고 가기', size: 'small', variant: on ? undefined : 'primary', onClick: () => { page.close(); if (slot === 2 ? choosePet2(save, null) : choosePet(save, on ? null : id)) changed(); } });
      go.dataset.act = on ? 'leave' : 'take';
      blockButton(go, locked, fail);
      const up = button({ label: '펫 강화', icon: 'i-plus', size: 'small', variant: on ? 'primary' : undefined, onClick: enhance });
      up.dataset.act = 'pet-enhance';
      blockButton(up, locked, fail);
      const total = ps.traits.reduce((a, t) => a + petTraitCount(ps, t.kind), 0);
      const foot = wearFoot({ text: `공통 특성 ${numText(total)}`, aria: `공통 특성 ${total}개` }, [...buttons, go, up]);

      wearDrag({
        page: page.app, roots: [left, right], locked: locked !== null, slots: Array.from({ length: PX.common.slots }, (_, i) => traitSlotKey(i)),
        worn: (s) => s.startsWith('trait') && o.slots[traitSlotIndex(s)] != null, onWear: (uid, s) => wear(s, uid), onTakeOff: (s) => wear(s, null),
      });
      wearKeys({ scope: () => page.app, doll, leftCount: 3, tabs, grid: lazy.grid, signal });
      return { left, right, foot, restore: () => { const k = ui.focus; ui.focus = null; wearRestore(k, { doll, foot, reveal: (uid) => lazy.reveal(uid) }); } };
    },
  });
}

/** 펫 일괄 강화 창 (C.820 GDD 9-4 v6.538): 공용 일괄 강화 창과 같은 목표 버튼 [<<][<10][<] +n [>][10>][>>] 을 축마다 한 줄 —
 *  펫 공격력 · 펫 공격 속도 · 고유 특성(수치·속도 같이) 각각 목표 단계 · 효과 지금 → 목표 · 합계 골드 / 가진 골드 · [강화] 한 번에(upgradePetBulk). [취소] = 뒤의 펫 화면으로 */
export function openPetBulk(faction: Faction, save: SaveData, id: string, art: () => HTMLElement, after: () => void): void {
  const o = save.shared.pets.owned[id];
  if (!o) return;
  const carry: PetCarryUp = { id, level: affinityOf(o.laps), up: o.up };
  const keys = PET_UP_KEYS.filter((k) => canUp(id, k));
  const target: Record<PetUpKey, number> = { ...o.up };
  const total = () => keys.reduce((a, k) => a + (petUpgradeCostTo(k, o.up[k], target[k], id) ?? 0), 0);
  const rows = h('div', 'bha-petbulk');
  const sum = h('p', 'bha-petbulk__sum');
  let confirmBtn: HTMLButtonElement | null = null;
  const draw = () => {
    rows.replaceChildren(...keys.map((k) => {
      const max = petUpMax(k);
      const row = h('div', 'bha-petbulk__row');
      row.dataset.petBulk = k;
      // 목표 버튼 줄 = 무기·붕옥 일괄 강화 창과 같은 공용 부품 (C.836)
      const pick = bulkPick({ value: target[k], min: o.up[k], max, aria: petUpName(id, k), onChange: (t) => { target[k] = t; draw(); } }).el;
      const now = petUpValue(carry, k, faction);
      const next = petUpValue(withUp(carry, k, target[k]), k, faction);
      // 같은 머리·꼬리는 한 번만: '피해 56% → 66%' · '2초 → 1.8초마다'
      const eff = target[k] <= o.up[k] ? now : k === 'atk' ? `${now} → ${next.replace(/^피해 /, '')}` : k === 'spd' ? `${now.replace(/마다$/, '')} → ${next}` : `${now} → ${next}`;
      const name = h('div', 'bha-petbulk__name');
      name.append(h('b', '', petUpName(id, k)), h('small', '', `지금 +${o.up[k]}/${max}`));
      row.append(name, pick, h('span', 'bha-petbulk__eff', eff));
      return row;
    }));
    const t = total();
    sum.replaceChildren(`골드 ${numText(t)} / 가진 골드 ${numText(save.shared.tradeCoins)}`);
    sum.classList.toggle('is-short', t > save.shared.tradeCoins);
    if (confirmBtn) {
      const off = t === 0 || t > save.shared.tradeCoins;
      confirmBtn.classList.toggle('is-disabled', off);
      confirmBtn.setAttribute('aria-disabled', String(off));
    }
  };
  draw();
  let close: () => void = () => {};
  close = itemDialog({
    heading: '펫 강화', id: `pet-bulk-${id}`, name: petName(id, faction), desc: '', art: art(), cls: 'bha-bulkmodal bha-petbulkmodal', closeLabel: '취소',
    content: [rows, sum],
    actions: [{ key: 'bulk-enhance', label: () => '강화', variant: 'primary', onClick: () => {
      const t = total();
      if (t === 0) return showToast({ eyebrow: '펫', title: '올릴 단계를 고르세요' }, 0, 2000);
      const r = upgradePetBulk(save, id, target);
      if (!r.ok) return showToast({ eyebrow: '펫', title: '강화할 수 없습니다', meta: r.reason }, 0, 2400);
      close();
      after();
    } }],
  });
  confirmBtn = document.querySelector<HTMLButtonElement>(`[data-item-dialog="pet-bulk-${id}"] [data-act="bulk-enhance"]`);
  draw();
}
