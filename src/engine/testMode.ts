// 테스트 모드 (GDD 38장, C.88): 전체 해금된 따로 된 세이브 칸으로 무엇이든 바로 시험한다. 엔진 쪽 로직은 여기 한곳에 모은다(화면은 src/ui/testMode*.ts).
// - 세이브 분리(38-2): 진짜 세이브 키(SAVE_KEY 로 시작하는 모든 키 — 슬롯·백업·압축 덩어리·슬롯 기록)를 테스트 칸 키(TEST_SAVE_KEY 로 시작)로 바꿔 끼운 저장소를 쓴다.
//   그래서 슬롯·백업·덩어리 코드를 그대로 써도 진짜 세이브는 읽지도 쓰지도 않는다. SaveData 구조는 그대로(형식 번호 무변화).
// - 목록(진화체·특성·적·보스·꾸밈)은 모두 데이터에서 읽는다. 종족 id 로 분기하지 않는다(38-6).
import { numText } from '../numText';
import { setHomeHp } from './nest';
import { GUIDE_IDS } from './tutorial';
import { FEATURE_IDS } from './unlocks';
import { BALANCE } from '../config/balance';
import { BOSSES } from '../data/bosses';
import { ENEMIES, scaleEnemy } from '../data/enemies';
import { FORM_TABLE, tryGetForm } from '../data/evolution';
import { FACTIONS, getFaction } from '../data/factions';
import { STAT_IDS, type EnemyDef, type FormDef, type Stats, type StatId } from '../data/schema';
import { TRAITS, isPlayerTrait } from '../data/traits';
import { SAVE_KEY, syncPetSlots, syncTrackFormMain, allTracks, characterTracks, fastForward, inheritTranscendentTrack, newSaveData, newTrack, performEvolution, switchTrack, trackIdOf, type SaveData, type StorageLike } from '../game';
import { TRANSCENDENTS, tryGetTranscendent } from '../data/transcendents';
import { COSMETIC_ITEMS, getCosmetic, WANDERER_ITEMS } from '../data/shop';
import { canWear, validModelLook } from '../data/skins';
import { modelLookOptions, type ModelLookOption } from '../data/skins/lookOptions';
import { PET_IDS } from '../data/pets';
import { grantPet } from './pet';
import { ARMOR_TYPES, GEAR_GRADES, GEAR_ITEM_KINDS, GEAR_LEGENDS, GEAR_NAMED, isGearItemKind, getGearLegend, getGearNamed, isGearGrade, isGearKind, type GearGrade, type GearKind } from '../data/gear';
import { CONSUMABLE_IDS } from '../inventory';
import { buyWandererItem, storeConsumable, wearCosmetic } from '../shop';
import { ACC_OPTIONS, accessoryGrade, grantGear, legendOptMaxUp, maxPlusOf, rollGear, syncLegendStats } from './gear';
import { rollWandererStock, type WandererVisit } from './wanderer';
import { CARE_ACTIONS, type CareAction } from './nest';
import { eventTilesFor, isMutationId, MUTATIONS, TERRAIN_TILES } from '../data/tiles';
import type { ExpeditionState } from './expedition';
import { addFood } from './food';
import { CHAPTERS } from '../data/adventure';
import { DIFF_BIT } from './adventure';
import { recommendedDifficulty } from './difficulty';
import { stepsNeeded, type EvolveResult } from './evolution/evolution';
import { abilitySlotCount, newAbilityLoadout } from './evolution/formAbilities';
import { pickPoolTrait, T4_PREFIX } from './evolution/traitPool';
import type { AbsenceReport } from './nest';
import { pickLook } from './evolution/tierLook';
import { lookCells, lookDexKey, recordLookDex } from './evolution/lookDex';
import { clampDifficulty, clampExpeditionDifficulty, clampStreak, enemyAtDifficulty, MAX_DIFFICULTY, MAX_EXPEDITION_DIFFICULTY, streakEnemyFactor } from './difficulty';
import { baseStatsOf, currentStats, elementDamageOf, extraDamageOf, STAT_MAX, zeroStats } from './evolution';
import { ELEMENT_DAMAGE_IDS } from './combat/combat';
import { autoPlace, dropBasicBlockTraits, isBasicBlockTrait, isMainSlot, isSlotBlockTrait, type BuildState } from './absorb/build';
import { FOOD_IDS, type FoodId } from './faction';
import { materialHave, spendMaterial } from './hogyokuMaterials';
import { HOGYOKU_TRACK_IDS, type HogyokuTrackId } from './transcend';
import { HOGYOKU_MATERIAL_NAMES } from '../data/hogyoku';
import type { CombatParams } from './combat/combat';
import { ENGRAVE_IDS, isEngraveId } from './weapon';
import { gainEngrave, gainRefine } from '../weapon';

/** 테스트 칸 저장 키 (38-2). 진짜 세이브 키 `SAVE_KEY…` 는 모두 이 앞부분으로 바뀐다 (슬롯 1 = 이 키 그대로) */
export const TEST_SAVE_KEY = 'bha-save-test';
/** 테스트 모드를 켜 둔 표시 (세이브 밖, 이 기기만) */
export const TEST_FLAG_KEY = 'bha-test-mode';
/** 테스트 패널 설정(속도 등). 세이브 밖이라 SaveData 형식과 무관 */
export const TEST_CFG_KEY = `${TEST_SAVE_KEY}.cfg`;
/** 테스트 모드 고정 슬롯 (테스트 칸 = 슬롯 1 자리) */
export const TEST_SLOT = 1;
/** 넉넉한 재화 (38-3) */
export const TEST_WEALTH = 99999;
/** 설정 > [정보] 버전 줄을 이만큼 연속으로 누르면 켜진다 (38-1) */
export const TEST_TAPS = 7;
/** 연속 누르기로 치는 간격(ms) */
export const TEST_TAP_GAP_MS = 1500;
/** 전투·원정 속도 (38-4) */
export const TEST_SPEEDS = [1, 2, 4] as const;
export type TestSpeed = (typeof TEST_SPEEDS)[number];

// ── 켜기·끄기 (38-1) ──

/** 주소의 test 값: '1' = 켜기, '0' = 끄기, 없으면 null */
export function testParam(search: string): boolean | null {
  const v = new URLSearchParams(search).get('test');
  if (v === '1') return true;
  if (v === '0') return false;
  return null;
}

/** 지금 테스트 모드인가: 주소(?test=1/0)가 먼저, 없으면 기기에 켜 둔 표시. 주소로 켜면 표시도 남긴다 */
export function resolveTestMode(search: string, store: StorageLike | null): boolean {
  const p = testParam(search);
  if (p !== null) {
    setTestFlag(store, p);
    return p;
  }
  try {
    return store?.getItem(TEST_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function setTestFlag(store: StorageLike | null, on: boolean): void {
  try {
    if (on) store?.setItem(TEST_FLAG_KEY, '1');
    else store?.removeItem?.(TEST_FLAG_KEY);
  } catch {
    /* 저장소 막힘: 이번 실행만 */
  }
}

/** 버전 줄 연속 누르기 세기: 간격이 TEST_TAP_GAP_MS 안이면 이어 센다. 돌려준 count 가 TEST_TAPS 에 닿으면 켠다 */
export function countTap(prev: { count: number; at: number }, nowMs: number): { count: number; at: number } {
  return { count: nowMs - prev.at <= TEST_TAP_GAP_MS ? prev.count + 1 : 1, at: nowMs };
}

// ── 세이브 분리 (38-2) ──

/** 저장소 모양 (localStorage 와 같음): 덩어리 정리(collectChunks)까지 쓰려면 key·length 도 */
export interface FullStorage extends StorageLike {
  key(index: number): string | null;
  readonly length: number;
  removeItem(key: string): void;
}

const toTest = (k: string): string => (k.startsWith(SAVE_KEY) ? TEST_SAVE_KEY + k.slice(SAVE_KEY.length) : k);
const fromTest = (k: string): string | null => (k.startsWith(TEST_SAVE_KEY) ? SAVE_KEY + k.slice(TEST_SAVE_KEY.length) : null);

/** 테스트 칸 저장소: 진짜 세이브 키로 묻고 쓰면 테스트 칸 키로 바꿔 원래 저장소에 간다. 키 목록에는 테스트 칸 키만(진짜 키로 바꿔) 보인다 —
 *  덩어리 정리가 진짜 세이브의 덩어리를 지우지 않는다. 세이브가 아닌 키(설정 등)는 그대로 지나간다 */
export function testStorage(base: StorageLike & Partial<Pick<FullStorage, 'key' | 'length'>>): FullStorage {
  const testKeys = (): string[] => {
    const out: string[] = [];
    const n = base.length ?? 0;
    for (let i = 0; i < n; i++) {
      const k = base.key?.(i);
      const real = k ? fromTest(k) : null;
      if (real !== null) out.push(real);
    }
    return out;
  };
  return {
    getItem: (k) => base.getItem(toTest(k)),
    setItem: (k, v) => base.setItem(toTest(k), v),
    removeItem: (k) => base.removeItem?.(toTest(k)),
    key: (i) => testKeys()[i] ?? null,
    get length() {
      return testKeys().length;
    },
  };
}

/** 테스트 칸 전부 지우기 ([초기화], 38-2): 테스트 칸 키만 */
export function clearTestSlot(base: StorageLike & Partial<Pick<FullStorage, 'key' | 'length'>>): number {
  const keys: string[] = [];
  const n = base.length ?? 0;
  for (let i = 0; i < n; i++) {
    const k = base.key?.(i);
    if (k && k.startsWith(TEST_SAVE_KEY) && k !== TEST_CFG_KEY) keys.push(k);
  }
  for (const k of keys) base.removeItem?.(k);
  return keys.length;
}

// ── 테스트 패널 설정 (세이브 밖) ──

export interface TestConfig {
  speed: TestSpeed;
  /** 무기 형태 변경 (C.924): 무기 탭 칼 그림의 칼날·코등이·손잡이 조합 — 테스트 설정에만, 세이브 밖. 없는 id 는 그릴 때 기본으로(resolveWeaponLook) */
  weaponLook?: { blade: string; guard: string; handle: string };
}

export function loadTestConfig(store: StorageLike | null): TestConfig {
  try {
    const r = JSON.parse(store?.getItem(TEST_CFG_KEY) ?? '{}') as Partial<TestConfig>;
    const speed = (TEST_SPEEDS as readonly number[]).includes(r.speed as number) ? (r.speed as TestSpeed) : 1;
    const wl = r.weaponLook as Record<string, unknown> | undefined;
    const ok = wl && typeof wl === 'object' && ['blade', 'guard', 'handle'].every((k) => typeof wl[k] === 'string');
    return ok ? { speed, weaponLook: { blade: wl.blade as string, guard: wl.guard as string, handle: wl.handle as string } } : { speed };
  } catch {
    return { speed: 1 };
  }
}

export function saveTestConfig(store: StorageLike | null, cfg: TestConfig): void {
  try {
    store?.setItem(TEST_CFG_KEY, JSON.stringify(cfg));
  } catch {
    /* 이번 실행만 */
  }
}

// ── 전체 해금 (38-3) ──

/** 가장 높은 단계 진화체 중 첫 번째 (데이터 순서). 없으면 null */
export function topForm(table: readonly FormDef[] = FORM_TABLE): FormDef | null {
  const max = Math.max(...table.map((f) => f.tier));
  return table.find((f) => f.tier === max && !f.hidden) ?? table.find((f) => f.tier === max) ?? null;
}

/** 트랙 하나(지금 평평한 필드)를 다 연 상태로: 최고 단계 몸·★ 전부·수련 완료·수련권 가득·등급 이력·튜토리얼 본 것 */
function unlockTrack(save: SaveData, nowMs: number): void {
  const top = topForm();
  if (top) setForm(save, top.id);
  save.difficulty.unlocked = MAX_EXPEDITION_DIFFICULTY;
  const T = BALANCE.provisional.training;
  save.training.points = Math.max(save.training.points, T.pointsToComplete);
  save.training.tickets = Math.max(save.training.tickets, 3); // 수련권 개수 제한은 없다 (GDD 216장 2) — 테스트는 3장까지 채움
  save.training.completed = true;
  save.training.completedAt ??= nowMs;
  save.rank.history.everRanked = true;
  save.rank.history.firstRankedAt ??= nowMs;
  save.help.tutorialSeen = true;
}

/** 전체 해금 (38-3, 켤 때·[초기화] 때 한 번): 모든 진화체 도감·사냥터(최고 단계로 열림)·★1~★5·수련·환생·등급전·꾸밈 전부·재화 넉넉히·먹이 상한·보스 도감.
 *  탑은 세이브에 `tower.best` 자리가 있으면 최고 층 바로 아래까지 연다(탑 데이터가 들어오면 그대로 따라온다) */
export function fillAllUnlocked(save: SaveData, nowMs: number = Date.now()): SaveData {
  unlockTrack(save, nowMs);
  // 타일 (GDD 64장): 열린 상태 + 기준 21장, 첫 원정·타일 안내는 본 것으로 (C.120)
  for (const [id, n] of Object.entries(BALANCE.provisional.expedition.referenceCollection)) save.tiles.collection[id] = Math.max(save.tiles.collection[id] ?? 0, n);
  save.tiles.unlocked = true;
  for (const id of FEATURE_IDS) save.shared.unlocks[id] ??= nowMs; // 기능 해금 전부 (GDD 241-0)
  save.tiles.draws = Math.max(1, save.tiles.draws);
  for (const g of GUIDE_IDS) save.help.guides[g] = 'done';
  fillDefaultTraits(save);
  save.formDex = [...new Set([...save.formDex, ...FORM_TABLE.map((f) => f.id)])];
  // 모델 단위 진화체 도감 (GDD 8-5 v6.096, C.470): 종족 설정 tierLooks[단계].lookUnit 단계의 모든 모델 × 색
  save.lookDex = [...new Set([...(save.lookDex ?? []), ...FACTIONS.flatMap((f) => Object.keys(f.tierLooks ?? {}).flatMap((t) => lookCells(f, Number(t)).flatMap((c) => c.forms.map((x) => lookDexKey(c.model, x.id)))))])];
  for (const b of BOSSES) save.bossDex[b.id] ??= { kills: 1, firstAt: nowMs };
  const sh = save.shared;
  sh.tradeCoins = TEST_WEALTH;
  sh.jade = TEST_WEALTH;
  // 붕옥 재료 3종(강화 트랙 soul·shard·essence)·초월 조각 (C.457 — 옛 채우기는 soul 한 가지만이라 다른 두 트랙을 못 올렸다)
  for (const t of HOGYOKU_TRACK_IDS) spendMaterial(save, t, -(TEST_WEALTH - materialHave(save, t)));
  sh.transcendShards = Math.max(sh.transcendShards ?? 0, TEST_WEALTH);
  for (const id of FOOD_IDS) sh.food[id] = Math.max(sh.food[id], 9); // 먹이는 보관 상한이 없다(GDD v6.005) — 테스트 채우기는 옛 상한 9개씩
  sh.blankBlock ??= nowMs; // 빈 블록 (GDD 8-3)
  sh.deckSlots = BALANCE.shop.deckSlotPrices.length;
  sh.cosmetics = [...new Set([...sh.cosmetics, ...COSMETIC_ITEMS.map((c) => c.id)])];
  fillAllPets(save, nowMs);
  unlockTower(save as SaveData & { tower?: unknown });
  return save;
}

/** 모든 펫 해금 (GDD 17-4 v6.112, C.482 — 사용자 "테스트 모드에서 모든 펫 해금돼 있게"): 얻는 길에 없는 펫(효과 미정)까지 전부. 이미 가진 펫은 그대로. 더한 수 */
export function fillAllPets(save: SaveData, nowMs: number = Date.now()): number {
  let n = 0;
  const allowed = getFaction(save.factionId).pets; // 이 종족 펫 목록 안에서 (C.569 — 사신은 pet-seek 없음)
  for (const id of PET_IDS) if (allowed.includes(id) && grantPet(save.shared.pets, id, nowMs)) n++;
  return n;
}

/** 기본 특성 (GDD 42장 2번): 장착 특성 칸이 모두 비어 있으면 그 몸 속성(없으면 노멀)의 공격 특성을 채운다(C.136: 막기·회복 속성 특성 삭제). 남는 칸은 같은 속성 공격 → 노멀 공격.
 *  이미 하나라도 장착했으면 그대로 둔다. 채운 칸 수를 돌려준다 */
export function fillDefaultTraits(save: SaveData): number {
  const b = save.build;
  syncTrackFormMain(save); // 메인 칸·착용 불가 칸을 지금 진화체에 맞춘 뒤 채운다
  if (b.slots.some((id, i) => id !== null && !(i === 0 && id === b.main))) return 0; // 1번 칸 메인 블록(C.798)만 있으면 빈 것으로 본다
  const TM = BALANCE.provisional.testMode;
  const form = save.evolution.formId ? tryGetForm(save.evolution.formId) : null;
  const element = form?.elements?.[0] ?? TM.fallbackElement;
  // 노멀 skill 특성은 기본 블록이 그 역할이라 채우지 않는다 (GDD 111장 1) — 노멀 몸이면 비워 둔다
  // 허무·혈·독 블록은 흡수해야만 나오는 블록(기본 블록 아님, GDD 8-2 v6.168)이라 여기선 지급하지 않는다 — 적 전용 속성(isPlayerTrait 거르기)은 지금 없다(C.531)
  const usable = (el: string, role: string) => TRAITS.filter((t) => t.kind === 'skill' && !t.boss && !t.formOnly && isPlayerTrait(t) && t.element === el && t.role === role && !isBasicBlockTrait(t.id));
  const picks: string[] = [];
  const take = (role: string): void => {
    const t = [...usable(element, role), ...usable(TM.fallbackElement, role)].find((x) => !picks.includes(x.id));
    if (t) picks.push(t.id);
  };
  for (const role of TM.defaultTraitRoles) take(role);
  while (picks.length < b.slots.length) {
    const before = picks.length;
    take('attack');
    if (picks.length === before) break;
  }
  // 메인 칸은 건너뛰고, 같은 계열 노멀 자리부터 (게임의 자동 배치와 같은 순서)
  const trial: BuildState = { ...b, slots: b.slots.map((id, i) => (isMainSlot(b, i) ? id : null)) };
  const placed = picks.filter((id) => autoPlace(trial, id) >= 0).length;
  setTraitSlots(save, trial.slots);
  return placed;
}

/** 탑 최고 층 자리(GDD 36-9 `tower { best }`)가 세이브에 있으면 마지막 층 바로 아래까지 (모든 층 도전 가능) */
function unlockTower(save: { tower?: unknown }): void {
  const t = save.tower as { best?: unknown; floors?: unknown } | undefined;
  if (t && typeof t === 'object' && typeof t.best === 'number') t.best = Math.max(t.best, TOWER_FLOORS - 1);
}

/** 테스트 칸 새 세이브: 종족을 골라 전체 해금으로 (+ 붕옥·두 번째 캐릭터 켜기, C.434) */
export function newTestSave(factionId: string, nowMs: number = Date.now()): SaveData {
  const save = fillAllUnlocked(newSaveData(factionId, nowMs), nowMs);
  openTestHogyoku(save, nowMs);
  return save;
}

// ── 붕옥·초월자 켜기 (GDD 17절 '테스트 모드 보강' v6.036, C.434): 테스트 칸에서만 — 일반 세이브는 이 길을 타지 않는다 ──

/** 붕옥 등장·공명 상태로 열고(등장·공명 컷·알림 없이), 캐릭터 트랙이 모자라면 종족 데이터 순서로 다음 종족 트랙을 전체 해금으로 연다.
 *  새 테스트 칸과 테스트 모드로 슬롯을 열 때마다 부른다(이미 켜져 있으면 그대로). 연 트랙의 종족 id (없으면 null) */
export function openTestHogyoku(save: SaveData, nowMs: number = Date.now()): string | null {
  fillAllPets(save, nowMs); // 옛 테스트 칸도 열 때마다 모든 펫 (C.482)
  const h = save.hogyoku;
  if (!h.tabOpen) {
    h.tabOpen = true;
    h.appearedAt = nowMs;
  }
  h.tabNotice = false;
  if (!h.resonance) {
    h.resonance = true;
    h.resonatedAt = nowMs;
  }
  const chars = characterTracks(save);
  if (chars.length >= BALANCE.provisional.twoTrack.maxTracks) return null;
  const next = FACTIONS.find((f) => !chars.some((t) => t.factionId === f.id));
  if (!next) return null;
  const home = trackIdOf(save);
  save.otherTracks.push({ ...newTrack(next.id, nowMs, 1), parkedAt: nowMs });
  save.slotLog.trackOpens.push({ at: nowMs, factionId: next.id, byFactionId: save.factionId });
  // 새 트랙도 전체 해금(최고 단계 몸·★ 전부·기본 블록) — 잠깐 꺼내 채우고 돌아온다
  if (switchTrack(save, next.id, nowMs)) {
    unlockTrack(save, nowMs);
    fillDefaultTraits(save);
    switchTrack(save, home, nowMs);
  }
  save.trackNotice = null;
  return next.id;
}

/** 테스트 초월자 목록 (데이터 순서) */
export function testTranscendents(): { id: string; name: string }[] {
  return TRANSCENDENTS.map((t) => ({ id: t.id, name: t.name }));
}

/** 초월자 바로 얻기 (추천안 = 합체 흐름 대신 바로 지급): 지금 캐릭터들을 이어받은 초월자 트랙(합체와 같은 inheritTranscendentTrack)을 만들어 초월자 도감에 넣고 그 트랙으로 간다.
 *  두 캐릭터는 그대로 남는다(테스트 — 여러 초월자를 차례로 보려고). 합체 기록(slotLog.fusions)은 남기지 않는다(진짜 합체가 아니다).
 *  이미 있으면 그 트랙으로만 간다. 'added' | 'owned' | false(모르는 id·캐릭터 없음) */
export function testGrantTranscendent(save: SaveData, id: string, nowMs: number = Date.now()): 'added' | 'owned' | false {
  const def = tryGetTranscendent(id);
  if (!def) return false;
  const existing = allTracks(save).find((t) => t.transcendentId === id);
  if (existing) {
    if (trackIdOf(existing) !== trackIdOf(save)) switchTrack(save, trackIdOf(existing), nowMs);
    return 'owned';
  }
  const chars = characterTracks(save);
  if (chars.length === 0) return false;
  const index = save.transcendentDex.length + 1;
  const track = inheritTranscendentTrack(chars, def, index, nowMs);
  if (!save.transcendentDex.some((x) => x.id === id)) save.transcendentDex.push({ id, at: nowMs, fusionIndex: index });
  save.otherTracks.push({ ...track, parkedAt: nowMs });
  switchTrack(save, trackIdOf(track), nowMs);
  return 'added';
}

/** 트랙 목록 (전환 칸): 트랙 id 와 지금 트랙인가 */
export function testTrackIds(save: SaveData): { id: string; transcendentId: string | null; factionId: string; current: boolean }[] {
  const cur = trackIdOf(save);
  return allTracks(save).map((t) => ({ id: trackIdOf(t), transcendentId: t.transcendentId ?? null, factionId: t.factionId, current: trackIdOf(t) === cur }));
}

// ── 테스트 패널: 진화체·능력치·특성·둥지 값 (38-4) ──

/** 테스트 칸의 단계 외형 (GDD 53): 지금 능력치(직접 입력 포함) 순위로 다시 정한다. 진짜 게임은 진화 순간 한 번만 정한다 */
function refreshLook(save: SaveData): void {
  const e = save.evolution;
  const form = e.formId ? tryGetForm(e.formId) : undefined;
  e.look = form ? pickLook(getFaction(save.factionId), form, currentStats(e, save.factionId), e.stageSeed, e.ascended === true) : null;
  if (form) recordLookDex(save, getFaction(save.factionId), form, e.look); // 모델 단위 진화체 도감 (GDD 8-5 v6.096): 테스트로 고른 모델·색도 발견
}

/** 진화체 고르기: null = 1단계(진화 전). 단계·도감·이력도 맞춘다. 고유 특성은 그대로(따로 고른다).
 *  4단계 한 줄 특성(evo:, GDD 8-7 1차)은 진화체를 따라간다 (C.508 점검C 3): 이전 진화체의 것은 빼고 새 진화체의 것을 넣는다 — 진짜 진화처럼.
 *  펫 칸이 줄면 2번째 펫은 보유 목록으로 (C.508 점검B 2) */
export function setForm(save: SaveData, formId: string | null, nowMs: number = Date.now()): boolean {
  const e = save.evolution;
  const form = formId === null ? null : tryGetForm(formId);
  if (formId !== null && !form) return false;
  if (!form) {
    e.tierIndex = 0;
    e.formId = null;
    e.formHistory = [];
    e.look = null;
  } else {
    e.tierIndex = form.tier - 1;
    e.formId = form.id;
    e.formHistory = [form.id];
    if (!save.formDex.includes(form.id)) save.formDex.push(form.id);
    refreshLook(save);
  }
  syncEvoTrait(save, form ?? null);
  syncTrackFormMain(save); // 1번 칸 = 진화체 메인 블록 (C.798)
  syncPetSlots(save, nowMs);
  return true;
}

/** 테스트 진화체의 4단계 특성 맞추기 (코딩381 GDD 8-6 4단계 특성 풀): 옛 evo:·t4: 특성을 다 빼고, 4단계 진화체면 그 칸 풀에서 1개(진짜 진화처럼 시드로 — 특성 칸 +1 도) */
function syncEvoTrait(save: SaveData, form: FormDef | null): void {
  const l = (save.evolution.abilities ??= newAbilityLoadout());
  l.owned = Object.fromEntries(Object.entries(l.owned).filter(([id]) => !id.startsWith('evo:') && !id.startsWith(T4_PREFIX)));
  if (l.pending?.startsWith('evo:') || l.pending?.startsWith(T4_PREFIX)) delete l.pending;
  const got = form && form.tier >= 4 ? pickPoolTrait(form.id, [], save.evolution.stageSeed) : null;
  if (form && got) {
    if (!l.tier4Ever) l.tier4Ever = true;
    l.slots = Math.max(l.slots, abilitySlotCount(save.rebirth.count, true));
    l.owned[got.id] = 1;
  }
  l.equipped = Object.keys(l.owned);
}

/** 능력치 직접 입력: 노력치는 0, 계승분(carry, 성장 상한이 없는 자리)에 "원하는 값 − 진화체 기본값"을 넣는다 → 모든 전투(원정·등급전·연습)에 그대로 실린다.
 *  값은 0~STAT_MAX 정수. 슬롯 보너스(붕옥·초월자)가 있으면 그만큼 더 붙는다 */
export function setCustomStats(save: SaveData, want: Partial<Stats>): Stats {
  const e = save.evolution;
  const base = baseStatsOf(e, save.factionId);
  const carry = zeroStats();
  for (const s of STAT_IDS) {
    const v = want[s];
    const target = typeof v === 'number' && Number.isFinite(v) ? Math.min(STAT_MAX, Math.max(0, Math.round(v))) : base[s] + e.ev[s] + (e.carry?.[s] ?? 0);
    carry[s] = target - base[s];
  }
  e.ev = zeroStats();
  e.carry = carry;
  e.customStats = true; // 직접 입력 값 — 4단계 노력치 총력(계승 포함 3200)으로 자르지 않는다 (C.575)
  refreshLook(save);
  return currentStats(e, save.factionId);
}

/** 속성 피해 입력 상한 % (GDD 48장 5번, 테스트 전용) */
export const TEST_ELEMENT_DAMAGE_MAX = 500;

/** 속성 피해 직접 입력 (GDD 48장 5번): 칸 = 노멀 + 기본 원소(ELEMENT_DAMAGE_IDS), 0~TEST_ELEMENT_DAMAGE_MAX 정수 %. 모두 0 이면 지운다. 원정·등급전·연습·바로 전투에 실린다 */
export function setElementDamage(save: SaveData, want: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of ELEMENT_DAMAGE_IDS) {
    const v = want[id];
    const pct = typeof v === 'number' && Number.isFinite(v) ? Math.min(TEST_ELEMENT_DAMAGE_MAX, Math.max(0, Math.round(v))) : 0;
    if (pct !== 0) out[id] = pct;
  }
  if (Object.keys(out).length > 0) save.evolution.testElementDamage = out;
  else delete save.evolution.testElementDamage;
  return elementDamageOf(save.evolution);
}

/** 추가 데미지 입력 상한 % (GDD 7-3 v6.399, C.672 — 테스트 전용) */
export const TEST_EXTRA_DAMAGE_MAX = 500;

/** 추가 데미지 직접 입력 (C.672): 일반 공격·블록 0~TEST_EXTRA_DAMAGE_MAX 정수 %. 둘 다 0 이면 지운다. 원정·등급전·연습·바로 전투에 실린다 */
export function setExtraDamage(save: SaveData, want: { basic?: number; block?: number }): { basic: number; block: number } {
  const clamp = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(TEST_EXTRA_DAMAGE_MAX, Math.max(0, Math.round(v))) : 0);
  const basic = clamp(want.basic);
  const block = clamp(want.block);
  if (basic > 0 || block > 0) save.evolution.testExtraDamage = { ...(basic > 0 ? { basic } : {}), ...(block > 0 ? { block } : {}) };
  else delete save.evolution.testExtraDamage;
  return extraDamageOf(save.evolution);
}

/** [진화체 기본값으로]: 노력치·계승분·속성 피해·추가 데미지 입력을 비운다 */
export function resetStats(save: SaveData): Stats {
  save.evolution.ev = zeroStats();
  delete save.evolution.carry;
  delete save.evolution.customStats;
  delete save.evolution.testElementDamage;
  delete save.evolution.testExtraDamage;
  return currentStats(save.evolution, save.factionId);
}

/** 테스트 블록 탭에 보이는 블록 (C.755, GDD 8-3 v6.485): 실제 게임에서 얻을 수 있는 것만 — 공격 블록(skill)·보스 블록, 노멀(기본 블록)·적 전용 속성은 뺀다 */
export function testBlockIds(): string[] {
  return TRAITS.filter((t) => isPlayerTrait(t) && !t.formOnly && isSlotBlockTrait(t.id) && !isBasicBlockTrait(t.id)).map((t) => t.id);
}

/** 흡수 특성 칸을 직접 채운다: 없는 특성·중복은 빈칸. 가진 목록·장착 순서도 맞춘다 */
export function setTraitSlots(save: SaveData, ids: readonly (string | null)[]): (string | null)[] {
  const b = save.build;
  const known = new Set(testBlockIds()); // 얻을 수 있는 블록만 (C.755 — 패시브·파츠 없음, 적 전용 속성 없음 C.516)
  const used = new Set<string>();
  const main = isMainSlot(b, 0) ? b.main! : null; // 메인 칸은 그대로 두고 서브 칸만 바꾼다
  b.slots = b.slots.map((_, i) => {
    if (main && i === 0) return main;
    const id = ids[i] === main ? null : ids[i] ?? null;
    if (id === null || !known.has(id) || used.has(id) || isBasicBlockTrait(id)) return null;
    used.add(id);
    return id;
  });
  b.owned = [...new Set([...b.owned, ...used])];
  b.equipOrder = b.slots.filter((x): x is string => x !== null);
  dropBasicBlockTraits(b);
  syncTrackFormMain(save); // 1번 칸 = 진화체 메인 블록 (C.798): 고른 칸 위에 다시 잠근다
  return b.slots;
}

/** 테스트 속성 강화 설정 (C.755): 그 속성 강화 횟수를 0~100 으로 바로 정한다. 정한 값을 돌려준다 */
export function setTestEnhance(save: SaveData, element: string, n: number): number {
  const v = Math.max(0, Math.min(BALANCE.provisional.absorb.enhance.max, Math.floor(Number.isFinite(n) ? n : 0)));
  (save.build.enhance ??= {})[element] = v;
  return v;
}

/** 테스트 [모든 블록 보유에 넣기] (C.755): 얻을 수 있는 블록 전부를 보유에 더한다(중복 없음, 칸은 그대로). 새로 넣은 수 */
export function ownAllTestBlocks(save: SaveData): number {
  const b = save.build;
  const add = testBlockIds().filter((id) => !b.owned.includes(id));
  b.owned.push(...add);
  return add.length;
}

/** 테스트 [칸 모두 비우기] (C.755): 블록 칸을 다 비운다(보유는 그대로) */
export function clearTestSlots(save: SaveData): void {
  delete save.build.blank;
  save.build.slots = save.build.slots.map((id, i) => (i === 0 && id === save.build.main ? id : null)); // 메인 블록(1번 칸 잠금, C.798)은 남긴다
}

/** 고유 특성 방향 고르기 (null = 없음) */
export function setAbility(save: SaveData, stat: StatId | null): void {
  save.evolution.ability = stat !== null && (STAT_IDS as readonly string[]).includes(stat) ? stat : null;
}

export interface NestValues {
  risk?: number;
  hunger?: number;
  condition?: number;
  /** 홈 체력 % (0~100) */
  hp?: number;
}

/** 리스크·허기·컨디션 직접 넣기: 각자 범위로 자른다 (리스크 0~한계, 허기·컨디션 0~100) */
export function setNestValues(save: SaveData, v: NestValues): void {
  const clip = (x: number | undefined, max: number, cur: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(0, Math.round(x))) : cur);
  const n = save.nest;
  n.risk = clip(v.risk, BALANCE.provisional.risk.limit, n.risk);
  n.hunger = clip(v.hunger, 100, n.hunger);
  n.condition = clip(v.condition, 100, n.condition);
  // 홈 체력 % (GDD 123장, C.198): 상한(빈사 10%) 안
  if (typeof v.hp === 'number' && Number.isFinite(v.hp)) setHomeHp(n, Math.min(100, Math.max(0, v.hp)) / 100);
}

// ── 바로 전투 (38-4) ──

export interface TestFoe {
  id: string;
  kind: 'enemy' | 'boss';
  def: EnemyDef;
}

/** 고를 수 있는 상대: 공유 적 테이블 전부 + 보스 전부 (데이터 순서, 보스가 늘면 그대로 따라온다) */
export function testFoes(): TestFoe[] {
  return [
    ...ENEMIES.map((d) => ({ id: d.id, kind: 'enemy' as const, def: d })),
    ...BOSSES.map((b) => ({ id: b.id, kind: 'boss' as const, def: b.enemy })),
  ];
}

/** 탑 층 수 (GDD 36장) */
export const TOWER_FLOORS = 50;

/** 탑 층 세기 (GDD 36-5): ★ = ⌈n/10⌉, 같은 10층 안에서 층마다 +4%, 50층 +20% 더. 탑 엔진(src/engine/tower.ts)이 들어와도 같은 규칙 */
export function towerFloorScale(floor: number): { star: number; factor: number } {
  const n = Math.min(TOWER_FLOORS, Math.max(1, Math.floor(floor)));
  const star = clampDifficulty(Math.ceil(n / 10));
  const factor = (1 + ((n - 1) % 10) * 0.04) * (n === TOWER_FLOORS ? 1.2 : 1);
  return { star, factor };
}

export interface TestBattleChoice {
  foeId: string;
  star: number;
  /** 연속 클리어 수 (32-1 10번 배율) */
  streak: number;
  /** 탑 층 (있으면 ★·배율을 층 규칙으로) */
  floor?: number | null;
}

/** 바로 전투 상대 정의와 그 ★: 고른 적에 ★ 배율 → 연속(또는 탑 층) 배율을 입힌다. 보스면 bossId(페이즈·기믹은 원정과 같은 bossSetupOf) */
export function testBattleEnemy(c: TestBattleChoice): { enemy: EnemyDef; star: number; bossId: string | null } | null {
  const foe = testFoes().find((f) => f.id === c.foeId);
  if (!foe) return null;
  const tower = c.floor ? towerFloorScale(c.floor) : null;
  const star = tower ? tower.star : clampExpeditionDifficulty(c.star); // 일반 모험 ★ 범위 ('다 키운 몸' ★ 포함, GDD 6-8 v6.367)
  const k = tower ? tower.factor : streakEnemyFactor(clampStreak(c.streak));
  const atStar = enemyAtDifficulty(foe.def, star);
  return { enemy: k === 1 ? atStar : scaleEnemy(atStar, { hp: k, attack: k }), star, bossId: foe.kind === 'boss' ? foe.id : null };
}

// ── 적 설정 창 (GDD 17-4 v6.083, C.457): 바로 전투 = 적 없이 들어가 창에서 적·수치를 정하고 [확인]으로 등장, 쓰러뜨리면 다시 창 ──

/** 적 설정 창 값 (C.457 마스터 2026-11-15 '적 수치도 화면 표시 단위로'): 바로 전투 고르기(적·★·연속·탑 층) + 적 체력·공격력 = '내 기본 공격 n회 분량'(hpInAttacks·attackInAttacks),
 *  공격 간격 = 초 — null 이면 그 적의 값(★·연속/탑 층 배율 반영) 그대로. 공격 여부·무적 */
export interface TestArenaChoice extends TestBattleChoice {
  hpAttacks: number | null;
  attackAttacks: number | null;
  attackSeconds: number | null;
  /** false = 적이 공격하지 않는다 (일반 공격·특수 행동·졸개) */
  attacks: boolean;
  /** true = 적이 쓰러지지 않는다 (0 에 닿으면 체력 가득) */
  immortal: boolean;
}

/** 적 설정 창의 전투 시간 상한(초): 무적 허수아비·연속 전투가 시간 제한으로 끝나지 않게 */
export const TEST_ARENA_SECONDS = 3600;
/** 입력 범위: n회 분량 0.1~10000, 공격 간격 0.1~60초 */
export const TEST_ARENA_ATTACKS_MAX = 10000;
export const TEST_ARENA_SECONDS_RANGE: readonly [number, number] = [0.1, 60];

const clampTo = (v: number | null, lo: number, hi: number): number | null => (v === null || !Number.isFinite(v) || v <= 0 ? null : Math.min(hi, Math.max(lo, v)));

/** 그 적의 기본 수치 (창의 처음 값): ★·연속/탑 층을 입힌 적의 체력·공격력(내 기본 공격 n회 분량)·일반 공격 간격(초, 패턴 값 또는 전투 기본값). 없는 적이면 null */
export function testArenaDefaults(c: TestBattleChoice): { hpAttacks: number; attackAttacks: number; attackSeconds: number } | null {
  const b = testBattleEnemy(c);
  if (!b) return null;
  return arenaStatsOf(b.enemy);
}

/** 적 정의 → 창 단위 수치 (체력·공격력 = 내 기본 공격 n회 분량, 일반 공격 간격 = 패턴 값 또는 전투 기본값). 수련장 훈련 인형도 같이 쓴다 (C.471) */
export function arenaStatsOf(enemy: EnemyDef): { hpAttacks: number; attackAttacks: number; attackSeconds: number } {
  const pat = enemy.pattern;
  const sec = pat && 'attackSeconds' in pat ? pat.attackSeconds : BALANCE.provisional.combat.enemyAttackSeconds;
  return { hpAttacks: enemy.hpInAttacks, attackAttacks: enemy.attackInAttacks, attackSeconds: sec };
}

/** 창에 넣은 체력·공격력(n회 분량)으로 적을 바꾼다 (null = 그 적 값 그대로). 수련장 훈련 인형도 같이 쓴다 (C.471) */
export function withArenaStats(enemy: EnemyDef, c: Pick<TestArenaChoice, 'hpAttacks' | 'attackAttacks'>): EnemyDef {
  const hp = clampTo(c.hpAttacks, 0.1, TEST_ARENA_ATTACKS_MAX);
  const atk = clampTo(c.attackAttacks, 0.1, TEST_ARENA_ATTACKS_MAX);
  if (hp === null && atk === null) return enemy;
  return scaleEnemy(enemy, { hp: hp === null ? 1 : hp / enemy.hpInAttacks, attack: atk === null ? 1 : atk / enemy.attackInAttacks });
}

/** 적 설정 창 값 → 적 정의(★·연속/탑 층 배율 다음, 넣은 체력·공격력 n회 분량으로 바꿈). 없는 적이면 null */
export function testArenaEnemy(c: TestArenaChoice): { enemy: EnemyDef; star: number; bossId: string | null } | null {
  const base = testBattleEnemy(c);
  if (!base) return null;
  const enemy = withArenaStats(base.enemy, c);
  return enemy === base.enemy ? base : { ...base, enemy };
}

/** 적 설정 창의 공격 여부·무적·공격 간격·시간을 전투 파라미터에 (엔진은 이 칸만 본다) */
export function applyTestArenaParams(params: Partial<CombatParams>, c: Pick<TestArenaChoice, 'attacks' | 'immortal'> & Partial<Pick<TestArenaChoice, 'attackSeconds'>>): void {
  params.enemyPassive = !c.attacks;
  params.enemyImmortal = c.immortal;
  const sec = clampTo(c.attackSeconds ?? null, TEST_ARENA_SECONDS_RANGE[0], TEST_ARENA_SECONDS_RANGE[1]);
  if (sec !== null) params.enemyAttackSecondsFixed = sec;
  else delete params.enemyAttackSecondsFixed;
  params.timeLimitSeconds = TEST_ARENA_SECONDS;
}

// ── 특수던전 횟수 (C.457 사용자 2026-11-15 '레이드 클리어하면 진행이 안 됨'): 테스트 칸은 주간 입장 횟수를 쓰지 않는다 ──

/** 이번 주 쓴 입장 수를 비운다 (테스트 칸에서 입장할 때마다 — 깨고 나와도 [입장]이 잠기지 않게) */
export function testRefillSpecial(save: SaveData): void {
  // C.564: 입장권 3종을 채움 장수까지 (옛 주간 횟수 칸 used 비우기 대체)
  const T = BALANCE.provisional.specialDungeon.tickets;
  const t = save.tower.tickets;
  t.daily = Math.max(t.daily, T.daily.refill);
  t.boss = Math.max(t.boss, T.boss.refill);
  t.raid = Math.max(t.raid, T.raid.refill);
}

// ── 붕옥 재료 (C.457 사용자 2026-11-15 '붕옥 재료들 없어서 강화를 못 해봄') ──

/** [재료 각 +n] 한 번에 넣는 수 */
export const TEST_HOGYOKU_MATERIAL_STEP = 100;

/** 붕옥 강화 재료 3종(soul·shard·essence)을 각 n 개씩 더한다. 런 로그(획득 기록)에는 남기지 않는다 */
export function testAddHogyokuMaterials(save: SaveData, n: number = TEST_HOGYOKU_MATERIAL_STEP): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of HOGYOKU_TRACK_IDS) {
    spendMaterial(save, t, -Math.max(0, Math.floor(n)));
    out[t] = materialHave(save, t);
  }
  return out;
}

// ── 키링 3번 (GDD 109장 7, C.181): 다마고치 모드 키링을 1초 안에 3번 누르면 테스트 모드 (이스터에그) ──

/** 키링 누르기 횟수·시간 창 */
export const KEYRING_TAPS = 3;
export const KEYRING_WINDOW_MS = 1000;

/** 키링 누른 시각 목록에 지금을 더하고, 창(1초) 밖은 버린다. fire = 창 안에 KEYRING_TAPS 번 → 목록은 비운다 */
export function countKeyringTap(prev: readonly number[], nowMs: number): { taps: number[]; fire: boolean } {
  const taps = [...prev.filter((t) => nowMs - t < KEYRING_WINDOW_MS && t <= nowMs), nowMs];
  return taps.length >= KEYRING_TAPS ? { taps: [], fire: true } : { taps, fire: false };
}

// ── 진화 (GDD 109장 7): 지금 몸에서 다음 진화를 바로 ──

/** 걸음 수를 채우고 진짜 진화(performEvolution — 판정·슬롯 +1·도감·런 로그·칭호·첫 진화 타일·펫 선물 모두 같다)를 한다. 마지막 단계면 ok:false */
export function testEvolveNext(save: SaveData, nowMs: number = Date.now()): EvolveResult {
  const need = stepsNeeded(save.evolution);
  if (need === null) return { ok: false, reason: '이미 마지막 단계다' };
  save.evolution.steps = Math.max(save.evolution.steps, need);
  return performEvolution(save, nowMs);
}

// ── 진화 하나로 (GDD 17절 v6.313, C.607 — 사용자 2026-12-02 "테스트모드에서, 진화랑 진화체 나눠놓은 이유가 없어. 이거 통일시키고, 진화할 때, 내가 원하는 진화체로 진화할 수 있게 바꿔.") ──
//    옛 '진화체 고르기'(바로 바꾸기)·'다음 진화'(판정대로) 두 갈래 → 진화체 하나를 고르면: 지금 단계보다 높으면 진짜 진화(그 진화체로, 조건 무시 — 연출은 화면이),
//    낮거나 같으면 연출 없이 바로 바꾸기(setForm). 진짜 게임 진화 판정은 그대로(performEvolution 의 forceFormId 는 여기서만 넘긴다)

/** 고른 진화체로 가는 방법: 'evolve' = 진짜 진화 흐름(연출) · 'swap' = 바로 바꾸기. null = 1단계(진화 전) */
export function testEvolveMode(save: SaveData, formId: string | null): 'evolve' | 'swap' {
  const form = formId === null ? undefined : tryGetForm(formId);
  return form && form.tier > save.evolution.tierIndex + 1 ? 'evolve' : 'swap';
}

/** 진화 앞 몸 (고른 진화체 바로 아래 단계): 두 단계 이상 위를 고르면 먼저 그 아래 단계로 바로 바꾼다 — 그 단계 진화체 = 고른 진화체와 속성이 겹치는
 *  첫 일반 진화체(없으면 그 단계 첫 일반 진화체), 2단계 진화체를 고르면 1단계. 그다음 진화 걸음을 채운다. 연출의 '진화 전 모습'이 이 몸이다 */
export function testPrepareEvolve(save: SaveData, formId: string, nowMs: number = Date.now()): boolean {
  const form = tryGetForm(formId);
  if (!form || testEvolveMode(save, formId) !== 'evolve') return false;
  if (form.tier - 1 > save.evolution.tierIndex + 1) {
    const below = FORM_TABLE.filter((f) => f.tier === form.tier - 1 && !f.retired && !f.hidden);
    const pick = below.find((f) => (f.elements ?? []).some((el) => (form.elements ?? []).includes(el))) ?? below[0];
    if (!setForm(save, form.tier - 1 <= 1 ? null : pick?.id ?? null, nowMs)) return false;
  }
  const need = stepsNeeded(save.evolution);
  if (need === null) return false;
  save.evolution.steps = Math.max(save.evolution.steps, need);
  return true;
}

/** 고른 진화체로 진짜 진화 (testPrepareEvolve + performEvolution 고른 진화체): 슬롯 +1·특성·도감·칭호·해금·체력 가득 — 귀환 진화와 같고 판정만 고른 것. 런 로그 진화 기록에 test 표시 */
export function testEvolveTo(save: SaveData, formId: string, nowMs: number = Date.now()): EvolveResult {
  if (!testPrepareEvolve(save, formId, nowMs)) return { ok: false, reason: '지금 단계보다 높은 진화체가 아니다' };
  return performEvolution(save, nowMs, save.nest, { forceFormId: formId });
}

// ── 아이템 생성 (GDD 109장 7): 장비·소모품·먹이·꾸밈·재화 ──

export const TEST_ITEM_KINDS = ['gear', 'engrave', 'wanderer', 'consumable', 'food', 'cosmetic', 'currency'] as const;
export type TestItemKind = (typeof TEST_ITEM_KINDS)[number];
export const TEST_ITEM_KIND_NAMES: Record<TestItemKind, string> = { gear: '장비', engrave: '각인석', wanderer: '우라하라 물건', consumable: '소모품', food: '먹이', cosmetic: '꾸밈', currency: '재화' };
/** 재화 id → 세이브 자리 (골드 = tradeCoins) */
export const TEST_CURRENCIES = ['gold', 'jade', 'soulCrystals', 'hogyokuShards', 'resonanceEssence', 'transcendShards', 'refineStones', 'trainingTickets'] as const;
export type TestCurrency = (typeof TEST_CURRENCIES)[number];
/** 붕옥 재료 3종 이름은 데이터(HOGYOKU_MATERIAL_NAMES)에서 — 세이브 키 soulCrystals·hogyokuShards·resonanceEssence = 트랙 soul·shard·essence (C.457: shard·essence 가 빠져 있었다) */
export const TEST_CURRENCY_NAMES: Record<TestCurrency, string> = {
  gold: '골드', jade: '영옥',
  soulCrystals: HOGYOKU_MATERIAL_NAMES.soul, hogyokuShards: HOGYOKU_MATERIAL_NAMES.shard, resonanceEssence: HOGYOKU_MATERIAL_NAMES.essence,
  transcendShards: '초월 조각', refineStones: '제련석', trainingTickets: '수련권',
};
const MATERIAL_TRACK: Partial<Record<TestCurrency, HogyokuTrackId>> = { soulCrystals: 'soul', hogyokuShards: 'shard', resonanceEssence: 'essence' };
/** 한 번에 만들 수 있는 최대 개수 */
export const TEST_ITEM_MAX = 99999;

/** 테스트 패널에서 직접 넣는 골드·영옥의 최대값. 게임에는 재화 상한이 없어, 재화 칩이 넘치지 않는 9자리로 막는다 (입력만 — 그 뒤 벌어서 넘는 것은 그대로) */
export const TEST_WALLET_MAX = 999_999_999;

/** 입력 글 → 0 이상 정수, 못 쓰는 값이면 이유 한 줄. 쉼표·빈칸은 무시한다 */
export function parseTestWallet(text: string): { ok: true; value: number } | { ok: false; reason: string } {
  const t = text.replace(/[,\s]/g, '');
  if (t === '') return { ok: false, reason: '숫자를 넣어 주세요.' };
  if (!/^\d+$/.test(t)) return { ok: false, reason: '0 이상 정수만 넣을 수 있습니다.' };
  const value = Number(t);
  if (value > TEST_WALLET_MAX) return { ok: false, reason: `${numText(TEST_WALLET_MAX)}까지 넣을 수 있습니다.` };
  return { ok: true, value };
}

/** 골드·영옥을 그 값으로 (더하기 아님). 하나라도 못 쓰는 값이면 아무것도 바꾸지 않고 이유를 돌려준다 */
export function setTestWallet(save: SaveData, want: { gold: string; jade: string }): string | null {
  const gold = parseTestWallet(want.gold);
  if (!gold.ok) return `${TEST_CURRENCY_NAMES.gold}: ${gold.reason}`;
  const jade = parseTestWallet(want.jade);
  if (!jade.ok) return `${TEST_CURRENCY_NAMES.jade}: ${jade.reason}`;
  save.shared.tradeCoins = gold.value;
  save.shared.jade = jade.value;
  return null;
}

/** 그 분류에서 고를 수 있는 id (데이터 순서). 이름은 화면이 종족 설정으로 붙인다 */
export function testItemIds(kind: TestItemKind): readonly string[] {
  if (kind === 'gear') return testGearIds();
  if (kind === 'engrave') return ENGRAVE_IDS;
  if (kind === 'wanderer') return WANDERER_ITEMS.map((w) => w.id);
  if (kind === 'consumable') return CONSUMABLE_IDS;
  if (kind === 'food') return FOOD_IDS;
  if (kind === 'cosmetic') return COSMETIC_ITEMS.filter((c) => c.category !== 'skin').map((c) => c.id);
  return TEST_CURRENCIES;
}

export interface TestItemChoice {
  kind: TestItemKind;
  id: string;
  count: number;
  /** 장비만: 등급·강화·★(없으면 지금 단계 권장 ★) */
  grade?: GearGrade;
  plus?: number;
  star?: number;
}

/** 고른 것을 만들어 넣는다. 실제로 들어간 개수 (상한·보관함 가득이면 그만큼 적다) */
export function createTestItem(save: SaveData, c: TestItemChoice, nowMs: number = Date.now(), rand: () => number = Math.random): number {
  const n = Math.max(0, Math.min(TEST_ITEM_MAX, Math.floor(Number.isFinite(c.count) ? c.count : 0)));
  const sh = save.shared;
  if (c.kind === 'gear') {
    const g = parseTestGearId(c.id);
    if (!g) return 0;
    let made = 0;
    for (let i = 0; i < n; i++) {
      if (!makeTestGear(save, g, c, nowMs, rand)) break;
      made++;
    }
    return made;
  }
  if (c.kind === 'engrave') {
    if (!isEngraveId(c.id)) return 0;
    for (let i = 0; i < n; i++) gainEngrave(save, c.id, 'test', nowMs);
    return n;
  }
  if (c.kind === 'wanderer') {
    let made = 0;
    for (let i = 0; i < n; i++) {
      if (!grantWandererTest(save, c.id, nowMs, rand)) break;
      made++;
    }
    return made;
  }
  if (c.kind === 'consumable') return CONSUMABLE_IDS.includes(c.id) ? storeConsumable(save, c.id, n) : 0;
  if (c.kind === 'food') return (FOOD_IDS as readonly string[]).includes(c.id) ? addFood(sh.food, c.id as FoodId, n) : 0;
  if (c.kind === 'cosmetic') {
    if (!getCosmetic(c.id) || sh.cosmetics.includes(c.id)) return 0;
    sh.cosmetics.push(c.id);
    return 1;
  }
  const cur = c.id as TestCurrency;
  if (cur === 'gold') sh.tradeCoins += n;
  else if (cur === 'jade') sh.jade += n;
  else if (MATERIAL_TRACK[cur]) spendMaterial(save, MATERIAL_TRACK[cur]!, -n);
  else if (cur === 'transcendShards') sh.transcendShards += n;
  else if (cur === 'refineStones') gainRefine(save, n, 'test', nowMs);
  else if (cur === 'trainingTickets') {
    const add = Math.max(0, Math.floor(n)); // 수련권 개수 제한 없음 (GDD 216장 2)
    save.training.tickets += add;
    return add;
  } else return 0;
  return n;
}

// ── 장비 전부 (GDD 112장 3 → 9-1 v6.384): 종류 × 옵션(방어구 5종·장신구 옵션) + 전설 이름 장비 — 상점(노말)·드롭(노말~영웅) 장비도 이 조합 안에 든다 ──

const optsOf = (kind: GearKind): readonly string[] => (kind === 'armor' ? ARMOR_TYPES : kind === 'accessory' ? ACC_OPTIONS : []);

/** 장비 품목 id: 종류만 = "armor"(옵션 무작위) · 옵션 지정 = "armor:def" · "accessory:el:fire" · 전설 이름 장비 = "legend:lg-ouken" (등급은 늘 전설) */
export function testGearIds(): string[] {
  return [...GEAR_ITEM_KINDS, ...GEAR_LEGENDS.map((l) => `legend:${l.id}`), ...GEAR_NAMED.map((n) => `named:${n.id}`), ...GEAR_ITEM_KINDS.flatMap((k) => optsOf(k).map((o) => `${k}:${o}`))];
}

export function parseTestGearId(id: string): { kind: GearKind; opt: string | null; legend?: string; named?: string } | null {
  const at = id.indexOf(':');
  const kind = at < 0 ? id : id.slice(0, at);
  const opt = at < 0 ? null : id.slice(at + 1);
  if (kind === 'legend') {
    const lg = opt !== null ? getGearLegend(opt) : undefined;
    return lg ? { kind: lg.kind, opt: null, legend: lg.id } : null;
  }
  if (kind === 'named') { // 이름 있는 영웅 장비 = "named:ep-vice-armband" (등급은 데이터의 등급, 옵션 무작위)
    const nd = opt !== null ? getGearNamed(opt) : undefined;
    return nd ? { kind: nd.kind, opt: null, named: nd.id } : null;
  }
  if (!isGearItemKind(kind) || (opt !== null && !optsOf(kind).includes(opt))) return null;
  return { kind, opt };
}

/** [전부 한 개씩 받기] 목록: 종류 × 옵션 전부 + 전설 이름 장비마다 하나 */
export function testGearAllIds(): string[] {
  return [...GEAR_LEGENDS.map((l) => `legend:${l.id}`), ...GEAR_NAMED.map((n) => `named:${n.id}`), ...GEAR_ITEM_KINDS.flatMap((k) => optsOf(k).map((o) => `${k}:${o}`))];
}

/** 전설은 이름 장비만(제작 — GDD 9-1 v6.384): 전설 이름 장비를 고르면 늘 전설, 이름 장비가 아닌데 전설을 고르면 영웅 */
export function testGearGrade(id: string, grade: GearGrade | undefined): GearGrade {
  const g = grade && isGearGrade(grade) ? grade : 'normal';
  const p = parseTestGearId(id);
  if (p?.legend) return 'legendary';
  if (p?.named) return getGearNamed(p.named)!.grade;
  return g === 'legendary' ? 'epic' : g;
}

function makeTestGear(save: SaveData, g: { kind: GearKind; opt: string | null; legend?: string; named?: string }, c: Pick<TestItemChoice, 'id' | 'grade' | 'plus' | 'star'>, nowMs: number, rand: () => number): boolean {
  const grade = testGearGrade(c.id, c.grade);
  const roll = rollGear({ kind: g.kind, grade, star: c.star ?? recommendedDifficulty(save.evolution.tierIndex), ...(g.legend ? { legend: g.legend } : {}), ...(g.opt ? { opt: g.opt } : {}), epicAccessory: true }, rand);
  const it = grantGear(save.shared.gear, roll, nowMs);
  if (!it) return false;
  if (g.named) it.name = getGearNamed(g.named)!.name;
  it.plus = Math.max(0, Math.min(maxPlusOf(it.grade), Math.floor(c.plus ?? 0))); // 장비 하나 강화는 없음 (C.681)
  if (it.opts) { // 전설 = 공통 효과 줄마다 강화 (GDD 9-1 v6.408) — 테스트 입력 '강화' = 세 줄 모두 그 단계
    for (const o of it.opts) o.up = Math.max(0, Math.min(legendOptMaxUp(), Math.floor(c.plus ?? 0)));
    syncLegendStats(it);
  }
  return true;
}

/** 테스트 장비 생성 목록 한 줄: 품목 + 만들 등급 */
export interface TestGearChoice { id: string; grade: GearGrade }
/** 고르기 목록 (사용자 2026-12-23 "설정한 것만 그 설정에 맞는 장비만 뜨게해. 안하면 모든 장비 다뜨고"): 1차 종류 · 2차 등급에 맞는 장비만, null = 전체.
 *  전설 이름 장비 · 이름 있는 장비 · 종류 × 옵션 × 그 종류에 있는 등급(장신구에 레어 없음 — accessoryGrade) */
export function testGearChoices(kind: GearKind | null = null, grade: GearGrade | null = null): TestGearChoice[] {
  const all = testGearAllIds().flatMap((id): TestGearChoice[] => {
    const p = parseTestGearId(id)!;
    if (p.legend || p.named) return [{ id, grade: testGearGrade(id, undefined) }];
    return GEAR_GRADES.filter((g) => g !== 'legendary' && (p.kind !== 'accessory' || accessoryGrade(g, true) === g)).map((g) => ({ id, grade: g }));
  });
  return all.filter((c) => (!kind || parseTestGearId(c.id)!.kind === kind) && (!grade || c.grade === grade));
}

/** 목록에 뜬 장비를 한 개씩: 실제로 들어간 개수 (보관함이 차면 멈춘다) */
export function createTestGearList(save: SaveData, list: readonly TestGearChoice[], o: { plus: number; star?: number }, nowMs: number = Date.now(), rand: () => number = Math.random): number {
  let made = 0;
  for (const c of list) {
    if (!makeTestGear(save, parseTestGearId(c.id)!, { ...c, ...o }, nowMs, rand)) break;
    made++;
  }
  return made;
}

/** 장비 전부 한 개씩: 실제로 들어간 개수 (보관함이 차면 멈춘다) */
export function createTestGearAll(save: SaveData, o: { grade: GearGrade; plus: number; star?: number }, nowMs: number = Date.now(), rand: () => number = Math.random): number {
  let made = 0;
  for (const id of testGearAllIds()) {
    if (!makeTestGear(save, parseTestGearId(id)!, { id, ...o }, nowMs, rand)) break;
    made++;
  }
  return made;
}

/** 우라하라 물건 하나를 공짜로: 그 물건 한 칸짜리 상인을 잠깐 세워 진짜 구매 효과(buyWandererItem)를 그대로 낸 뒤 상인·골드·구매 기록을 되돌린다 */
function grantWandererTest(save: SaveData, itemId: string, nowMs: number, rand: () => number): boolean {
  if (!WANDERER_ITEMS.some((w) => w.id === itemId)) return false;
  const w = save.shared.wanderer;
  const keep = w.visit;
  const logLen = save.runLog.wanderer.length;
  w.visit = { at: nowMs, runId: 0, tier: 1, stock: [{ itemId, price: 0, sold: false }] };
  const r = buyWandererItem(save, getFaction(save.factionId), itemId, nowMs, rand);
  w.visit = keep;
  save.runLog.wanderer.length = logLen;
  return r.ok;
}

// ── 불러오기 (GDD 112장 2): 무작위로 뜨는 것을 바로 부른다 — 우라하라 · 돌봄 요청 · 대기 보상 · 원정 이벤트 타일·바퀴 변이 ──

/** 우라하라 단계 수 (숨은 티어 1~n) */
export const TEST_WANDERER_TIERS = BALANCE.provisional.wanderer.tierWeights.length;

/** 우라하라를 지금 부른다 (와 있으면 바꿔 세운다): 그 단계 물건을 새로 뽑는다, 지금부터 15분 머문다 (GDD 5-5). 런 로그 wanderer 에 arrive */
export function testCallWanderer(save: SaveData, tier: number, nowMs: number = Date.now(), rand: () => number = Math.random): WandererVisit {
  const w = save.shared.wanderer;
  const t = Math.max(1, Math.min(TEST_WANDERER_TIERS, Math.floor(tier) || 1));
  if (w.visit) save.runLog.wanderer.push({ at: nowMs, factionId: save.factionId, kind: 'leave', tier: w.visit.tier, unsold: w.visit.stock.filter((x) => !x.sold).length });
  w.visit = { at: nowMs, runId: 0, tier: t, stock: rollWandererStock(t, rand) };
  save.runLog.wanderer.push({ at: nowMs, factionId: save.factionId, kind: 'arrive', tier: t, runId: 0 });
  return w.visit;
}

/** 와 있는 상인의 물건을 다시 뽑는다 (팔린 칸도 새로). 상인이 없으면 false */
export function testRerollWanderer(save: SaveData, rand: () => number = Math.random): boolean {
  const v = save.shared.wanderer.visit;
  if (!v) return false;
  v.stock = rollWandererStock(v.tier, rand);
  return true;
}

/** 상인을 보낸다 (런 로그 leave). 없으면 false */
export function testSendWanderer(save: SaveData, nowMs: number = Date.now()): boolean {
  const w = save.shared.wanderer;
  if (!w.visit) return false;
  save.runLog.wanderer.push({ at: nowMs, factionId: save.factionId, kind: 'leave', tier: w.visit.tier, unsold: w.visit.stock.filter((x) => !x.sold).length });
  w.visit = null;
  return true;
}

/** 돌봄 요청을 지금 띄운다 (GDD 82장): 유지 시간은 진짜 요청과 같다 */
export function testCallCare(save: SaveData, action: CareAction, nowMs: number = Date.now()): boolean {
  if (!CARE_ACTIONS.includes(action) || save.nest.dead) return false;
  save.nest.careRequest = { action, until: nowMs + BALANCE.provisional.nest.careRequest.holdMinutes * 60_000 };
  return true;
}

/** 돌봄 요청을 걷는다 (다음 요청은 진짜 간격 뒤) */
export function testClearCare(save: SaveData, nowMs: number = Date.now()): boolean {
  if (!save.nest.careRequest) return false;
  save.nest.careRequest = null;
  save.nest.nextCareAt = nowMs + BALANCE.provisional.nest.careRequest.intervalMinutes[0] * 60_000;
  return true;
}

/** 대기 보상 시간 고르기 (시간). 마지막 = 상한 */
export const TEST_IDLE_HOURS: readonly number[] = [1, 4, 8, BALANCE.provisional.idle.maxHours];

/** 대기 보상을 지금 쌓는다 (GDD 92장): 받을 보상(idlePending)을 그 시간만큼 — 시간은 흐르지 않는다(허기·컨디션 그대로). 자동 모험 시간 = 쌓은 시간 전부 */
/** 챕터 잠금 풀기 (C.720 — 검수 1208 #14): 1~n챕터 모든 스테이지를 일반 클리어로(어려움은 그 챕터부터 열림). 영옥 받은 기록은 그대로라 첫 클리어 영옥은 진짜 클리어 때 받는다.
 *  n = 0 이면 일반 모험 클리어 기록을 모두 지운다. 마지막 본 챕터 = n+1(없으면 n) */
export function testClearChapters(save: SaveData, n: number): void {
  const a = save.adventure;
  const upTo = Math.max(0, Math.min(CHAPTERS.length, Math.floor(n)));
  if (upTo === 0) a.cleared = {};
  for (const c of CHAPTERS) {
    for (const st of c.stages) {
      if (c.no <= upTo) a.cleared[st.id] = (a.cleared[st.id] ?? 0) | DIFF_BIT.normal;
      else if (a.cleared[st.id] !== undefined) a.cleared[st.id] = a.cleared[st.id]! & ~DIFF_BIT.normal;
    }
  }
  a.chapterView = Math.max(1, Math.min(CHAPTERS.length, upTo + 1));
  const first = CHAPTERS[a.chapterView - 1]?.stages[0];
  if (first) a.last = { stage: first.id, diff: 'normal' };
}

export function testCallIdle(save: SaveData, hours: number, nowMs: number = Date.now()): boolean {
  const h = Math.max(0, Math.min(BALANCE.provisional.idle.maxHours, hours));
  if (!(h > 0)) return false;
  save.idlePending = { from: nowMs - h * 3_600_000, hours: h, activeHours: h };
  return true;
}

export function testClearIdle(save: SaveData): boolean {
  if (!save.idlePending) return false;
  save.idlePending = null;
  return true;
}

/** 다음 자유 원정에 부를 것 (세이브 밖, 이 화면이 열린 동안만): 이벤트 타일(첫 빈 칸에 놓임)·1바퀴 변이 */
export interface TestExpeditionForce {
  eventTile: string | null;
  mutation: string | null;
}
let expForce: TestExpeditionForce = { eventTile: null, mutation: null };

/** 이 종족 원정에 나오는 이벤트 타일 id (드래프트로만 나오는 것) */
export function testEventTiles(factionId: string): string[] {
  return eventTilesFor(factionId).map((t) => t.id);
}
export function testMutations(): string[] {
  return MUTATIONS.map((m) => m.id);
}
export function getTestExpeditionForce(): TestExpeditionForce {
  return { ...expForce };
}
export function setTestExpeditionForce(f: Partial<TestExpeditionForce>): TestExpeditionForce {
  const next = { ...expForce, ...f };
  expForce = {
    eventTile: next.eventTile && TERRAIN_TILES.some((t) => t.id === next.eventTile && t.kind === 'event') ? next.eventTile : null,
    mutation: next.mutation && isMutationId(next.mutation) ? next.mutation : null,
  };
  return getTestExpeditionForce();
}

/** 원정을 만든 직후(배치 단계 전) 예약을 입힌다: 이벤트 타일은 1번 칸부터 첫 빈 칸(야생 전투 칸이면 그 칸은 야생에서 뺀다), 변이는 1바퀴 변이로.
 *  튜토리얼·타일 잠금 원정은 건드리지 않는다. 입힌 뒤 예약은 비운다. 입힌 것 목록을 돌려준다 */
export function applyTestExpeditionForce(exp: ExpeditionState): { eventTile: string | null; mutation: string | null } {
  const out = { eventTile: null as string | null, mutation: null as string | null };
  if (exp.tutorial || exp.tilesLocked || !exp.tileVariants) return out;
  const f = expForce;
  if (f.eventTile) {
    const cell = exp.slots.findIndex((s, c) => c >= 1 && s === null);
    if (cell >= 1) {
      exp.slots[cell] = f.eventTile;
      exp.wildCells = exp.wildCells.filter((c) => c !== cell);
      out.eventTile = f.eventTile;
    }
  }
  if (f.mutation) {
    exp.mutation = f.mutation;
    exp.variantLog.mutations.push({ id: f.mutation, lap: exp.lap });
    out.mutation = f.mutation;
  }
  expForce = { eventTile: null, mutation: null };
  return out;
}

// ── 스킨 끼워보기 (GDD 109장 7): 가진 것 상관없이 이 종족이 입을 수 있는 스킨·꾸밈 전부 ──

/** 이 종족이 입을 수 있는 모델·스킨 전부 (C.434, GDD 17절 v6.036): 단계 모델·초월자 외형 전부 + 스킨(단계 외형 포함 — 상점에 안 나오는 것도) + 그림 대기 */
export function testSkins(factionId: string): ModelLookOption[] {
  return modelLookOptions(factionId, { test: true, owned: [], dex: [], waiting: true });
}

/** 스킨을 입힌다 (null = 벗기). 이 종족이 못 입는 스킨이면 false */
export function testWearSkin(save: SaveData, skinId: string | null): boolean {
  if (skinId === null) {
    save.skin = null;
    return true;
  }
  if (!canWear(save.factionId, skinId) && !validModelLook(save.factionId, skinId)) return false;
  save.skin = skinId;
  return true;
}

/** 꾸밈을 입힌다: 안 가졌으면 갖게 하고 입는다 (스킨은 testWearSkin) */
export function testWearCosmetic(save: SaveData, id: string): boolean {
  const c = getCosmetic(id);
  if (!c || c.category === 'skin') return false;
  if (!save.shared.cosmetics.includes(id)) save.shared.cosmetics.push(id);
  return wearCosmetic(save, id);
}

/** 스킨·꾸밈 전부 벗기 */
export function testUnwearAll(save: SaveData): void {
  save.skin = null;
  save.wear = {};
}

// ── 시간 앞당기기 (GDD 109장 7): +10분·+1시간·+1일 ──

/** 앞당기기 단추 (분) */
export const TEST_TIME_STEPS: readonly { minutes: number; label: string }[] = [
  { minutes: 10, label: '+10분' },
  { minutes: 60, label: '+1시간' },
  { minutes: 24 * 60, label: '+1일' },
];

/** 그만큼 시간이 지난 것처럼: 둥지의 시각 기록(먹이 한도·돌봄 요청·빈사 시각)을 그만큼 앞으로 당기고, 꺼 두었다 다시 연 것처럼 셈한다(fastForward — 시간 흐름·대기 보상·교감·빈사·사망) */
export function advanceTestTime(save: SaveData, minutes: number, nowMs: number = Date.now()): AbsenceReport {
  const back = Math.max(0, minutes) * 60_000;
  const n = save.nest;
  if (n.lastFedAt) n.lastFedAt -= back;
  for (const st of Object.values(n.foodStreak ?? {})) if (st?.at) st.at -= back; // 같은 먹이 한도 (GDD 234장 3)
  if (n.careRequest) n.careRequest = { ...n.careRequest, until: n.careRequest.until - back };
  n.nextCareAt -= back;
  if (n.collapsed && n.collapsedAt) n.collapsedAt -= back;
  return fastForward(save, minutes / 60, nowMs);
}
