// 팔기 (GDD 236장, C.388): 어느 상점에서든 같은 [팔기] 목록 — 먹이·소모품(약·전투 소모품·기타)·장비·남는 탈착 특성. 받는 돈 = 골드.
// 값: 상점에서 파는 물건 = 산 값 × sell.shopRate(내림, 최소 1), 그 밖 = balance.ts sell 표(먹이·떠돌이 등급), 장비 = gear.sellGold.
// 팔 수 없는 것: 스킨·꾸밈·방 물건·기기(영구 해금), 펫, 수련권·타일(진행 열쇠), 장착 중 장비·끼운 특성(빼고 판다), 튜토리얼 회복 안내 중 구급상자.
// 판 뒤 알림 없음(233장) — 골드·목록이 바로 바뀐다. 런 로그 sales 에 남긴다(9장).
import { BALANCE } from './config/balance';
import { GEAR_GRADES, type GearGrade } from './data/gear';
import { getGoldItem, getWandererItem } from './data/shop';
import { FOOD_IDS, type FactionConfig, type FoodId } from './engine/faction';
import { foodTypeOf } from './engine/foodPref';
import { equippedSlotOf, sellGearItem, sellGold } from './engine/gear';
import { detachedOf, detachName, getDetachTrait, ownedTraits, tierGrade, traitSellPrice, type DetachTraitDef } from './engine/traitShop';
import { petTraitSellable, petTraitTier, PET_TRAIT_KINDS, takePetTraits } from './engine/pet';
import type { SaveData } from './game';
import { BATTLE_ITEM_IDS, CONSUMABLE_IDS, consumableName, gearName, petTraitName, sortedGear } from './inventory';
import { consumableGroupOf, shopBuyPrice } from './shop';
import { parseEngraveId } from './engine/weapon';
import { engraveName, engraveOrder } from './weapon';
import { SORTIE_IDS } from './engine/sortie';

const SL = BALANCE.provisional.sell;

/** 팔기 목록 묶음 (카테고리 칩) */
export const SELL_GROUPS = ['all', 'food', 'medicine', 'battle', 'equipment', 'engrave', 'trait', 'etc'] as const;
export type SellGroup = (typeof SELL_GROUPS)[number];
export const SELL_GROUP_NAMES: Record<SellGroup, string> = { all: '전부', food: '음식', medicine: '약', battle: '전투 소모품', equipment: '장비', engrave: '각인', trait: '특성', etc: '기타' };

/** 팔 수 있는 것 한 줄 */
export interface SellEntry {
  /** 팔기 키: food-<id> · 소모품 id · gear:<uid> · trait-<id>(남는 특성) · traitbody-<id>(강화한 본체) · engrave-<각인석 id> · pettrait-<종류>(펫 공통 특성) */
  key: string;
  group: Exclude<SellGroup, 'all'>;
  name: string;
  /** 가진 개수 (장비·특성 1) */
  count: number;
  /** 한 개 값(골드) */
  unit: number;
  /** 장비 등급 · 펫 공통 특성 티어 (그림 색 · 일괄 판매 체크칸) */
  grade?: string;
  /** 강화한 특성 본체·강화한 각인석 — 따로 판다(일괄 판매로 못 고름) */
  single?: boolean;
  /** 팔 수 없는 이유 (튜토리얼 필수 등). 없으면 null */
  lock: string | null;
}

/** 상점 물건이면 산 값 × sell.shopRate(내림, 최소 1), 아니면 null */
function shopSellPrice(id: string): number | null {
  const p = shopBuyPrice(id);
  return p === null ? null : Math.max(1, Math.floor(p * (SL.rateById[id] ?? SL.shopRate)));
}

/** 먹이 한 개 판매가 (GDD 236장 2): 상점 먹이 = 산 값 × shopRate, 그 밖 = 표 */
export function foodSellPrice(food: FoodId): number {
  return shopSellPrice(`food-${food}`) ?? SL.prices[`food-${food}`] ?? Math.max(1, Math.floor(BALANCE.provisional.nest.foodTypes[foodTypeOf(food)].hunger / 2));
}

/** 소모품 한 개 판매가: 상점 품목 = 산 값 × shopRate, 우라하라 품목 = 등급 값, 표에 있으면 표 */
export function itemSellPrice(id: string): number {
  const shop = shopSellPrice(id);
  if (shop !== null) return shop;
  if (SL.prices[id]) return SL.prices[id]!;
  const w = getWandererItem(id);
  return w ? SL.wandererGrade[w.grade] ?? 1 : 1;
}

/** 이 트랙들 어디든 끼운 탈착 특성 */
function wornTraits(save: SaveData): Set<string> {
  const out = new Set<string>(detachedOf(save.evolution.abilities));
  for (const t of save.otherTracks ?? []) for (const id of detachedOf(t.evolution?.abilities)) out.add(id);
  return out;
}

/** 지금 팔 수 있는 것 전부 (어느 상점에서든 같은 목록, GDD 236장 1) */
export function sellRows(save: SaveData, faction: FactionConfig): SellEntry[] {
  const out: SellEntry[] = [];
  for (const f of FOOD_IDS) {
    const n = save.shared.food[f] ?? 0;
    if (n > 0) out.push({ key: `food-${f}`, group: 'food', name: faction.foodNames[f], count: n, unit: foodSellPrice(f), lock: null });
  }
  const recoverCure = save.help.guides.recover !== undefined && save.help.guides.recover !== 'done'; // 튜토리얼 회복 안내 중엔 구급상자 필수
  for (const id of [...new Set([...CONSUMABLE_IDS, ...BATTLE_ITEM_IDS, ...SORTIE_IDS])]) {
    const n = save.shared.items[id] ?? 0;
    if (n <= 0) continue;
    const g = consumableGroupOf(id);
    out.push({ key: id, group: g === 'medicine' ? 'medicine' : g === 'battle' || g === 'sortie' ? 'battle' : 'etc', name: consumableName(id), count: n, unit: itemSellPrice(id), lock: recoverCure && id === 'med-cure' ? '튜토리얼에서 씁니다' : null });
  }
  for (const it of sortedGear(save)) {
    if (equippedSlotOf(save.shared.gear, it.uid)) continue; // 낀 장비는 빼고 판다
    out.push({ key: `gear:${it.uid}`, group: 'equipment', name: gearName(it, faction), count: 1, unit: sellGold(it), grade: it.grade, lock: null });
  }
  for (const id of Object.keys(save.shared.engraves).sort(engraveOrder)) { // 가방의 각인석만 — 장착한 것은 무기에 있어 여기 없다
    const p = parseEngraveId(id);
    const n = save.shared.engraves[id] ?? 0;
    if (p && n > 0) out.push({ key: `engrave-${id}`, group: 'engrave', name: engraveName(id, faction), count: n, unit: SL.engrave[p.grade]!, grade: p.grade, lock: null, ...(p.plus > 0 ? { single: true } : {}) });
  }
  const worn = wornTraits(save);
  for (const id of ownedTraits(save.shared.traits)) {
    const t = getDetachTrait(id)!;
    const { n, plus } = save.shared.traits[id]!;
    const spare = n - (plus > 0 || worn.has(id) ? 1 : 0); // 강화한 본체·끼운 본체는 따로
    if (spare > 0) out.push({ key: `trait-${id}`, group: 'trait', name: t.name, count: spare, unit: traitSellPrice(t), grade: tierGrade(t.tier), lock: null });
    if (plus > 0 && !worn.has(id)) out.push({ key: `traitbody-${id}`, group: 'trait', name: detachName(t, plus), count: 1, unit: traitSellPrice(t, plus), grade: tierGrade(t.tier), lock: null, single: true });
  }
  for (const k of PET_TRAIT_KINDS) { // 펫 공통 특성: 장착·강화한 것 빼고 (GDD 9-4)
    const n = petTraitSellable(save.shared.pets, k);
    if (n > 0) out.push({ key: `pettrait-${k}`, group: 'trait', name: petTraitName(k, faction.id), count: n, unit: BALANCE.provisional.pets.common.sell[petTraitTier(k)]!, grade: petTraitTier(k), lock: null });
  }
  return out;
}

/** 노말 펫 공통 특성 한꺼번에 팔 때의 줄들 (고르기 창 [노멀 전부 판매]) */
export const normalPetTraitRows = (save: SaveData, faction: FactionConfig): SellEntry[] => sellRows(save, faction).filter((e) => e.key.startsWith('pettrait-') && e.grade === 'normal');

/** 확인 창이 필요한 판매 (GDD 236장 4): 합계가 confirmAt 이상 · 특식 · 희귀 이상 장비 */
export function sellNeedsConfirm(e: SellEntry, count: number): boolean {
  if (e.unit * count >= SL.confirmAt) return true;
  if (e.key.startsWith('food-') && foodTypeOf(e.key.slice(5) as FoodId) === 'special') return true;
  return e.grade !== undefined && e.grade !== 'normal';
}

export type SellResult = { ok: true; gold: number; count: number } | { ok: false; reason: string };

/** 판다: 개수만큼 빼고 골드를 더하고 런 로그에 남긴다. 실패하면 아무것도 안 바뀐다 */
export function sellEntry(save: SaveData, faction: FactionConfig, key: string, count: number, where: string, nowMs: number = Date.now()): SellResult {
  return sellOne(save, sellRows(save, faction).find((r) => r.key === key), count, where, nowMs);
}

/** 이미 찾은 판매 줄을 판다 (일괄 판매가 줄마다 목록을 다시 만들지 않게 — 장비 1,000개, GDD 9-1) */
function sellOne(save: SaveData, e: SellEntry | undefined, count: number, where: string, nowMs: number): SellResult {
  if (!e) return { ok: false, reason: '판매할 수 있는 물건이 아닙니다' };
  if (e.lock) return { ok: false, reason: e.lock };
  if (!Number.isFinite(count)) return { ok: false, reason: '판매 수량이 올바르지 않습니다' };
  const n = Math.max(1, Math.min(e.count, Math.floor(count)));
  const key = e.key;
  let gold = e.unit * n;
  let logId = key;
  if (key.startsWith('food-')) save.shared.food[key.slice(5) as FoodId] -= n;
  else if (key.startsWith('gear:')) {
    const uid = key.slice(5);
    const it = save.shared.gear.items.find((g) => g.uid === uid);
    const got = sellGearItem(save.shared.gear, uid);
    if (got === null || !it) return { ok: false, reason: '판매할 수 없는 장비입니다' };
    gold = got;
    logId = `gear:${it.grade}:${it.kind}`;
  } else if (key.startsWith('pettrait-')) {
    if (!takePetTraits(save.shared.pets, key.slice(9), n)) return { ok: false, reason: '판매할 수 없는 특성입니다' };
  } else if (e.group === 'engrave') {
    logId = key.slice('engrave-'.length);
    const left = save.shared.engraves[logId]! - n;
    if (left > 0) save.shared.engraves[logId] = left;
    else delete save.shared.engraves[logId];
  } else if (e.group === 'trait') {
    const id = sellTraitOf(key)!.id;
    const s = save.shared.traits[id]!;
    logId = `trait-${id}`;
    if (s.n - n <= 0) delete save.shared.traits[id];
    else save.shared.traits[id] = { n: s.n - n, plus: e.single ? 0 : s.plus };
  }
  else {
    save.shared.items[key] = (save.shared.items[key] ?? 0) - n;
    if (save.shared.items[key]! <= 0) delete save.shared.items[key];
  }
  save.shared.tradeCoins += gold;
  save.runLog.sales.push({ at: nowMs, factionId: save.factionId, itemId: logId, count: n, gold, where });
  return { ok: true, gold, count: n };
}

// ── 일괄 판매 (GDD 5-7 상점 [판매] 탭, C.773 — 사용자 2026-12-09 "다른 게임 일괄판매 방식 따와"): 흔한 모바일 RPG 방식.
// [일괄 판매] → 등급 체크칸(게임 등급 전부, 처음엔 아무것도 안 켬) → 켠 등급의 물건이 자동 선택, 카드를 눌러 하나씩 빼고 더한다.
// 착용 중 장비·끼운 특성은 목록에 없다(sellRows). 판매 불가(lock) 줄은 선택 불가. 선택한 줄은 가진 개수 전부 판다.

/** 일괄 판매 등급 체크칸 = 장비 등급 전부 (등급 없는 물건은 카드를 눌러 고른다) */
export const BULK_SELL_GRADES: readonly GearGrade[] = GEAR_GRADES;
/** 확인 창 경고 한 줄을 띄우는 등급 (영웅 이상) */
const BULK_WARN_GRADES = new Set<string>(['epic', 'legendary']);

/** 켠 등급의 물건 키 (판매 불가 줄 제외) */
export function bulkGradeKeys(rows: readonly SellEntry[], grades: ReadonlySet<string>): string[] {
  return rows.filter((e) => bulkPickable(e) && (e.group === 'equipment' || e.group === 'engrave') && e.grade !== undefined && grades.has(e.grade)).map((e) => e.key);
}

/** 이 줄을 일괄 판매로 고를 수 있나 */
export const bulkPickable = (e: SellEntry): boolean => e.lock === null && !e.single;

/** [노멀 전부 판매]: 1티어 특성 줄 (끼운 것·강화한 본체는 빠진다 — 사용자 2026-12-22 "버리는것들") */
export const normalTraitKeys = (rows: readonly SellEntry[]): string[] => rows.filter((e) => e.group === 'trait' && e.grade === 'normal' && bulkPickable(e)).map((e) => e.key);

/** 판매 줄의 특성 (특성이 아니면 null) */
export function sellTraitOf(key: string): DetachTraitDef | null {
  const m = /^trait(?:body)?-(.+)$/.exec(key);
  return (m && getDetachTrait(m[1]!)) ?? null;
}

/** 선택 합계: 줄 수 · 개수 · 골드 · 영웅 이상 포함 여부 (지금 목록에 없는 키는 무시) */
export function bulkSellSummary(rows: readonly SellEntry[], keys: ReadonlySet<string>): { lines: number; count: number; gold: number; high: boolean } {
  let lines = 0, count = 0, gold = 0, high = false;
  for (const e of rows) {
    if (!keys.has(e.key) || !bulkPickable(e)) continue;
    lines++;
    count += e.count;
    gold += e.unit * e.count;
    if (e.grade && BULK_WARN_GRADES.has(e.grade)) high = true;
  }
  return { lines, count, gold, high };
}

/** 일괄 판매: 고른 줄을 가진 개수 전부 판다. 판 줄 수·개수·골드 */
export function sellBulk(save: SaveData, faction: FactionConfig, keys: Iterable<string>, where: string, nowMs: number = Date.now()): { lines: number; count: number; gold: number } {
  let lines = 0, count = 0, gold = 0;
  const rows = new Map(sellRows(save, faction).map((e) => [e.key, e])); // 줄마다 다른 물건이라 한 번 만든 목록으로 끝까지 판다
  for (const key of new Set(keys)) {
    const e = rows.get(key);
    if (!e || !bulkPickable(e)) continue;
    const r = sellOne(save, e, e.count, where, nowMs);
    if (!r.ok) continue;
    lines++;
    count += r.count;
    gold += r.gold;
  }
  return { lines, count, gold };
}
