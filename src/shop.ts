// 상점 1차 (GDD 25-9, S-16 C.60): 줄 상태(가격·잠김 이유·보유·착용)·구매·꾸밈 착용. 종족 무관 —
// 품목은 src/data/shop, 가격·상한·효과량은 balance.ts shop(확정), 문구의 종족 이름(먹이·리스크 게이지)은 종족 설정에서 읽는다.
// C.140 (GDD 86장 4번): 산 것은 보관함으로 — 먹이 = 먹이 개수 +1, 정화제·각성제 = 보관함 소모품 +1(보관함에서 씀, inventory.ts), 수련권 = 지금 트랙 +1, 타일 = 보관함 +1,
// 꾸밈·스킨 = 보유만(끼기는 보관함). 우라하라(GDD 85장 5번) 품목·구매도 여기(wandererRows·buyWandererItem).
import { dayTurn, keepDay } from './engine/dayStamp';
import { numText } from './numText';
import { blueprintCost, blueprintName, fixedGearLabel, parseBlueprint } from './engine/blueprint';
import { craftCost, matsText } from './smith';
import { evItemOf, evResetPrice } from './engine/evItems';
import { statName } from './data/elements';
import { BALANCE } from './config/balance';
import { refillTickets, ticketsLeft } from './engine/specialDungeon';
import { sortieEffectText, sortiePrice } from './engine/sortie';
import { gateHint, gateOpen, type GateId } from './unlockGate';
import { GACHA_BALL_GRADES, GACHA_BALL_TILE_GROUPS, JADE_ITEM_PREFIX, GOLD_ITEMS, COSMETIC_ITEMS, cosmeticName, deviceArt, getCosmetic, getGoldItem, getWandererItem, shopVisible, skinIdOfItem, TILE_DRAW_GROUP_NAMES, WANDERER_GRADE_NAMES, type CosmeticCategory, type CosmeticItemDef, type GoldItemDef, type MedicineCure, type WandererGrade, type WandererItemDef, type WearCategory } from './data/shop';
import { wandererAmount, wandererPrice } from './engine/wanderer';
import { canWear } from './data/skins';
import { baseTilesFor, tileName } from './data/tiles';
import { JADE_NAME, refineDesc, TRADE_CURRENCY_NAME } from './data/economy';
import type { FactionConfig } from './engine/faction';
import { CARE_STATUS_NAMES, dayKey } from './engine/nest';
import { addFood } from './engine/food';
import { foodEffectText } from './foodText';
import { gainPetTrait, grantPet, PET_TRAIT_KINDS, petTraitsOfTier, pickNewPet } from './engine/pet';
import { petTraitName } from './inventory';
import { gearFull, grantGear, rollGear, rollGrade, type GearRoll } from './engine/gear';
import { rollOdds, weightOdds } from './engine/gachaTier';
import { ENGRAVE_EFFECTS, engraveId, rollEngrave, type EngraveEffect } from './engine/weapon';
import { engraveEffectText, engraveName, engraveOwned, gainEngrave } from './weapon';
import { recommendedDifficulty } from './engine/difficulty';
import { GEAR_GRADE_NAMES, getGearLegend, type GearGrade } from './data/gear';
import type { SaveData } from './game';
import { gainHogyokuMaterial, materialHave } from './engine/hogyokuMaterials';
import { HOGYOKU_MATERIAL_NAMES, HOGYOKU_TRACK_NAMES } from './data/hogyoku';
import { addTrait, DETACH_TIERS, DETACH_TRAITS, rollDetachTrait, tierGrade, detachedOf, detachEffectText, equipDetach, getDetachTrait, ownedTraits, syncDetachPlus, traitCount, traitEnhanceCost, traitEnhanceLock, unequipDetach, detachLock } from './engine/traitShop';
import { skinAllowedNow } from './engine/skinLock';
import { getFaction, withBaseItemNames } from './data/factions';
import { fixParticles } from './engine/josa';

const SX = BALANCE.shop;
/** 보관함 소모품 넣기 (보유 상한 없음 — C.651 사용자 2026-12-05, GDD 5절). 넣은 개수.
 *  전투 소모품을 처음 얻었는데(그 물건 0개 → 1개 이상) 소모품 칸이 비었으면(0개 포함) 그 칸에 바로 넣는다 (GDD 193장 6 — 회복 물건이 있는데 칸이 비어 전투에서 못 썼다) */
export function storeConsumable(save: Pick<SaveData, 'shared'>, id: string, n = 1): number {
  const had = save.shared.items[id] ?? 0;
  const add = Math.max(0, Math.floor(n));
  if (add > 0) save.shared.items[id] = had + add;
  const slot = save.shared.battleItem;
  if (add > 0 && had === 0 && getGoldItem(id)?.battle && (!slot || (save.shared.items[slot] ?? 0) <= 0)) save.shared.battleItem = id;
  return add;
}

export type ShopCurrency = 'gold' | 'jade';

/** 상점 한 줄의 상태 */
export interface ShopRow {
  id: string;
  /** 깎기 전 값 (우라하라 첫 방문 반값일 때만, GDD 5-5 v6.333) */
  fullPrice?: number;
  currency: ShopCurrency;
  name: string;
  /** 효과 한 줄 */
  effect: string;
  /** 가격 (덱 칸은 다음 칸 가격, 다 샀으면 null) */
  price: number | null;
  /** [사기]를 누를 수 있나 */
  canBuy: boolean;
  /** 잠긴 이유 한 줄 ("골드 20 부족", "오늘 다 팔림" …). 살 수 있으면 null */
  lock: string | null;
  /** 보유·진행 한 줄 ("보유 3", "덱 9칸 (+1/2)") */
  have: string | null;
  /** 사기 전 확인 창을 띄우나 (영옥 품목·덱 칸) */
  confirm: boolean;
  /** 꾸밈: 분류·보유·착용 */
  category?: CosmeticCategory;
  owned?: boolean;
  worn?: boolean;
}

/** 펫 공통 특성 뽑기 결과 1개 (plus = 뽑은 뒤 강화) */
export type PetTraitDrawn = NonNullable<ReturnType<typeof gainPetTrait>>;
export type BuyResult = { ok: true; id: string; price: number; currency: ShopCurrency; detail: string; tile?: string; firstDraw?: boolean; /** 특성 뽑기로 얻은 특성 id (뽑기 결과 창) */ trait?: string; petTrait?: PetTraitDrawn; /** 각인석 뽑기로 얻은 각인석 id (C.931) */ engrave?: string; /** 산 장비 uid */ gear?: string; /** 뽑은 것을 얻은 직후 가진 수 — 1 = 처음 얻음 (결과 창 NEW!·×n) */ owned?: number } | { ok: false; reason: string };

export const wallet = (save: Pick<SaveData, 'shared'>, c: ShopCurrency): number => (c === 'gold' ? save.shared.tradeCoins : save.shared.jade);
const currencyName = (c: ShopCurrency): string => (c === 'gold' ? TRADE_CURRENCY_NAME : JADE_NAME);
/** 돈이 모자랄 때 한 줄: "골드 20 부족" */
export const shortText = (c: ShopCurrency, n: number): string => `${currencyName(c)} ${numText(n)} 부족`;

/** 수련권이 보이는 트랙인가 (수련이 열린 5단계 이상, GDD 22-5) */
const trainingOpen = (save: SaveData): boolean => save.evolution.tierIndex >= BALANCE.provisional.liberation.minTierIndex;

/** 아직 안 가진 바탕 타일 (희귀 타일 꾸러미 풀, 이벤트 타일 제외 — C.140 덱 삭제로 '덱 밖' → '안 가진'). 다 가졌으면 바탕 타일 전체 */
export function rareTilePool(save: Pick<SaveData, 'factionId' | 'tiles'>): string[] {
  const base = baseTilesFor(save.factionId).map((t) => t.id);
  const outside = base.filter((id) => (save.tiles.collection[id] ?? 0) <= 0);
  return outside.length > 0 ? outside : base;
}

const TD = BALANCE.provisional.tileDraw;
/** 타일이 열리기 전(3단계 전, GDD 64장 → 241-0) 잠김 문구. 여는 때 한 줄은 engine/unlocks unlockHintText(faction, 'tiles') */
export const TILES_LOCKED_TEXT = '아직 잠김';

/** 타일 뽑기 묶음 → 그 종족이 쓸 수 있는 타일 id (env = 환경 타일 전부) */
export function tileDrawGroup(group: string, factionId: string): string[] {
  const usable = baseTilesFor(factionId);
  if (group === 'env') return usable.filter((t) => t.kind === 'environment').map((t) => t.id);
  const ids = TD.groups[group] ?? [];
  return usable.filter((t) => ids.includes(t.id)).map((t) => t.id);
}

/** 타일 뽑기 확률 (GDD 64장 2번, provisional): 묶음 → 확률(0~1). 그 종족이 못 쓰는 묶음은 빼고 남은 비율로 나눈다. 첫 뽑기는 firstGroup 확정 */
export function tileDrawOdds(factionId: string, first: boolean): Record<string, number> {
  const groups = Object.keys(TD.weights).filter((g) => tileDrawGroup(g, factionId).length > 0);
  if (first && groups.includes(TD.firstGroup)) return { [TD.firstGroup]: 1 };
  const sum = groups.reduce((a, g) => a + TD.weights[g]!, 0);
  return Object.fromEntries(groups.map((g) => [g, TD.weights[g]! / sum]));
}

/** 타일 뽑기 한 번 (DOM 없음): rand 두 번(묶음·타일). minTier = 10회 확정 하한(묶음 티어 = 구슬 티어, 2 = 환경 이상). 결과 타일 id */
export function rollTileDraw(factionId: string, first: boolean, rand: () => number = Math.random, minTier = 1): string {
  const group = rollOdds(weightOdds(tileDrawOdds(factionId, first), (g) => GACHA_BALL_TILE_GROUPS[g] ?? 1, minTier), rand)!;
  const pool = tileDrawGroup(group, factionId);
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
}

/** 하루 판매 수가 다 찼을 때 (GDD 145장 4) */
export const SOLD_OUT_TODAY = '오늘 다 팔림';

/** 상점 하루 판매 수 (GDD 145장 4): 회복 물건만. 아니면 null */
export function healDaily(id: string): number | null {
  const b = BALANCE.provisional.battleItems[id];
  return b?.effect === 'heal' ? b.daily : null;
}

/** 오늘(한국 날짜) 그 품목을 더 살 수 있는 수. 하루 제한이 없는 품목이면 null */
export function shopDailyLeft(save: Pick<SaveData, 'shared'>, id: string, nowMs: number = Date.now()): number | null {
  const max = healDaily(id);
  if (max === null) return null;
  const d = save.shared.shopDaily;
  const t = dayTurn(d.day, dayKey(nowMs), d.days);
  if (t === 'used') return 0; // 시계를 되돌린 날 (dayStamp.ts)
  return Math.max(0, max - (t === 'same' ? d.bought[id] ?? 0 : 0));
}

/** 상점에서 산 회복 물건을 오늘 판매 수에 센다 (날짜가 바뀌었으면 새로) */
function countShopDaily(save: Pick<SaveData, 'shared'>, id: string, nowMs: number): void {
  if (healDaily(id) === null) return;
  const day = dayKey(nowMs);
  const d = save.shared.shopDaily;
  if (d.day !== day) {
    const days = keepDay(d.days, d.day);
    save.shared.shopDaily = { day, bought: {}, ...(days ? { days } : {}) };
  }
  save.shared.shopDaily.bought[id] = (save.shared.shopDaily.bought[id] ?? 0) + 1;
}

/** 약 효과 한 줄 (GDD 102-4): 그 상태만 푼다, 수치는 안 오른다 */
/** 전투용 소모품 효과 한 줄 (GDD 105장 수정 3, C.177 provisional) */
/** 소모품 갈래 (GDD 159장 24·36): 약(치료·회복·정화 — 상태 이상 약·체력 회복 물건·정화제·각성제·영약) / 전투 소모품(회복이 아닌 전투용) / 기타.
 *  가방 '소모품' 탭의 칸과 상점 '약'·'전투 소모품' 탭이 같은 구분을 쓴다. 약도 지금처럼 장비 화면 소모품 칸에 끼울 수 있다(battleItems 표 그대로) */
export type ConsumableGroup = 'medicine' | 'battle' | 'sortie' | 'etc';
const MEDICINE_KINDS: ReadonlySet<string> = new Set(['medicine', 'calm', 'wake', 'elixir', 'hpPotion']);
export function consumableGroupOf(id: string): ConsumableGroup {
  const b = BALANCE.provisional.battleItems[id];
  if (b) return b.effect === 'heal' ? 'medicine' : 'battle';
  const kind = getGoldItem(id)?.kind ?? getWandererItem(id)?.kind;
  if (kind === 'sortie') return 'sortie'; // 출정품 (GDD 241-D 5)
  return kind && MEDICINE_KINDS.has(kind) ? 'medicine' : 'etc';
}

/** 회복 물건 효과 짧은 한 줄 (가방 목록 칸, GDD 159장 25): "체력 10% 회복" · "체력 가득 회복" · 전투 각성제 "블록 생성 ×2 · 5초" */
export function battleItemBrief(id: string): string {
  const b = BALANCE.provisional.battleItems[id];
  if (!b) return '';
  return b.effect === 'heal' ? (b.fraction >= 1 ? '체력 가득 회복' : `체력 ${Math.round(b.fraction * 100)}% 회복`) : `블록 생성 ×${b.spawnMult} · ${b.seconds}초`;
}

export function battleItemText(id: string): string {
  const b = BALANCE.provisional.battleItems[id];
  if (!b) return '';
  return b.effect === 'heal' ? (b.fraction >= 1 ? '체력 가득 회복' : `최대 체력 ${Math.round(b.fraction * 100)}% 회복`) : `${b.seconds}초 동안 블록 생성 ×${b.spawnMult}`;
}

/** 약 효과 한 줄 (C.651 사용자 2026-12-05): "상태이상(빈사)를 해제한다" — 괄호 안 = 푸는 상태 이름. 쓰는 법·한계 말은 넣지 않는다 */
export function cureStatusText(name: string): string {
  return `상태이상(${name})${fixParticles(`${name}을(를)`).slice(name.length)} 해제합니다`;
}
export function medicineText(cures: MedicineCure): string {
  return cureStatusText(cures === 'collapsed' ? CARE_STATUS_NAMES.collapsed : cures === 'weak' ? CARE_STATUS_NAMES.weak : CARE_STATUS_NAMES.tired);
}
/** 리스크 게이지 내림 한 줄 "광기 수치를 30 내린다" (C.651: 이름 = 종족 기본 riskGaugeName — 초월체 덮어쓴 이름 안 씀, withBaseItemNames) */
export const riskDownText = (riskName: string, n: number): string => `${riskName} 수치를 ${n} 내립니다`;
/** 컨디션 올림 한 줄 */
export const conditionUpText = (n: number): string => `컨디션을 ${n} 올립니다`;

function goldName(item: GoldItemDef, faction: FactionConfig): string {
  if (item.kind === 'gear') return `${item.gearKind === 'accessory' ? '일반' : GEAR_GRADE_NAMES.normal} ${gearKindLabel(item, faction)}`; // 장신구 = 일반·영웅·전설 (C.657)
  return item.kind === 'food' ? faction.foodNames[item.food!] : item.name!;
}

function goldEffect(item: GoldItemDef, kitFaction: FactionConfig): string {
  const faction = withBaseItemNames(kitFaction); // 품목 설명 = 종족 기본 이름 (C.651)
  switch (item.kind) {
    case 'food': {
      // 효과 한 줄 (GDD 100장 #62 · 211장): 보관함 카드와 같은 글 — 먹이 효과 전부. 보유 수는 '보유 n' 배지가 말한다(보관 상한 없음, GDD v6.005)
      return foodEffectText(item.food!, faction);
    }
    case 'calm': return riskDownText(faction.riskGaugeName, SX.calmRisk);
    case 'wake': return conditionUpText(SX.wakeCondition);
    case 'medicine': return medicineText(item.cures!);
    case 'battle': return battleItemText(item.id);
    case 'trainingTicket': return '지금 트랙 수련권 +1';
    case 'tileDraw': return `모험 타일 1장 · 기본 ${TD.weights.basic}% · 환경 ${TD.weights.env}% · ${TILE_DRAW_GROUP_NAMES.b} ${TD.weights.b}% · ${TD.groups.spring!.map((id) => tileName(id, faction.id)).join('·')} ${TD.weights.spring}% · 희귀(${TD.groups.rare!.map((id) => tileName(id, faction.id)).join('·')}) ${TD.weights.rare}%(첫 뽑기는 환경 타일)`;
    case 'rareTile': return '안 가진 타일 1장(이벤트 타일 제외)';
    case 'deckSlot': return `모험 길에 놓을 수 있는 타일 칸 +1 (영구, 최대 +${SX.deckSlotPrices.length})`; // GDD 159장 32: '트랙' 말 삭제
    case 'gear': return `노멀 · 옵션 ${GEAR_STAT_HINT[item.gearKind!]}(★ = 지금 단계 권장)`;
    case 'sortie': return sortieEffectText(item.id);
    case 'specialTicket': return `특수던전 ${item.ticket === 'daily' ? '요일던전' : item.ticket === 'boss' ? '보스전' : '토벌전'} 입장 1번 · 지금 트랙 입장권 +1`;
    case 'evReset': return evItemEffectText(item.id, faction.id);
    case 'traitDraw': return `아직 없는 특성 1개 · ${DETACH_TIERS.map((t) => `${GEAR_GRADE_NAMES[tierGrade(t)]} ${BALANCE.provisional.gacha.traitTiers[t]}%`).join(' · ')}`;
    case 'engraveDraw': return `각인석 1개 · 효과 ${ENGRAVE_EFFECTS.length}종 중 같은 확률`;
    case 'petTraitDraw': return `펫 공통 특성 1개 무작위 (${PET_TRAIT_KINDS.length}종) · 같은 특성은 강화 재료`;
  }
}

/** 골드 표 품목이 받는 재화: 뽑기 종류만 balance gacha.currency 를 따르고(C.931), 나머지는 골드 */
function itemCurrency(item: Pick<GoldItemDef, 'kind'>): ShopCurrency {
  return BALANCE.provisional.gacha.currency[item.kind] ?? 'gold';
}

function goldPrice(save: SaveData, item: GoldItemDef): number | null {
  if (item.kind === 'deckSlot') return SX.deckSlotPrices[save.shared.deckSlots] ?? null;
  if (item.kind === 'tileDraw') return TD.price;
  if (item.kind === 'gear') return BALANCE.provisional.gear.shopPrice;
  if (item.kind === 'medicine') return BALANCE.provisional.nest.medicinePrices[item.id] ?? null;
  if (item.kind === 'battle') return BALANCE.provisional.battleItems[item.id]?.price ?? null;
  if (item.kind === 'sortie') return sortiePrice(item.id);
  if (item.kind === 'specialTicket') return BALANCE.provisional.specialDungeon.tickets[item.ticket!].price;
  if (item.kind === 'evReset') return evResetPrice(item.id);
  if (item.kind === 'engraveDraw') return BALANCE.provisional.gacha.engraveDraw.price; // C.931
  if (item.kind === 'petTraitDraw') return BALANCE.provisional.gacha.petTraitDraw.price;
  if (item.kind === 'traitDraw') return BALANCE.provisional.gacha.traitDrawPrice; // C.582 (GDD 8-1 v6.266, provisional evItems.resets)
  return SX.goldPrices[item.id] ?? null;
}

/** 상점에서 파는 골드 물건의 산 값 (팔기 GDD 236장 2): 세이브와 상관없는 품목만 — 덱 칸·타일 뽑기·장비(판매가 따로)는 null */
export function shopBuyPrice(id: string): number | null {
  const item = getGoldItem(id);
  if (!item || item.kind === 'deckSlot' || item.kind === 'tileDraw' || item.kind === 'gear' || item.kind === 'specialTicket' || item.kind === 'engraveDraw' || item.kind === 'petTraitDraw') return null;
  if (item.kind === 'medicine') return BALANCE.provisional.nest.medicinePrices[item.id] ?? null;
  if (item.kind === 'battle') return BALANCE.provisional.battleItems[item.id]?.price ?? null;
  if (item.kind === 'sortie') return sortiePrice(item.id);
  return SX.goldPrices[item.id] ?? null;
}

/** 품목 효과로 막힌 이유 (돈과 별개). 없으면 null */
function goldBlock(save: SaveData, item: GoldItemDef, nowMs: number = Date.now()): string | null {
  switch (item.kind) {
    case 'food': return null; // 먹이 보관 상한 없음 (GDD v6.005)
    case 'calm':
    case 'wake':
    case 'medicine':
    case 'battle':
      return shopDailyLeft(save, item.id, nowMs) === 0 ? SOLD_OUT_TODAY : null; // 회복 물건 하루 판매 수 (GDD 145장 4). 보유 상한 없음 (C.651)
    case 'trainingTicket': return null; // 수련권 개수 제한 없음 (GDD 216장 2)
    case 'tileDraw':
    case 'rareTile': return save.tiles.unlocked ? null : TILES_LOCKED_TEXT;
    case 'deckSlot': return save.shared.deckSlots >= SX.deckSlotPrices.length ? '가득' : null; // GDD 159장 32·34: 효과 줄 '최대 +n' 되풀이 대신 다른 칸과 같은 '가득'
    case 'gear': return gearFullText(save);
    case 'sortie': return null; // 보유 상한 없음 (C.651)
    case 'specialTicket': return null; // 산 입장권은 상한 없음 (GDD 6-16 v6.248)
    case 'evReset': return null; // 노력치 초기화권 보관 상한 없음 (C.582)
    case 'traitDraw': return null; // 중복으로 나온다 (사용자 2026-12-22)
    case 'engraveDraw':
    case 'petTraitDraw': return null; // 가방 상한 없음 (개수로 쌓인다)
  }
}

function goldHave(save: SaveData, item: GoldItemDef): string | null {
  switch (item.kind) {
    case 'food': return `보유 ${save.shared.food[item.food!]}`;
    case 'trainingTicket': return `보유 ${save.training.tickets}`;
    // 배지는 가진 수 '보유 n' 하나로 (GDD 159장 33·35, C.651: 분모 없음). 하루 판매 수는 카드 따로 자리 'n/m'(shopDailyLeft)
    case 'deckSlot': return `보유 +${save.shared.deckSlots}/${SX.deckSlotPrices.length}`;
    case 'calm':
    case 'wake':
    case 'medicine':
    case 'battle': {
      return `보유 ${save.shared.items[item.id] ?? 0}`;
    }
    case 'tileDraw': return null; // 뽑은 횟수는 상세 창 효과 줄 (GDD 159장 35: 배지가 그림에 걸렸다)
    case 'rareTile': return null;
    case 'gear': return `보유 ${save.shared.gear.items.length}/${BALANCE.provisional.gear.cap}`;
    case 'sortie': return `보유 ${save.shared.items[item.id] ?? 0}`;
    case 'specialTicket': return `보유 ${ticketsLeft(save.tower.tickets, item.ticket!, Date.now())}`;
    case 'evReset': return `보유 ${save.shared.items[item.id] ?? 0}`;
    case 'traitDraw': return `보유 ${traitCount(save.shared.traits)}`;
    case 'petTraitDraw': return `보유 ${new Set(save.shared.pets.traits.map((t) => t.kind)).size}/${PET_TRAIT_KINDS.length}`;
    case 'engraveDraw': return `보유 ${Object.values(save.shared.engraves).reduce((a, n) => a + n, 0)}`;
  }
}

/** 품목이 따르는 해금 (GDD 241-0 · 243장 2). 없으면 늘 열림 */
export function goldGate(it: Pick<GoldItemDef, 'id' | 'kind' | 'gearKind'>): GateId | null {
  switch (it.kind) {
    case 'gear': return it.gearKind === 'accessory' ? 'accessory' : 'gear';
    case 'sortie': return 'sortie';
    case 'petTraitDraw': return 'pet';
    case 'engraveDraw': return 'weapon'; // 무기 아이템은 4단계 전 모든 경로에서 없음 (GDD 10-2, C.931)
    case 'tileDraw':
    case 'rareTile':
    case 'deckSlot': return 'tiles';
    case 'battle': return consumableGroupOf(it.id) === 'battle' ? 'battleItem' : null; // 회복 물건(소형 회복약·구급약 등, 가방 '약' 칸)은 처음부터 — 전투 전용만 3단계
    default: return null;
  }
}

/** 골드 탭 줄 (GDD 25-9 표 순서). 수련권은 수련이 열린 트랙(5단계 이상)에서만 보인다 */
/** 소모품 상점에서 안 파는 골드 품목 종류 (C.662, 사용자 2026-12-05 "기타에서 파는 애들도 소모품에선 아예 안팔게 하고. 우라하라에서만 팔고"): 우라하라 품목으로만 (데이터 정의는 가방·판매 값에 그대로 쓴다) */
const WANDERER_ONLY_KINDS: ReadonlySet<string> = new Set(['trainingTicket', 'evReset', 'specialTicket']);
/** 소모품 상점에서 안 파는 골드 품목인가: 위 종류 + '약' 칸 물건 전부(C.664 — 정화제·각성제·상태이상 약·체력 회복 물건) */
// 단 balance nest.consumableShopMedicine(구급상자, C.909 검수490 1번)은 소모품 상점 '약' 탭에서도 판다
const wandererOnly = (it: GoldItemDef): boolean => WANDERER_ONLY_KINDS.has(it.kind) || (consumableGroupOf(it.id) === 'medicine' && !BALANCE.provisional.nest.consumableShopMedicine.includes(it.id));

export function goldRows(save: SaveData, faction: FactionConfig, nowMs: number = Date.now()): ShopRow[] {
  // '타일 배치 칸 +1'(deckSlot)은 판매 중지 (GDD 6-17 v6.314, C.611 — 미로엔 길 배치판이 없다. 이미 산 칸은 세이브에 그대로, 쓰는 곳 없음)
  return GOLD_ITEMS.filter((it) => (it.kind !== 'trainingTicket' || trainingOpen(save)) && it.kind !== 'deckSlot' && !wandererOnly(it)).map((it) => {
    const price = goldPrice(save, it);
    const cur = itemCurrency(it);
    // 해금 전 품목 (GDD 241-0 수정 · 243장 2): 타일 뽑기·희귀 타일·타일 배치 칸·전투 소모품 = 2단계(C.518) · 장비 = 3단계 · 장신구 = 해방 클리어 · 출정품 = 첫 환생 — 잠김 한 줄
    const gate = goldGate(it);
    const block = (gate && !gateOpen(save, gate) ? gateHint(faction, gate) : null) ?? goldBlock(save, it, nowMs) ?? (price !== null && wallet(save, cur) < price ? shortText(cur, price - wallet(save, cur)) : null);
    const effect = goldEffect(it, faction) + (it.kind === 'tileDraw' && save.tiles.unlocked ? ` · 뽑은 횟수 ${save.tiles.draws}` : '');
    return { id: it.id, currency: cur, name: goldName(it, faction), effect, price, canBuy: block === null && price !== null, lock: block, have: goldHave(save, it), confirm: it.kind === 'deckSlot' };
  });
}

/** 꾸밈 가격 (스킨은 skinPrice, 나머지는 분류별) */
export function cosmeticPrice(c: Pick<CosmeticItemDef, 'category'>): number {
  return c.category === 'skin' ? SX.skinPrice : SX.cosmeticPrices[c.category] ?? 0;
}

/** 이 트랙이 이 꾸밈을 입고 있나 */
export function isWorn(save: Pick<SaveData, 'skin' | 'wear'>, c: CosmeticItemDef): boolean {
  return c.category === 'skin' ? save.skin === c.look : save.wear[c.category as WearCategory] === c.id;
}

/** 영옥 탭 줄: 스킨(이 종족이 입을 수 있는 것만) → 꾸밈 분류 순서. 기기 디자인은 그림이 들어온 것만, 보상 전용은 보유했을 때만 (GDD 27장) */
export function jadeRows(save: SaveData, faction?: FactionConfig, files?: readonly string[]): ShopRow[] {
  return COSMETIC_ITEMS.filter((c) => (c.category !== 'skin' || canWear(save.factionId, c.look)) && shopVisible(c, save.shared.cosmetics, files)).map((c) => {
    const price = cosmeticPrice(c);
    const owned = save.shared.cosmetics.includes(c.id);
    const short = !owned && wallet(save, 'jade') < price ? shortText('jade', price - wallet(save, 'jade')) : null;
    return { id: c.id, currency: 'jade', name: cosmeticName(c, faction), effect: '', price, canBuy: !owned && short === null, lock: owned ? null : short, have: owned ? (c.free ? '가짐' : '보유') : null, confirm: true, category: c.category, owned, worn: isWorn(save, c) };
  });
}

// ── 영옥 상점 [소모품] (코딩393, GDD 5-3 v6.413 — 사용자 2026-12-07 "영옥으로 스킨이랑 초기화권같은 소모템 구매하게 하자"): 줄 id = jade:<골드 품목 id>, 값·수량 = balance provisional.jadeShop ──

const JS = BALANCE.provisional.jadeShop;
/** 영옥 소모품 줄 id 목록 (balance 순서) */
export const JADE_ITEM_ROW_IDS: readonly string[] = Object.keys(JS).filter((id) => getGoldItem(id)).map((id) => `${JADE_ITEM_PREFIX}${id}`);
/** 영옥 소모품 줄 id → 골드 품목 (아니면 null) */
export function jadeItemOf(rowId: string): { item: GoldItemDef; price: number; amount: number } | null {
  if (!rowId.startsWith(JADE_ITEM_PREFIX)) return null;
  const id = rowId.slice(JADE_ITEM_PREFIX.length);
  const item = getGoldItem(id);
  const j = JS[id];
  return item && j ? { item, price: j.price, amount: j.amount } : null;
}

function jadeItemHave(save: SaveData, item: GoldItemDef): number {
  if (item.kind === 'trainingTicket') return save.training.tickets;
  if (item.kind === 'specialTicket') return ticketsLeft(save.tower.tickets, item.ticket!, Date.now());
  return save.shared.items[item.id] ?? 0;
}

/** 영옥 [소모품] 탭 줄: 이름(수련권 묶음은 'n장') · 효과 한 줄 · 영옥 값. 수련권은 수련이 열린 트랙에서만 */
export function jadeItemRows(save: SaveData, faction: FactionConfig): ShopRow[] {
  return JADE_ITEM_ROW_IDS.flatMap((rowId) => {
    const j = jadeItemOf(rowId)!;
    if (j.item.kind === 'trainingTicket' && !trainingOpen(save)) return [];
    const short = wallet(save, 'jade') < j.price ? shortText('jade', j.price - wallet(save, 'jade')) : null;
    const name = j.amount > 1 ? `${goldName(j.item, faction)} ${j.amount}장` : goldName(j.item, faction);
    const effect = j.item.kind === 'trainingTicket' ? `지금 트랙 수련권 +${j.amount}` : goldEffect(j.item, faction);
    return [{ id: rowId, currency: 'jade' as const, name, effect, price: j.price, canBuy: short === null, lock: short, have: `보유 ${jadeItemHave(save, j.item)}`, confirm: true }];
  });
}

/** 영옥 소모품을 산다: 영옥 차감 → 가방(초기화권)·지금 트랙(수련권·입장권). 런 로그 shopPurchases(currency jade) */
export function buyJadeItem(save: SaveData, faction: FactionConfig, rowId: string, nowMs: number = Date.now()): BuyResult {
  const j = jadeItemOf(rowId);
  const row = jadeItemRows(save, faction).find((r) => r.id === rowId);
  if (!j || !row) return { ok: false, reason: '지금은 살 수 없는 품목입니다' };
  if (!row.canBuy) return { ok: false, reason: row.lock ?? '살 수 없습니다' };
  const { item, price, amount } = j;
  let detail: string;
  if (item.kind === 'trainingTicket') {
    save.training.tickets += amount;
    detail = `수련권 ${save.training.tickets}장`;
  } else if (item.kind === 'specialTicket') {
    refillTickets(save.tower.tickets, nowMs);
    save.tower.tickets[item.ticket!] += amount;
    detail = `${item.name} ${save.tower.tickets[item.ticket!]}장`;
  } else {
    save.shared.items[item.id] = (save.shared.items[item.id] ?? 0) + amount;
    detail = `${item.name} 보유 ${save.shared.items[item.id]}`;
  }
  save.shared.jade -= price;
  record(save, rowId, 'jade', price, nowMs);
  return { ok: true, id: rowId, price, currency: 'jade', detail };
}

function record(save: SaveData, id: string, currency: ShopCurrency, price: number, nowMs: number, result?: string): void {
  save.runLog.shopPurchases.push({ at: nowMs, factionId: save.factionId, itemId: id, currency, price, ...(result ? { result } : {}) });
}

/** 산다 (GDD 25-9): 돈·상한·조건을 다시 확인하고 바로 효과를 낸다. 실패하면 아무것도 바뀌지 않는다. rand = 희귀 타일 굴림(0~1), minTier = 뽑기의 이번 하한 티어(10회 확정, engine/gachaTier.ts) */
export function buyShopItem(save: SaveData, faction: FactionConfig, id: string, nowMs: number = Date.now(), rand: () => number = Math.random, files?: readonly string[], minTier = 1): BuyResult {
  if (id.startsWith(JADE_ITEM_PREFIX)) return buyJadeItem(save, faction, id, nowMs); // 영옥 [소모품] (코딩393)
  const gold = getGoldItem(id);
  if (gold) {
    const row = goldRows(save, faction, nowMs).find((r) => r.id === id); // 하루 판매 수는 nowMs 기준 (C.241 — 날짜가 다르면 Date.now() 로 잘못 셌다)
    if (!row) return { ok: false, reason: '지금은 살 수 없는 품목입니다' };
    if (!row.canBuy || row.price === null) return { ok: false, reason: row.lock ?? '살 수 없습니다' };
    const price = row.price;
    let detail = '';
    let tile: string | undefined;
    let firstDraw: boolean | undefined;
    let drawn: string | undefined;
    let engrave: string | undefined;
    let gear: string | undefined;
    let petTrait: PetTraitDrawn | undefined;
    let owned: number | undefined;
    switch (gold.kind) {
      case 'food':
        addFood(save.shared.food, gold.food!, 1);
        detail = `${faction.foodNames[gold.food!]} 보유 ${save.shared.food[gold.food!]}`;
        break;
      case 'calm':
      case 'wake':
      case 'medicine':
      case 'battle':
        storeConsumable(save, gold.id);
        countShopDaily(save, gold.id, nowMs);
        detail = `${gold.name} 보유 ${save.shared.items[gold.id]}`;
        break;
      case 'sortie':
        storeConsumable(save, gold.id);
        detail = `${gold.name} 보유 ${save.shared.items[gold.id]}`;
        break;
      case 'trainingTicket':
        save.training.tickets += 1;
        detail = `수련권 ${save.training.tickets}장`;
        break;
      case 'tileDraw': {
        firstDraw = save.tiles.draws === 0;
        tile = rollTileDraw(save.factionId, firstDraw, rand, minTier);
        save.tiles.draws++;
        owned = save.tiles.collection[tile] = (save.tiles.collection[tile] ?? 0) + 1;
        detail = `${tileName(tile, save.factionId)} 보유 ${save.tiles.collection[tile]}`;
        break;
      }
      case 'rareTile': {
        const pool = rareTilePool(save);
        tile = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
        save.tiles.collection[tile] = (save.tiles.collection[tile] ?? 0) + 1;
        detail = `${tileName(tile, save.factionId)} 보유 ${save.tiles.collection[tile]}`;
        break;
      }
      case 'deckSlot':
        save.shared.deckSlots++;
        detail = `타일 배치 ${BALANCE.provisional.expedition.deckSize + save.shared.deckSlots}칸`;
        break;
      case 'gear':
        ({ detail, uid: gear } = giveGear(save, faction, rollGear({ kind: gold.gearKind!, grade: 'normal', star: gearStarOf(save) }, rand), 'shop', nowMs));
        break;
      case 'specialTicket': {
        // 먼저 날·주 채움을 끝낸 뒤 +1 (채움 = '그 수까지'라 나중에 채우면 산 장이 묻힌다)
        refillTickets(save.tower.tickets, nowMs);
        save.tower.tickets[gold.ticket!] += 1;
        detail = `${gold.name} ${save.tower.tickets[gold.ticket!]}장`;
        break;
      }
      case 'evReset':
        save.shared.items[gold.id] = (save.shared.items[gold.id] ?? 0) + 1;
        detail = `${gold.name} 보유 ${save.shared.items[gold.id]}`;
        break;
      case 'traitDraw': {
        const tid = rollDetachTrait(rand, minTier); // 티어 → 그 티어의 특성, 중복 가능 (GDD 5-6)
        addTrait(save.shared.traits, tid);
        owned = save.shared.traits[tid]!.n;
        drawn = tid; // 런 로그 구매 기록 result = 뽑힌 특성 id
        const t = getDetachTrait(tid)!;
        detail = `${t.name} — ${detachEffectText(t)}`;
        break;
      }
      case 'engraveDraw': {
        engrave = rollEngrave(rollGrade(weightOdds(BALANCE.provisional.gacha.engraveDraw.grades, (g) => GACHA_BALL_GRADES[g] ?? 1, minTier), rand), rand); // 등급 → 효과 (C.931)
        gainEngrave(save, engrave, 'shop', nowMs);
        owned = engraveOwned(save, engrave);
        detail = engraveName(engrave, faction);
        break;
      }
      case 'petTraitDraw': {
        const pool = petTraitsOfTier(rollGrade(weightOdds(BALANCE.provisional.gacha.petTraitDraw.grades, (g) => GACHA_BALL_GRADES[g] ?? 1, minTier), rand)); // 티어 → 그 티어 안에서 같은 확률
        petTrait = gainPetTrait(save.shared.pets, pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!)!;
        const { kind, uid } = petTrait;
        owned = petTrait.count;
        save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'traitGet', petId: '', trait: kind, uid, gold: price, draw: true });
        detail = petTraitName(kind, save.factionId);
        break;
      }
    }
    const currency = row.currency;
    if (currency === 'jade') save.shared.jade -= price;
    else save.shared.tradeCoins -= price;
    record(save, id, currency, price, nowMs, tile ?? drawn ?? engrave ?? petTrait?.kind);
    return { ok: true, id, price, currency, detail, ...(tile ? { tile } : {}), ...(firstDraw !== undefined ? { firstDraw } : {}), ...(drawn ? { trait: drawn } : {}), ...(engrave ? { engrave } : {}), ...(gear ? { gear } : {}), ...(petTrait ? { petTrait } : {}), ...(owned !== undefined ? { owned } : {}) };
  }
  const c = getCosmetic(id);
  if (!c || (c.category === 'skin' && !canWear(save.factionId, c.look)) || !shopVisible(c, save.shared.cosmetics, files)) return { ok: false, reason: '지금은 살 수 없는 품목입니다' };
  if (save.shared.cosmetics.includes(id)) return { ok: false, reason: '이미 가지고 있습니다' };
  const price = cosmeticPrice(c);
  if (save.shared.jade < price) return { ok: false, reason: shortText('jade', price - save.shared.jade) };
  save.shared.jade -= price;
  save.shared.cosmetics.push(id);
  record(save, id, 'jade', price, nowMs);
  return { ok: true, id, price, currency: 'jade', detail: `${cosmeticName(c, faction)} 보유` };
}

/** 보상으로 꾸밈을 준다 (GDD 27장 기기 디자인 source 'reward' 등). 돈·상점 노출과 무관, 이미 있으면 false. 구매 기록은 남기지 않는다 */
export function grantCosmetic(save: SaveData, id: string): boolean {
  const c = getCosmetic(id);
  if (!c || c.category === 'skin' || save.shared.cosmetics.includes(id)) return false;
  save.shared.cosmetics.push(id);
  return true;
}

/** 꾸밈 입기 (지금 트랙, 분류마다 하나 — 같은 분류의 다른 것은 벗는다). 보유하지 않았거나 이 종족이 못 입는 스킨이면 false */
export function wearCosmetic(save: SaveData, id: string): boolean {
  const c = getCosmetic(id);
  if (!c || !save.shared.cosmetics.includes(id)) return false;
  if (c.category === 'skin') {
    const skin = skinIdOfItem(id);
    if (!skin || !canWear(save.factionId, skin) || !skinAllowedNow(save, skin)) return false; // 초월자 전투 방식 스킨 잠금 (GDD 12-4 v6.093, C.465)
    save.skin = skin;
  } else save.wear[c.category as WearCategory] = id;
  return true;
}

/** 그 분류를 [기본]으로 (벗기) */
export function unwearCategory(save: SaveData, category: CosmeticCategory): void {
  if (category === 'skin') { if (skinAllowedNow(save, null)) save.skin = null; } // 잠금 묶음에 기본 모델이 없으면 못 벗는다 (C.465)
  else delete save.wear[category as WearCategory];
}

/** 다마고치 모드 [디자인] 목록 (GDD 30장): 이 세이브가 가진 기기 디자인 중 그림이 있는 것 (데이터 순서). 기본형(CSS 기기)은 화면이 맨 앞에 따로 둔다 */
export function ownedDeviceDesigns(save: Pick<SaveData, 'shared'>, files?: readonly string[]): CosmeticItemDef[] {
  return COSMETIC_ITEMS.filter((c) => c.category === 'device' && save.shared.cosmetics.includes(c.id) && deviceArt(c, files) !== null);
}

/** 지금 트랙이 입은 꾸밈 품목 (분류 → 품목). 화면 표시(cosmetics.ts)가 읽는다 */
export function wornCosmetics(save: Pick<SaveData, 'skin' | 'wear'>): CosmeticItemDef[] {
  return Object.values(save.wear).map((id) => getCosmetic(id)).filter((c): c is CosmeticItemDef => c !== undefined);
}

// ── 우라하라 (GDD 85장 5번, C.140): 와 있는 동안 품목 칸마다 한 개씩, 골드로. 티어는 보이지 않는다(품목 등급만) ──

/** 우라하라 각인석 품목 → 각인석 id (효과 × 품목 등급, C.676). 각인석 품목이 아니면 null */
export function wandererEngraveId(w: Pick<WandererItemDef, 'kind' | 'effect' | 'grade'>): string | null {
  return w.kind === 'engrave' && w.effect ? engraveId(w.effect as EngraveEffect, w.grade as GearGrade) : null;
}

/** 우라하라 정해진 장비 (C.684, 사용자 2026-12-07 "우라하라 남은 랜덤 품목은 추천대로 해"): item = '<종류>:<옵션>'. 레어 품목의 장신구 = 일반 장신구(장신구는 일반·영웅·전설) */
export function wandererFixedGear(w: Pick<WandererItemDef, 'kind' | 'item' | 'grade'>): { kind: 'armor' | 'accessory'; opt: string; rollGrade: 'normal' | 'rare' | 'epic' } | null {
  if (w.kind !== 'gear' || !w.item) return null;
  const i = w.item.indexOf(':');
  const kind = w.item.slice(0, i);
  if (kind !== 'armor' && kind !== 'accessory') return null;
  const g = w.grade === 'epic' ? 'epic' : 'rare';
  return { kind, opt: w.item.slice(i + 1), rollGrade: kind === 'accessory' && g === 'rare' ? 'normal' : g };
}

/** 우라하라 품목 이름 (C.676): 노력치 책 = 종족 설정 책 이름(괴력의 서 등) · 각인석 = 효과까지 · 그 밖 = 데이터 이름 */
export function wandererItemName(w: WandererItemDef, faction: Pick<FactionConfig, 'id' | 'evBookNames' | 'gearSlotNames'>): string {
  const book = w.kind === 'evBook' && w.item ? evItemOf(w.item) : null;
  if (book?.kind === 'book') return faction.evBookNames[book.stat];
  if (w.kind === 'blueprint' && w.item) return blueprintName(w.item, faction); // '영웅 물방 방어구 설계도' (C.681)
  const fg = wandererFixedGear(w);
  if (fg) return fixedGearLabel(fg.rollGrade, fg.kind, fg.opt, faction); // 정해진 장비 (C.684)
  if (w.kind === 'rareTile' && w.item) return tileName(w.item, faction.id); // 정해진 타일 (C.684)
  if (w.kind === 'pet' && w.item) return `펫 알: ${(faction as Partial<Pick<FactionConfig, 'petNames'>>).petNames?.[w.item] ?? w.item}`; // 정해진 펫 (C.684)
  const stone = wandererEngraveId(w);
  if (stone) return engraveName(stone, faction); // '각인석 · 공격속도 +7' (C.955) — 화면은 효과 줄을 따로 안 쓴다
  return w.name;
}

/** 노력치 품목 효과 한 줄 (C.676 사용자 2026-12-07 "걍 힘 노력치 +10(상한 이상 사용 불가) 이럼 되잖아"): 효과 + 괄호 제한만 */
export function evItemEffectText(id: string, factionId: string): string {
  const it = evItemOf(id);
  if (!it) return '';
  if (it.kind === 'resetAll') return '모든 능력치 노력치 0(상한 밖·계승분은 안 깎임)'; // 코딩393
  if (it.kind === 'traitReset') return '특성 칸 1개 비우기'; // 코딩393 (마스터AV 확정 — 사용자 "초기화시켜서 빈칸 만들어둬야지만 가능함")
  return it.kind === 'book' ? `${statName(it.stat, factionId)} 노력치 +${it.step}(상한 이상 사용 불가)` : `고른 능력치 노력치 −${it.step}(0 아래·상한 밖·계승분은 안 깎임)`;
}

/** 상인 품목 효과 한 줄 */
export function wandererEffect(itemId: string, kitFaction: FactionConfig): string {
  const faction = withBaseItemNames(kitFaction); // 품목 설명 = 종족 기본 이름 (C.651)
  const w = getWandererItem(itemId);
  if (!w) return '';
  const n = wandererAmount(itemId);
  switch (w.kind) {
    case 'food': return `${faction.foodNames[w.food!]} +${n}`;
    case 'calm': return riskDownText(faction.riskGaugeName, n);
    case 'wake': return conditionUpText(n);
    case 'trainingTicket': return `지금 트랙 수련권 +${n}`;
    case 'rareTile': return w.item ? '' : `드문 타일 1장(${TD.groups.rare!.map((id) => tileName(id, faction.id)).join('·')} 중)`;
    case 'elixir': return `${riskDownText(faction.riskGaugeName, n)} · 컨디션 가득 · ${cureStatusText(CARE_STATUS_NAMES.weak)}`;
    case 'pet': return w.item ? '' : '아직 없는 펫 1마리';
    case 'hpPotion': return battleItemText(itemId);
    case 'evReset': return evItemEffectText(w.item!, faction.id) + (n > 1 ? ` · ${n}장` : '');
    case 'medicine': { const g = getGoldItem(w.item!); return g ? goldEffect(g, kitFaction) : ''; } // 옛 상점 '약' 물건 = 같은 효과 글 (C.664)
    case 'specialTicket': return `특수던전 ${w.ticket === 'daily' ? '요일던전' : w.ticket === 'boss' ? '보스전' : '토벌전'} 입장 ${n}번 · 지금 트랙 입장권 +${n}`;
    case 'hogyokuMat': return `${HOGYOKU_MATERIAL_NAMES[w.material!]} +${n}`; // 쓰는 곳 말 삭제 (C.681)
    case 'refine': return refineDesc(kitFaction.weaponName); // 쓰는 곳 한 줄 (C.726 — 사용자 12-08 지시로 C.687 빈 줄을 채움)
    case 'blueprint': { const lg = parseBlueprint(w.item!); const c = lg?.kind === 'legend' ? craftCost(getGearLegend(lg.opt)!) : blueprintCost(w.item!); return c ? `제작 재료: ${matsText(c.mats)} · 골드 ${numText(c.gold)}` : ''; } // 설계도 = 만들 때 드는 것 (C.681)
    case 'engrave': return engraveEffectText(wandererEngraveId(w)!, faction.id); // 효과가 정해진 각인석 하나 (C.676)
    case 'evBook': return evItemEffectText(w.item!, faction.id) + (n > 1 ? ` · ${n}권` : '');
    case 'gear': { const fg = wandererFixedGear(w); if (fg) return ''; } // 이름에 종류·옵션이 다 있어 효과 줄 없음 (C.687 마스터 검수 — '1개(★ = 지금 단계 권장)' 삭제)
      return w.grade === 'epic' ? `영웅 방어구 또는 장신구 1개(★ = 지금 단계 권장)` : `${GEAR_GRADE_NAMES[w.grade as GearGrade]} 방어구 또는 일반 장신구 1개(★ = 지금 단계 권장)`; // 전설은 제작으로만 (GDD 9-1 v6.384)
  }
}

/** 상인 품목을 효과 때문에 못 사는 이유 (돈과 별개) */
function wandererBlock(save: SaveData, itemId: string): string | null {
  const w = getWandererItem(itemId);
  if (!w) return '모르는 품목입니다';
  switch (w.kind) {
    case 'food': return null; // 먹이 보관 상한 없음 (GDD v6.005)
    case 'trainingTicket': return null; // 수련권 개수 제한 없음 (GDD 216장 2)
    case 'rareTile': return !save.tiles.unlocked ? TILES_LOCKED_TEXT : w.item ? (tileDrawGroup('rare', save.factionId).includes(w.item) ? null : '쓸 수 없는 타일') : tileDrawGroup('rare', save.factionId).length > 0 ? null : TILES_LOCKED_TEXT;
    case 'pet': return w.item ? (save.shared.pets.owned[w.item] ? '이미 있습니다' : null) : pickNewPet(save.shared.pets, () => 0, getFaction(save.factionId).pets) === null ? '펫을 다 가졌습니다' : null;
    case 'gear': return gearFullText(save);
    case 'hogyokuMat': return null; // 붕옥 재료 상한 없음
    case 'evBook': return null; // 노력치 책 보관 상한 없음 (C.582)
    case 'evReset': return null;
    case 'refine': return null;
    case 'blueprint': return null;
    case 'medicine': return null; // 소모품 보유 상한 없음
    case 'specialTicket': return null; // 산 입장권은 상한 없음
    default: return null; // 소모품 보유 상한 없음 (C.651)
  }
}

/** 상인 줄 (상인이 와 있을 때만, 없으면 []). id = 품목 id(한 방문에 중복 없음), have = 등급 */
export function wandererRows(save: SaveData, faction: FactionConfig): (ShopRow & { grade: WandererGrade; sold: boolean })[] {
  const v = save.shared.wanderer.visit;
  if (!v) return [];
  // 펫이 열리기 전에 와 있던 상인의 펫 품목은 목록에서 뺀다 (GDD 241-0, C.408 — 새로 오는 상인은 처음부터 안 들고 온다)
  const petOpen = gateOpen(save, 'pet');
  return v.stock.filter((st) => petOpen || getWandererItem(st.itemId)?.kind !== 'pet').map((st) => {
    const w = getWandererItem(st.itemId)!;
    const block = st.sold ? '팔림' : wandererBlock(save, st.itemId) ?? (wallet(save, 'gold') < st.price ? shortText('gold', st.price - wallet(save, 'gold')) : null);
    // 첫 방문(GDD 5-5 v6.333, C.618): 값은 이미 반값 — 정가를 같이 넘겨 화면이 줄 그은 원래 값을 보인다
    const full = wandererPrice(st.itemId);
    return { id: st.itemId, currency: 'gold' as const, name: wandererItemName(w, faction), effect: wandererEffect(st.itemId, faction), price: st.price, canBuy: block === null, lock: block, have: WANDERER_GRADE_NAMES[w.grade], confirm: false, grade: w.grade, sold: st.sold, ...(v.first && full > st.price ? { fullPrice: full } : {}) };
  });
}

/** 상인에게 산다: 돈·상한을 다시 확인하고 효과를 낸다(소모품은 보관함으로). 런 로그 wanderer 에 buy. 실패하면 아무것도 바뀌지 않는다. rand = 희귀 타일 굴림 */
export function buyWandererItem(save: SaveData, faction: FactionConfig, itemId: string, nowMs: number = Date.now(), rand: () => number = Math.random): BuyResult {
  const v = save.shared.wanderer.visit;
  const st = v?.stock.find((x) => x.itemId === itemId && !x.sold) ?? v?.stock.find((x) => x.itemId === itemId); // 같은 품목 두 칸 가능 (C.681) — 안 팔린 칸부터
  const w = getWandererItem(itemId);
  if (!v || !st || !w) return { ok: false, reason: '우라하라가 팔지 않는 품목입니다' };
  if (st.sold) return { ok: false, reason: '이미 팔렸습니다' };
  const row = wandererRows(save, faction).find((r) => r.id === itemId && !r.sold);
  if (!row) return { ok: false, reason: '우라하라가 팔지 않는 품목입니다' }; // 아직 안 열린 품목(펫 해금 전 펫 알)
  if (!row.canBuy) return { ok: false, reason: row.lock ?? '살 수 없습니다' };
  const n = wandererAmount(itemId);
  let detail = '';
  let tile: string | undefined;
  let gear: string | undefined;
  switch (w.kind) {
    case 'food':
      addFood(save.shared.food, w.food!, n);
      detail = `${faction.foodNames[w.food!]} 보유 ${save.shared.food[w.food!]}`;
      break;
    case 'trainingTicket':
      save.training.tickets += n;
      detail = `수련권 ${save.training.tickets}장`;
      break;
    case 'rareTile': {
      const pool = tileDrawGroup('rare', save.factionId);
      tile = w.item ?? pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!; // 정해진 타일 (C.684)
      save.tiles.collection[tile] = (save.tiles.collection[tile] ?? 0) + 1;
      detail = `${tileName(tile, save.factionId)} 보유 ${save.tiles.collection[tile]}`;
      break;
    }
    case 'pet': {
      const id = w.item ?? pickNewPet(save.shared.pets, rand, getFaction(save.factionId).pets)!; // 정해진 펫 (C.684)
      grantPet(save.shared.pets, id, nowMs);
      save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'get', petId: id, source: 'wanderer' });
      detail = faction.petNames[id] ?? id;
      break;
    }
    case 'hogyokuMat':
      gainHogyokuMaterial(save, w.material!, n, 'wanderer', nowMs);
      detail = `${HOGYOKU_MATERIAL_NAMES[w.material!]} 보유 ${materialHave(save, w.material!)}`;
      break;
    case 'gear':
      { const fg = wandererFixedGear(w); ({ detail, uid: gear } = giveGear(save, faction, rollGear({ ...(fg ? { kind: fg.kind, opt: fg.opt } : {}), grade: w.grade as GearGrade, star: gearStarOf(save), epicAccessory: w.grade === 'epic' }, rand), 'wanderer', nowMs)); } // 정해진 장비 = 종류·옵션 고정, 수치만 굴림 (C.684) // 영웅 장신구는 우라하라에서만 (사용자 2026-12-05)
      break;
    case 'evBook': {
      // 정해진 책 n권 (C.676 — 옛 '능력치 무작위' 상자 대신 그 칸의 책): 가방 기타 + 런 로그 evItems 'gain'
      const id = w.item!;
      save.shared.items[id] = (save.shared.items[id] ?? 0) + n;
      (save.runLog.evItems ??= []).push({ at: nowMs, factionId: save.factionId, kind: 'gain', itemId: id, source: 'wanderer', count: n });
      detail = `${wandererItemName(w, faction)} ${save.shared.items[id]}권`;
      break;
    }
    case 'medicine':
      storeConsumable(save, w.item!, n);
      detail = `${w.name} 보유 ${save.shared.items[w.item!]}`;
      break;
    case 'refine':
      save.shared.refineStones += n;
      detail = `${faction.refineStoneName} 보유 ${save.shared.refineStones}`;
      break;
    case 'blueprint':
      save.shared.items[w.item!] = (save.shared.items[w.item!] ?? 0) + n;
      detail = `${blueprintName(w.item!, faction)} 보유 ${save.shared.items[w.item!]}`;
      break;
    case 'evReset':
      save.shared.items[w.item!] = (save.shared.items[w.item!] ?? 0) + n;
      detail = `${w.name} 보유 ${save.shared.items[w.item!]}`;
      break;
    case 'specialTicket':
      refillTickets(save.tower.tickets, nowMs); // 먼저 날·주 채움을 끝낸 뒤 +n (상점 때와 같게)
      save.tower.tickets[w.ticket!] += n;
      detail = `${w.name} ${save.tower.tickets[w.ticket!]}장`;
      break;
    case 'engrave': {
      // 각인석 (C.583 → C.676): 품목 등급 = 각인석 등급, 효과 = 그 칸에 정해진 효과
      const stone = wandererEngraveId(w)!;
      gainEngrave(save, stone, 'wanderer', nowMs);
      detail = engraveName(stone, faction);
      break;
    }
    default:
      storeConsumable(save, itemId);
      detail = `${w.name} 보유 ${save.shared.items[itemId]}`;
  }
  save.shared.tradeCoins -= st.price;
  st.sold = true;
  save.runLog.wanderer.push({ at: nowMs, factionId: save.factionId, kind: 'buy', tier: v.tier, itemId, price: st.price });
  return { ok: true, id: itemId, price: st.price, currency: 'gold', detail, ...(tile ? { tile } : {}), ...(gear ? { gear } : {}) };
}

// ── 장비 (GDD 91장 2번, C.150): 기본 상점 '장비' 탭 = 노말 종류별 1개씩, 우라하라 = 레어·영웅·전설 (품목 등급 = 장비 등급) ──

/** 종류별 주 능력치 안내 (GDD 91장 4번) */
const GEAR_STAT_HINT: Record<string, string> = { armor: '물방·마방·양방·체력·회피 중 하나', accessory: '능력치·속성 피해·치명·블록 등 옵션 1줄' }; // GDD 9-1 v6.384

/** 상점 장비 종류 이름 (종족 설정 gearSlotNames: 그 종류의 첫 칸 이름) */
function gearKindLabel(item: GoldItemDef, faction: FactionConfig): string {
  const slot = item.gearKind === 'accessory' ? 'acc1' : item.gearKind!;
  return faction.gearSlotNames[slot];
}

/** 상점·상인 장비의 ★ = 지금 단계의 권장 난이도 */
function gearStarOf(save: Pick<SaveData, 'evolution'>): number {
  return recommendedDifficulty(save.evolution.tierIndex);
}

function gearFullText(save: Pick<SaveData, 'shared'>): string | null {
  return gearFull(save.shared.gear) ? `장비 보관 가득 (${BALANCE.provisional.gear.cap}/${BALANCE.provisional.gear.cap})` : null;
}

/** 산 장비를 보관함에 (런 로그 gear get). 가득은 줄 단계에서 막는다 */
function giveGear(save: SaveData, faction: FactionConfig, roll: GearRoll, source: 'shop' | 'wanderer', nowMs: number): { detail: string; uid: string } {
  const it = grantGear(save.shared.gear, roll, nowMs)!;
  save.runLog.gear.push({ at: nowMs, factionId: save.factionId, kind: 'get', uid: it.uid, gearKind: it.kind, grade: it.grade, star: it.star, source, ...(it.legend ? { legend: it.legend } : {}) });
  const slot = it.kind === 'accessory' ? 'acc1' : it.kind;
  const lg = it.legend ? getGearLegend(it.legend) : undefined;
  return { uid: it.uid, detail: lg ? `전설 ${lg.name}` : `${it.kind === 'accessory' && it.grade === 'normal' ? '일반' : GEAR_GRADE_NAMES[it.grade]} ${faction.gearSlotNames[slot]}` };
}

// ── 특성 상점 (GDD 150장 3·4, C.227): 탈착 특성 — 뽑기 상점에서 얻어(중복 가능) 빈 특성 칸에 끼우고 방에서 뺀다(원정 중 잠금) ──

/** 원정 중 잠금 한 줄 */
export const TRAIT_LOCKED_IN_RUN = '모험 중에는 바꿀 수 없습니다';

/** 특성 강화 (GDD 5-6, 사용자 2026-12-22 "재료가 같은 특성 이랑 골드"): 같은 특성 1개 + 골드 → 본체 +1. 두 트랙에 끼운 것도 같이 오른다. 모험 중 잠금. 안 되면 아무것도 안 바뀐다 */
export function enhanceTraitLock(save: SaveData, id: string): string | null {
  return save.activeExpedition ? TRAIT_LOCKED_IN_RUN : traitEnhanceLock(save.shared.traits, id, wallet(save, 'gold'));
}
export function enhanceTrait(save: SaveData, id: string, nowMs: number = Date.now()): { ok: true; plus: number; price: number } | { ok: false; reason: string } {
  const lock = enhanceTraitLock(save, id);
  if (lock) return { ok: false, reason: lock };
  const s = save.shared.traits[id]!;
  const price = traitEnhanceCost(getDetachTrait(id)!, s.plus)!;
  save.shared.tradeCoins -= price;
  save.shared.traits[id] = { n: s.n - 1, plus: s.plus + 1 };
  syncTraitPlus(save);
  record(save, `trait-enhance-${id}`, 'gold', price, nowMs, `+${s.plus + 1}`);
  return { ok: true, plus: s.plus + 1, price };
}
/** 두 트랙에 끼운 특성의 강화를 가진 목록과 맞춘다 */
export function syncTraitPlus(save: SaveData): void {
  for (const t of [save, ...(save.otherTracks ?? [])]) if (t.evolution?.abilities) syncDetachPlus(t.evolution.abilities, save.shared.traits);
}

/** 끼우기·빼기를 못 하는 이유 (원정 중 · 칸 없음 …). 되면 null */
export function traitToggleLock(save: SaveData, id: string): string | null {
  if (save.activeExpedition) return TRAIT_LOCKED_IN_RUN;
  const l = save.evolution.abilities;
  if (!l) return '특성 칸이 없습니다';
  if (detachedOf(l).includes(id)) return null;
  return detachLock(l, ownedTraits(save.shared.traits), id);
}

/** 지금 트랙 특성 칸에 끼운다 / 뺀다 (방에서만 — 원정 중 잠금). 됐으면 true */
export function equipTrait(save: SaveData, id: string): boolean {
  const l = save.evolution.abilities;
  if (save.activeExpedition || !l) return false;
  if (!equipDetach(l, ownedTraits(save.shared.traits), id)) return false;
  syncDetachPlus(l, save.shared.traits);
  return true;
}
export function unequipTrait(save: SaveData, id: string): boolean {
  const l = save.evolution.abilities;
  if (save.activeExpedition || !l) return false;
  return unequipDetach(l, id);
}

