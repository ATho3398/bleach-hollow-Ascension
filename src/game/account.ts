// 계정 공용 상태(지갑·가방·치장·상점)와 도감·탑·미로 기억·붕옥 상태의 새 값과 읽을 때 보정

import { sanitizeDays } from '../engine/dayStamp';
import { BLUEPRINT_IDS } from '../engine/blueprint';
import { sanitizeTraitBag } from '../engine/traitShop';
import { BALANCE } from '../config/balance';
import { HOGYOKU_TRACK_IDS, hogyokuProgress, type HogyokuCost } from '../engine/transcend';
import { newFoodStock, sanitizeFoodStock } from '../engine/food';
import { isBossId } from '../data/bosses';
import { TOWER_FLOORS } from '../engine/tower';
import { isBossRushId, newSpecialState, sanitizeSpecial, sanitizeTickets } from '../engine/specialDungeon';
import { FREE_COSMETICS, getCosmetic, getGoldItem, type WearCategory } from '../data/shop';
import { newWandererState, sanitizeWanderer } from '../engine/wanderer';
import { newSortieSlots, sanitizeSortie, SORTIE_IDS } from '../engine/sortie';
import { isEngraveId } from '../engine/weapon';
import { newGearState, sanitizeGear } from '../engine/gear';
import { newUnlockState, sanitizeUnlocks } from '../engine/unlocks';
import { newPetState, sanitizePets } from '../engine/pet';
import { BATTLE_ITEM_IDS, CONSUMABLE_IDS } from '../inventory';
import { MATERIAL_IDS } from '../data/materials';
import { EV_ITEM_IDS } from '../engine/evItems';
import type { BossDexEntry, HogyokuState, MachineRecord, MazeMemory, OwedGear, SaveData, SharedState, ShopDaily, TowerState, TutorialClaim, WearState } from './types';
import { isRec, nonNegInt } from './util';

/** 탑 상태 보정: best 는 0~꼭대기 정수 */
export function sanitizeTower(raw: unknown): TowerState {
  const r = (isRec(raw) ? raw : {}) as Partial<Record<keyof TowerState, unknown>>;
  const b = typeof r.best === 'number' && Number.isFinite(r.best) ? Math.floor(r.best) : 0;
  return { best: Math.min(TOWER_FLOORS, Math.max(0, b)), tickets: sanitizeTickets(r.tickets) };
}

/** 고정 던전 기억 정리: 'x,y' 칸 id 만, 체크포인트는 문자열 또는 null */
export function sanitizeMazeMemory(v: unknown): Record<string, MazeMemory> {
  const out: Record<string, MazeMemory> = {};
  if (!isRec(v)) return out;
  for (const [id, m] of Object.entries(v)) {
    if (!isRec(m)) continue;
    const known = Array.isArray(m.known) ? [...new Set(m.known.filter((x): x is string => typeof x === 'string' && /^\d+,\d+$/.test(x)))] : [];
    out[id] = { known, checkpoint: typeof m.checkpoint === 'string' && /^\d+,\d+$/.test(m.checkpoint) ? m.checkpoint : null };
  }
  return out;
}

/** 고정 던전 기억 갱신 (귀환·패배 정산 때): 간 칸을 더하고, 체크포인트에서 귀환했으면 거기, 클리어·패배면 체크포인트 지움(처음부터) */
export function rememberMaze(track: Pick<SaveData, 'mazeMemory'>, map: { dungeon?: string; visited: readonly string[]; checkpoint?: string } | undefined): void {
  if (!map?.dungeon) return;
  const cur = track.mazeMemory[map.dungeon] ?? { known: [], checkpoint: null };
  track.mazeMemory[map.dungeon] = { known: [...new Set([...cur.known, ...map.visited])], checkpoint: map.checkpoint ?? null };
}

/** 강화 트랙 빈 값 (트랙 id 는 balance 에서) */
export function emptyHogyokuTracks(): HogyokuCost {
  return Object.fromEntries(HOGYOKU_TRACK_IDS.map((id) => [id, 0])) as HogyokuCost;
}

/** 붕옥 개발 %(0~100 정수, 내림) = 세 트랙 평균 ÷ trackMax (GDD 12-3 v6.014) */
export function hogyokuPercent(h: Pick<HogyokuState, 'tracks'>): number {
  return Math.floor(hogyokuProgress(h.tracks) * 100 + 1e-9);
}

export function newHogyokuState(): HogyokuState {
  return { tabOpen: false, tabNotice: false, appearedAt: null, tracks: emptyHogyokuTracks(), developed: 0, resonance: false, resonatedAt: null };
}

export function sanitizeBossDex(raw: unknown): Record<string, BossDexEntry> {
  const out: Record<string, BossDexEntry> = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    const e = (v ?? {}) as { kills?: unknown; firstAt?: unknown };
    if ((isBossId(id) || isBossRushId(id)) && nonNegInt(e.kills) > 0) out[id] = { kills: nonNegInt(e.kills), firstAt: nonNegInt(e.firstAt) };
  }
  return out;
}

/** 기본으로 주는 꾸밈 id (GDD 29장: 영옥 구슬) */
export const freeCosmeticIds = (): string[] => FREE_COSMETICS.map((c) => c.id);

/** 새 트랙의 기본 착용: 기본으로 주는 꾸밈 (분류마다 하나). 기기 디자인은 입히지 않는다 — 기본은 [기본형](CSS 기기)이고, 기본 제공 디자인(사신대행증·11번대)은 보유만 시켜 [디자인]에서 고른다 (GDD 56, C.112) */
export function defaultWear(): WearState {
  const w: WearState = {};
  for (const c of FREE_COSMETICS) if (c.category !== 'device') w[c.category as WearCategory] ??= c.id;
  return w;
}

export function newSharedState(): SharedState {
  return { soulCrystals: 0, hogyokuShards: 0, resonanceEssence: 0, transcendShards: 0, refineStones: 0, engraves: {}, food: newFoodStock(), tradeCoins: 0, jade: 0, tutorials: {}, dexRewards: [], deckSlots: 0, cosmetics: freeCosmeticIds(), items: {}, wanderer: newWandererState(), pets: newPetState(), gear: newGearState(), battleItem: null, shopDaily: { day: '', bought: {} }, traits: {}, sortie: newSortieSlots(), unlocks: newUnlockState(), specialLooks: [], special: newSpecialState() };
}

/** 저장된 공유 자원을 정리한다 (모르는 값·음수·깨진 기록 보정) */
export function sanitizeShared(raw: unknown): SharedState {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<Record<keyof SharedState, unknown>>;
  const tutorials: Record<string, TutorialClaim[]> = {};
  if (typeof r.tutorials === 'object' && r.tutorials !== null && !Array.isArray(r.tutorials)) {
    for (const [fid, list] of Object.entries(r.tutorials as Record<string, unknown>)) {
      if (Array.isArray(list)) tutorials[fid] = sanitizeClaims(list);
    }
  }
  const dexRewards = Array.isArray(r.dexRewards) ? sanitizeClaims(r.dexRewards) : [];
  const SX = BALANCE.shop;
  // 기본으로 주는 꾸밈은 늘 보유 (GDD 29장)
  const cosmetics = [...new Set([...freeCosmeticIds(), ...(Array.isArray(r.cosmetics) ? r.cosmetics.filter((id): id is string => typeof id === 'string' && getCosmetic(id) !== undefined) : [])])];
  return {
    soulCrystals: nonNegInt(r.soulCrystals), hogyokuShards: nonNegInt(r.hogyokuShards), resonanceEssence: nonNegInt(r.resonanceEssence), transcendShards: nonNegInt(r.transcendShards), refineStones: nonNegInt(r.refineStones), engraves: sanitizeEngraveStock(r.engraves), food: sanitizeFoodStock(r.food), tradeCoins: nonNegInt(r.tradeCoins), jade: nonNegInt(r.jade), tutorials, dexRewards,
    deckSlots: Math.min(SX.deckSlotPrices.length, nonNegInt(r.deckSlots)), cosmetics,
    items: sanitizeItems(r.items), wanderer: sanitizeWanderer(r.wanderer), pets: sanitizePets(r.pets), gear: sanitizeGear(r.gear),
    battleItem: typeof r.battleItem === 'string' && getGoldItem(r.battleItem)?.battle ? r.battleItem : null,
    shopDaily: sanitizeShopDaily(r.shopDaily),
    traits: sanitizeTraitBag(r.traits),
    sortie: sanitizeSortie(r.sortie),
    unlocks: sanitizeUnlocks(r.unlocks),
    ...sanitizeRetro(r.retroPaid, r.gearOwed),
    ...(typeof r.blankBlock === 'number' && Number.isFinite(r.blankBlock) && r.blankBlock >= 0 ? { blankBlock: r.blankBlock } : {}),
    specialLooks: Array.isArray(r.specialLooks) ? [...new Set(r.specialLooks.filter((x): x is string => typeof x === 'string'))] : [],
    special: sanitizeSpecial(r.special),
  };
}

/** 소급 지급 기록·남긴 장비 정리: 장비 모양은 보관함과 같은 규칙(sanitizeGear)으로 거른다 */
function sanitizeRetro(paid: unknown, owed: unknown): Pick<SharedState, 'retroPaid' | 'gearOwed'> {
  const p = isRec(paid) ? paid : {};
  const list = (Array.isArray(owed) ? owed : []).filter(isRec).flatMap((v): OwedGear[] => {
    const it = sanitizeGear({ items: [{ ...v, uid: 'g1' }] }).items[0];
    if (!it) return [];
    const { uid: _uid, plus: _plus, gotAt: _gotAt, ...roll } = it;
    return [{ ...roll, source: v.source === 'stage' ? 'stage' : 'tower' }];
  });
  return { ...(isRec(paid) ? { retroPaid: { ...(p.gear === true ? { gear: true } : {}), ...(p.weapon === true ? { weapon: true } : {}) } } : {}), ...(list.length > 0 ? { gearOwed: list } : {}) };
}

/** 상점 하루 판매 기록 정리: 날짜 글자 + 회복 물건 id 의 1 이상 정수만 */
function sanitizeShopDaily(raw: unknown): ShopDaily {
  const r = isRec(raw) ? raw : {};
  const b = isRec(r.bought) ? r.bought : {};
  const days = sanitizeDays<string>(r.days, 'string');
  return { day: typeof r.day === 'string' ? r.day : '', bought: Object.fromEntries(BATTLE_ITEM_IDS.map((id) => [id, nonNegInt(b[id])] as const).filter(([, n]) => n > 0)), ...(days ? { days } : {}) };
}

/** 보관함 소모품 정리: 아는 소모품 id 의 1 이상 정수만. 전투 소모품(C.177)도 — C.183 전에는 빠져 있어 불러올 때마다 지워졌다 */
/** 각인석 보유 (C.583): 아는 각인석 id 만, 개수 1 이상 정수 */
function sanitizeEngraveStock(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (isRec(raw)) for (const [id, n] of Object.entries(raw)) if (isEngraveId(id) && nonNegInt(n) > 0) out[id] = nonNegInt(n);
  return out;
}

function sanitizeItems(raw: unknown): Record<string, number> {
  const r = isRec(raw) ? raw : {};
  return Object.fromEntries([...CONSUMABLE_IDS, ...BATTLE_ITEM_IDS, ...SORTIE_IDS, ...MATERIAL_IDS, ...EV_ITEM_IDS, ...BLUEPRINT_IDS].map((id) => [id, nonNegInt(r[id])] as const).filter(([, n]) => n > 0));
}

/** 수령 기록 목록 정리: 깨진 항목·중복 id 를 버린다 */
function sanitizeClaims(list: unknown[]): TutorialClaim[] {
  const seen = new Set<string>();
  return list.filter((c): c is TutorialClaim => {
    const ok = typeof c === 'object' && c !== null && typeof (c as TutorialClaim).goalId === 'string' && !seen.has((c as TutorialClaim).goalId);
    if (ok) seen.add((c as TutorialClaim).goalId);
    return ok;
  }).map((c) => ({ goalId: c.goalId, at: typeof c.at === 'number' ? c.at : 0 }));
}

/** 세이브 안 기록에서 가장 이른 시각(ms): 런 로그·칭호·슬롯 기록의 `at`/`…At` 숫자 (2001년 이후 값만). 없으면 null — 형식 25 마이그레이션의 "처음 시작한 날" */
export function earliestStamp(raw: unknown): number | null {
  let best: number | null = null;
  const walk = (v: unknown, key: string, depth: number): void => {
    if (depth > 6 || v === null || v === undefined) return;
    if (typeof v === 'number') {
      if ((key === 'at' || /At$/.test(key)) && Number.isFinite(v) && v > 1e12 && (best === null || v < best)) best = v;
      return;
    }
    if (Array.isArray(v)) for (const x of v) walk(x, key, depth + 1);
    else if (typeof v === 'object') for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, k, depth + 1);
  };
  const r = (isRec(raw) ? raw : {}) as Record<string, unknown>;
  for (const k of ['runLog', 'titles', 'slotLog', 'otherTracks', 'transcendentDex', 'lastSeenAt']) walk(r[k], k, 0);
  return best;
}

/** 기기 기록 보정 (깨진 값) */
export function sanitizeMachine(raw: unknown, fallbackAt: number): MachineRecord {
  const r = (isRec(raw) ? raw : {}) as Partial<Record<keyof MachineRecord, unknown>>;
  const at = typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) && r.createdAt >= 0 ? r.createdAt : fallbackAt;
  return { createdAt: at, playMs: nonNegInt(r.playMs) };
}
