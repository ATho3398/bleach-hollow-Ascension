// 보관함 (GDD 86장 4·5번, C.140): 산 것·얻은 것을 카테고리(음식·소모품·장비·스킨·타일·기타)별로 보여 주고, 보관함에서 쓰고(먹이·소모품) 끼운다(스킨·꾸밈).
// 장비·스킨은 사면 바로 끼지 않는다 — 여기서 equip. 종족 무관: 이름은 종족 설정(먹이·리스크 게이지)·데이터, 수치는 balance.ts.
// 화면(C.141 카드형 UI)은 inventoryOf 가 돌려준 목록만 그린다. 상점 품목·가격은 그대로(src/shop.ts).
import { numText } from './numText';
import { itemFlavor } from './itemDescs';
import { BLUEPRINT_DESC, engraveDesc, refineDesc, TICKET_DESC } from './data/economy';
import { BLUEPRINT_IDS, blueprintCost, blueprintName } from './engine/blueprint';
import { matsText } from './smith';
import { getFaction } from './data/factions';
import { featureUnlocked } from './engine/unlocks';
import { BALANCE } from './config/balance';
import { SORTIE_IDS, sortieBrief, sortieEffectText } from './engine/sortie';
import { sortieSlotsOf } from './sortie';
import { cosmeticName, COSMETIC_ITEMS, foodBlurb, GOLD_ITEMS, getCosmetic, getGoldItem, getWandererItem, ITEM_CATEGORIES, WANDERER_ITEMS, shopVisible, type ItemCategory, type MedicineCure } from './data/shop';
import { canWear } from './data/skins';
import { deckTilesFor, tileName } from './data/tiles';
import { FOOD_IDS, type FactionConfig, type FoodId } from './engine/faction';
import { CARE_STATUS_NAMES, healHomeHp, homeHpCap, homeHpOf } from './engine/nest';
import { foodEffectText } from './foodText';
import { cureNest, feedNest, logHomeHeal, petSlotsOf, statBonusOf } from './game';
import { applyEvItem, evItemDelta, evItemMaxUse, evItemOf, EV_ITEM_IDS, TRAIT_RESET_ID } from './engine/evItems';
import { applyTraitReset, traitResetTargets } from './engine/evolution/traitReset';
import { currentStats, evCounted, evTotal } from './engine/evolution/evolution';
import { STAT_IDS, type StatId, type Stats } from './data/schema';
import { wandererAmount } from './engine/wanderer';
import { kitRiskFloorOf } from './engine/transcendKit';
import { guidePending } from './engine/tutorial';
import { battleItemBrief, battleItemText, evItemEffectText, conditionUpText, cureStatusText, isWorn, medicineText, riskDownText, unwearCategory, wearCosmetic } from './shop';
import { withBaseItemNames } from './data/factions';
import type { SaveData } from './game';
import { getPet, PET_IDS } from './data/pets';
import { affinityOf, enhancePetTrait, nextAffinityLaps, petBonus, petTraitEnhanceCost, petTraitGroup, petTraitMaterials, petTraitSum, petTraitValue, petUniqueNumbers, petUniqTracks, petUpgradeCost, petUpgradeCostTo, PET_MAX_LEVEL, PET_TRAIT_KINDS, petHealItemsOf, setActivePet, setActivePet2, setPetSkin, setPetTrait, upgradePet, type PetCarry, type PetUpKey } from './engine/pet';
import type { GearRecord, PetRecord } from './engine/runLog';
import { ARMOR_TYPE_NAMES, ARMOR_TYPES, armorItemLabel, GEAR_GRADE_NAMES, GEAR_SLOTS, getGearLegend, getGearSpecial, slotsForKind, type ArmorType, type GearGrade, type GearKind, type GearSlot } from './data/gear';
import { costBlock, spendCost } from './smith';
import { autoEquipPlan } from './autoEquip';
import { enhanceCost, enhanceGear, enhanceMaterials, equipGear, equippedSlotOf, findGear, GEAR_OPTION_STATS, gearStatsOf, isIntStat, maxPlusOf, sellGearItem, unequipGear, type GearItem, type GearRoll, type GearStat } from './engine/gear';
import { elementName, statName } from './data/elements';
import { engraveGradeName, engraveName } from './weapon';
import type { BattleItemEffect } from './engine/combat';
import { lapItemUsed, lapItemUsesLeft, markLapItem, hasLaps, type ExpeditionState } from './engine/expedition/expedition';

const SX = BALANCE.shop;
const COND_MAX = BALANCE.provisional.expedition.conditionMax;

/** 체력 회복 물건 4종 (GDD 144장 1, C.223 → 5절 v6.491): 전투용 소모품 중 회복 효과 — 소형·중형·대형 회복약·치료제 순(데이터 순서). 모험 걷기·전투 중 + 방(마을)에서도 쓴다 */
export const HEAL_ITEM_IDS: readonly string[] = GOLD_ITEMS.filter((g) => g.battle && BALANCE.provisional.battleItems[g.id]?.effect === 'heal').map((g) => g.id);

/** 회복 물건의 회복량 (최대 체력 대비). 회복 물건이 아니면 null */
export function healItemFraction(id: string): number | null {
  const b = BALANCE.provisional.battleItems[id];
  return b?.effect === 'heal' ? b.fraction : null;
}

/** 보관함에 쌓이는 소모품 id: 회복 물건 4종(GDD 144장) + 상점 정화제·각성제·약(GDD 102-4) + 상인 소모품(정화·각성·정수). 효과는 useInventoryItem */
export const CONSUMABLE_IDS: readonly string[] = [...new Set([
  ...HEAL_ITEM_IDS,
  ...GOLD_ITEMS.filter((g) => g.kind === 'calm' || g.kind === 'wake' || g.kind === 'medicine').map((g) => g.id),
  ...WANDERER_ITEMS.filter((w) => w.kind === 'calm' || w.kind === 'wake' || w.kind === 'elixir' || w.kind === 'hpPotion').map((w) => w.id),
])];

/** 방에서 못 쓰는 모험 전용 소모품(전투 각성제 등) 문구 = 쓸 수 있는 곳 (C.698, 사용자 2026-12-08 "모험에서 사용 가능, 빈사 치료, 쇠약 치료 이렇게만 써.").
 *  회복 물건은 C.760(GDD v6.491)부터 방에서도 쓴다 — 이 문구를 쓰지 않는다 */
export const HEAL_ROOM_LOCK = '모험에서 사용 가능';

/** 소모품 효과 한 줄: cure = 상인 정수(쇠약 풀기), medicine = 약이 푸는 상태 (GDD 102-4, 수치는 안 바뀜), heal = 회복 물건(GDD 144장) */
type ConsumableEffect = { risk: number; condition: number; cure: boolean; medicine?: MedicineCure; heal?: number };
function consumableEffect(id: string): ConsumableEffect | null {
  const heal = healItemFraction(id);
  if (heal !== null) return { risk: 0, condition: 0, cure: false, heal };
  const g = getGoldItem(id);
  if (g?.kind === 'medicine') return { risk: 0, condition: 0, cure: false, medicine: g.cures! };
  if (g?.kind === 'calm') return { risk: SX.calmRisk, condition: 0, cure: false };
  if (g?.kind === 'wake') return { risk: 0, condition: SX.wakeCondition, cure: false };
  const w = getWandererItem(id);
  if (w?.kind === 'calm') return { risk: wandererAmount(id), condition: 0, cure: false };
  if (w?.kind === 'wake') return { risk: 0, condition: wandererAmount(id), cure: false };
  if (w?.kind === 'elixir') return { risk: wandererAmount(id), condition: COND_MAX, cure: true };
  return null;
}

/** 소모품 효과 설명 (C.651: 효과만 한 줄 — 쓰는 법·한계 말 없음. 게이지 이름 = 종족 기본 이름, 초월체 덮어쓴 이름 안 씀) */
export function consumableText(id: string, kitFaction: Pick<FactionConfig, 'id' | 'riskGaugeName'>): string {
  const faction = withBaseItemNames(kitFaction);
  const e = consumableEffect(id);
  if (!e) return '';
  if (e.medicine) return medicineText(e.medicine);
  if (e.heal !== undefined) return healItemText(id);
  return [e.risk > 0 ? riskDownText(faction.riskGaugeName, e.risk) : '', e.condition > 0 ? (e.condition >= COND_MAX ? '컨디션 가득' : conditionUpText(e.condition)) : '', e.cure ? cureStatusText(CARE_STATUS_NAMES.weak) : ''].filter(Boolean).join(' · ');
}

/** 소모품 이름 */
export function consumableName(id: string): string {
  return getGoldItem(id)?.name ?? getWandererItem(id)?.name ?? id;
}

/** 소모품 짧은 효과 한 줄 (가방 목록 칸, GDD 159장 25): "체력 10% 회복" · "빈사 치료" · "광기 −30". 자세한 수치는 상세 창(detail) */
export function consumableBrief(id: string, kitFaction: Pick<FactionConfig, 'id' | 'riskGaugeName'>): string {
  const faction = withBaseItemNames(kitFaction);
  if (BALANCE.provisional.battleItems[id]) return battleItemBrief(id);
  const e = consumableEffect(id);
  if (!e) return '';
  if (e.medicine) return `${medicineStatusName(e.medicine)} 치료`;
  return [e.risk > 0 ? `${faction.riskGaugeName} −${e.risk}` : '', e.condition > 0 ? (e.condition >= COND_MAX ? '컨디션 가득' : `컨디션 +${e.condition}`) : '', e.cure ? '쇠약 치료' : ''].filter(Boolean).join(' · ');
}

/** 보관함 한 칸 (카드 하나) */
export interface InventoryEntry {
  /** 품목 id: 먹이 `food-<종류>`, 소모품·꾸밈 = 품목 id, 타일 = 타일 id, 기타 = `training-ticket` */
  id: string;
  category: ItemCategory;
  name: string;
  count: number;
  /** 효과·설명 한 줄 (상세 창) */
  detail: string;
  /** 목록 칸의 짧은 효과 한 줄 (GDD 159장 25 — 음식·소모품). 없으면 detail */
  brief?: string;
  /** 설명 문구 (그림 있는 상세 창 이름 아래 흐린 줄 — src/data/items/descs.json, C.815). 없으면 안 그림 */
  flavor?: string;
  /** 누르면 할 수 있는 일: use = 쓰기(먹이·소모품), equip/unequip = 끼기·빼기(스킨·꾸밈), take/leave = 펫 데리고 가기·두고 가기, null = 보기만 */
  action: 'use' | 'equip' | 'unequip' | 'take' | 'leave' | null;
  /** 지금 못 쓰는 이유 (쓸 수 있으면 null) */
  lock: string | null;
  /** 꾸밈: 분류 id (스킨·오라 …) */
  cosmeticCategory?: string;
  /** 전투 소모품 칸에 넣을 수 있는 물건 (GDD 108장 3번·193장 9): inSlot = 지금 칸에 든 것 */
  battleSlot?: { inSlot: boolean };
  /** 출정품 (GDD 241-D 5): 든 칸 번호들 (없으면 빈 배열) */
  sortie?: { slots: number[] };
  /** 장비 (GDD 91장): 등급 · 종류 · 낀 칸 (안 꼈으면 null) */
  gear?: { grade: GearGrade; kind: GearKind; slot: GearSlot | null; legend?: string; name?: string; opt?: string };
}

/** 소모품을 지금 못 쓰는 이유 */
function consumableLock(save: SaveData, id: string, faction: Pick<FactionConfig, 'riskGaugeName'>): string | null {
  const e = consumableEffect(id);
  if (!e) return '쓸 수 없습니다';
  if (e.heal !== undefined && save.activeExpedition != null) return '모험 화면 [가방]에서 씁니다'; // 모험 중 = 걷기 가방·전투 [소모품] 칸 규칙 (GDD 5절)
  if (save.activeExpedition != null) return '모험 중인 캐릭터에는 못 씁니다';
  if (save.nest.dead) return `${CARE_STATUS_NAMES.dead} — 부활만 할 수 있습니다`;
  if (e.heal !== undefined) return healRoomLock(save); // 방(마을)에서도 쓴다 (GDD 5절 v6.491, C.760)
  if (e.medicine) return medicineNeeded(save, e.medicine) ? null : `${medicineStatusName(e.medicine)} 치료`; // 못 쓸 때도 '○○ 치료' — 흐림으로만 보인다 (C.698, '~가 아니다' 사유 글 없음)
  const helpsRisk = e.risk > 0 && save.nest.risk > kitRiskFloorOf(save.transcendentId);
  const helpsCond = e.condition > 0 && save.nest.condition < COND_MAX;
  const helpsCure = e.cure && save.nest.weakened;
  if (helpsRisk || helpsCond || helpsCure) return null;
  return e.risk > 0 && e.condition === 0 ? `${faction.riskGaugeName} 이미 ${kitRiskFloorOf(save.transcendentId)}` : e.condition > 0 && e.risk === 0 ? '컨디션 이미 가득' : '쓸 필요가 없습니다';
}

/** 보관함 목록 (카테고리 순서 = ITEM_CATEGORIES). 장비는 C.150 부터 (GDD 91장) */
export function inventoryOf(save: SaveData, faction: FactionConfig, files?: readonly string[]): InventoryEntry[] {
  const out: InventoryEntry[] = [];
  // 음식: 먹이 종류별 (먹이 주기 = 둥지 행동과 같은 효과)
  for (const f of FOOD_IDS) {
    const n = save.shared.food[f];
    if (n <= 0) continue;
    out.push({ id: `food-${f}`, category: 'food', name: faction.foodNames[f], count: n, brief: foodBlurb(f, faction), detail: foodEffectText(f, faction) /* 효과 전부 (GDD 211장: 적힌 것 = 실제로 바뀌는 것) */, action: 'use', lock: save.activeExpedition != null ? '모험 중인 캐릭터에는 못 씁니다' : save.nest.dead ? `${CARE_STATUS_NAMES.dead} — 부활만 할 수 있습니다` : null });
  }
  // 소모품: 보관한 정화제·각성제·상인 소모품
  for (const id of CONSUMABLE_IDS) {
    const n = save.shared.items[id] ?? 0;
    if (n > 0) out.push({ id, category: 'consumable', name: consumableName(id), count: n, brief: consumableBrief(id, faction) || undefined, detail: consumableText(id, faction), action: 'use', lock: consumableLock(save, id, faction), ...battleSlotOf(save, id) });
  }
  // 전투에만 쓰는 소모품(전투 각성제 등, GDD 193장 9): 가방 '소모품' 탭 '전투 소모품' 칸 — 전투 소모품 칸에 넣어 전투 중에 쓴다(가방에서 [사용]은 없음)
  for (const id of BATTLE_ITEM_IDS) {
    if (CONSUMABLE_IDS.includes(id)) continue;
    const n = save.shared.items[id] ?? 0;
    if (n > 0 || save.shared.battleItem === id) out.push({ id, category: 'consumable', name: consumableName(id), count: n, brief: battleItemBrief(id) || undefined, detail: battleItemText(id), action: null, lock: null, ...battleSlotOf(save, id) });
  }
  // 출정품 (GDD 241-D 5): 가방 소모품 탭 '출정품' 칸 — 칸에 끼우면 모험 출발 때 1개씩 쓴다(가방에서 [사용]은 없음). 칸에 든 0개짜리도 보인다
  for (const id of SORTIE_IDS) {
    const n = save.shared.items[id] ?? 0;
    const slots = sortieSlotsOf(save, id);
    if (n > 0 || slots.length > 0) out.push({ id, category: 'consumable', name: consumableName(id), count: n, brief: sortieBrief(id), detail: sortieEffectText(id), action: null, lock: null, sortie: { slots } });
  }
  // 장비 (GDD 91장): 낀 것 먼저(칸 순서), 그다음 등급 높은 것·최근 것. 장착·해제·강화·판매는 상세 창
  for (const it of sortedGear(save)) {
    const slot = equippedSlotOf(save.shared.gear, it.uid);
    out.push({
      id: it.uid, category: 'equipment', name: gearName(it, faction), count: 1, detail: gearLineText(it, faction),
      action: slot ? 'unequip' : 'equip', lock: save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : null, gear: { grade: it.grade, kind: it.kind, slot, ...(it.legend ? { legend: it.legend } : {}), ...(it.name ? { name: it.name } : {}), ...(it.opt ? { opt: it.opt } : {}) },
    });
  }
  // 펫 (GDD 90장): 가진 펫, 1마리만 데리고 다닌다 — 이 종족 펫 목록(종족 설정 pets, C.569) 안에서만
  for (const id of PET_IDS.filter((x) => faction.pets.includes(x))) {
    const o = save.shared.pets.owned[id];
    if (!o) continue;
    const on = save.shared.pets.active === id || save.shared.pets.active2 === id; // 2번째 칸 (C.506)
    out.push({ id, category: 'pet', name: petName(id, faction), count: 1, detail: `${on ? '데리고 다니는 중 · ' : ''}${petUniqueText({ id, level: affinityOf(o.laps), up: o.up }, faction)}`, action: on ? 'leave' : 'take', lock: save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : null });
  }
  // 스킨·꾸밈: 가진 것 (이 종족이 입을 수 있는 스킨만), 끼기·빼기
  for (const c of COSMETIC_ITEMS) {
    if (!save.shared.cosmetics.includes(c.id) || (c.category === 'skin' && !canWear(save.factionId, c.look))) continue;
    if (c.category === 'device' && !shopVisible(c, save.shared.cosmetics, files) && !c.free) continue;
    const worn = isWorn(save, c);
    out.push({ id: c.id, category: 'skin', name: cosmeticName(c, faction), count: 1, detail: worn ? '착용 중' : '보유', action: worn ? 'unequip' : 'equip', lock: null, cosmeticCategory: c.category });
  }
  // 타일: 가진 타일 보기 (덱 없음 — 원정 배치 화면에서 전부 보고 놓는다)
  for (const t of deckTilesFor(save.factionId)) {
    const n = save.tiles.collection[t.id] ?? 0;
    if (n > 0) out.push({ id: t.id, category: 'tile', name: tileName(t.id, save.factionId), count: n, detail: '', action: null, lock: null });
  }
  // 기타: 노력치 초기화권·노력치 책 (GDD 8-1 v6.266, C.582) — 누르면 사용 창(능력치 고르기 → 게이지/숫자 → 미리보기 → 확인), 둥지에서만
  for (const id of EV_ITEM_IDS) {
    const n = save.shared.items[id] ?? 0;
    if (n > 0) out.push({ id, category: 'etc', name: evItemName(id, faction), count: n, brief: evItemBrief(id, faction), detail: evItemText(id, faction), action: 'use', lock: evItemLock(save) });
  }
  // 기타: 영웅 장비 설계도 (C.681) — 대장장이 [장비 제작]에서 쓴다(여기선 보기만)
  for (const id of BLUEPRINT_IDS) {
    const n = save.shared.items[id] ?? 0;
    const c = blueprintCost(id);
    if (n > 0 && c) out.push({ id, category: 'etc', name: blueprintName(id, faction), count: n, brief: `골드 ${numText(c.gold)}`, detail: `${BLUEPRINT_DESC}\n제작 재료: ${matsText(c.mats)} · 골드 ${numText(c.gold)}`, action: null, lock: null });
  }
  // 기타: 제련석·각인석 (C.583, GDD 9-1 v6.269 — 고유 무기 강화·각인 재료. 쓰는 곳은 장비 탭 무기 칸)
  if (save.shared.refineStones > 0) out.push({ id: 'refine-stone', category: 'etc', name: faction.refineStoneName, count: save.shared.refineStones, detail: refineDesc(faction.weaponName), action: null, lock: null });
  for (const [id, n] of Object.entries(save.shared.engraves)) {
    if (n > 0) out.push({ id, category: 'etc', name: engraveName(id, faction), count: n, detail: engraveDesc(faction.weaponName, engraveGradeName(id)), action: null, lock: null });
  }
  // 기타: 수련권
  if (save.training.tickets > 0) out.push({ id: 'training-ticket', category: 'etc', name: getGoldItem('training-ticket')?.name ?? '수련권', count: save.training.tickets, detail: TICKET_DESC, action: null, lock: null });
  for (const e of out) { const f = itemFlavor(e.id); if (f) e.flavor = f; } // 설명 문구 (C.815)
  return out.sort((a, b) => ITEM_CATEGORIES.indexOf(a.category) - ITEM_CATEGORIES.indexOf(b.category));
}

export type InventoryResult = { ok: true; detail: string; /** 과식 패널티를 받음 (C.915, GDD 3-5 v6.631) */ overfed?: boolean; /** 이 사용으로 풀린 상태이상 이름 (GDD 234장 1 — 이것만 알림) */ cured?: string[] } | { ok: false; reason: string };

/** 지금 걸린 상태이상 (빈사·쇠약·피곤 — 사망은 물건으로 못 푼다) */
function statusesOf(save: Pick<SaveData, 'nest'>): (keyof typeof CARE_STATUS_NAMES)[] {
  const n = save.nest;
  return [...(n.collapsed ? ['collapsed' as const] : []), ...(n.weakened ? ['weak' as const] : []), ...(n.tired ? ['tired' as const] : [])];
}

/** 쓰기 전·후 상태를 견줘 풀린 상태이상 이름 (GDD 234장 1) */
function curedNames(before: (keyof typeof CARE_STATUS_NAMES)[], save: Pick<SaveData, 'nest'>): string[] {
  const now = statusesOf(save);
  return before.filter((k) => !now.includes(k)).map((k) => CARE_STATUS_NAMES[k]);
}

/** 과식 안내 (C.915, GDD 3-5 v6.631 — 합니다체, provisional): 제목 · 내용(교감 −n · 다음 모험 최대 체력 −m%) */
export const OVERFED_TITLE = '과식했습니다';
export function overfedDetail(): string {
  const O = BALANCE.provisional.nest.overfeed;
  return `교감 −${O.bondLoss} · 다음 모험 최대 체력 −${Math.round(O.maxHpCut * 100)}%`;
}
/** 과식 알림 띠 한 줄 (띠는 한 줄이라 meta 가 툴팁으로 숨는다 — 패널티를 제목에 같이) */
export function overfedToastTitle(): string {
  return `${OVERFED_TITLE} · ${overfedDetail()}`;
}

/** 보관함에서 쓴다: 먹이(`food-<종류>`) = 먹이 주기, 소모품 = 효과를 지금 캐릭터에 바로. 실패하면 아무것도 바뀌지 않는다 */
export function useInventoryItem(save: SaveData, faction: FactionConfig, id: string): InventoryResult {
  if (id.startsWith('food-')) {
    const f = id.slice(5) as FoodId;
    if (!(FOOD_IDS as readonly string[]).includes(f)) return { ok: false, reason: '모르는 음식입니다' };
    if (save.activeExpedition != null) return { ok: false, reason: '모험 중인 캐릭터에는 못 씁니다' };
    if (save.nest.dead) return { ok: false, reason: `${CARE_STATUS_NAMES.dead} — 부활만 할 수 있습니다` };
    const before = statusesOf(save);
    const fed = feedNest(save, f);
    if (!fed) return { ok: false, reason: '먹을 것이 없습니다' };
    if (fed === 'overfed') return { ok: true, detail: overfedDetail(), overfed: true }; // 과식 (C.915): 먹이는 먹었다 — 패널티 안내
    return { ok: true, detail: `${faction.fullnessName} ${Math.max(0, 100 - Math.round(save.nest.hunger))}`, cured: curedNames(before, save) }; // 화면은 배부름 = 100 − 허기 (C.63, GDD 100장 #58)
  }
  const e = consumableEffect(id);
  if (!e || (save.shared.items[id] ?? 0) <= 0) return { ok: false, reason: '가진 소모품이 아닙니다' };
  const lock = consumableLock(save, id, faction);
  if (lock) return { ok: false, reason: lock };
  const before = statusesOf(save);
  if (e.heal !== undefined) {
    const from = homeHpOf(save.nest);
    healHomeHp(save.nest, e.heal); // 빈사면 상한(10%)까지만 (GDD 3-6)
    const to = homeHpOf(save.nest);
    takeItem(save, id);
    logHomeHeal(save, { at: Date.now(), kind: 'item', itemId: id, hpFrom: Math.round(from * 100) / 100, hpTo: Math.round(to * 100) / 100 }); // 런 로그 (GDD 16-2)
    return { ok: true, detail: `체력 ${Math.round(to * 100)}%`, };
  }
  if (e.medicine) {
    cureNest(save, e.medicine);
    takeItem(save, id);
    return { ok: true, detail: `${medicineStatusName(e.medicine)} 풀림`, cured: curedNames(before, save) };
  }
  save.nest.risk = Math.max(kitRiskFloorOf(save.transcendentId), save.nest.risk - e.risk); // 정화제도 리스크 최솟값 밑으로 안 감 (GDD 12-4 v6.054 아이젠 20)
  save.nest.condition = Math.min(COND_MAX, save.nest.condition + e.condition);
  if (e.cure) save.nest.weakened = false;
  takeItem(save, id);
  return { ok: true, detail: `${faction.riskGaugeName} ${Math.round(save.nest.risk)} · 컨디션 ${Math.round(save.nest.condition)}`, cured: curedNames(before, save) };
}

/** 방 체력이 이미 상한이면 회복 물건을 쓰지 않는다 (물건 소모 없음). 빈사면 상한 = 최대 체력 10% (GDD 3-6·5절 v6.491) */
export const HEAL_FULL_LOCK = '체력 이미 가득';
export const HEAL_DYING_CAP_LOCK = `${CARE_STATUS_NAMES.collapsed} 중에는 체력 ${Math.round(BALANCE.provisional.nest.care.dying.hpFraction * 100)}%까지만 찹니다`;
function healRoomLock(save: Pick<SaveData, 'nest'>): string | null {
  if (homeHpOf(save.nest) < homeHpCap(save.nest) - 1e-9) return null;
  return save.nest.collapsed ? HEAL_DYING_CAP_LOCK : HEAL_FULL_LOCK;
}

/** 회복 물건 효과 한 줄 (GDD 144장): 회복량 · 쓰는 곳 */
export function healItemText(id: string): string {
  const f = healItemFraction(id);
  return f === null ? '' : `체력 ${f >= 1 ? '가득' : `+${Math.round(f * 100)}%`}`; // 효과만 (C.651)
}

/** 원정 걷기 중 회복 물건 쓰기 (GDD 144장 3): 가방에서 하나 써서 이어 가는 체력(최대 체력 대비)을 채운다. 빈사 원정은 최대 체력이 이미 줄어 있어 그 안에서 찬다.
 *  못 쓰면 이유. 쓰면 전·후 체력 비율 */
export function useHealItemOnWalk(save: SaveData, exp: { hpFraction?: number; status?: string; pet?: PetCarry | null }, id: string): { ok: true; from: number; to: number } | { ok: false; reason: string } {
  const f0 = healItemFraction(id);
  const f = f0 === null ? null : f0 * (1 + petTraitSum(exp.pet).heal); // 회복력 공통 특성 (GDD 9-4 v6.377, C.650)
  if (f === null) return { ok: false, reason: '회복 물건이 아닙니다' };
  if ((save.shared.items[id] ?? 0) <= 0) return { ok: false, reason: '가진 물건이 아닙니다' };
  const from = Math.min(1, Math.max(0, exp.hpFraction ?? 1));
  if (from >= 1 - 1e-9) return { ok: false, reason: '체력 이미 가득' };
  const to = Math.min(1, from + f);
  exp.hpFraction = to;
  takeItem(save, id);
  logHomeHeal(save, { at: Date.now(), kind: 'item', itemId: id, hpFrom: Math.round(from * 100) / 100, hpTo: Math.round(to * 100) / 100 }); // 런 로그 (GDD 9장)
  return { ok: true, from, to };
}

/** 모험 중 소모품 (GDD 212장 1·2): 쓸 수 있는 것 = 소모품 칸에 끼운 1개뿐, 걷기·전투 어디서든 바퀴당 1번. 원정 상태 중 이 규칙이 보는 칸 */
export type LapItemExp = Pick<ExpeditionState, 'lap' | 'lapItems'> & { hpFraction?: number; phase?: string; pet?: PetCarry | null; branch?: ExpeditionState['branch'] } & Partial<Pick<ExpeditionState, 'stage' | 'tutorial' | 'raid'>>;

/** 끼운 소모품이 회복 소모품인가 (회복력 공통 특성 추가 사용, C.650) */
const isHealItem = (id: string | null): boolean => id !== null && healItemFraction(id) !== null;

/** 바퀴 끝 창이 있는 모험인가 — 스토리·토벌전은 없어 출발 전 장비 화면에서만 끼운다 (GDD 6-17) */
const hasLapEnd = (exp: LapItemExp): boolean => hasLaps(exp) && !exp.raid;
/** 소모품 칸이 비었을 때·칸 밖 물건을 눌렀을 때 한 줄 — 갈아 끼우는 곳은 그 모험에 실제로 있는 화면만 적는다 */
export const slotEmptyText = (exp: LapItemExp): string => `소모품 칸이 비었습니다 — ${hasLapEnd(exp) ? '바퀴 끝 창에서' : '출발 전에 장비 화면에서'} 착용합니다`;
export const slotOnlyText = (exp: LapItemExp): string => `소모품 칸에 착용한 것만 씁니다 — ${hasLapEnd(exp) ? '바퀴 끝 창에서' : '출발 전에 장비 화면에서'} 바꿉니다`;

/** 모험 중 끼운 소모품을 지금 못 쓰는 이유 (GDD 212장 1·2). 쓸 수 있으면 null — 칸이 비었음 · 다 떨어짐 · 이번 바퀴에 이미 씀 */
export function lapItemLock(save: Pick<SaveData, 'shared'>, exp: LapItemExp): string | null {
  const id = save.shared.battleItem;
  if (!id) return slotEmptyText(exp);
  if ((save.shared.items[id] ?? 0) <= 0) return `${consumableName(id)} — 다 떨어졌습니다`;
  if (lapItemUsed(exp, isHealItem(id))) return lapUsedText(exp);
  return null;
}

/** 이번 바퀴에 끼운 소모품을 썼을 때 이유 한 줄 (걷기 가방·전투 [소모품] 같은 말, GDD 212장 2) */
export const LAP_ITEM_USED = '이번 바퀴에 이미 썼습니다 — 다음 바퀴에 다시 1번';
/** 바퀴 없는 모험(스토리·튜토리얼·토벌전) — 모험 전체에서 1번 */
export const RUN_ITEM_USED = '이번 모험에 이미 썼습니다';
const lapUsedText = (exp: LapItemExp): string => (hasLapEnd(exp) ? LAP_ITEM_USED : RUN_ITEM_USED);

/** 걷기 중 가방에서 쓰기 (GDD 144장 3 + 212장 1·2): 소모품 칸에 끼운 회복 물건만, 이번 바퀴에 아직 안 썼을 때. 쓰면 바퀴 사용을 남긴다(런 로그 lapItems) */
export function useSlotItemOnWalk(save: SaveData, exp: LapItemExp, id: string): { ok: true; from: number; to: number } | { ok: false; reason: string } {
  if (save.shared.battleItem !== id) return { ok: false, reason: slotOnlyText(exp) };
  const lock = lapItemLock(save, exp);
  if (lock) return { ok: false, reason: lock };
  if (healItemFraction(id) === null) return { ok: false, reason: '전투 중에만 씁니다' }; // 각성제 등
  const r = useHealItemOnWalk(save, exp, id);
  if (r.ok) markLapItem(exp, id, 'walk', true);
  return r;
}

/** 모험 소모품 칸 상태 한 줄 (걷기 가방 머리·바퀴 끝 창, GDD 212장 2·3): "중형 회복약 ×2 · 이번 바퀴 1번" · "이번 바퀴에 썼다" · "비었다" */
export function lapItemLine(save: Pick<SaveData, 'shared'>, exp: LapItemExp, when = hasLapEnd(exp) ? '이번 바퀴' : '이번 모험'): string {
  const id = save.shared.battleItem;
  if (!id) return slotEmptyText(exp);
  const n = save.shared.items[id] ?? 0;
  const head = `${consumableName(id)} ×${n}`;
  if (n <= 0) return `${head} · 다 떨어졌습니다`;
  const left = lapItemUsesLeft(exp, isHealItem(id));
  return left <= 0 ? `${head} · ${lapUsedText(exp)}` : `${head} · ${when} ${exp.branch ? 1 : left}번 쓸 수 있습니다`;
}

/** 출발 때 빈 소모품 칸 자동 채움 (GDD 193장 6 → 212장 4: 모험 중 자동 채움·고르기는 없고 출발 때 빈 칸일 때만). 넣었으면 true */
export function departFillBattleSlot(save: Pick<SaveData, 'shared'>): boolean {
  if (!battleSlotEmpty(save)) return false;
  const best = bestBattleItem(save);
  return best !== null && fillBattleSlot(save, best);
}

/** 전투에서 끼운 소모품을 썼다 (GDD 212장 2): 1개 줄이고 이번 바퀴 사용을 남긴다 */
export function spendLapItem(save: Pick<SaveData, 'shared'>, exp: LapItemExp, id: string): void {
  spendBattleItem(save, id);
  markLapItem(exp, id, 'battle', isHealItem(id));
}

/** 바퀴 끝 창(다음 바퀴 준비)에서 소모품 칸 바꿔 끼우기·빼기 (GDD 212장 3): 둥지 칸 도착(nest-choice) 때만, null = 빼기. 가진(1개 이상) 전투 소모품만 넣는다. 바꿨으면 true */
export function setLapItem(save: SaveData, exp: LapItemExp, id: string | null): boolean {
  if (exp.phase !== 'nest-choice') return false;
  if (id !== null && (!BATTLE_ITEM_IDS.includes(id) || (save.shared.items[id] ?? 0) <= 0)) return false;
  if (save.shared.battleItem === id) return false;
  save.shared.battleItem = id;
  return true;
}

/** 보관함 소모품 하나 쓰기 */
function takeItem(save: SaveData, id: string): void {
  save.shared.items[id] = (save.shared.items[id] ?? 1) - 1;
  if (save.shared.items[id]! <= 0) delete save.shared.items[id];
}

// ── 노력치 초기화권·노력치 책 (GDD 8-1 v6.266, C.582) ──

/** 노력치 품목 이름: 초기화권 = 상점 데이터 이름, 책 = 종족 설정 evBookNames */
export function evItemName(id: string, faction: Pick<FactionConfig, 'evBookNames'>): string {
  const it = evItemOf(id);
  if (!it) return id;
  return it.kind === 'book' ? faction.evBookNames[it.stat] : getGoldItem(id)?.name ?? id;
}

/** 노력치 품목 효과 한 줄 (상세 창·상점) */
export function evItemText(id: string, faction: Pick<FactionConfig, 'id'>): string {
  const it = evItemOf(id);
  if (!it) return '';
  return evItemEffectText(id, faction.id); // 효과 + 괄호 제한만 (C.676)
}

/** 노력치 품목 짧은 한 줄 (가방 카드) */
export function evItemBrief(id: string, faction: Pick<FactionConfig, 'id'>): string {
  const it = evItemOf(id);
  if (!it) return '';
  if (it.kind === 'resetAll') return '모든 능력치 노력치 0';
  if (it.kind === 'traitReset') return '특성 칸 1개 비우기';
  return it.kind === 'book' ? `${statName(it.stat, faction.id)} 노력치 +${it.step}` : `고른 능력치 노력치 −${it.step}`;
}

/** 노력치 품목을 지금 못 쓰는 이유: 둥지(가방)에서만 — 원정 중 불가 */
export function evItemLock(save: Pick<SaveData, 'activeExpedition' | 'factionId'>): string | null {
  return save.activeExpedition != null ? `모험 중에는 못 씁니다 — ${getFaction(save.factionId).nestName}에서 씁니다` : null;
}

/** 사용 창 미리보기: 고른 능력치에 count 개를 쓰면 — 노력치·능력치 쓰기 전·후, 한 번에 쓸 수 있는 최대 */
export function evItemPreview(save: SaveData, id: string, stat: StatId, count: number): { max: number; count: number; delta: number; evBefore: number; evAfter: number; statBefore: number; statAfter: number } {
  const it = evItemOf(id);
  const s = it?.kind === 'book' ? it.stat : stat;
  const max = evItemMaxUse(save.evolution, id, s, save.shared.items[id] ?? 0);
  const n = Math.max(0, Math.min(max, Math.floor(count)));
  const bonus = statBonusOf(save).total;
  const evBefore = save.evolution.ev[s];
  const statBefore = currentStats(save.evolution, save.factionId, bonus)[s];
  const after = structuredClone(save.evolution);
  const delta = applyEvItem(after, id, s, n);
  return { max, count: n, delta, evBefore, evAfter: after.ev[s], statBefore, statAfter: currentStats(after, save.factionId, bonus)[s] };
}

/** 노력치 품목을 count 개 쓴다 (사용 창 확인): 가진 수·최대·둥지만 다시 확인 → 노력치 반영 · 가방에서 빼기 · 런 로그 evItems 'use'. 실패하면 아무것도 안 바뀐다 */
export function useEvItems(save: SaveData, id: string, stat: StatId, count: number, nowMs: number = Date.now()): { ok: true; delta: number; count: number } | { ok: false; reason: string } {
  const it = evItemOf(id);
  if (!it || it.kind === 'traitReset') return { ok: false, reason: '노력치 품목이 아닙니다' };
  const lock = evItemLock(save);
  if (lock) return { ok: false, reason: lock };
  if (it.kind === 'resetAll') {
    // 노력치 전체 초기화권 (코딩393, GDD 8-1 v6.413): 한 장 = 모든 능력치 상한에 세는 노력치 0
    if ((save.shared.items[id] ?? 0) < 1) return { ok: false, reason: '가진 것이 없습니다' };
    if (evItemMaxUse(save.evolution, id, stat, 1) < 1) return { ok: false, reason: '깎을 노력치가 없습니다' };
    const before = evTotal(evCounted(save.evolution));
    const delta = applyEvItem(save.evolution, id, stat, 1);
    takeItem(save, id);
    (save.runLog.evItems ??= []).push({ at: nowMs, factionId: save.factionId, kind: 'use', itemId: id, stat: 'all', count: 1, delta, before });
    return { ok: true, delta, count: 1 };
  }
  const s = it.kind === 'book' ? it.stat : stat;
  const n = Math.floor(count);
  const max = evItemMaxUse(save.evolution, id, s, save.shared.items[id] ?? 0);
  if (n < 1) return { ok: false, reason: '쓸 개수를 고르세요' };
  if (max < 1) return { ok: false, reason: it.kind === 'book' ? '노력치 상한 — 더 오르지 않습니다' : '깎을 노력치가 없습니다' };
  if (n > max) return { ok: false, reason: `한 번에 최대 ${max}개` };
  const before = save.evolution.ev[s];
  const delta = evItemDelta(save.evolution, id, s, n);
  applyEvItem(save.evolution, id, s, n);
  save.shared.items[id] = (save.shared.items[id] ?? 0) - n;
  if (save.shared.items[id]! <= 0) delete save.shared.items[id];
  (save.runLog.evItems ??= []).push({ at: nowMs, factionId: save.factionId, kind: 'use', itemId: id, stat: s, count: n, delta, before });
  return { ok: true, delta, count: n };
}

/** 특성 초기화권으로 비울 수 있는 특성 (코딩393, GDD 8-6): 못 쓰면 이유 */
export function traitResetChoices(save: SaveData): { ok: true; ids: string[] } | { ok: false; reason: string } {
  if ((save.shared.items[TRAIT_RESET_ID] ?? 0) < 1) return { ok: false, reason: '가진 것이 없습니다' };
  const lock = evItemLock(save);
  if (lock) return { ok: false, reason: lock };
  const ids = traitResetTargets(save.evolution);
  return ids.length > 0 ? { ok: true, ids } : { ok: false, reason: '비울 특성이 없습니다' };
}

/** 특성 초기화권을 쓴다 (사용 창 확인): 둥지에서만 · 고른 특성 칸 1개 비우기 → 가방에서 1장 빼기 · 런 로그 traitResets + evItems 'use'. 실패하면 아무것도 안 바뀐다 */
export function useTraitReset(save: SaveData, id: string, nowMs: number = Date.now()): { ok: true; id: string } | { ok: false; reason: string } {
  const c = traitResetChoices(save);
  if (!c.ok) return c;
  const r = applyTraitReset(save.evolution, id);
  if (!r.ok) return r;
  takeItem(save, TRAIT_RESET_ID);
  (save.runLog.traitResets ??= []).push({ at: nowMs, factionId: save.factionId, id });
  (save.runLog.evItems ??= []).push({ at: nowMs, factionId: save.factionId, kind: 'use', itemId: TRAIT_RESET_ID, stat: 'trait', count: 1, delta: 0, before: 0 });
  return { ok: true, id };
}

/** 약 상태 이름 (GDD 102장, 두 종족 공통) */
export function medicineStatusName(c: MedicineCure): string {
  return c === 'collapsed' ? CARE_STATUS_NAMES.collapsed : c === 'weak' ? CARE_STATUS_NAMES.weak : CARE_STATUS_NAMES.tired;
}

/** 그 약이 지금 쓸모 있나 (그 상태에 걸려 있다) */
function medicineNeeded(save: Pick<SaveData, 'nest'>, c: MedicineCure): boolean {
  return c === 'collapsed' ? save.nest.collapsed : c === 'weak' ? save.nest.weakened : save.nest.tired;
}

/** 보관함에서 끼기 (스킨·꾸밈, 지금 트랙). 가진 것만 */
export function equipInventoryItem(save: SaveData, id: string): boolean {
  return wearCosmetic(save, id);
}

/** 보관함에서 빼기 (그 분류를 기본으로) */
export function unequipInventoryItem(save: SaveData, id: string): boolean {
  const c = getCosmetic(id);
  if (!c || !isWorn(save, c)) return false;
  unwearCategory(save, c.category);
  return true;
}

// ── 펫 (GDD 90장, C.144 가칭) ──

/** 펫 이름 (종족 설정 petNames, 없으면 id) */
export function petName(id: string, faction: Pick<FactionConfig, 'petNames'>): string {
  return faction.petNames?.[id] ?? id;
}

const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

/** 펫 고유 특성 이름 (GDD 9-4 v6.386, C.659 — 종류별, 종족 무관). statName 은 종족 표시 이름 */
export function petUniqueName(id: string, factionId: string): string {
  switch (getPet(id)?.unique) {
    case 'aspd': return '공격 속도 증가';
    case 'atk': return `${statName('atk', factionId)} 증가`;
    case 'int': return `${statName('int', factionId)} 증가`;
    case 'allelem': return '모든 속성 강화';
    case 'spawn': return '블록 생성';
    case 'shield': return '공격 무시 방어막';
    case 'echo': return '따라 쓰기';
    case 'heal': return '체력 회복';
    case 'reward': return '모험 보상 증가';
    case 'seek': return '탐색';
    default: return '';
  }
}

/** 펫 고유 특성 한 줄 (그 친밀도·강화 기준): 버프면 'n초마다 m초 동안 +%' */
export function petUniqueText(carry: Pick<PetCarry, 'id' | 'level' | 'up'>, faction: { id: string }): string {
  const n = petUniqueNumbers(carry);
  if (!n) return '';
  const sec = (v: number) => `${Math.round(v * 10) / 10}초`;
  const buff = (what: string) => `${sec(n.every)}마다 ${sec(n.duration)} 동안 ${what} +${pct(n.value)}`;
  switch (n.kind) {
    case 'aspd': return buff('공격 속도');
    case 'atk': return buff(statName('atk', faction.id));
    case 'int': return buff(statName('int', faction.id));
    case 'allelem': return buff('모든 속성 피해');
    case 'spawn': return `${sec(n.every)}마다 블록 1개 생성`;
    case 'shield': return `${sec(n.every)}마다 공격 무시 방어막 — 적 일반 공격 1번 무효(강공격은 못 막음, 1개까지)`;
    case 'echo': return `${sec(n.every)}마다 따라 쓰기 +1(최대 ${n.cap}) — 내가 블록을 쓰면 1번 써서 그 피해의 ${pct(n.value)} 추가`;
    case 'heal': return `${sec(n.every)}마다 최대 체력 ${pct(n.value)} 회복`;
    case 'reward': return `모험 보상(골드·먹이) +${pct(n.value)}`;
    case 'seek': return `우라하라 확률 +${pct(n.value)} · 바퀴 끝 타일 +1장 ${pct(n.value2)}`;
    default: return '';
  }
}

/** 고유 특성 속도 강화(④)가 바꾸는 것 (펫마다): 주기·유지 시간 · 주기 · 둘째 수치 · 없음 */
export function petUniqueSpeedName(id: string): string | null {
  const sp = BALANCE.provisional.pets.unique[id]?.speed;
  return sp === 'both' ? '주기↓·유지↑' : sp === 'period' ? '주기↓' : sp === 'value2' ? '타일 확률' : null;
}

/** 고유 특성 수치 강화(③)가 있는 펫인가 (요루이치·까마귀 = 없음 — 수치가 없는 효과) */
export function petUniqueHasValue(id: string): boolean {
  const r = BALANCE.provisional.pets.unique[id];
  return !!r && !r.noValue;
}

/** 펫 효과 한 줄 (그 친밀도 기준, 강화 0 — 옛 부르는 곳 호환) */
export function petEffectText(id: string, level: number, faction: Pick<FactionConfig, 'riskGaugeName'> & { id: string }): string {
  return petUniqueText({ id, level }, faction);
}

/** 공통 특성 이름 (C.650): '불 피해' · '힘' · '회복력' · '받는 피해 감소' · '부활' */
export function petTraitName(kind: string, factionId: string): string {
  const g = petTraitGroup(kind);
  if (g === 'elem') return `${elementName(kind.slice(5), factionId)} 피해`;
  if (g === 'stat') return statName(kind.slice(5) as StatId, factionId);
  if (g === 'flat') return `작은 ${statName(kind.slice(5) as StatId, factionId)}`; // provisional 이름
  return g === 'heal' ? '회복력' : g === 'taken' ? '받는 피해 감소' : g === 'revive' ? '부활' : kind;
}

/** 공통 특성 효과 한 줄 (그 강화 기준) */
export function petTraitText(kind: string, plus: number, factionId: string): string {
  const v = petTraitValue(kind, plus);
  const g = petTraitGroup(kind);
  if (g === 'elem') return `${elementName(kind.slice(5), factionId)} 속성 공격 피해 +${pct(v)}`;
  if (g === 'stat') return `${statName(kind.slice(5) as StatId, factionId)} +${pct(v)}`;
  if (g === 'flat') return `${statName(kind.slice(5) as StatId, factionId)} +${v}`;
  if (g === 'heal') {
    const n = petHealItemsOf(plus);
    return `회복량 +${pct(v)}${n > 0 ? ` · 회복 소모품 ${n}개 더 쓸 수 있음` : ` · +${BALANCE.provisional.pets.common.healItemEvery}부터 회복 소모품 1개 더`}`;
  }
  if (g === 'taken') return `받는 피해 −${pct(v)}`;
  if (g === 'revive') return `전투마다 1번, 쓰러지면 최대 체력 ${pct(v)}로 일어남 (한 펫에 1개만)`;
  return '';
}

/** 공통 특성 수치만 (고르기 창 카드·확률 표 — 이름이 옆에 있으니 되풀이하지 않는다) */
export function petTraitBrief(kind: string, plus: number, factionId: string): string {
  const g = petTraitGroup(kind);
  const v = pct(petTraitValue(kind, plus));
  if (g === 'flat') return petTraitText(kind, plus, factionId).replace(/^.* /, '');
  return g === 'revive' ? `체력 ${v}` : g === 'taken' ? `−${v}` : `+${v}`;
}

/** 펫 강화 (GDD 9-4 v6.377, C.650): 골드, 실패 없음. 막히면 이유. 런 로그 pets upgrade */
export function upgradePetWithGold(save: SaveData, id: string, key: PetUpKey, nowMs: number = Date.now()): { ok: true; level: number } | { ok: false; reason: string } {
  const o = save.shared.pets.owned[id];
  if (!o) return { ok: false, reason: '없는 펫입니다' };
  if (save.activeExpedition != null) return { ok: false, reason: '모험 중에는 강화할 수 없습니다' };
  if (key === 'uniq' && petUniqTracks(id) === 0) return { ok: false, reason: '이 펫의 고유 특성은 강화가 없습니다' };
  const cost = petUpgradeCost(key, o.up[key], id);
  if (cost === null) return { ok: false, reason: '최대 강화' };
  if (save.shared.tradeCoins < cost) return { ok: false, reason: `골드가 ${numText(cost - save.shared.tradeCoins)} 모자랍니다` };
  if (!upgradePet(save.shared.pets, id, key)) return { ok: false, reason: '최대 강화' };
  save.shared.tradeCoins -= cost;
  save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'upgrade', petId: id, up: key, level: o.up[key], gold: cost });
  return { ok: true, level: o.up[key] };
}

/** 펫 일괄 강화 (C.820 GDD 9-4 v6.538 — 사용자 2026-12-10 "펫 강화 버튼 만들어서, 누르면 그냥 일괄로 강화되게 해라"): 축마다 목표 단계까지 한 번에.
 *  합계 골드가 모자라면 아무것도 안 함. 런 로그 = 단계마다 upgrade 한 줄(옛 기록과 같은 꼴) */
export function upgradePetBulk(save: SaveData, id: string, targets: Partial<Record<PetUpKey, number>>, nowMs: number = Date.now()): { ok: true; gold: number } | { ok: false; reason: string } {
  const o = save.shared.pets.owned[id];
  if (!o) return { ok: false, reason: '없는 펫입니다' };
  if (save.activeExpedition != null) return { ok: false, reason: '모험 중에는 강화할 수 없습니다' };
  let total = 0;
  const steps: [PetUpKey, number][] = [];
  for (const [k, to] of Object.entries(targets) as [PetUpKey, number][]) {
    if (!(to > o.up[k])) continue;
    if (k === 'uniq' && petUniqTracks(id) === 0) return { ok: false, reason: '이 펫의 고유 특성은 강화가 없습니다' };
    const c = petUpgradeCostTo(k, o.up[k], to, id);
    if (c === null) return { ok: false, reason: '최대 강화를 넘습니다' };
    total += c;
    steps.push([k, to]);
  }
  if (steps.length === 0) return { ok: false, reason: '올릴 것이 없습니다' };
  if (save.shared.tradeCoins < total) return { ok: false, reason: `골드가 ${numText(total - save.shared.tradeCoins)} 모자랍니다` };
  for (const [k, to] of steps) while (o.up[k] < to) {
    const cost = petUpgradeCost(k, o.up[k], id)!;
    upgradePet(save.shared.pets, id, k);
    save.shared.tradeCoins -= cost;
    save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'upgrade', petId: id, up: k, level: o.up[k], gold: cost });
  }
  return { ok: true, gold: total };
}

/** 공통 특성 강화: 같은 특성 enhanceSame 개 + 골드, 실패 없음 (GDD 9-4, 사용자 2026-12-22). 런 로그 traitEnhance */
export function enhancePetTraitWithGold(save: SaveData, uid: string, nowMs: number = Date.now()): { ok: true; plus: number } | { ok: false; reason: string } {
  const t = save.shared.pets.traits.find((x) => x.uid === uid);
  if (!t) return { ok: false, reason: '없는 특성입니다' };
  if (save.activeExpedition != null) return { ok: false, reason: '모험 중에는 강화할 수 없습니다' };
  const cost = petTraitEnhanceCost(t.plus);
  if (cost === null) return { ok: false, reason: `최대 강화 (+${BALANCE.provisional.pets.common.maxPlus})` };
  if (petTraitMaterials(save.shared.pets, uid) < BALANCE.provisional.pets.common.enhanceSame) return { ok: false, reason: '같은 특성이 모자랍니다' };
  if (save.shared.tradeCoins < cost) return { ok: false, reason: `골드가 ${numText(cost - save.shared.tradeCoins)} 모자랍니다` };
  if (!enhancePetTrait(save.shared.pets, uid)) return { ok: false, reason: '최대 강화' };
  save.shared.tradeCoins -= cost;
  save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'traitEnhance', petId: '', trait: t.kind, uid, level: t.plus, gold: cost });
  return { ok: true, plus: t.plus };
}

/** 공통 특성 끼기·빼기 (uid null = 빼기). 원정 중엔 못 바꾼다. 런 로그 traitEquip/traitUnequip */
export function equipPetTrait(save: SaveData, petId: string, slot: number, uid: string | null, nowMs: number = Date.now()): { ok: true } | { ok: false; reason: string } {
  if (save.activeExpedition != null) return { ok: false, reason: '모험 중에는 바꿀 수 없습니다' };
  const prev = save.shared.pets.owned[petId]?.slots[slot] ?? null;
  const r = setPetTrait(save.shared.pets, petId, slot, uid);
  if (r === 'unique') return { ok: false, reason: '부활은 한 펫에 1개만 착용할 수 있습니다' };
  if (r !== true) return { ok: false, reason: '바꿀 수 없습니다' };
  const t = (u: string) => save.shared.pets.traits.find((x) => x.uid === u)?.kind;
  if (uid) save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'traitEquip', petId, uid, trait: t(uid), slot });
  else if (prev) save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'traitUnequip', petId, uid: prev, trait: t(prev), slot });
  return { ok: true };
}

/** 펫 스킨 (GDD 5절 v6.377): 가진 펫 그림을 1번째 칸 펫 겉모습으로 (null = 그대로). 원정 중엔 못 바꾼다. 런 로그 skin */
export function choosePetSkin(save: SaveData, id: string | null, nowMs: number = Date.now()): boolean {
  if (save.activeExpedition != null) return false;
  if (!setPetSkin(save.shared.pets, id)) return false;
  save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'skin', petId: id ?? '' });
  return true;
}

/** 친밀도 한 줄: "친밀도 2/5" — 바퀴 수 글은 쓰지 않는다 (C.683 GDD 9-4 v6.411, 사용자 2026-12-07 "걸음수 이딴거좀 쓰지마라") */
export function petAffinityText(save: Pick<SaveData, 'shared'>, id: string): string {
  const o = save.shared.pets.owned[id];
  if (!o) return '';
  return `친밀도 ${affinityOf(o.laps)}/${PET_MAX_LEVEL}`;
}

/** 지금 친밀도 단계 안 진행도 0~1 (막대 — 숫자 없이). 최대면 1 */
export function petAffinityProgress(save: Pick<SaveData, 'shared'>, id: string): number {
  const o = save.shared.pets.owned[id];
  if (!o) return 0;
  const next = nextAffinityLaps(o.laps);
  if (next === null) return 1;
  const prev = [0, ...BALANCE.provisional.pets.affinityLaps].filter((n) => n <= o.laps).at(-1) ?? 0;
  return next > prev ? Math.max(0, Math.min(1, (o.laps - prev) / (next - prev))) : 0;
}

/** 데리고 가기(id) / 두고 가기(null). 원정 중에는 못 바꾼다. 런 로그 pets take/leave.
 *  펫 칸이 2개(진화체 펫 칸 +1, GDD 8-7 1차 추성 C.506)이고 1번째 칸이 차 있으면 빈 2번째 칸에 넣는다. 두고 가기(null)는 1번째 칸 */
export function choosePet(save: SaveData, id: string | null, nowMs: number = Date.now()): boolean {
  if (save.activeExpedition != null) return false;
  const ps = save.shared.pets;
  if (id !== null && ps.active !== null && ps.active !== id && ps.active2 === null && petSlotsOf(save) >= 2) return choosePet2(save, id, nowMs);
  const prev = ps.active;
  if (!setActivePet(ps, id)) return false;
  if (prev && prev !== ps.active2) save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'leave', petId: prev });
  if (id) save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'take', petId: id });
  return true;
}

/** 2번째 펫 칸 데리고 가기(id) / 두고 가기(null) (C.506). 칸이 없으면 false */
export function choosePet2(save: SaveData, id: string | null, nowMs: number = Date.now()): boolean {
  if (save.activeExpedition != null) return false;
  if (id !== null && petSlotsOf(save) < 2) return false;
  const ps = save.shared.pets;
  const prev = ps.active2;
  if (!setActivePet2(ps, id)) return false;
  if (prev && prev !== ps.active) save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'leave', petId: prev });
  if (id) save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'take', petId: id });
  return true;
}

/** 이 펫이 든 칸 (1·2, 안 데리고 다니면 0) */
export function petSlotOf(save: Pick<SaveData, 'shared'>, id: string): 0 | 1 | 2 {
  const ps = save.shared.pets;
  return ps.active === id ? 1 : ps.active2 === id ? 2 : 0;
}

/** 펫 런 로그 한 건 → 알림 문구 (얻음·친밀도 오름·골드로 바뀜만, 데리고 감·두고 감은 null) */
export function petNoticeOf(rec: PetRecord, faction: Pick<FactionConfig, 'petNames' | 'riskGaugeName' | 'id'>): { eyebrow: string; title: string; meta?: string } | null {
  const name = petName(rec.petId, faction);
  switch (rec.kind) {
    case 'get': return { eyebrow: '펫', title: `새 펫: ${name}`, meta: `${rec.source === 'evolution' ? '첫 진화 선물' : rec.source === 'rebirth' ? '첫 환생 선물' : rec.source === 'wanderer' ? '우라하라' : '모험 바퀴 끝 보상'} · 가방 장비 탭 펫에서 데리고 갑니다` };
    case 'level': return { eyebrow: '펫', title: `${name} 친밀도 ${rec.level}/${PET_MAX_LEVEL}`, meta: petEffectText(rec.petId, rec.level ?? 1, faction) };
    case 'dupGold': return { eyebrow: '펫', title: `이미 있는 ${name} → 골드 +${numText(rec.gold ?? 0)}` };
    default: return null;
  }
}

// ── 장비 (GDD 91장, C.150 가칭) ──

const GRADE_ORDER: Record<GearGrade, number> = { legendary: 0, epic: 1, rare: 2, normal: 3 };

/** 보관함 장비 순서: 낀 것(칸 순서) → 등급 높은 것 → 최근 것 */
export function sortedGear(save: Pick<SaveData, 'shared'>): GearItem[] {
  const g = save.shared.gear;
  const worn = GEAR_SLOTS.map((s) => g.equipped[s]).filter((u): u is string => u !== null).map((u) => findGear(g, u)).filter((i): i is GearItem => !!i);
  const rest = g.items.filter((i) => !worn.includes(i)).sort((a, b) => GRADE_ORDER[a.grade] - GRADE_ORDER[b.grade] || b.star - a.star || b.gotAt - a.gotAt);
  return [...worn, ...rest];
}

/** 칸 이름 (종족 설정 gearSlotNames). 같은 이름 칸이 둘이면(장신구 1·2) 뒤에 번호 */
export function gearSlotName(slot: GearSlot, faction: Pick<FactionConfig, 'gearSlotNames'>): string {
  const name = faction.gearSlotNames[slot];
  const same = GEAR_SLOTS.filter((s) => faction.gearSlotNames[s] === name);
  return same.length > 1 ? `${name} ${same.indexOf(slot) + 1}` : name;
}

/** 장비 종류 이름 = 그 종류 첫 칸 이름 (종족 설정) */
export function gearKindName(kind: GearKind, faction: Pick<FactionConfig, 'gearSlotNames'>): string {
  return faction.gearSlotNames[slotsForKind(kind)[0]!];
}

/** 옵션 이름 (GDD 9-1 v6.384): 방어구 5종 '물방·마방·양방·체력·회피' · 장신구 = 능력치 이름 · '올스탯' · 속성 이름 · '올속성' · '블록' · '치명' · '모션' */
export function gearOptName(opt: string, faction: Pick<FactionConfig, 'id'>): string {
  if ((ARMOR_TYPES as readonly string[]).includes(opt)) return ARMOR_TYPE_NAMES[opt as ArmorType];
  if ((STAT_IDS as readonly string[]).includes(opt)) return statName(opt as StatId, faction.id);
  if (opt.startsWith('el:')) return elementName(opt.slice(3), faction.id);
  return ({ allStat: '올스탯', allElem: '올속성', block: '블록', crit: '치명', motion: '모션' } as Record<string, string>)[opt] ?? opt;
}

/** 등급 표시 이름: 장신구 노말 = '일반'(장신구는 일반·영웅·전설, 사용자 2026-12-05) · 나머지는 GEAR_GRADE_NAMES */
export function gearGradeName(it: Pick<GearItem, 'grade' | 'kind'>): string {
  return it.kind === 'accessory' && it.grade === 'normal' ? '일반' : GEAR_GRADE_NAMES[it.grade];
}

/** 장비 이름: "레어 물방 방어구" · "힘 장신구"(일반 장신구) · "영웅 힘 장신구" · 고정 이름이면 "낡은 방어구" · 전설 = 이름 장비 고유 이름 "왕건 +2"(등급은 색·테두리로, GDD 9-1 v6.268) */
export function gearName(it: Pick<GearItem, 'grade' | 'kind'> & { plus?: number; name?: string; legend?: string; opt?: string }, faction: Pick<FactionConfig, 'gearSlotNames' | 'id'>): string {
  const lg = it.legend ? getGearLegend(it.legend) : undefined;
  const opt = it.opt ? `${gearOptName(it.opt, faction)} ` : '';
  // 일반 장신구는 등급 글자 없이 옵션만('힘 장신구', 가칭) — 장신구는 일반·영웅·전설 (사용자 2026-12-05)
  const grade = it.kind === 'accessory' && it.grade === 'normal' ? '' : `${GEAR_GRADE_NAMES[it.grade]} `;
  const own = it.kind === 'armor' && it.grade !== 'legendary' ? armorItemLabel(it.opt, it.grade) : null; // '퀸시 제복(레어)' (GDD 9-1 v6.514)
  return `${lg?.name ?? it.name ?? own ?? `${grade}${opt}${gearKindName(it.kind, faction)}`}${it.plus ? ` +${it.plus}` : ''}`; // 고정 이름(낡은 장비, GDD 243장 3)이 있으면 그것
}

/** 줄 하나 문구 (능력치 = 내 능력치의 %, base 를 주면 실제 오르는 값도): "힘 +12% (+30)" · "치명 +1.5%" · "회피 +2%" · "메인 블록 확률 +3%p" · "받는 피해 −3%" · "불 피해 +7%" · "모든 속성 피해 +3%" */
export function gearLineLabel(k: GearStat, v: number, factionId: string, base?: Stats): string {
  if (isIntStat(k)) return `${statName(k, factionId)} +${pct(v)}${base ? ` (+${Math.round(base[k] * v)})` : ''}`;
  switch (k) {
    case 'crit': return `치명 +${pct(v)}`;
    case 'dodge': return `회피 +${pct(v)}`;
    case 'block': return `메인 블록 확률 +${pct(v)}p`;
    case 'motion': return `모션 시간 −${pct(v)}`;
    case 'taken': return `받는 피해 −${pct(v)}`;
    case 'allElem': return `모든 속성 피해 +${pct(v)}`;
    default: return `${elementName(k.slice(3), factionId)} 피해 +${pct(v)}`;
  }
}

/** 줄 묶음 문구 (다섯 능력치가 같은 값이면 '모든 능력치 +n' 한 줄) */
export function gearLinesText(st: Partial<Record<GearStat, number>>, faction: Pick<FactionConfig, 'id'>, base?: Stats): string {
  const keys = Object.keys(st) as GearStat[];
  const five = GEAR_OPTION_STATS.map((k) => st[k]);
  const all = five.every((v) => v !== undefined && v === five[0]) ? five[0] : undefined;
  const parts: string[] = [];
  if (all !== undefined) parts.push(`모든 능력치 +${pct(all)}`);
  for (const k of keys) if (all === undefined || !(GEAR_OPTION_STATS as readonly string[]).includes(k)) parts.push(gearLineLabel(k, st[k]!, faction.id, base));
  return parts.join(' · ');
}

/** 능력치 줄 문구 (기본 + 랜덤 옵션 합, plus 를 주면 그 단계로) */
export function gearStatText(it: Pick<GearItem, 'stats' | 'plus' | 'extra'>, faction: Pick<FactionConfig, 'id'>, plus?: number, base?: Stats): string {
  return gearLinesText(gearStatsOf(it, plus), faction, base);
}

/** 각인석 특수 효과 문구 (없으면 ''): "조(爪) 블록 피해 +10%" · "강적·보스에게 피해 +8%" · "치명 피해 +0.15배" · "전투 시작 보호막 (최대 체력 3%)" — 장비 특수 효과는 삭제(GDD 9-1 v6.384), 무기 각인석만 */
export function gearSpecialText(it: { special?: { id: string; value: number } | null }, faction: Pick<FactionConfig, 'families'>): string {
  const def = it.special ? getGearSpecial(it.special.id) : undefined;
  if (!def || !it.special) return '';
  const v = it.special.value;
  switch (def.effect) {
    case 'family': return `${faction.families.find((f) => f.id === def.family)?.name ?? def.family} 블록 피해 +${pct(v)}`;
    case 'elite': return `강적·보스에게 피해 +${pct(v)}`;
    case 'critDamage': return `치명 피해 +${Math.round(v * 100) / 100}배`;
    case 'shield': return `전투 시작 보호막 (최대 체력 ${pct(v)})`;
  }
}

/** 카드·상세 한 줄: 줄 문구 */
export function gearLineText(it: Pick<GearItem, 'stats' | 'plus' | 'extra'>, faction: Pick<FactionConfig, 'id' | 'families'>): string {
  return gearStatText(it, faction);
}

function gearLog(save: SaveData, it: Pick<GearItem, 'kind' | 'grade' | 'star'> & { uid?: string }, rec: Omit<GearRecord, 'at' | 'factionId' | 'gearKind' | 'grade' | 'star' | 'uid'>, nowMs: number): void {
  save.runLog.gear.push({ at: nowMs, factionId: save.factionId, gearKind: it.kind, grade: it.grade, star: it.star, ...(it.uid ? { uid: it.uid } : {}), ...rec });
}

/** 장비 끼기 (slot 없으면 빈 칸 → 첫 칸). 원정 중에는 못 바꾼다. 원래 그 칸에 있던 장비는 빠진다. 런 로그 gear equip(빠진 것은 unequip) */
export function equipGearItem(save: SaveData, uid: string, slot?: GearSlot, nowMs: number = Date.now()): GearSlot | null {
  if (save.activeExpedition != null) return null;
  const g = save.shared.gear;
  const it = findGear(g, uid);
  if (!it) return null;
  if (it.kind === 'accessory' && !featureUnlocked(save, 'accessory')) return null; // 잠긴 장신구 칸 (GDD 10절 — 해방 클리어 뒤): 착용 버튼·끌어다 놓기·자동 착용 모두 여기를 지난다
  const target = slot ?? slotsForKind(it.kind).find((s) => g.equipped[s] === null) ?? slotsForKind(it.kind)[0]!;
  const prev = g.equipped[target] ? findGear(g, g.equipped[target]!) : undefined;
  const to = equipGear(g, uid, slot);
  if (!to) return null;
  if (prev && prev.uid !== uid) gearLog(save, prev, { kind: 'unequip', slot: to }, nowMs);
  gearLog(save, it, { kind: 'equip', slot: to }, nowMs);
  return to;
}

/** 장비 빼기 */
export function unequipGearItem(save: SaveData, uid: string, nowMs: number = Date.now()): boolean {
  if (save.activeExpedition != null) return false;
  const g = save.shared.gear;
  const it = findGear(g, uid);
  const slot = equippedSlotOf(g, uid);
  if (!it || !slot || !unequipGear(g, slot)) return false;
  gearLog(save, it, { kind: 'unequip', slot }, nowMs);
  return true;
}

/** 강화 (전설만 — 골드 + 그 장비 재료, 실패 없음, GDD 9-2). 막히면 이유 */
export function enhanceGearItem(save: SaveData, uid: string, nowMs: number = Date.now()): { ok: true; plus: number; gold: number } | { ok: false; reason: string } {
  const it = findGear(save.shared.gear, uid);
  if (!it) return { ok: false, reason: '없는 장비입니다' };
  const cost = enhanceCost(it);
  if (cost === null) return { ok: false, reason: it.legend ? '전설은 공통 효과 줄마다 강화합니다' : maxPlusOf(it.grade) === 0 ? '강화는 전설 장비만 할 수 있습니다' : `최대 강화 (+${BALANCE.provisional.gear.maxPlus})` };
  // 전설 강화 = 그 장비 재료 + 골드 (C.663, 사용자 "제작이랑 이 옵션들 강화에 그 장비 재료가 필요한거") — 이름 장비만 재료를 쓴다
  const mats = enhanceMaterials(it) ?? {};
  const blocked = costBlock(save, mats, cost);
  if (blocked) return { ok: false, reason: blocked };
  const plus = enhanceGear(save.shared.gear, uid)!;
  spendCost(save, mats, cost);
  gearLog(save, it, { kind: 'enhance', plus, gold: cost }, nowMs);
  if (Object.keys(mats).length > 0) (save.runLog.smith ??= []).push({ at: nowMs, factionId: save.factionId, kind: 'enhance', mats, gold: cost, uid, plus, ...(it.legend ? { legend: it.legend } : {}) });
  return { ok: true, plus, gold: cost };
}

/** 팔기 (낀 장비는 못 판다) */
export function sellGearEntry(save: SaveData, uid: string, nowMs: number = Date.now()): number | null {
  const it = findGear(save.shared.gear, uid);
  if (!it) return null;
  const gold = sellGearItem(save.shared.gear, uid);
  if (gold === null) return null;
  save.shared.tradeCoins += gold;
  gearLog(save, it, { kind: 'sell', gold, plus: it.plus }, nowMs);
  return gold;
}

/** 장비 런 로그 → 알림 문구 (얻음·자동 판매만) */
export function gearNoticeOf(rec: GearRecord, faction: Pick<FactionConfig, 'gearSlotNames' | 'id'>): { eyebrow: string; title: string; meta?: string } | null {
  const name = gearName({ grade: rec.grade as GearGrade, kind: rec.gearKind as GearKind, ...(rec.legend ? { legend: rec.legend } : {}) }, faction);
  const where = rec.source === 'shop' ? '상점' : rec.source === 'wanderer' ? '우라하라' : rec.from === 'boss' ? '보스 드롭' : rec.from === 'elite' ? '강적 드롭' : '모험 드롭';
  if (rec.kind === 'get') return { eyebrow: '장비', title: `새 장비: ${name}`, meta: `${where} · ★${rec.star ?? 1}` };
  if (rec.kind === 'autoSell') return { eyebrow: '장비', title: `가방 가득 → ${name} 판매`, meta: `골드 +${numText(rec.gold ?? 0)}` };
  return null;
}

/** 원정 중 드롭 알림 문구 (귀환 전, 런 로그 없이 굴린 값으로) */
export function gearDropText(roll: GearRoll, faction: Pick<FactionConfig, 'gearSlotNames' | 'id' | 'families'>): string {
  return `${gearName(roll, faction)} · ${gearLineText({ ...roll, plus: 0 }, faction)}`;
}

/** 전투용 소모품 품목 id (GDD 108장 3번): 상점 품목 데이터 battle 표시가 있는 것 */
export const BATTLE_ITEM_IDS: readonly string[] = GOLD_ITEMS.filter((g) => g.battle).map((g) => g.id);

/** 가방 카드의 전투 소모품 칸 표시 (GDD 193장 9): 전투 소모품이면 { battleSlot }, 아니면 빈 객체 */
function battleSlotOf(save: Pick<SaveData, 'shared'>, id: string): Pick<InventoryEntry, 'battleSlot'> {
  return BATTLE_ITEM_IDS.includes(id) ? { battleSlot: { inSlot: save.shared.battleItem === id } } : {};
}

/** 전투에 싣는 소모품 칸 효과 (GDD 108장 3번·105장 수정 3): 칸에 든 것이 있고 1개 이상이면 그 효과, 아니면 null (버튼 비활성) */
export function battleItemEffectOf(save: Pick<SaveData, 'shared'>): BattleItemEffect | null {
  const id = save.shared.battleItem;
  const b = id ? BALANCE.provisional.battleItems[id] : undefined;
  if (!id || !b || (save.shared.items[id] ?? 0) <= 0) return null;
  return b.effect === 'heal' ? { id, effect: 'heal', fraction: b.fraction } : { id, effect: 'haste', seconds: b.seconds, spawnMult: b.spawnMult };
}

/** 전투에서 [소모품]을 썼다: 칸의 소모품 1개를 줄인다 (0 이 되어도 칸은 그대로, 흐리게) */
export function spendBattleItem(save: Pick<SaveData, 'shared'>, id: string): void {
  const n = save.shared.items[id] ?? 0;
  if (n <= 1) delete save.shared.items[id];
  else save.shared.items[id] = n - 1;
}

/** 장비 화면 소모품 칸에 넣기·빼기 (GDD 108장 3번): null = 빼기. 전투용이 아니면 false. 원정 중에는 못 바꾼다(장비와 같이). 0개여도 넣어 둘 수 있다(칸은 흐리게) */
export function setBattleItem(save: SaveData, id: string | null): boolean {
  if (save.activeExpedition != null) return false;
  if (id !== null && !BATTLE_ITEM_IDS.includes(id)) return false;
  if (save.shared.battleItem === id) return false;
  save.shared.battleItem = id;
  return true;
}

/** 가진(1개 이상) 전투 소모품 id — 데이터 순서 */
export function ownedBattleItems(save: Pick<SaveData, 'shared'>): string[] {
  return BATTLE_ITEM_IDS.filter((id) => (save.shared.items[id] ?? 0) > 0);
}

/** 소모품 칸이 빈 셈인가 (GDD 193장 6): 아무것도 안 넣었거나, 넣은 것이 0개 */
export function battleSlotEmpty(save: Pick<SaveData, 'shared'>): boolean {
  const id = save.shared.battleItem;
  return !id || (save.shared.items[id] ?? 0) <= 0;
}

/** 빈 소모품 칸에 넣을 것 (GDD 193장 6 — [자동 착용]·첫 획득): 가진 회복 물건 중 회복량이 가장 큰 것, 없으면 가진 다른 전투 소모품 첫째. 없으면 null */
export function bestBattleItem(save: Pick<SaveData, 'shared'>): string | null {
  const owned = ownedBattleItems(save);
  const heal = owned.filter((id) => healItemFraction(id) !== null).sort((a, b) => healItemFraction(b)! - healItemFraction(a)!);
  return heal[0] ?? owned[0] ?? null;
}

/** 빈 소모품 칸 채우기 (GDD 193장 6): 칸이 빈 셈일 때만 넣는다 — 전투 중 빈 칸 고르기·첫 획득 자동 장착은 원정 중에도 된다(비어 있던 칸이라 바뀌는 것이 없다). 넣었으면 true */
export function fillBattleSlot(save: Pick<SaveData, 'shared'>, id: string): boolean {
  if (!BATTLE_ITEM_IDS.includes(id) || (save.shared.items[id] ?? 0) <= 0 || !battleSlotEmpty(save)) return false;
  save.shared.battleItem = id;
  return true;
}

/** 자동 착용 (GDD 9-3 · 193장 6): 전투력이 가장 높아지는 조합으로 바꾼다 + 소모품 칸이 비었으면(0개 포함) 가진 전투 소모품을 넣는다. 바꾼 칸 수 (원정 중이면 0) */
export function autoEquipGear(save: SaveData, nowMs: number = Date.now()): number {
  if (save.activeExpedition != null) return 0;
  let n = 0;
  for (const [slot, uid] of autoEquipPlan(save)) if (equipGearItem(save, uid, slot, nowMs)) n++;
  const best = battleSlotEmpty(save) ? bestBattleItem(save) : null;
  if (best && fillBattleSlot(save, best)) n++;
  return n;
}

// 옛 가방 일괄 판매(노말·안 낀 것, GDD 108장 4번)는 삭제 (C.773) — 일괄 판매는 상점 [판매] 탭에만 (sell.ts sellBulk, GDD 5-7)
