// 세이브 읽을 때 값 보정 — 트랙·진화·돌봄·붕옥·치장 (형식 변환과 따로)

import { sanitizeDays } from '../engine/dayStamp';
import { T4_PREFIX, traitPoolDef } from '../engine/evolution/traitPool';
import { getDetachTrait } from '../engine/traitShop';
import { parseTrial } from '../engine/ascensionTrial';
import { BALANCE } from '../config/balance';
import { dropBasicBlockTraits, isBasicBlockTrait, newBuild, tidySlots, type BuildState } from '../engine/absorb';
import { CARE_ACTIONS, newNest, homeHpOf, type CareAction, type NestState } from '../engine/nest';
import { zeroStats, TRANSCENDENT_BASIS, type CombatBasisBuild, type EvolutionState } from '../engine/evolution';
import { tryGetForm } from '../data/evolution';
import { kitModeDefOf, upgradableBlocks } from '../engine/transcendKit';
import { isElement } from '../data/elements';
import { abilitySlotCount, cloneLoadout, newAbilityLoadout, type AbilityLoadout } from '../engine/evolution';
import { emptyRunLog, type RunLog, type IdentityRecord } from '../engine/runLog';
import { sanitizeRankState } from '../engine/rank';
import { FACTIONS, getFaction } from '../data/factions';
import { tryGetTranscendent } from '../data/transcendents';
import { HOGYOKU_TRACK_IDS, type HogyokuCost } from '../engine/transcend';
import { STAT_IDS } from '../data/schema';
import { TRAITS } from '../data/traits';
import { FOOD_IDS } from '../engine/faction';
import { parseGender } from '../engine/gender';
import { sanitizeEndless } from '../engine/endless';
import { sanitizeAdventure } from '../engine/adventure';
import { canWear, getSkin, mergedTierLook, validModelLook } from '../data/skins';
import { WEAPON_KINDS } from '../data/art/rig/pose';
import { skinHasArt } from '../data/art/manifest';
import { statSum, sanitizeRebirth } from '../engine/rebirth';
import { sanitizeTraining } from '../engine/training';
import { getCosmetic, skinItemId, WEAR_CATEGORIES } from '../data/shop';
import { sanitizeAutoAbsorbOptions } from '../engine/absorb/auto';
import { sanitizeWeapon } from '../engine/weapon';
import { sanitizeWornTitle } from '../titleWear';
import { sanitizeTilePresets } from '../tilePresets';
import { type HogyokuState, SCREEN_KEYS, type SaveData, type SlotSettingsData, type TileStock, type TrackKey, type TranscendentEntry, type WearState } from './types';
import { cloneBuildOf, isRec, nonNegInt } from './util';
import { sanitizeMazeMemory, sanitizeTower } from './account';
import { allTracks, forEachTrack, sanitizeDifficulty, trackRulesOf } from './tracks';
import { newTileStock } from './create';
import { applyTrackRiskFloor } from './care';

/** 옛 안정 수치 필드를 버린다 (GDD 239장 4, 형식 72 · 불러올 때도 한 번 더) */
export function stripStability(t: Record<string, unknown>): void {
  if (isRec(t.nest)) delete (t.nest as Record<string, unknown>).stability;
  const ex = t.activeExpedition;
  if (isRec(ex)) {
    delete (ex as Record<string, unknown>).stability;
    if (isRec((ex as Record<string, unknown>).exp)) delete ((ex as Record<string, unknown>).exp as Record<string, unknown>).stability;
  }
  const evos = isRec(t.runLog) && isRec((t.runLog as Record<string, unknown>).tiers) ? (((t.runLog as Record<string, unknown>).tiers as Record<string, unknown>).evolutions) : null;
  if (Array.isArray(evos)) for (const e of evos) if (isRec(e)) delete (e as Record<string, unknown>).stability;
}

/** 이름·성별 기록 보정 (C.326): 모양이 맞는 것만 */
export function sanitizeIdentities(raw: unknown): IdentityRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((r): r is IdentityRecord => isRec(r) && typeof r.at === 'number' && typeof r.name === 'string' && typeof r.factionId === 'string'
    && (r.source === 'new' || r.source === 'old' || r.source === 'settings')).map((r) => ({ ...r, gender: parseGender(r.gender), tierIndex: Number.isInteger(r.tierIndex) ? r.tierIndex : 0 }));
}

/** 슬롯 설정 보정 (GDD 103장 5): 참/거짓·숫자 값만 남긴다(항목 해석은 화면 쪽 settingsScope.parseSlotSettings). 비면 null */
export function sanitizeSlotSettings(raw: unknown): SlotSettingsData | null {
  if (!isRec(raw) || Array.isArray(raw)) return null;
  const out: SlotSettingsData = {};
  for (const [k, v] of Object.entries(raw)) if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) out[k] = v;
  return Object.keys(out).length > 0 ? out : null;
}

/** 런 로그 뼈대 보정 (C.70): 빠진 목록·객체는 빈 값으로, 목록 안의 객체가 아닌 항목은 버린다. 있는 기록은 그대로 둔다 (CLAUDE.md 규칙 4).
 *  형식 단계(.map)가 빠진 목록에서 멈추지 않게 마이그레이션 전에 부른다 */
export function repairRunLog(log: RunLog): void {
  const l = log as unknown as Record<string, unknown>;
  const d = emptyRunLog() as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(d)) {
    if (Array.isArray(v)) l[k] = Array.isArray(l[k]) ? (l[k] as unknown[]).filter(isRec) : [];
    else if (!isRec(l[k])) l[k] = v;
  }
  if (!Array.isArray(log.tiers.evolutions)) log.tiers.evolutions = [];
  if (!Array.isArray(log.tiers.deferrals)) log.tiers.deferrals = []; // C.497 (형식 92)
  if (!Array.isArray(log.tiers.cancels)) log.tiers.cancels = []; // C.568 (형식 101)
}

/** 환불 기록의 품목 id 앞말 (runLog.shopPurchases, 값은 음수) */
export const REFUND_PREFIX = 'refund:';

/** 그림이 없어 판매를 멈춘 스킨을 산 사람에게 산 값의 영옥을 돌려준다 (GDD 15절 — 마스터 2026-12-22, provisional). 보유에서 빼므로 한 번만 일어난다 */
export function refundArtlessSkins(save: SaveData, nowMs: number = Date.now(), files?: readonly string[]): number {
  let total = 0;
  for (const id of save.shared.cosmetics.filter((x) => getCosmetic(x)?.category === 'skin')) {
    const look = getCosmetic(id)!.look;
    if (getSkin(look)?.startOnly || skinHasArt(look, undefined, files)) continue; // 시작·진화 외형은 파는 물건이 아니다
    const paid = allTracks(save).flatMap((t) => (Array.isArray(t.runLog.shopPurchases) ? t.runLog.shopPurchases : [])).find((p) => p.itemId === id)?.price ?? BALANCE.shop.skinPrice; // 합체로 기록이 지워졌으면 파는 값
    save.shared.cosmetics = save.shared.cosmetics.filter((x) => x !== id);
    save.shared.jade += paid;
    (save.runLog.shopPurchases ??= []).push({ at: nowMs, factionId: save.factionId, itemId: `${REFUND_PREFIX}${id}`, currency: 'jade', price: -paid });
    forEachTrack(save, (t) => { if (t.skin === look) t.skin = null; });
    total += paid;
  }
  return total;
}

/** 블록 보유·칸 보정 (지금 트랙·쉬는 트랙 공통): 메인 잠금 표시·속성 강화 횟수·없앤 칸·노멀 블록 */
export function repairBuild(b: BuildState): void {
  if (!Array.isArray(b.equipOrder)) b.equipOrder = [];
  if (typeof b.main !== 'string' || b.slots[0] !== b.main) delete b.main; // 1번 칸 메인 블록 (C.798) — 아래 syncTrackFormMain 이 다시 맞춘다
  tidySlots(b); // 착용 불가 자리·빈 블록 표시
  // 속성 강화 횟수 (C.136, GDD 84장 8번): 0 이상 정수만 남긴다
  const en = isRec(b.enhance) ? b.enhance as Record<string, unknown> : {};
  b.enhance = Object.fromEntries(Object.entries(en).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0).map(([k, v]) => [k, Math.floor(v as number)]));
  // 해방 블록 슬롯은 C.167(GDD 98장 B)에 폐지 — 남아 있으면 지운다
  delete (b as unknown as Record<string, unknown>).liberation;
  // 노멀 블록은 보유 목록에 적지 않는다 (처음부터 가진 블록) — 남아 있으면 지운다
  dropBasicBlockTraits(b);
}

/** 지금 트랙의 핵심 구조 보정 (C.70). 둥지·빌드·타일·도감 같은 빠진 영역은 처음 값으로 채우고, 진화 상태가 없으면 고칠 수 없으므로 false(→ 백업 복구).
 *  예전에는 빠진 영역을 그대로 열어 방·원정 화면이 그리다 멈췄다 */
export function repairCore(save: SaveData): boolean {
  const now = Date.now();
  const nestDef = newNest(now) as unknown as Record<string, unknown>;
  const nest: Record<string, unknown> = isRec(save.nest) ? save.nest as unknown as Record<string, unknown> : {};
  for (const [k, v] of Object.entries(nestDef)) if (typeof nest[k] !== typeof v || (typeof v === 'number' && !Number.isFinite(nest[k] as number))) nest[k] = v;
  save.nest = nest as unknown as NestState;
  const b = save.build as Partial<BuildState> | undefined;
  if (!isRec(b) || !Array.isArray(b.owned) || !Array.isArray(b.slots)) save.build = newBuild();
  else {
    repairBuild(b as BuildState);
  }
  const t = save.tiles as Partial<TileStock> | undefined;
  save.tiles = isRec(t)
    ? { collection: isRec(t.collection) ? t.collection as Record<string, number> : newTileStock().collection, presets: sanitizeTilePresets(t.presets, FACTIONS.map((f) => f.id)), unlocked: t.unlocked === true, draws: nonNegInt(t.draws) }
    : newTileStock();
  save.titles = Array.isArray(save.titles) ? save.titles : [];
  if (save.titleWorn !== undefined) sanitizeWornTitle(save);
  save.titleCounts = Object.fromEntries(Object.entries(isRec(save.titleCounts) ? save.titleCounts : {}).filter(([, c]) => isRec(c))
    .map(([f, c]) => [f, Object.fromEntries(Object.entries(c).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v > 0))]));
  if (!Array.isArray(save.formDex)) save.formDex = [...(Array.isArray(save.evolution?.formHistory) ? save.evolution.formHistory : [])];
  return isTrackShape(save);
}

/** 돌봄 요청·기록 보정 (GDD 82장, C.133): 모양이 틀린 요청은 버리고, 횟수는 0 이상 정수로 */
function sanitizeCare(t: Pick<SaveData, 'nest' | 'runLog'>): void {
  const r = t.nest.careRequest as unknown;
  t.nest.careRequest = isRec(r) && CARE_ACTIONS.includes(r.action as CareAction) && typeof r.until === 'number' && Number.isFinite(r.until) ? { action: r.action as CareAction, until: r.until } : null;
  if (typeof t.nest.nextCareAt !== 'number' || !Number.isFinite(t.nest.nextCareAt)) t.nest.nextCareAt = Date.now();
  // 돌봄 상태·교감 (GDD 102장, 형식 46)
  const cr = (isRec(t.nest.cureOnReturn) ? t.nest.cureOnReturn : {}) as Partial<Record<string, unknown>>;
  t.nest.cureOnReturn = { weak: cr.weak === true, tired: cr.tired === true };
  t.nest.bond = Math.max(0, Math.min(BALANCE.provisional.nest.bond.max, t.nest.bond));
  t.nest.bondToday = Math.max(0, t.nest.bondToday);
  const bondDays = sanitizeDays<string>(t.nest.bondDays, 'string');
  if (bondDays) t.nest.bondDays = bondDays; else delete t.nest.bondDays;
  // 먹이 한도 (GDD 109장 6, 형식 49)
  t.nest.feedCount = nonNegInt(t.nest.feedCount);
  t.nest.lastFedAt = typeof t.nest.lastFedAt === 'number' && Number.isFinite(t.nest.lastFedAt) ? Math.max(0, t.nest.lastFedAt) : 0;
  t.nest.dislikeRun = nonNegInt(t.nest.dislikeRun); // 비선호 연속 (GDD 235장 2, 형식 70)
  // 쇠약 시계·터치 (GDD 241-C 6·7, 형식 77)
  t.nest.lastMealAt = typeof t.nest.lastMealAt === 'number' && Number.isFinite(t.nest.lastMealAt) ? Math.max(0, t.nest.lastMealAt) : 0;
  const tc = (isRec(t.nest.touch) ? t.nest.touch : {}) as Record<string, unknown>;
  t.nest.touch = { count: nonNegInt(tc.count), at: typeof tc.at === 'number' && Number.isFinite(tc.at) ? Math.max(0, tc.at) : 0 };
  stripStability(t as unknown as Record<string, unknown>); // 영압 안정도 삭제 (GDD 239장 4, 형식 72)
  // 같은 먹이 한도 (GDD 234장 3, 형식 70): 아는 먹이 종류·숫자 모양만 남긴다
  t.nest.overfeedCount = nonNegInt(t.nest.overfeedCount); // 과식 (C.915, 형식 141)
  t.nest.overfed = t.nest.overfed === true;
  const fs = (isRec(t.nest.foodStreak) ? t.nest.foodStreak : {}) as Record<string, unknown>;
  t.nest.foodStreak = {};
  for (const f of FOOD_IDS) {
    const v = fs[f];
    if (isRec(v) && typeof v.at === 'number' && Number.isFinite(v.at) && v.at > 0) t.nest.foodStreak[f] = { count: nonNegInt(v.count), at: v.at };
  }
  // 홈 체력·온천 (GDD 123장 2·4, 형식 55): 0~상한, 온천 기록 모양이 틀리면 방으로
  t.nest.hpFraction = homeHpOf({ collapsed: t.nest.collapsed, hpFraction: typeof t.nest.hpFraction === 'number' && Number.isFinite(t.nest.hpFraction) ? t.nest.hpFraction : 1 });
  const sp = t.nest.spa as unknown;
  t.nest.spa = isRec(sp) && [sp.at, sp.hp, sp.fullness].every((v) => typeof v === 'number' && Number.isFinite(v)) && !t.nest.dead ? { at: sp.at as number, hp: sp.hp as number, fullness: sp.fullness as number, ...(sp.fast === true ? { fast: true as const } : {}), ...(typeof sp.soakAt === 'number' && Number.isFinite(sp.soakAt) ? { soakAt: sp.soakAt } : {}) } : null;
  if (!Array.isArray(t.runLog.homeHeals)) t.runLog.homeHeals = [];
  const c = (isRec(t.runLog.care) ? t.runLog.care : {}) as Partial<Record<string, unknown>>;
  const pair = (v: unknown) => { const o = isRec(v) ? v : {}; return { pet: nonNegInt(o.pet), sleep: nonNegInt(o.sleep) }; };
  t.runLog.care = { answered: pair(c.answered), refused: pair(c.refused), missed: nonNegInt(c.missed) };
}

/** 트랙 필드 보정 (깨진 값·없는 기록). 지금 트랙과 쉬는 트랙에 똑같이 */
export function sanitizeTrackFields(t: Pick<SaveData, TrackKey>, owned: readonly string[]): void {
  sanitizeCare(t);
  t.transcendentId = sanitizeTranscendentId(t.transcendentId);
  sanitizeEvolutionExtras(t.evolution, t.rebirth?.count, statSum(sanitizeRebirth(t.rebirth).evCapBonus));
  sanitizeCombatBasis(t);
  sanitizeTranscendentTraits(t);
  sanitizeKitState(t);
  applyTrackRiskFloor(t);
  // 진화 판정 끔 = 트랙 종류 설정 evolution: false (GDD 12-4 v6.028 — 초월자)
  if (!trackRulesOf(t).evolution) t.evolution.final = true;
  else delete t.evolution.final;
  t.runLog.shopPurchases = Array.isArray(t.runLog.shopPurchases) ? t.runLog.shopPurchases : [];
  t.runLog.sales = Array.isArray(t.runLog.sales) ? t.runLog.sales : []; // 팔기 기록 (GDD 236장 5, 형식 71)
  t.runLog.tutorialRewards = Array.isArray(t.runLog.tutorialRewards) ? t.runLog.tutorialRewards : [];
  t.difficulty = sanitizeDifficulty(t);
  t.adventure = sanitizeAdventure(t.adventure); // 일반 모험 진행 (C.678, 형식 118)
  t.endless = sanitizeEndless(t.endless); // 무한 모험 기록 (C.738, 형식 126)
  t.tower = sanitizeTower(t.tower);
  t.weapon = sanitizeWeapon(t.weapon); // 고유 무기 (C.583, 형식 104)
  // 초월자 = 키웠던 캐릭터마다 무기 하나 (C.954): 옛 초월자의 무기는 weapon 칸에 그대로, 없던 쪽은 새 무기
  const raised = t.transcendentId ? Object.values(t.evolution.basis?.builds ?? {}).map((b) => b.factionId).filter((id) => id !== t.factionId) : [];
  if (raised.length > 0) t.otherWeapons = Object.fromEntries(raised.map((id) => [id, sanitizeWeapon(t.otherWeapons?.[id])]));
  else delete t.otherWeapons;
  t.autoAbsorb = sanitizeAutoAbsorbOptions(t.autoAbsorb); // 자동 흡수 옵션 (C.600, 형식 107)
  t.autoBlocks = t.autoBlocks !== false; // 자동 블록 (C.731, 형식 123): 없으면 켜기
  delete (t as unknown as Record<string, unknown>).autoRunStop; // 옛 자동 진행 종료 조건 칸 (C.864 형식 138 → C.880 삭제): 남아 있으면 버린다
  t.mazeMemory = sanitizeMazeMemory(t.mazeMemory); // 고정 던전 기억 (C.609, 형식 108)
  t.runLog.weapon = Array.isArray(t.runLog.weapon) ? t.runLog.weapon : [];
  t.runLog.towerBattles = Array.isArray(t.runLog.towerBattles) ? t.runLog.towerBattles : [];
  t.wear = sanitizeWear(t.wear, owned);
  t.runLog.bossBattles = Array.isArray(t.runLog.bossBattles) ? t.runLog.bossBattles : [];
  t.runLog.storyRuns = Array.isArray(t.runLog.storyRuns) ? t.runLog.storyRuns : [];
  t.rebirth = sanitizeRebirth(t.rebirth);
  t.runLog.rebirths = Array.isArray(t.runLog.rebirths) ? t.runLog.rebirths : [];
  t.skin = mergedTierLook(t.factionId, t.skin ?? null); // 그림이 같은 단계 스킨은 합친 카드 하나로 (종족 설정 tierSkinMerge)
  t.weaponSkin = WEAPON_KINDS.some((w) => w.id === t.weaponSkin) ? t.weaponSkin : null; // 무기 스킨 (형식 147): 모르는 무기는 기본으로
  t.skin = (canWear(t.factionId, t.skin) && owned.includes(skinItemId(t.skin!))) || validModelLook(t.factionId, t.skin) ? t.skin : null; // 모델 고르기 전용 외형은 올바른 id 만 (보유 확인은 입힐 때, C.434)
  t.training = sanitizeTraining(t.training);
  t.runLog.trainings = Array.isArray(t.runLog.trainings) ? t.runLog.trainings : [];
  t.runLog.trainingTickets = Array.isArray(t.runLog.trainingTickets) ? t.runLog.trainingTickets : [];
  t.runLog.battleRestarts = Array.isArray(t.runLog.battleRestarts) ? t.runLog.battleRestarts : [];
  t.rank = sanitizeRankState(t.rank);
  t.runLog.rankBattles = Array.isArray(t.runLog.rankBattles) ? t.runLog.rankBattles : [];
  delete (t.runLog as Partial<RunLog>).fusions; // 합체 기록은 슬롯 단위(slotLog)
  // 이어하기 영역이 객체가 아니면 비운다 (내용 검사는 이어하기를 열 때 readActiveExpedition 이 한다)
  if (typeof t.activeExpedition !== 'object' || Array.isArray(t.activeExpedition)) t.activeExpedition = null;
  if (!SCREEN_KEYS.includes(t.lastScreen)) t.lastScreen = 'room';
}

/** 진화 상태의 C.220 칸 보정 (GDD 126장): 단계 기록 횟수 0 이상 정수, 아란칼화 여부, 특성 보유·장착(모르는 특성 id·넘친 칸 정리) */
function sanitizeEvolutionExtras(e: EvolutionState, rebirths: unknown, capBonus: number): void {
  // 환생 노력치 상한 몫 거울 (GDD 8-1·11-4 v6.584, C.870): 진짜 값은 rebirth.evCapBonus — 불러올 때마다 그 합으로 맞춘다. 옛 거울 rebirths(횟수)는 지운다
  delete (e as EvolutionState & { rebirths?: unknown }).rebirths;
  if (capBonus > 0) e.evCapBonus = capBonus;
  else delete e.evCapBonus;
  for (const k of ['faints', 'longAbsences', 'hunterRuns', 'practices', 'collapsedReturns'] as const) { // collapsedReturns = C.532 (형식 97)
    if (e[k] === undefined) continue;
    const v = nonNegInt(e[k]);
    if (v > 0) e[k] = v;
    else delete e[k];
  }
  e.cancels = nonNegInt(e.cancels); // C.568 진화 연출 취소 (형식 101): 없거나 이상하면 0
  delete (e as { deferrals?: unknown }).deferrals; // 옛 미루기 수(형식 92~100)는 변환에서 cancels 로 옮겼다
  // C.568 배제 목록·마지막 취소 뒤 원정 수: 문자열 id 만(중복 없이), 비면 지운다 / 1 이상 정수만
  if (e.excluded !== undefined) {
    const ex = [...new Set((Array.isArray(e.excluded) ? e.excluded : []).filter((x): x is string => typeof x === 'string' && x.length > 0))];
    if (ex.length > 0) e.excluded = ex;
    else delete e.excluded;
  }
  if (e.cancelRuns !== undefined) {
    const v = nonNegInt(e.cancelRuns);
    if (v > 0 && e.excluded) e.cancelRuns = v;
    else delete e.cancelRuns;
  }
  // C.532 지속 피해 처치 수 (형식 97): 속성 → 1 이상 정수만 남기고, 남는 칸이 없으면 지운다
  if (e.dotKills !== undefined) {
    const kills = Object.fromEntries(Object.entries(isRec(e.dotKills) ? e.dotKills : {}).filter(([el, v]) => isElement(el) && Number.isInteger(v) && (v as number) > 0)) as Record<string, number>;
    if (Object.keys(kills).length > 0) e.dotKills = kills;
    else delete e.dotKills;
  }
  // C.568 진화 연출 차례 (형식 101, 옛 C.508 choice 자리): 숫자 셋이 다 맞을 때만 남긴다, forced 는 true 일 때만
  delete (e as { choice?: unknown }).choice;
  const c = e.pending as unknown;
  if (c !== undefined) {
    if (!(isRec(c) && [c.hunger, c.condition, c.runId].every((v) => typeof v === 'number' && Number.isFinite(v)))) delete e.pending;
    else if (c.forced !== true) delete (c as { forced?: unknown }).forced;
  }
  if (e.customStats !== true) delete e.customStats; // C.575 테스트 모드 직접 입력 표시 (true 만)
  if (e.ascended !== true) delete e.ascended;
  if (e.trial !== undefined && (e.ascended || !parseTrial(e.trial))) delete e.trial; // 하던 아란칼화·구상화 도전 (C.1008): 모양이 어긋나면 버린다(잃는 것 없음)
  e.abilities = sanitizeLoadout(e.abilities, e.tierIndex, rebirths);
}

/** 특성 보유·칸 보정 (지금 트랙과 전투 기반 빌드에 같이) */
function sanitizeLoadout(raw: unknown, tierIndex: number, rebirths: unknown): AbilityLoadout {
  const e = { tierIndex };
  const r = (isRec(raw) ? raw : {}) as Partial<Record<keyof AbilityLoadout, unknown>>;
  const validId = (id: string) => /^(el4?:[a-z]+(\+[a-z]+)*|uniq:[a-z0-9]+|evo:[A-Za-z0-9]+|t4:[a-z0-9-]+)$/.test(id) && (!id.startsWith(T4_PREFIX) || traitPoolDef(id) !== null); // 코딩381: 4단계 특성 풀 t4:<id>(GDD 8-6 — 모르는 특성은 버림). C.225: 성향·물공 특성 없음, 융합은 el:<속성>+<속성>. C.226: 4단계 몫 el4:, uniq:fail4. C.499: 4단계 한 줄 특성 evo:<키> (GDD 8-7 1차 — 새 id 종류, 구조 그대로)
  const ownedRaw = isRec(r.owned) ? r.owned : {};
  const ownedAb = Object.fromEntries(Object.entries(ownedRaw).filter(([id, v]) => validId(id) && typeof v === 'number' && Number.isFinite(v) && v > 0)) as Record<string, number>;
  const tier4Ever = r.tier4Ever === true || e.tierIndex >= 3; // GDD 151장 2: 4단계 진화를 한 번이라도 했다(칸 +1)
  const loadout: AbilityLoadout = isRec(raw) ? { owned: ownedAb, equipped: [], slots: 1, tier4Ever } : newAbilityLoadout();
  loadout.tier4Ever = tier4Ever;
  loadout.slots = abilitySlotCount(typeof rebirths === 'number' ? rebirths : 0, tier4Ever);
  // 받으면 영구 (GDD 147장): 칸 = 보유 전부(얻은 순서). 4단계에서 바뀔 3단계 특성 표시(149장 1)는 가진 것만
  loadout.equipped = Object.keys(ownedAb);
  if (typeof r.pending === 'string' && r.pending in ownedAb) loadout.pending = r.pending;
  // 탈착 특성 (GDD 150장 3, 형식 61): 아는 id 만, 중복 없이, 남는 칸까지 (보유 여부는 shared.traits 와 따로 맞춘다 — sanitizeDetachedOwned)
  const det = Array.isArray(r.detached) ? [...new Set(r.detached.filter((id): id is string => typeof id === 'string' && getDetachTrait(id) !== undefined))] : [];
  const room = Math.max(0, loadout.slots - Object.keys(ownedAb).length);
  if (det.length > 0 && room > 0) loadout.detached = det.slice(0, room);
  return loadout;
}

/** 초월 특성 보정 (GDD 12-4 v6.039, 형식 84): 캐릭터 트랙은 없음. 초월자 트랙은 아는 초월자 id 만(겹침 없이) + 자기 초월자의 초월 특성은 늘 있다 */
function sanitizeTranscendentTraits(t: Pick<SaveData, TrackKey>): void {
  const e = t.evolution;
  if (!t.transcendentId) { delete e.transcendentTraits; return; }
  const raw: unknown[] = Array.isArray(e.transcendentTraits) ? e.transcendentTraits : [];
  const ids = [...new Set(raw.filter((x): x is string => typeof x === 'string' && tryGetTranscendent(x) !== undefined))];
  if (!ids.includes(t.transcendentId)) ids.unshift(t.transcendentId);
  e.transcendentTraits = ids;
}

/** 초월자 전용 블록 상태 보정 (GDD 12-4 v6.048, 형식 85): 캐릭터 트랙은 없음. 초월자 트랙은 자기 초월자 id + 강화할 수 있는 블록의 0~최대 강만 */
function sanitizeKitState(t: Pick<SaveData, TrackKey>): void {
  const e = t.evolution;
  if (!t.transcendentId) { delete e.kit; return; }
  const raw: Record<string, unknown> = isRec(e.kit) && isRec(e.kit.levels) ? e.kit.levels : {};
  const levels: Record<string, number> = {};
  const max = BALANCE.provisional.transcendentGrowth.maxLevel;
  for (const b of upgradableBlocks(t.transcendentId)) {
    const v = raw[b.id];
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) levels[b.id] = Math.min(max, Math.floor(v));
  }
  // 전투 모드 (C.460, 형식 89): 데이터에 있는 모드 id 만, 없거나 모르면 첫 모드
  const mode = kitModeDefOf({ id: t.transcendentId, mode: isRec(e.kit) && typeof e.kit.mode === 'string' ? e.kit.mode : undefined });
  e.kit = { id: t.transcendentId, levels, ...(mode ? { mode: mode.id } : {}) };
}

/** 전투 기반 보정 (GDD 12-4 v6.037, 형식 83): 캐릭터 트랙은 없음. 초월자 트랙은 아는 종족·진화체·특성 블록만인 기반만 남기고,
 *  '초월자' 기반이 없거나 깨졌으면 지금 빌드로 다시 만든다. 지금 기반이 없으면 초월자 */
function sanitizeCombatBasis(t: Pick<SaveData, TrackKey>): void {
  const e = t.evolution;
  if (!t.transcendentId) { delete e.basis; return; }
  const raw: Record<string, unknown> = isRec(e.basis) ? e.basis : {};
  const rb = isRec(raw.builds) ? raw.builds : {};
  const builds: Record<string, CombatBasisBuild> = {};
  for (const [k, v] of Object.entries(rb)) {
    if (!isRec(v) || typeof v.factionId !== 'string' || !FACTIONS.some((f) => f.id === v.factionId)) continue;
    if (k !== TRANSCENDENT_BASIS && k !== v.factionId) continue;
    const formId = typeof v.formId === 'string' && tryGetForm(v.formId) ? v.formId : null;
    const hist = Array.isArray(v.formHistory) ? v.formHistory.filter((x): x is string => typeof x === 'string' && tryGetForm(x) !== undefined) : [];
    const b = v.build;
    if (!isRec(b) || !Array.isArray(b.owned) || !Array.isArray(b.slots) || coreValuesProblem(v.factionId, { ev: zeroStats(), tierIndex: 0 }, b) !== null) continue;
    builds[k] = { factionId: v.factionId, formId, formHistory: formId && !hist.includes(formId) ? [...hist, formId] : hist, ...(v.ascended === true ? { ascended: true } : {}), build: v.build as BuildState, abilities: sanitizeLoadout(v.abilities, e.tierIndex, t.rebirth?.count) };
  }
  if (!builds[TRANSCENDENT_BASIS]) builds[TRANSCENDENT_BASIS] = { factionId: t.factionId, formId: e.formId, formHistory: [...e.formHistory], ...(e.ascended ? { ascended: true } : {}), build: cloneBuildOf(t.build), abilities: e.abilities ? cloneLoadout(e.abilities) : newAbilityLoadout() };
  const current = typeof raw.current === 'string' && builds[raw.current] ? raw.current : TRANSCENDENT_BASIS;
  e.basis = { current, builds };
}

/** 초월자 트랙 id 보정: 아는 초월자 id 만, 아니면 null(캐릭터 트랙) */
export function sanitizeTranscendentId(v: unknown): string | null {
  return typeof v === 'string' && tryGetTranscendent(v) ? v : null;
}

/** 쉬는 트랙의 뼈대 검사: 화면·엔진이 바로 읽는 구조가 있어야 쓴다 (없으면 그 트랙은 버린다) */
export function isTrackShape(t: unknown): boolean {
  return trackShapeProblem(t) === null;
}

/** 트랙 뼈대·값 검사에서 처음 걸린 까닭 (한 줄, 문제없으면 null) — isTrackShape 와 같은 순서 (C.522 점검D TOP 7: 거절 이유를 구체적으로) */
export function trackShapeProblem(t: unknown): string | null {
  if (!isRec(t)) return '트랙 내용이 객체가 아닙니다';
  if (typeof t.factionId !== 'string' || !FACTIONS.some((f) => f.id === t.factionId)) return `모르는 종족 id(${String(t.factionId)})`;
  const evo = t.evolution, b = t.build, log = t.runLog;
  if (!isRec(t.nest)) return '둥지(nest) 값이 없습니다';
  if (!isRec(b) || !Array.isArray(b.owned) || !Array.isArray(b.slots)) return '블록 보유·칸 목록이 없습니다';
  if (!isRec(evo) || typeof evo.tierIndex !== 'number' || !isRec(evo.ev) || !isRec(evo.elementAbsorbs) || !Array.isArray(evo.formHistory)) return '진화 상태(단계·능력치·속성 흡수·진화 기록)가 없습니다';
  if (!isRec(log) || !Array.isArray(log.battles) || !Array.isArray(log.runs) || !Array.isArray(log.absorbs) || !isRec(log.tiers) || !Array.isArray((log.tiers as Record<string, unknown>).evolutions) || !isRec(log.risk)) return '런 로그 구조가 없습니다';
  return coreValuesProblem(t.factionId, evo, b);
}

/** 세이브 내부 값 최소 검증 (C.139, GDD 88장 3): 능력치 6키 유한수·단계 정수 범위·보유/장착 특성 id 존재·슬롯 길이(최소 칸 수).
 *  틀리면 그 트랙은 못 쓴다(지금 트랙이면 로드 실패 → 백업 복구). 손으로 고친 세이브가 화면·전투에서 NaN·예외로 터지는 걸 막는다.
 *  돌려주는 값 = 처음 걸린 까닭(문제없으면 null) */
function coreValuesProblem(factionId: string, evo: Record<string, unknown>, b: Record<string, unknown>): string | null {
  const ev = evo.ev as Record<string, unknown>;
  const badStat = STAT_IDS.find((k) => typeof ev[k] !== 'number' || !Number.isFinite(ev[k]));
  if (badStat) return `능력치 ${badStat} 값이 숫자가 아닙니다(${String(ev[badStat])})`;
  const tier = evo.tierIndex as number;
  if (!Number.isInteger(tier) || tier < 0 || tier >= getFaction(factionId).tierNames.length) return `단계 번호가 범위 밖입니다(${String(tier)})`;
  const owned = b.owned as unknown[];
  const badOwned = owned.find((id) => typeof id !== 'string' || !TRAITS.some((x) => x.id === id));
  if (badOwned !== undefined) return `보유 블록에 모르는 블록 id(${String(badOwned)})`;
  const slots = b.slots as unknown[];
  // 슬롯은 최소 slotCount 칸 — 넘치는 칸은 syncTrackFormMain(fitSlots)이 줄인다
  if (slots.length < BALANCE.absorb.slotCount) return `블록 칸 수가 모자랍니다(${slots.length}/${BALANCE.absorb.slotCount})`;
  const main = typeof b.main === 'string' && slots[0] === b.main && TRAITS.some((x) => x.id === b.main) ? b.main : null; 
  const badSlot = slots.find((id, i) => !(id === null || (typeof id === 'string' && (owned.includes(id) || isBasicBlockTrait(id) || (i === 0 && id === main)))));
  if (badSlot !== undefined) return `블록 칸에 보유하지 않은(모르는) 블록 id(${String(badSlot)})`;
  return null;
}

export function sanitizeHogyoku(raw: unknown): HogyokuState {
  const r = (isRec(raw) ? raw : {}) as Partial<Record<keyof HogyokuState, unknown>>;
  const HX = BALANCE.provisional.hogyoku;
  const tabOpen = r.tabOpen === true;
  const resonance = tabOpen && r.resonance === true;
  // 트랙마다 0~trackMax. 옛 세이브에서 옮긴 26강 이상은 공명 전이라도 남긴다(형식 80 변환이 정한 값, 진행만 막힘)
  const rt = isRec(r.tracks) ? (r.tracks as Record<string, unknown>) : {};
  const tracks = Object.fromEntries(HOGYOKU_TRACK_IDS.map((id) => [id, tabOpen ? Math.min(HX.trackMax, nonNegInt(rt[id])) : 0])) as HogyokuCost;
  const sum = HOGYOKU_TRACK_IDS.reduce((a, id) => a + tracks[id], 0);
  return {
    tabOpen,
    tabNotice: r.tabNotice === true && tabOpen,
    appearedAt: tabOpen ? (typeof r.appearedAt === 'number' && Number.isFinite(r.appearedAt) && r.appearedAt >= 0 ? r.appearedAt : 0) : null,
    tracks,
    developed: Math.max(sum, nonNegInt(r.developed)),
    resonance,
    resonatedAt: resonance ? (typeof r.resonatedAt === 'number' && Number.isFinite(r.resonatedAt) && r.resonatedAt >= 0 ? r.resonatedAt : 0) : null,
  };
}

export function sanitizeTranscendentDex(raw: unknown): TranscendentEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.filter((e): e is TranscendentEntry => isRec(e) && typeof e.id === 'string' && tryGetTranscendent(e.id) !== undefined && !seen.has(e.id) && (seen.add(e.id), true))
    .map((e) => ({ id: e.id, at: nonNegInt(e.at), fusionIndex: Math.max(1, nonNegInt(e.fusionIndex)) }));
}

/** 착용 정리: 아는 분류·그 분류의 품목·보유한 것만 */
export function sanitizeWear(raw: unknown, owned: readonly string[]): WearState {
  const out: WearState = {};
  if (!isRec(raw)) return out;
  for (const c of WEAR_CATEGORIES) {
    const id = raw[c];
    if (typeof id === 'string' && getCosmetic(id)?.category === c && owned.includes(id)) out[c] = id;
  }
  return out;
}
