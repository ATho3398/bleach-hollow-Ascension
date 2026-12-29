// 펫 공통 특성 (GDD 9-4): 펫 화면(petView.ts)의 특성 카드 상세 창 — 착용·교체·해제·강화·비교, 노멀 전부 판매, 뽑기 상점 가는 길.
// 얻는 곳은 뽑기 상점뿐. 종족 분기 없음 (이름은 종족 설정, 수치는 engine/pet.ts).
import { BALANCE } from '../config/balance';
import { TRADE_CURRENCY_NAME } from '../data/economy';
import { GEAR_GRADE_NAMES } from '../data/gear';
import { numText } from '../numText';
import { PET_TRAIT_ICONS } from '../data/shop';
import type { FactionConfig } from '../engine/faction';
import { petTraitCount, petTraitEnhanceCost, petTraitGroup, petTraitMaterials, petTraitTier, petTraitValue, petWearingTrait } from '../engine/pet';
import type { SaveData } from '../game';
import { enhancePetTraitWithGold, petName, petTraitBrief, petTraitName, petTraitText } from '../inventory';
import { bulkSellSummary, normalPetTraitRows, sellBulk } from '../sell';
import { openCompare, type CompareSide } from './bha/compareBox';
import { costBody, goldCard } from './bha/costCards';
import { h } from './bha/dom';
import { ELEMENT_LOGO_IDS, elementDot } from './bha/element';
import { iconArt, itemDialog } from './bha/itemUi';
import { wearItemActions } from './bha/wear';
import { confirmDialog } from './confirmDialog';

/** 공통 특성 그림: 속성 피해 = 속성 로고, 나머지 = 아이콘 (data/shop/gacha.json petTraitIcons). fit = 착용 칸·카드처럼 남는 칸에 맞춤 */
export function petTraitArt(kind: string, factionId: string, fit = false): HTMLElement {
  const el = petTraitGroup(kind) === 'elem' ? kind.slice(5) : null;
  if (el && ELEMENT_LOGO_IDS.includes(el)) {
    const box = h('span', 'bha-pettraitart');
    box.append(elementDot(el, factionId));
    return box;
  }
  const a = iconArt(PET_TRAIT_ICONS[kind] ?? PET_TRAIT_ICONS.elem!);
  if (fit) a.classList.add('bha-itemart--fiticon', 'bha-itemart--gear', `is-grade-${petTraitTier(kind)}`);
  return a;
}

let toShop: () => void = () => {};
/** 뽑기 상점(펫 특성 뽑기)으로 가는 길 — 화면 이동은 app.ts 가 맡는다 */
export function setPetTraitShop(fn: () => void): void {
  toShop = fn;
}
export const goPetTraitShop = (): void => toShop();

const PC = BALANCE.provisional.pets.common;
export const traitSlotKey = (i: number): string => `trait${i}`;
export const traitSlotIndex = (s: string): number => Number(s.slice('trait'.length));

export interface TraitHost {
  page: HTMLElement;
  petId: string;
  /** 미리 눌러 둔 칸 */
  picked: string | null;
  locked: string | null;
  onWear: (uid: string, slot: string) => void;
  onTakeOff: (slot: string) => void;
  /** 강화한 뒤: 저장·다시 그리기 → 같은 창을 새 값으로 */
  onEnhanced: (uid: string) => void;
}

/** 특성 카드 상세 창: 등급·강화·보유 수 · 효과 · 다음 단계 · 재료(같은 특성·골드) + [착용]/[해제] · [비교] · [강화] */
export function openTrait(faction: FactionConfig, save: SaveData, uid: string, hd: TraitHost, instant = false): void {
  const ps = save.shared.pets;
  const t = ps.traits.find((x) => x.uid === uid);
  const own = ps.owned[hd.petId]?.slots ?? [];
  if (!t) return;
  const slots = Array.from({ length: PC.slots }, (_, i) => traitSlotKey(i));
  const at = own.indexOf(uid);
  const other = at < 0 ? petWearingTrait(ps, uid) : null;
  const name = petTraitName(t.kind, faction.id);
  const cost = petTraitEnhanceCost(t.plus);
  const have = petTraitMaterials(ps, uid);
  const stop = hd.locked ?? (cost === null ? '최대 강화입니다' : have < PC.enhanceSame ? '같은 특성이 모자랍니다' : save.shared.tradeCoins < cost ? '골드 모자람' : null);
  const lines = [
    `${GEAR_GRADE_NAMES[petTraitTier(t.kind)]} · 강화 +${t.plus}/${PC.maxPlus} · 보유 ${petTraitCount(ps, t.kind)}개${at >= 0 ? ` · ${at + 1}번 착용 중` : ''}`,
    ...(other ? [`${petName(other, faction)} 착용 중 — 착용하면 옮겨 옵니다`] : []),
    `효과: ${petTraitText(t.kind, t.plus, faction.id)}`,
    cost === null ? '최대 강화' : `강화 +${t.plus + 1}: ${petTraitText(t.kind, t.plus + 1, faction.id)}`,
  ];
  let close: () => void = () => {};
  const wornSlots = slots.filter((_, i) => own[i]);
  const actions = wearItemActions({
    page: hd.page, worn: at >= 0 ? traitSlotKey(at) : null, slots, picked: hd.picked, full: wornSlots.length === slots.length, why: hd.locked, close: () => close(),
    onWear: (s) => hd.onWear(uid, s), onTakeOff: hd.onTakeOff,
    ...(at < 0 && wornSlots.length ? { onCompare: () => compareTrait(faction, save, uid, slots, wornSlots, hd, () => close()) } : {}),
  });
  actions.push({
    key: 'pet-trait-enhance', label: () => (cost === null ? '최대 강화' : `강화 +${t.plus + 1}`), variant: 'primary', disabled: stop !== null, note: stop ?? undefined,
    onClick: () => {
      if (!enhancePetTraitWithGold(save, uid).ok) return;
      close();
      hd.onEnhanced(uid);
    },
  });
  close = itemDialog({
    heading: '공통 특성', id: 'pet-trait', name: `${name} +${t.plus}`, desc: lines.join('\n'), art: petTraitArt(t.kind, faction.id, true), hero: true, instant, actions,
    ...(cost !== null ? { content: costBody(lines, [{ key: 'trait', name, art: petTraitArt(t.kind, faction.id), have, need: PC.enhanceSame }, goldCard(save.shared.tradeCoins, cost)]) } : {}),
  });
}

function compareTrait(faction: FactionConfig, save: SaveData, uid: string, slots: readonly string[], worn: readonly string[], hd: TraitHost, done: () => void): void {
  const ps = save.shared.pets;
  const find = (u: string | null | undefined) => ps.traits.find((x) => x.uid === u);
  const next = find(uid)!;
  const curOf = (s: string) => find(ps.owned[hd.petId]!.slots[traitSlotIndex(s)]);
  const side = (x: typeof next): CompareSide => ({ name: `${petTraitName(x.kind, faction.id)} +${x.plus}`, grade: petTraitTier(x.kind), gradeName: GEAR_GRADE_NAMES[petTraitTier(x.kind)], art: petTraitArt(x.kind, faction.id) });
  openCompare({
    heading: '특성 비교', id: 'pet-trait-compare', nextTag: '보고 있는 특성', slots: slots.map((s, i) => ({ id: s, name: `공통 특성 ${i + 1}` })),
    slot: hd.picked && slots.includes(hd.picked) ? hd.picked : worn[0]!, next: () => side(next), cur: (s) => { const c = curOf(s); return c && side(c); },
    rows: (s) => {
      const cur = curOf(s);
      return [...new Set([cur?.kind, next.kind].filter((k): k is string => k !== undefined))].map((k) => {
        const cell = (x: typeof next | undefined) => (x?.kind === k ? petTraitBrief(k, x.plus, faction.id) : '0');
        const v = (x: typeof next | undefined): number => (x?.kind === k ? petTraitValue(k, x.plus) : 0);
        const d = Math.round((v(next) - v(cur)) * 10000) / 10000;
        return { key: k, label: petTraitName(k, faction.id), cur: { main: cell(cur) }, next: { main: cell(next) }, delta: d, change: petTraitGroup(k) === 'flat' ? numText(Math.abs(d)) : `${Math.round(Math.abs(d) * 1000) / 10}%` };
      });
    },
    why: hd.locked, onWear: (s) => { done(); hd.onWear(uid, s); },
  });
}

/** 노멀 특성 전부 판매: 판매할 수 (0 = 버튼 흐리게) · 확인 창 */
export function normalTraitSale(faction: FactionConfig, save: SaveData, sold: () => void): { count: number; ask: () => void } {
  const rows = normalPetTraitRows(save, faction);
  const sum = bulkSellSummary(rows, new Set(rows.map((e) => e.key)));
  return { count: sum.count, ask: () => confirmDialog({
    title: `${GEAR_GRADE_NAMES.normal} 특성 ${sum.count}개 판매`, body: `${TRADE_CURRENCY_NAME} +${numText(sum.gold)}. 되돌릴 수 없습니다.`, yes: '판매', no: '아니요',
    onYes: () => { sellBulk(save, faction, rows.map((e) => e.key), 'pet'); sold(); },
  }) };
}
