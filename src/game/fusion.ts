// 합체(초월) — 조건·미리보기·실행·초월자 트랙 이어받기

import { BALANCE } from '../config/balance';
import { newNest } from '../engine/nest';
import { cloneEvolution, evTotal, playerElementsOf, zeroStats, type EvolutionState } from '../engine/evolution';
import { tryGetForm } from '../data/evolution';
import { kitModesOf } from '../engine/transcendKit';
import { skinAllowedNow, skinLockOf } from '../engine/skinLock';
import { cloneLoadout, newAbilityLoadout } from '../engine/evolution';
import { emptyRunLog, type FusionCharacterSummary, type FusionRecord } from '../engine/runLog';
import { newRankState, rankOf } from '../engine/rank';
import { RANK_HOLDERS } from '../data/ranks';
import { isFormOnlyTrait } from '../data/traits';
import type { TranscendentDef } from '../data/transcendents';
import { getTrackKind } from '../data/trackKinds';
import { allTranscendentsOwned, decideTranscendent, transcendentForPair, HOGYOKU_TRACK_IDS, trackCostSum, type FusionInput } from '../engine/transcend';
import { STAT_IDS, formCategoryOf, type Stats } from '../data/schema';
import { mergeEndless } from '../engine/endless';
import { mergeAdventure } from '../engine/adventure';
import { MAX_EXPEDITION_DIFFICULTY, recommendedDifficulty } from '../engine/difficulty';
import { statSum } from '../engine/rebirth';
import { newTickets } from '../engine/specialDungeon';
import { sanitizeAutoAbsorbOptions } from '../engine/absorb/auto';
import { autoPlace } from '../engine/absorb/build';
import { newWeaponState } from '../engine/weapon';
import type { SaveData, TrackData, TrackKey } from './types';
import { cloneBuildOf, jsonClone } from './util';
import { activeTrackOf, characterTracks, putActiveTrack, trackIdOf, trackRulesOf } from './tracks';
import { newTrack } from './create';
import { combatBasisFor } from './kit';
import { checkTitles } from './records';
import { TITLES } from '../data/titles';
import { addTitleCounts } from '../engine/titles';

/** 이 트랙이 지금 등급 1위인가 (1위 번호는 등급 데이터의 맨 위 번호) */
export function trackIsTopRank(t: Pick<SaveData, 'rank'>): boolean {
  return rankOf(t.rank) === RANK_HOLDERS[0]!.rank;
}

/** 합체 판정에 쓰는 한 캐릭터의 상태 */
export function fusionInputOf(t: Pick<SaveData, 'evolution' | 'rebirth' | 'factionId'>): FusionInput {
  const form = t.evolution.formId ? tryGetForm(t.evolution.formId) : undefined;
  return { rebirths: t.rebirth.count, hidden: form?.hidden === true, elements: playerElementsOf(t.evolution), category: (form ? formCategoryOf(form, t.factionId) : undefined) ?? 'mixed' };
}

export type FusionBlock = 'tab' | 'resonance' | 'tracks' | 'develop' | 'rank' | 'expedition' | 'training' | 'dead' | 'owned';

/** 합체할 수 있나 (GDD 12-4): 공명 + 붕옥 개발 100% + 모든 트랙 등급 1위 + 원정 중간 저장 없음 + 두 캐릭터 분류 조합의 초월자 미보유. 막힌 이유를 모두 돌려준다 */
export function fusionGate(save: SaveData): { ok: boolean; missing: FusionBlock[] } {
  const h = save.hogyoku;
  const tracks = characterTracks(save); // 초월자 트랙은 합체 재료가 아니다 (GDD 12-4 v6.028)
  const missing: FusionBlock[] = [];
  if (!h.tabOpen) missing.push('tab');
  if (!h.resonance) missing.push('resonance');
  if (tracks.length < BALANCE.provisional.twoTrack.maxTracks) missing.push('tracks');
  if (HOGYOKU_TRACK_IDS.some((id) => (h.tracks[id] ?? 0) < BALANCE.provisional.hogyoku.trackMax)) missing.push('develop');
  if (!tracks.every(trackIsTopRank)) missing.push('rank');
  if (tracks.some((t) => t.activeExpedition != null || t.evolution.trial)) missing.push('expedition');
  if (tracks.some((t) => t.training.active)) missing.push('training'); // 수련 중인 캐릭터는 합체할 수 없다 (GDD 8-9)
  if (tracks.some((t) => t.nest.dead)) missing.push('dead'); // 사망하면 [부활]만 할 수 있다 (GDD 3-6)
  // 두 캐릭터 분류 조합의 초월자를 이미 가졌으면 막힘 (GDD 12-4 v6.037 — 다른 분류로 키워야 한다)
  const def = transcendentForPair(tracks.map(fusionInputOf));
  if (def && save.transcendentDex.some((x) => x.id === def.id)) missing.push('owned');
  return { ok: missing.length === 0, missing };
}

/** 합체 미리보기 (GDD 12-4 v6.037 "지금 두 캐릭터라면 → 「○○」"): 두 캐릭터 진화체 분류 조합의 초월자와 이미 가졌는지. 두 캐릭터가 없으면 def null */
export function fusionPreview(save: SaveData): { def: TranscendentDef | null; owned: boolean; inputs: FusionInput[] } {
  const inputs = characterTracks(save).map(fusionInputOf);
  const def = transcendentForPair(inputs);
  return { def, owned: def !== null && save.transcendentDex.some((x) => x.id === def.id), inputs };
}

export type FusionResult =
  | { ok: true; def: TranscendentDef; record: FusionRecord; jade: number; completed: boolean }
  | { ok: false; missing: FusionBlock[] };

export function summaryOf(t: Pick<SaveData, TrackKey>): FusionCharacterSummary {
  const inp = fusionInputOf(t);
  const ev = t.evolution.ev;
  return {
    factionId: t.factionId, tierIndex: t.evolution.tierIndex, formId: t.evolution.formId, elements: [...inp.elements], category: inp.category, hidden: inp.hidden, rebirths: t.rebirth.count,
    rank: rankOf(t.rank), runs: t.runLog.runs.length, elitesDefeated: t.runLog.battles.filter((b) => b.won && b.enemyClass === 'elite').length,
    evTotal: Object.values(ev).reduce((a, b) => a + b, 0),
  };
}

/** 합체 (GDD 22-3): 되돌릴 수 없다 — 자동 백업(24-5 stashSlot 'fusion')은 부르는 쪽(화면)이 먼저 한다.
 *  두 캐릭터는 초월자가 되어 사라지고(초월자 도감에 보관), 같은 종족들의 새 트랙이 1단계 완전 초기 상태로 열린다(환생 계승 없음).
 *  남김(슬롯): 도감·칭호, 초월자 도감, 붕옥 1~5단계·공명·개발로 오른 능력치, 먹이·타일·골드·영옥·남은 붕옥 재료, 스토리·보스 도감, 스킨·꾸밈 착용과 보유. 붕옥 6~10단계 진행은 0 (GDD 244장 5).
 *  첫 초월자는 영옥 10. 6종을 다 모으면 칭호 "붕옥 완성"(칭호 평가) */
export function performFusion(save: SaveData, nowMs: number = Date.now()): FusionResult {
  const gate = fusionGate(save);
  if (!gate.ok) return { ok: false, missing: gate.missing };
  const inputs = characterTracks(save).map(fusionInputOf);
  const def = decideTranscendent(inputs, save.transcendentDex.map((x) => x.id));
  if (!def) return { ok: false, missing: ['owned'] };
  const matched = true; // 조합 = 결정 (GDD 12-4 v6.037) — 옛 '조건 안 맞아 아래쪽부터 채움'은 없다
  const HX = BALANCE.provisional.hogyoku;
  const tracks = characterTracks(save);
  const characters = tracks.map(summaryOf);
  const jade = save.transcendentDex.length === 0 ? HX.firstTranscendentJade : 0;
  const index = save.slotLog.fusions.length + 1;
  const soulSpent = trackCostSum(HOGYOKU_TRACK_IDS[0]!, HX.afterFusionLevel, HX.trackMax);
  // 초월자 트랙 (GDD 12-4 v6.028): 두 캐릭터가 해금·진행한 것을 그대로 이어받아 새 트랙으로 — 두 캐릭터를 새로 시작하기 전에 만든다
  const transcendent = inheritTranscendentTrack(tracks, def, index, nowMs);
  carryWeapons(transcendent, tracks);
  const record: FusionRecord = { at: nowMs, index, transcendentId: def.id, matched, characters, soulSpent, jade, baseFactionId: transcendent.factionId };
  save.slotLog.fusions.push(record);
  save.transcendentDex.push({ id: def.id, at: nowMs, fusionIndex: index });
  // 세 트랙 31~50강 진행만 0 으로 (GDD 12-4 v6.017, 돌아갈 강 = afterFusionLevel 30 = 개발 60%): 강화로 오른 능력치(developed)는 그대로
  for (const id of HOGYOKU_TRACK_IDS) save.hogyoku.tracks[id] = Math.min(save.hogyoku.tracks[id] ?? 0, HX.afterFusionLevel);
  save.shared.jade += jade;
  // 비워질 캐릭터 기록의 칭호 누계를 슬롯에 옮긴다 (GDD 11-3 — 합체해도 이어짐)
  const smith = tracks.flatMap((t) => t.runLog.smith ?? []); // 장비·칭호는 슬롯 공유 — 제작 기록은 두 캐릭터 것을 양쪽에 모두 센다
  for (const t of tracks) addTitleCounts(save.titleCounts[t.factionId] ??= {}, { ...t.runLog, smith }, TITLES);
  // 새 두 캐릭터: 같은 종족들, 1단계 완전 초기. 스킨(꾸밈)만 그대로 입는다. 이미 있던 초월자 트랙은 그대로
  const fresh = (t: Pick<SaveData, TrackKey>, salt: number) => ({ ...newTrack(t.factionId, nowMs, salt), skin: t.skin, weaponSkin: t.weaponSkin, wear: { ...t.wear } });
  const parked: TrackData[] = [activeTrackOf(save, nowMs), ...save.otherTracks].map((t, i) => (trackRulesOf(t).fusion ? { ...fresh(t, i), parkedAt: nowMs } : t));
  // 합체 직후 = 새 초월자의 방 (지금 트랙 = 초월자, 두 캐릭터는 쉬는 트랙으로)
  putActiveTrack(save, transcendent);
  save.otherTracks = parked;
  save.trackNotice = trackIdOf(transcendent);
  checkTitles(save, 'fusion', nowMs);
  return { ok: true, def, record, jade, completed: allTranscendentsOwned(save.transcendentDex.map((x) => x.id)) };
}

/** 합체 = 키웠던 캐릭터의 무기(강화·장착 각인석)를 종족마다 하나씩 그대로 옮긴다 (GDD 12-4 v6.668). 새로 시작하는 두 캐릭터는 새 무기라 각인석은 하나씩만 있다 */
export function carryWeapons(track: Pick<TrackData, 'factionId' | 'weapon' | 'otherWeapons'>, chars: readonly Pick<SaveData, 'factionId' | 'weapon'>[]): void {
  const others: Record<string, SaveData['weapon']> = {};
  for (const t of chars) {
    if (t.factionId === track.factionId) track.weapon = jsonClone(t.weapon);
    else others[t.factionId] = jsonClone(t.weapon);
  }
  if (Object.keys(others).length > 0) track.otherWeapons = others;
}

/** 초월자 트랙 만들기 (GDD 12-4 v6.028 — 세부는 마스터 추천안·provisional): 합체 순간 캐릭터들이 해금·진행한 것을 그대로 잇는다.
 *  바탕 = 단계가 가장 높은 캐릭터(같으면 앞 = 지금 캐릭터): 종족 설정·진화체·외형·꾸밈·수련.
 *  노력치(상한 밖 몫·환생 계승 포함) = 능력치마다 높은 쪽 · 특성 블록 보유 = 합침(칸 수는 바탕 칸, 빈 칸은 다른 캐릭터 장착 블록으로) · 속성 강화 = 속성마다 높은 쪽 ·
 *  진화 특성 = 합침(세기는 높은 쪽) · 환생 횟수 = 높은 쪽(특성 칸 수) · 탑 = 높은 쪽 · 교감 = 높은 쪽. 등급은 없음(새 상태), 원정 난이도는 트랙 종류 allDifficulties 면 ★ 전부.
 *  진화 판정 끔(evolution.final)은 트랙 종류 evolution 에서. 장비·펫·가방은 슬롯 공유라 그대로 같이 쓴다. 초월자 보너스 = 슬롯 보유 보너스(초월자 1종마다 전 능력치 +2%) */
export function inheritTranscendentTrack(chars: readonly Pick<SaveData, TrackKey>[], def: TranscendentDef, fusionIndex: number, nowMs: number, migrated = false): Omit<TrackData, 'parkedAt'> {
  if (chars.length === 0) throw new Error('이어받을 캐릭터가 없다');
  const rules = getTrackKind(def.trackKind);
  const base = chars.reduce((best, t) => (t.evolution.tierIndex > best.evolution.tierIndex ? t : best), chars[0]!);
  const others = chars.filter((t) => t !== base);
  const maxStats = (pick: (e: EvolutionState) => Stats | undefined): Stats | undefined => {
    if (!chars.some((t) => pick(t.evolution))) return undefined;
    const out = zeroStats();
    for (const k of STAT_IDS) out[k] = Math.max(0, ...chars.map((t) => pick(t.evolution)?.[k] ?? 0));
    return out;
  };
  const evolution = cloneEvolution(base.evolution);
  evolution.ev = maxStats((e) => e.ev)!;
  const free = maxStats((e) => e.evFree);
  if (free) evolution.evFree = free; else delete evolution.evFree;
  const carry = maxStats((e) => e.carry);
  if (carry) evolution.carry = carry; else delete evolution.carry;
  evolution.steps = 0;
  evolution.alerts = 0;
  if (!rules.evolution) evolution.final = true;
  evolution.ascended = chars.some((t) => t.evolution.ascended === true) || undefined;
  if (!evolution.ascended) delete evolution.ascended;
  // 진화 특성: 보유 합침(세기 높은 쪽), 4단계 칸은 누가 한 번이라도 했으면
  const loadout = evolution.abilities ? cloneLoadout(evolution.abilities) : newAbilityLoadout();
  for (const t of others) {
    const ab = t.evolution.abilities;
    if (!ab) continue;
    for (const [id, v] of Object.entries(ab.owned)) loadout.owned[id] = Math.max(loadout.owned[id] ?? 0, v);
    loadout.tier4Ever = loadout.tier4Ever || ab.tier4Ever;
  }
  loadout.equipped = Object.keys(loadout.owned);
  delete loadout.pending;
  evolution.abilities = loadout;
  // 특성 블록: 바탕 장착 그대로, 빈 칸은 다른 캐릭터의 장착 블록(앞 칸부터)으로, 나머지는 보유로
  const build = cloneBuildOf(base.build);
  for (const t of others) {
    // 다른 캐릭터의 노멀 메인 블록·진화체 전용 블록은 그 진화체에 묶인 것이라 옮겨 담지 않는다 (C.798·C.808 — 보유 목록에 없는 블록이 칸에 들어가 트랙을 못 읽게 됐다)
    for (const id of t.build.owned) if (!build.owned.includes(id) && !isFormOnlyTrait(id)) build.owned.push(id);
    for (const id of t.build.slots) {
      if (id === null || build.slots.includes(id) || !build.owned.includes(id)) continue;
      if (autoPlace(build, id) < 0) break;
      (build.equipOrder ??= []).push(id);
    }
    for (const [el, n] of Object.entries(t.build.enhance ?? {})) (build.enhance ??= {})[el] = Math.max(build.enhance[el] ?? 0, n);
  }
  // 전투 기반 (GDD 12-4 v6.037): 합체 순간 두 캐릭터의 빌드를 따로 저장 + 합친 빌드 = '초월자' 기반(초월자 전용 스킬 [미정] 동안 임시 — provisional). 처음 기반 = 초월자
  // 초월 특성 (GDD 12-4 v6.039, C.436): 이 초월자의 초월 특성 1개 — 전투 기반과 상관없이 영구
  evolution.transcendentTraits = [def.id];
  // 초월자 전용 블록 (GDD 12-4 v6.048, C.441): 강화 0 — 데이터에 블록이 없는 초월자도 자리는 둔다(블록이 정해지면 그대로 쓰임)
  const firstMode = kitModesOf(def.id)[0];
  evolution.kit = { id: def.id, levels: {}, ...(firstMode ? { mode: firstMode.id } : {}) };
  evolution.basis = combatBasisFor(chars, { factionId: base.factionId, formId: evolution.formId, formHistory: evolution.formHistory, ascended: evolution.ascended, build, abilities: loadout });
  const rebirth = { ...jsonClone(base.rebirth), count: Math.max(...chars.map((t) => t.rebirth.count)) };
  evolution.evCapBonus = statSum(rebirth.evCapBonus); // 환생 노력치 상한 몫 거울 (C.870)
  const nest = { ...newNest(nowMs), bond: Math.max(...chars.map((t) => t.nest.bond)) };
  const runLog = emptyRunLog();
  runLog.transcendence = {
    at: nowMs, transcendentId: def.id, fusionIndex, baseFactionId: base.factionId, from: chars.map((t) => t.factionId), tierIndex: evolution.tierIndex, formId: evolution.formId,
    evTotal: evTotal(evolution.ev), traits: build.owned.length, abilities: Object.keys(loadout.owned).length, ...(migrated ? { migrated: true } : {}),
  };
  const tierStar = recommendedDifficulty(evolution.tierIndex);
  const unlocked = rules.allDifficulties ? MAX_EXPEDITION_DIFFICULTY : Math.max(...chars.map((t) => t.difficulty.unlocked));
  // 스킨 잠금 (GDD 12-4 v6.093, C.465): 처음 기반 = 초월자라 키웠던 캐릭터 스킨이 이 초월자 모델 묶음 밖이면 묶음 첫 모델로
  const skin = skinAllowedNow({ transcendentId: def.id, evolution }, base.skin) ? base.skin : (skinLockOf({ transcendentId: def.id, evolution })?.looks[0] ?? null);
  return {
    factionId: base.factionId, transcendentId: def.id, nest, build, evolution, runLog, activeExpedition: null, lastScreen: 'room',
    rank: newRankState(), training: { ...jsonClone(base.training), active: null, result: null }, skin, weaponSkin: base.weaponSkin ?? null, rebirth, wear: { ...base.wear },
    difficulty: { unlocked, last: Math.min(unlocked, tierStar), streak: { star: Math.min(unlocked, tierStar), count: 0 } },
    endless: mergeEndless(chars.map((t) => t.endless)), // 무한 모험 기록 (C.738): 높은 쪽
    adventure: mergeAdventure(chars.map((t) => t.adventure)), // 일반 모험 진행 (C.678): 탑처럼 높은 쪽 — 키웠던 캐릭터들의 클리어·영옥 기록 합침(영옥 다시 안 줌)
    tower: { best: Math.max(...chars.map((t) => t.tower.best)), tickets: newTickets() },
    autoAbsorb: sanitizeAutoAbsorbOptions(base.autoAbsorb), // 자동 흡수 옵션 (C.600): 키웠던 캐릭터 것을 그대로
    autoBlocks: base.autoBlocks !== false, // 자동 블록 (C.731): 키웠던 캐릭터 것을 그대로
    mazeMemory: {}, // 고정 던전 기억 (C.609): 초월자 트랙은 새로
    weapon: newWeaponState(), // 새 무기 — 두 캐릭터가 사라지는 합체에서만 carryWeapons 가 그 무기들을 옮긴다(캐릭터가 남는 변환·테스트에서 각인석이 복제되지 않게)
  };
}
