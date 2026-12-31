// 형식 변환 표 SAVE_MIGRATIONS — N → N+1 한 단계씩 (새 형식은 맨 끝에 추가)

import { migrateSaveTrait4 } from '../saveTrait4';
import { BALANCE } from '../config/balance';
import { convertRetiredRareTraits, fitSlots, tidySlots, type BuildState } from '../engine/absorb';
import type { EvolutionState } from '../engine/evolution';
import { kitModesOf } from '../engine/transcendKit';
import { fitSkinToLock, type SkinLockSave } from '../engine/skinLock';
import { migrateAbilities148, migrateAbilities149, migrateEvolutionTo4, remapOldFormId } from '../saveTier4';
import type { RunLog } from '../engine/runLog';
import { HOGYOKU_TRACK_IDS } from '../engine/transcend';
import { retiredRareElement } from '../data/traits';
import { newEndlessState } from '../engine/endless';
import { migrateStarsToAdventure, nearestOpenStage, newAdventureMemory, newAdventureState } from '../engine/adventure';
import { difficultyRefStat } from '../engine/difficulty';
import { legacyEvCapBonus } from '../engine/rebirth';
import { newDexSortState } from '../engine/dexSort';
import { enemyDexFromLogs } from '../engine/enemyDex';
import { migrateSpecialBest, newSpecialState } from '../engine/specialDungeon';
import type { WandererState } from '../engine/wanderer';
import { createRng, nextFloat } from '../engine/rng';
import { newSortieSlots } from '../engine/sortie';
import { AUTO_ABSORB_FAMILIES, defaultAutoAbsorbOptions } from '../engine/absorb/auto';
import { WEAPON_LEVEL_SCALE_126, WEAPON_SPOTS } from '../engine/weapon';
import { sanitizeUnlocks } from '../engine/unlocks';
import { sanitizePets } from '../engine/pet';
import { SAVE_FORMAT_VERSION } from './version';
import type { DifficultyState, SaveData } from './types';
import { isRec, nonNegInt } from './util';
import { splitTitleId } from '../data/titles';
import { allTracks, forEachTrack, maxTierReached } from './tracks';
import { syncTrackFormMain } from './kit';
import { stripStability } from './sanitize';
import { migrateLookDex } from './migrateLooks';
import { migrateEngraveEffects, migrateEngraveTrack, migrateGearRework, migrateLegendGear, migrateLegendKinds, migratePercentGear, migratePetUps, migrateRemovedPets, migrateRemovedReroll, migrateSkinUnlocks, migrateSplitCrowButterfly, migrateUniqueWeapon, migrateWeaponDrops, migrateWeaponParts, replaceRemovedFood } from './migrateItems';
import { migrateCombatBasis, migrateDailyDungeon, migrateEnemyOnlyBlocks, migrateEvFree, migrateEvolutionCancel, migrateMergedBlocks, migrateRetiredKindBlocks, migrateSpecialPathCounters, migrateTranscendentTracks, migrateWandererStay, renameSpeedStat, settleOldBranchExpedition } from './migrateTracks';

/** 트랙마다 블록 칸을 지금 규칙에 맞춘다: 지금 빌드 · 전투 기반별 빌드 · 모험 중간 저장(바퀴 시작 칸 포함) */
function refitSlots(save: SaveData): void {
  forEachTrack(save, (t) => {
    const ok = (b: unknown): b is BuildState => isRec(b) && Array.isArray(b.slots) && Array.isArray(b.owned);
    if (ok(t.build) && isRec(t.evolution)) syncTrackFormMain(t);
    const basis = isRec(t.evolution) ? (t.evolution.basis as unknown) : null;
    if (isRec(basis) && isRec(basis.builds)) for (const v of Object.values(basis.builds)) if (isRec(v) && ok(v.build)) fitSlots(v.build);
    const snap = t.activeExpedition as unknown;
    const exp = isRec(snap) && isRec(snap.exp) ? snap.exp : null;
    if (!exp || !ok(exp.build)) return;
    if (Array.isArray(exp.lapStartSlots)) { // 지면 돌아갈 칸 — 보유 목록은 건드리지 않는다
      const start = { ...exp.build, owned: [...exp.build.owned], slots: exp.lapStartSlots as (string | null)[], blank: exp.lapStartBlank as number | undefined };
      fitSlots(start);
      exp.lapStartSlots = start.slots;
      if (start.blank === undefined) delete exp.lapStartBlank;
      else exp.lapStartBlank = start.blank;
    }
    fitSlots(exp.build);
  });
}

/** 형식 n → n+1 변환 (GDD 123장 6, C.198~). 키 = 옛 형식. 쉬는 트랙(otherTracks)도 같이 올린다. 빠진 칸은 뒤의 보정(repairCore·sanitize)이 다시 한 번 채운다.
 *  **SAVE_FORMAT_VERSION 을 올리면 여기에 [옛 형식] 한 칸을 더하고 tests/saveMigration.test.ts 에 그 단계 테스트를 더한다** */
export const SAVE_MIGRATIONS: Readonly<Record<number, (save: SaveData) => void>> = {
  // 54 → 55 (C.198, GDD 123장 2·4): 홈 체력 = 가득, 온천 밖, 홈 회복 기록 빈 목록
  54: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (isRec(t.nest)) {
        t.nest.hpFraction = 1;
        t.nest.spa = null;
      }
      if (isRec(t.runLog)) t.runLog.homeHeals = [];
    }
  },
  // 55 → 56 (C.213, GDD 136장 1): 희귀 특성 삭제 — 빌드·진행 중 원정에서 가진 희귀 특성은 같은 속성 강화 1단계로, 원정의 흡수 후보·제단 강화·얻은 특성 기록에서는 뺀다.
  // 런 로그 옛 기록(absorbs.traitId 등)은 그대로 둔다(traitName 이 '옛 기록'으로 읽는다)
  55: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (isRec(t.build) && Array.isArray(t.build.owned) && Array.isArray(t.build.slots)) convertRetiredRareTraits(t.build);
      const snap = t.activeExpedition as unknown;
      const e = isRec(snap) && isRec((snap as { exp?: unknown }).exp) ? (snap as { exp: Record<string, unknown> }).exp : null;
      if (!e) continue;
      const retired = (id: unknown) => typeof id === 'string' && retiredRareElement(id) !== null;
      const b = e.build as BuildState | undefined;
      if (isRec(b) && Array.isArray(b.owned) && Array.isArray(b.slots)) convertRetiredRareTraits(b);
      if (Array.isArray(e.lapStartSlots)) e.lapStartSlots = e.lapStartSlots.map((id: unknown) => (retired(id) ? null : id));
      if (Array.isArray(e.acquiredTraits)) e.acquiredTraits = e.acquiredTraits.filter((a: unknown) => !(isRec(a) && retired((a as { traitId?: unknown }).traitId)));
      if (isRec(e.traitBoosts)) for (const id of Object.keys(e.traitBoosts)) if (retired(id)) delete (e.traitBoosts as Record<string, unknown>)[id];
      const o = e.absorbOffer;
      if (isRec(o)) {
        delete (o as Record<string, unknown>).rare;
        if (Array.isArray(o.candidates)) o.candidates = o.candidates.filter((id: unknown) => !retired(id));
      }
    }
  },
  // 56 → 57 (C.223, GDD 145장 4): 상점 회복 물건 하루 판매 기록 — 빈 기록(오늘 아직 안 삼). 가방 개수는 그대로(옛 id battle-potion = 붕대, w-hp-potion = 치료제)
  56: (save) => {
    if (isRec(save.shared)) save.shared.shopDaily = { day: '', bought: {} };
  },
  // 57 → 58 (C.220, GDD 142장 9·126장 11): 진화 5단계 → 4단계. 트랙마다(쉬는 트랙·진행 중 원정 사본 포함) 진화 상태를 옮기고(src/saveTier4.ts),
  // 런 로그·도감·칭호 조건 기록의 옛 진화체 id 는 문맥 없이(remapOldFormId), 원정 난이도 ★5 → ★4
  57: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (!isRec(t.evolution) || !isRec(t.build) || typeof t.factionId !== 'string') continue;
      const rebirths = isRec(t.rebirth) && typeof t.rebirth.count === 'number' ? t.rebirth.count : 0;
      try {
        migrateEvolutionTo4(t.evolution, t.build, t.factionId, rebirths);
      } catch {
        continue; // 모르는 종족·깨진 값은 뒤의 보정(repairCore)이 판정한다
      }
      const snap = t.activeExpedition as unknown;
      const ex = isRec(snap) && isRec((snap as { exp?: unknown }).exp) ? (snap as { exp: Record<string, unknown> }).exp : null;
      if (ex && isRec(ex.evolution) && isRec(ex.build)) {
        migrateEvolutionTo4(ex.evolution as unknown as EvolutionState, ex.build as unknown as BuildState, t.factionId, rebirths);
        if (typeof ex.difficulty === 'number' && ex.difficulty > 4) ex.difficulty = 4;
      }
      const m = remapOldFormId;
      const log = t.runLog;
      if (isRec(log)) {
        for (const r of log.tiers?.evolutions ?? []) {
          r.formId = m(r.formId);
          r.toFormId = m(r.toFormId);
          r.fromFormId = m(r.fromFormId);
        }
        for (const r of log.rebirths ?? []) r.prevFormId = m(r.prevFormId);
        for (const r of log.rankBattles ?? []) r.formId = m(r.formId);
        for (const r of log.towerBattles ?? []) r.formId = m(r.formId);
      }
    }
    if (Array.isArray(save.formDex)) save.formDex = [...new Set([...save.formDex.filter((id) => id !== 't3:base').map(remapOldFormId), ...(Array.isArray(save.evolution?.formHistory) ? save.evolution.formHistory : [])])];
  },
  // 58 → 59 (C.225, GDD 148장 7): 특성 = 3·4단계 진화 때만 1개 — 성향·물공·2단계 몫을 빼고 지금 생의 3·4단계 몫을 다시 만든다(같은 루트 강화·중복 없음·칸 넘치면 먼저 얻은 것부터).
  // 트랙마다(쉬는 트랙·진행 중 원정 사본 포함)
  58: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (!isRec(t.evolution)) continue;
      const rebirths = isRec(t.rebirth) && typeof t.rebirth.count === 'number' ? t.rebirth.count : 0;
      migrateAbilities148(t.evolution, rebirths);
      const snap = t.activeExpedition as unknown;
      const ex = isRec(snap) && isRec((snap as { exp?: unknown }).exp) ? (snap as { exp: Record<string, unknown> }).exp : null;
      if (ex && isRec(ex.evolution)) migrateAbilities148(ex.evolution as unknown as EvolutionState, rebirths);
    }
  },
  // 59 → 60 (C.226, GDD 149장 7·151장 2): '+' 강화 특성 → 그 진화체의 4단계 특성(el4:), 특성 칸 아란칼화 +1 → 4단계 진화 +1(ascendedEver → tier4Ever), 지금 생의 3·4단계 몫을 149·151장 규칙으로 다시 밟는다. 트랙마다(쉬는 트랙·원정 사본 포함)
  59: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (!isRec(t.evolution)) continue;
      const rebirths = isRec(t.rebirth) && typeof t.rebirth.count === 'number' ? t.rebirth.count : 0;
      migrateAbilities149(t.evolution, rebirths);
      const snap = t.activeExpedition as unknown;
      const ex = isRec(snap) && isRec((snap as { exp?: unknown }).exp) ? (snap as { exp: Record<string, unknown> }).exp : null;
      if (ex && isRec(ex.evolution)) migrateAbilities149(ex.evolution as unknown as EvolutionState, rebirths);
    }
  },
  // 60 → 61 (C.227, GDD 150장 6): 특성 상점 탈착 특성 — 보유 목록은 빈 채로, 끼운 칸(abilities.detached)은 없음(옛 세이브엔 탈착 특성이 없다)
  60: (save) => {
    if (isRec(save.shared)) (save.shared as unknown as Record<string, unknown>).traits = []; // 그때 꼴(id 목록) — 아래 [147] 이 개수로 바꾼다
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (isRec(t.evolution) && isRec(t.evolution.abilities)) delete t.evolution.abilities.detached;
    }
  },
  // 형식 61 → 62 (C.311, GDD 192장 1): 런 로그 runs 에 endReason 'abandoned'·abandoned 이유, 원정 중간 저장에 leftAtMs 가 더해졌을 뿐(없어도 되는 칸) — 옛 세이브는 그대로.
  // 옛 원정 중간 저장은 readActiveExpedition 이 나간 시각(savedAtMs)·밸런스 버전으로 이어 할지 실패로 정산할지 정한다
  61: () => undefined,
  // 형식 62 → 63 (C.326, GDD 199장 8): 캐릭터 이름 칸 — 옛 세이브는 이름이 없다(null → 다음에 이어할 때 한 번 이름·성별 창). 슬롯 기록에 이름·성별 기록 빈 목록
  62: (save) => {
    save.name = null;
    if (isRec(save.slotLog)) (save.slotLog as unknown as Record<string, unknown>).identities = [];
  },
  // 형식 63 → 64 (C.330, GDD 200장 5): 적 도감 — 두 트랙 런 로그(원정 전투·탑 전투)에서 알 수 있는 만큼 채운다(처음 만난 곳 = 그 원정 기록의 사냥터·탑, 시각은 모름). 없으면 빈 도감
  63: (save) => {
    const logs = [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])].map((t) => t.runLog).filter((l): l is RunLog => isRec(l));
    save.enemyDex = enemyDexFromLogs(logs);
  },
  // 형식 64 → 65 (C.354, GDD 216장 3): 런 로그 수련권 획득 기록 trainingTickets — 옛 세이브는 빈 목록(두 트랙 모두). 수련권 개수 제한이 없어져 가진 수련권은 그대로
  64: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (isRec(t.runLog)) (t.runLog as unknown as Record<string, unknown>).trainingTickets = [];
    }
  },
  // 형식 65 → 66 (C.356, GDD 212장 2·5): 원정 중간 저장 lapItems(바퀴별 쓴 소모품)·런 로그 원정 기록 lapItems 가 더해졌을 뿐(없어도 되는 칸) — 옛 세이브는 그대로.
  // 옛 중간 저장으로 이어 하는 바퀴는 '아직 안 씀'으로 시작한다
  65: () => undefined,
  // 형식 66 → 67 (C.361, GDD 217장 2): 튜토리얼 보상 노력치(+3 × 6)를 상한 밖 몫(evolution.evFree)으로 옮긴다 — 능력치 값은 그대로.
  // 이번 생에서 받은 트랙만(환생했으면 그 생의 노력치는 이미 0), 그 뒤 부활했으면 부활 손실 비율을 차례로 곱한다. 원정 중간 저장의 진화 상태도 같이
  66: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) migrateEvFree(t);
  },
  // 형식 67 → 68 (C.363, GDD 220장 2): 도감 정렬 기준 dexSort — 옛 세이브는 기본 정렬
  67: (save) => {
    save.dexSort = newDexSortState();
  },
  // 형식 68 → 69 (C.365, GDD 222장 6): 런 로그 전투 재시작 기록 battleRestarts — 옛 세이브는 빈 목록(두 트랙 모두). 옛 원정 중간 저장엔 battleEntry 가 없다(= 되돌릴 소모품 없음, 전투는 그대로 처음부터)
  68: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (isRec(t.runLog)) (t.runLog as unknown as Record<string, unknown>).battleRestarts = [];
    }
  },
  // 형식 69 → 70 (C.387, GDD 234장 3 · 235장): 같은 먹이 한도 nest.foodStreak·비선호 연속 nest.dislikeRun — 옛 세이브는 빈 기록(두 트랙 모두, 지금부터 셈).
  // 먹이 3유형 개편(235장 4): 옛 5종 id 는 그대로 새 유형으로 옮겨 간다(간식 → 싸구려, 고기·사냥감 → 일반, 보양·잔치 → 특식) — 보유 개수 그대로, 새 7종은 0(sanitizeFoodStock)
  69: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (isRec(t.nest)) Object.assign(t.nest as unknown as Record<string, unknown>, { foodStreak: {}, dislikeRun: 0 });
    }
  },
  // 형식 70 → 71 (C.388, GDD 236장 5): 런 로그 팔기 기록 sales — 옛 세이브는 빈 목록(두 트랙 모두)
  70: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (isRec(t.runLog)) (t.runLog as unknown as Record<string, unknown>).sales = [];
    }
  },
  // 형식 71 → 72 (C.391, GDD 239장 4): 영압 안정도 삭제 — 둥지·원정 중간 저장·런 로그 진화 기록의 stability 를 버린다(두 트랙 모두). 새 특식 2종은 sanitizeFoodStock 이 0 으로 채운다
  71: (save) => {
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) stripStability(t as unknown as Record<string, unknown>);
  },
  // 형식 73 (C.397, GDD 241-D 2): 장신구 칸 3개 — 옛 세이브는 3번째 칸을 비워 둔다(낀 장비·보관 장비 그대로, 장비 id 는 종류 id 라 이름 변경과 무관)
  72: (save) => {
    const eq = isRec(save.shared) && isRec(save.shared.gear) && isRec(save.shared.gear.equipped) ? save.shared.gear.equipped as Record<string, unknown> : null;
    if (eq && !('acc3' in eq)) eq.acc3 = null;
  },
  // 형식 74 (C.400, GDD 241-D 5): 출정품 칸 2개(빈 칸). 원정 중간 저장·런 로그의 sortie 는 없어도 되는 칸이라 옛 기록 그대로
  73: (save) => {
    if (isRec(save.shared) && !Array.isArray((save.shared as unknown as Record<string, unknown>).sortie)) save.shared.sortie = newSortieSlots();
  },
  // 형식 74 → 75 (C.403, GDD 241-0): 기능 해금 shared.unlocks. 옛 세이브는 이미 열려 있던 것을 닫지 않는다 — 장비·전투 소모품 칸·장신구 칸(처음부터 열려 있었다)·펫(가졌거나 선물을 받았으면)·타일(받았으면),
  // 그리고 이미 4단계에 닿아 본 슬롯의 본능 수련은 안내 없이 연 것으로(번호 쟁탈전은 C.1007 부터 해방 클리어 조건이라 checkUnlocks 가 연다). 출정품(새 기능)과 나머지는 불러온 뒤 checkUnlocks 가 조건대로 열고 안내를 건다
  74: (save) => {
    const sh = save.shared as unknown;
    if (!isRec(sh)) return;
    const u = sanitizeUnlocks(sh.unlocks);
    for (const id of ['gear', 'battleItem', 'accessory'] as const) u[id] ??= 0;
    const pets = isRec(sh.pets) ? sh.pets : {};
    if (pets.gifted === true || (isRec(pets.owned) && Object.keys(pets.owned).length > 0)) u.pet ??= 0;
    if (isRec(save.tiles) && save.tiles.unlocked === true) u.tiles ??= 0;
    if (Array.isArray(sh.sortie) && sh.sortie.some((x) => x !== null)) u.sortie ??= 0; // 이미 끼워 쓰던 출정품 칸 (C.400 임시 게이트로 열렸던 슬롯)
    const tracks = [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])].filter((t) => isRec(t) && isRec(t.evolution));
    const best = Math.max(0, ...tracks.map((t) => maxTierReached(t)));
    const U = BALANCE.provisional.unlocks;
    for (const id of ['instinct', 'rankBattle'] as const) {
      const rule = U[id];
      if ('tierIndex' in rule && best >= rule.tierIndex) u[id] ??= 0;
    }
    sh.unlocks = u;
  },
  // 형식 76 (C.404, GDD 241-B 5·4): 튜토리얼 전용 먹이 shared.food.tutorial = 0 · 온천 nest.spa.soakAt(선택 — 옛 온천은 없음 = 바로 참) 구조 보정 없음
  75: (save) => {
    const sh = (save as unknown as Record<string, unknown>).shared;
    if (isRec(sh) && isRec((sh as Record<string, unknown>).food)) {
      const food = (sh as Record<string, unknown>).food as Record<string, unknown>;
      if (typeof food.tutorial !== 'number') food.tutorial = 0;
    }
  },
  // 형식 76 → 77 (C.406, GDD 241-C 4·6·7): 쇠약 시계 nest.lastMealAt = 지금(옛 세이브가 불러오자마자 쇠약에 걸리지 않게 — 지금부터 24시간), 터치 기록 빈 것, 숨은 모습 보너스 기록 빈 목록.
  // 이미 걸려 있는 쇠약은 그대로(먹이고 모험 1번·링거로 푼다)
  76: (save) => {
    const now = Date.now();
    for (const t of [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])]) {
      if (isRec(t.nest)) Object.assign(t.nest as unknown as Record<string, unknown>, { lastMealAt: now, touch: { count: 0, at: 0 } });
    }
    if (isRec(save.shared) && !Array.isArray((save.shared as unknown as Record<string, unknown>).specialLooks)) save.shared.specialLooks = [];
  },
  // 형식 77 → 78 (C.412, GDD 243장 1·3): 붕옥 등장 시각 — 이미 열린 붕옥 탭은 0(언제인지 모름, 닫지 않는다), 아직이면 null. 장비 고정 이름(name)은 없음 그대로(노멀·레어… 이름)
  77: (save) => {
    const h = (save as unknown as Record<string, unknown>).hogyoku;
    if (isRec(h)) (h as Record<string, unknown>).appearedAt = (h as Record<string, unknown>).tabOpen === true ? 0 : null;
  },
  // 형식 78 → 79 (C.414, GDD 244장 6): 붕옥 게이지 → 붕옥 개발. 이미 해방했으면 5단계, 2단계 게이지(영혼 결정 fusionFed / 300)는 같은 비율로 6~10단계에 옮기고(내림),
  // 단계에 못 미친 나머지 결정은 돌려준다. 해방 전 1단계 게이지(fed)는 결정으로 돌려준다. 이미 합체한 적이 있으면 공명한 것으로(합체 조건을 이미 지났다).
  // 붕옥 파편·공명의 정수는 0 부터, 개발·재료 기록은 빈 목록
  78: (save) => {
    const h = (save as unknown as Record<string, unknown>).hogyoku;
    const sh = (save as unknown as Record<string, unknown>).shared;
    if (isRec(sh)) {
      const r = sh as Record<string, unknown>;
      if (typeof r.hogyokuShards !== 'number') r.hogyokuShards = 0;
      if (typeof r.resonanceEssence !== 'number') r.resonanceEssence = 0;
    }
    if (isRec(save.slotLog)) Object.assign(save.slotLog as unknown as Record<string, unknown>, { hogyokuDev: [], hogyokuMaterials: [] });
    if (!isRec(h)) return;
    const o = h as Record<string, unknown>;
    const HX = { halfLevel: 5, maxLevel: 10 }; // 형식 79 의 옛 10단계 (C.425 형식 80 에서 트랙으로 바뀜 — 이 단계는 옛 값 그대로)
    const oldLiberate = 100; // 옛 provisional liberateCost (C.414 에서 삭제)
    const oldFusion = 300; // 옛 provisional fusionCost
    const fed = Math.min(oldLiberate, nonNegInt(o.fed));
    const fusionFed = Math.min(oldFusion, nonNegInt(o.fusionFed));
    let refund = 0;
    let level = 0;
    if (o.liberated === true) {
      const extra = Math.floor((fusionFed / oldFusion) * (HX.maxLevel - HX.halfLevel));
      level = HX.halfLevel + extra;
      refund = Math.max(0, fusionFed - Math.round((extra * oldFusion) / (HX.maxLevel - HX.halfLevel)));
    } else refund = fed;
    if (isRec(sh)) (sh as Record<string, unknown>).soulCrystals = nonNegInt((sh as Record<string, unknown>).soulCrystals) + refund;
    const fused = isRec(save.slotLog) && Array.isArray((save.slotLog as unknown as Record<string, unknown>).fusions) && ((save.slotLog as unknown as Record<string, unknown>).fusions as unknown[]).length > 0;
    o.level = o.tabOpen === true ? level : 0;
    o.developed = o.level;
    o.resonance = o.tabOpen === true && fused;
    o.resonatedAt = o.resonance ? 0 : null;
    delete o.fed;
    delete o.liberated;
    delete o.liberatedAt;
    delete o.fusionFed;
  },
  // 형식 79 → 80 (C.425, GDD 12-3 v6.014): 붕옥 개발 10단계(level) → 재료별 강화 트랙 3개(tracks, 각 0~50강). 옛 n단계 → 세 트랙 각 n×5강(개발 % 그대로).
  // 이미 오른 보너스(옛 developed 단계 × 1%)는 줄지 않게: developed(강) = 지금 트랙 강 합 + 합체로 깎였던 옛 단계 × 10강(= 1%) — 옛 n단계 몫 n% ≤ 새 1.5n%.
  // 옛 개발 기록(slotLog.hogyokuDev)은 그대로(track 없음 = 옛 10단계 기록)
  79: (save) => {
    const h = (save as unknown as Record<string, unknown>).hogyoku;
    if (!isRec(h)) return;
    const o = h as Record<string, unknown>;
    const level = Math.min(10, nonNegInt(o.level));
    const oldDeveloped = Math.max(level, nonNegInt(o.developed));
    const per = BALANCE.provisional.hogyoku.trackMax / 10;
    o.tracks = Object.fromEntries(HOGYOKU_TRACK_IDS.map((id) => [id, level * per]));
    o.developed = level * per * HOGYOKU_TRACK_IDS.length + (oldDeveloped - level) * 10; // 옛 perStepBonus 0.001 기준(1% = 10강) — C.679 에 perStepBonus 삭제, 숫자 그대로
    delete o.level;
  },
  // 형식 80 → 81 (C.427, GDD 6-16 v6.017): 특수던전 주간던전·보스전 — shared.special(주 시작 0 → 처음 쓸 때 이번 주로, 쓴 횟수 0) · 트랙마다 런 로그 specialRuns 빈 목록
  80: (save) => {
    if (isRec(save.shared)) (save.shared as unknown as Record<string, unknown>).special = newSpecialState(); // 주 시작 0 = 처음 열 때 이번 주로
    forEachTrack(save, (t) => {
      if (isRec(t.runLog)) (t.runLog as unknown as Record<string, unknown>).specialRuns = [];
    });
  },
  81: (save) => migrateTranscendentTracks(save, Date.now()),
  82: (save) => migrateCombatBasis(save),
  // 형식 83 → 84 (C.436, GDD 12-4 v6.039): 이미 있는 초월자 트랙에 그 초월자의 초월 특성 칸
  83: (save) => {
    forEachTrack(save, (t) => {
      const tid: unknown = isRec(t) ? t.transcendentId : null;
      if (isRec(t) && isRec(t.evolution) && typeof tid === 'string' && tid) t.evolution.transcendentTraits = [tid];
    });
  },
  // 형식 84 → 85 (C.441, GDD 12-4 v6.048): 이미 있는 초월자 트랙에 전용 블록 상태(강화 0), 초월 조각 0
  84: (save) => {
    forEachTrack(save, (t) => {
      const tid: unknown = isRec(t) ? t.transcendentId : null;
      if (isRec(t) && isRec(t.evolution) && typeof tid === 'string' && tid) t.evolution.kit = { id: tid, levels: {} };
    });
    if (isRec(save.shared)) (save.shared as unknown as Record<string, unknown>).transcendShards = 0;
  },
  // 형식 85 → 86 (C.442, GDD 12-4 v6.050): 전투 기록 kit 의 모드 필드는 선택(없으면 0) — 구조 보정 없음
  85: () => {},
  // 86 → 87 (C.446, GDD v6.055 8절): 능력치 속도 spd → 공격속도 aspd, 블록속도 bspd 0. **게임은 형식 86 이하를 열지 않는다**(MIN_LOADABLE_SAVE_FORMAT 87, 사용자 '세이브 걍 날려') —
  //   이 칸은 옛 마이그레이션 시험(tests/helpers/legacyGate.ts)이 끝까지 올라가도록 키만 바꾼다
  86: (save) => renameSpeedStat(save),
  // 87 → 88 (C.454, GDD 12-4 v6.069 이치고): 전투 기록 kit 의 secondEnters·finals 와 원정 중간 저장 kitMastery 는 선택(없으면 0) — 구조 보정 없음
  87: () => {},
  // 88 → 89 (C.460, GDD 12-4 이치고 천년혈전): 모드가 있는 초월자 트랙의 kit.mode = 첫 모드(기본). 전투 기록 kit 의 자세 필드는 선택(없으면 0)
  88: (save) => {
    forEachTrack(save, (t) => {
      if (!isRec(t) || !isRec(t.evolution) || !isRec(t.evolution.kit) || typeof t.evolution.kit.id !== 'string') return;
      const first = kitModesOf(t.evolution.kit.id)[0];
      if (first && typeof t.evolution.kit.mode !== 'string') t.evolution.kit.mode = first.id;
    });
  },
  // 89 → 90 (C.465, GDD 12-4 v6.093 초월자 전투 방식 = 스킨 잠금): 전투 기반이 초월자인 초월자 트랙의 스킨이 그 모드 모델 묶음 밖이면 묶음 첫 모델로
  89: (save) => {
    forEachTrack(save, (t) => {
      if (!isRec(t) || !isRec(t.evolution) || typeof t.transcendentId !== 'string') return;
      const skin = typeof t.skin === 'string' ? t.skin : null;
      const view = { transcendentId: t.transcendentId, skin, evolution: { basis: isRec(t.evolution.basis) && typeof t.evolution.basis.current === 'string' ? t.evolution.basis : undefined, kit: isRec(t.evolution.kit) && typeof t.evolution.kit.mode === 'string' ? t.evolution.kit : undefined } };
      if (fitSkinToLock(view as SkinLockSave)) t.skin = view.skin;
    });
  },
  // 90 → 91 (C.470, GDD 8-5 v6.096 아쥬커스 진화체 = 능력치별 모델): 모델 단위 도감 발견 lookDex 를 만든다
  90: (save) => migrateLookDex(save),
  // 91 → 92 (C.497, GDD 8-5 진화 미루기): 모든 트랙의 진화 상태에 미루기 0회, 런 로그에 빈 미루기 기록
  91: (save) => {
    forEachTrack(save, (t) => {
      if (isRec(t.evolution)) (t.evolution as { deferrals?: number }).deferrals = 0;
      if (isRec(t.runLog) && isRec(t.runLog.tiers) && !Array.isArray(t.runLog.tiers.deferrals)) t.runLog.tiers.deferrals = [];
    });
  },
  // 92 → 93 (C.506, GDD 8-7 1차 추성 펫 칸 +1): 2번째 펫 칸 — 빈 칸
  92: (save) => {
    const sh = save.shared as unknown;
    if (isRec(sh) && isRec(sh.pets)) sh.pets.active2 = null;
  },
  // 93 → 94 (C.508, GDD 8-5): 진화 묻는 중 evolution.choice — 옛 세이브는 묻는 중 아님(필드 없음). 다음 귀환 때 묻는다
  93: (save) => {
    forEachTrack(save, (t) => {
      if (isRec(t.evolution)) delete (t.evolution as { choice?: unknown }).choice;
    });
  },
  // 94 → 95 (C.516, GDD 8-2 v6.154 허무 = 적 전용): 허무 블록(장착·보유)은 지우고 그 칸은 비운다, 허무 강화 n → 노멀 강화 +n (provisional).
  // 이미 바시오·허곡(t4:kyo:mixed)인 몸은 이번 생 동안 그대로(다음 진화·환생부터 안 나온다). 런 로그는 지우지 않는다
  94: (save) => migrateEnemyOnlyBlocks(save),
  // 95 → 96 (C.531, GDD 8-8 v6.160 허무 재설계 — C.516 되돌림): 허무 블록 = 계열 없는 1종. 옛 허무 조·탄·교(형식 94 이하 세이브에 남은 것 — 위 94 → 95 는 이제 허무를 지우지 않는다)를
  // 허무 블록 하나로 합치고(강화 횟수 그대로), 원정 중간 저장의 허무 적 흡수 화면은 허무 블록 후보를 돌려준다. 형식 95 세이브(이미 지워짐)는 허무 블록 없이 그대로 시작
  95: (save) => migrateMergedBlocks(save),
  // 96 → 97 (C.532, GDD 8-5 v6.164 혈·독 일반 진화 조건): 진화 상태에 그 단계 빈사 귀환 수·지속 피해 처치 수
  96: (save) => migrateSpecialPathCounters(save),
  // 97 → 98 (C.533, GDD 8-2 v6.161 혈·독 블록 = 계열 없는 1종): 옛 혈·독 조·탄·교를 혈 블록·독 블록 하나로 합친다(강화 횟수 그대로) — 95 → 96 허무와 같은 변환(속성 분기 없음, mergedTraitId 가 가리키는 것 전부)
  97: (save) => migrateMergedBlocks(save),
  // 98 → 99 (C.549, GDD 5-5 우라하라 = 모험 중 마주침): 바퀴 수 lapsSince 를 지우고, 와 있던 방문은 지금부터 15분 머문다(at = 변환 시각 — 옛 '다음 원정 귀환 때 떠남' 대신)
  98: (save) => migrateWandererStay(save, Date.now()),
  // 99 → 100 (C.564, GDD 6-16 v6.248 요일던전·입장권): 주 횟수 칸(weekStart·used)을 지우고 트랙마다 입장권 tower.tickets, 옛 주간던전 키(weekly:<트랙>)의 최고 ★·이긴 수는 요일던전 키(daily:<트랙>)로
  99: (save) => migrateDailyDungeon(save),
  // 100 → 101 (C.568, GDD 8-5 v6.254 진화 연출 3번 터치 취소): 옛 미루기 수 → 취소 수(허무형 '취소 3회'가 이어 읽는다), 묻는 중 표시 choice → 연출 차례 pending(방에 들어오면 연출), 런 로그 빈 취소 기록
  100: (save) => migrateEvolutionCancel(save),
  // 101 → 102 (C.569, GDD 9-4 v6.256 모델 없는 펫 삭제): 삭제 펫을 보유·데리고 가기·원정 중간 저장에서 뺀다(보상 없음)
  101: (save) => migrateRemovedPets(save),
  // 102 → 103 (C.578, GDD 9-1 v6.268 전설 = 이름 있는 장비만): 옛 '전설 + 종류' 장비(보관함·원정 중간 저장 드롭) → 같은 종류 이름 장비 무작위, 무기는 같은 종류 영웅(강화 유지, provisional)
  102: (save) => migrateLegendGear(save),
  // 103 → 104 (C.583, GDD 9-1 v6.269 무기 = 고유 무기): 옛 무기 아이템(보관함) = 판매가 골드, 무기 칸 비움 · 트랙마다 새 무기(단계 0) · 제련석 0·각인석 없음 · 런 로그 빈 무기 기록
  103: (save) => migrateUniqueWeapon(save),
  // 104 → 105 (C.595, GDD 9-1 v6.297 무기 부위 4개): 트랙마다 옛 무기 { level, engraves } → { parts, engraves } — 강화 단계 → 칼날, 각인석 → 각인 부위 칸(넘친 것 가방)
  104: (save) => migrateWeaponParts(save),
  // 105 → 106 (C.597, GDD 6-17 갈래 지도): 새 칸은 모두 없어도 되는 칸(원정 중간 저장 branch · 런 로그 원정 기록 map) — 값 변환 없음.
  // 옛 바퀴 원정 중간 저장은 그대로 바퀴 길로 이어 간다(엔진이 바퀴 길을 그대로 지원 — 끝내고 귀환시키는 것보다 잃는 게 없다, 다음 출발부터 지도)
  105: () => undefined,
  // 106 → 107 (C.600, GDD 6-17 v6.294 자동 흡수 옵션): 트랙마다 autoAbsorb = 기본값(속성·능력치 전부 — 지금처럼 늘 '둘 다')
  106: (save) => forEachTrack(save, (t) => { (t as unknown as Record<string, unknown>).autoAbsorb = defaultAutoAbsorbOptions(); }),
  // 107 → 108 (C.609, GDD 6-17 사각 미로): 트랙마다 mazeMemory = {} · 진행 중이던 옛 갈래 지도 원정(층·갈래 그래프, 지금 칸 null 또는 '층:줄')은 이어 갈 수 없어 귀환으로 정산
  107: (save) => {
    forEachTrack(save, (t) => {
      (t as unknown as Record<string, unknown>).mazeMemory = {};
    });
    settleOldBranchExpedition(save);
  },
  // 108 → 109 (C.618, GDD 5-5 v6.333): 이미 우라하라를 마주친 적이 있는 옛 세이브는 첫 방문 안내·고정·반값을 하지 않는다
  108: (save) => {
    const w = save.shared.wanderer as WandererState & { met?: boolean };
    w.met = w.visit !== null || save.runLog.wanderer.some((r) => r.kind === 'arrive');
  },
  // 109 → 110 (코딩381, GDD 8-6 4단계 특성 풀): 옛 4단계 특성 → 같은 칸 풀의 첫 일반 특성 (트랙마다 · 원정 중간 저장 사본 포함)
  109: (save) => migrateSaveTrait4(allTracks(save)),
  // 110 → 111 (C.648, GDD 5-3 v6.375 다시 뽑기권 삭제): 남은 다시 뽑기권 = 장수 × 옛 상점가(rerollRefundGold 120) 골드로 돌려주고 칸을 지운다
  110: (save) => migrateRemovedReroll(save),
  // 111 → 112 (C.650, GDD 9-4 v6.377 펫 개편): 가진 펫 친밀도·데리고 감·선물 그대로 + 강화 0 · 공통 특성 빈 칸 · 특성 없음 · 스킨 없음
  111: (save) => {
    const sh = save.shared as unknown as Record<string, unknown>;
    if (isRec(sh)) sh.pets = sanitizePets(sh.pets);
  },
  // 112 → 113 (C.657, GDD 9-1 v6.384 장비 개편 1차): 신발 삭제·노말~영웅 강화 삭제·줄 새 규칙
  112: (save) => migrateGearRework(save),
  // 113 → 114 (C.659, GDD 9-4 v6.386): 까마귀·지옥나비 나누기 · 숨긴 그림자 박쥐 데리고 감 풀기
  113: (save) => migrateSplitCrowButterfly(save),
  // 114 → 115 (C.661, GDD 9-1 v6.388 각인석 6종): 가진·박힌·원정 중 얻은 옛 각인석 → 같은 등급 새 각인석 무작위(효과만 다시 굴림)
  114: (save) => { const rng = createRng(0xe9a7e115); migrateEngraveEffects(save, () => nextFloat(rng)); }, // 고정 시드 — 같은 세이브는 같은 결과
  // 115 → 116 (C.663, GDD 9-2 v6.390 대장장이): 새 칸은 모두 선택 필드 — 구조 보정 없음
  115: () => {},
  // 116 → 117 (C.672, GDD 7-3 v6.399 추가 데미지): 테스트 입력 testExtraDamage 는 선택 필드 — 구조 보정 없음
  116: () => {},
  // 117 → 118 (C.680, GDD 6-1·6-9 v6.407 일반 모험 8챕터 — 레벨 디자인 v3 ⑨장): 트랙 칸 adventure 신설 — 옛 연 ★ → 노멀 클리어(★1 1-2 · ★2 2-1 · ★3 2-5 · ★4 3-1 · ★5 3-10 까지),
  //  옮긴 클리어 영옥 지급(한 번만, 슬롯 영옥에) · 옛 연속 클리어 버림 · 진행 중 옛 미로 원정 = 열린 스테이지 중 옛 ★ 기준 능력치에 가장 가까운 스테이지(노멀)로 보고 끝까지(정산만 새 방식)
  117: (save) => {
    forEachTrack(save, (t) => {
      if (isRec(t.adventure)) return; // 이미 있으면(새 구조로 만든 시험 세이브 등) 그대로
      const d = (isRec(t.difficulty) ? t.difficulty : {}) as Partial<DifficultyState>;
      const star = typeof d.unlocked === 'number' && Number.isFinite(d.unlocked) ? d.unlocked : 1;
      const adv = newAdventureState();
      const jade = migrateStarsToAdventure(adv, star);
      t.adventure = adv;
      if (isRec(save.shared) && typeof save.shared.jade === 'number') save.shared.jade += jade;
      if (isRec(t.difficulty) && isRec((t.difficulty as DifficultyState).streak)) (t.difficulty as DifficultyState).streak.count = 0;
      const snap = t.activeExpedition as unknown;
      const ex = isRec(snap) && isRec(snap.exp) ? snap.exp : null;
      if (ex && ex.branch && !ex.story && !ex.tutorial && !ex.raid && !ex.stage && typeof ex.difficulty === 'number') {
        const st = nearestOpenStage(adv, difficultyRefStat(ex.difficulty));
        ex.stage = { id: st.id, diff: 'normal' };
        ex.streak = 0;
      }
    });
  },
  // 118 → 119 (C.685 코딩393, GDD 8-6 v6.413 특성 초기화권): 런 로그 traitRerolls 는 선택 필드 — 구조 보정 없음
  118: () => {},
  // 119 → 120 (코딩393 보충, GDD 8-6): 다시 뽑기 기록 traitRerolls 삭제 — 특성 초기화권 = 칸 비우기(traitResets, 선택 필드)
  119: (save) => { forEachTrack(save, (t) => { if (isRec(t.runLog)) delete (t.runLog as Record<string, unknown>).traitRerolls; }); },
  // 120 → 121 (C.702, GDD 6-17 v6.430 끝방 보스 회차): 트랙 adventure.runs(선택)·원정 중간 저장 stage.run/boss·런 로그 stageRun/stageBoss(선택) — 구조 보정 없음(없으면 0회차)
  120: () => {},
  // 121 → 122 (코딩 F, GDD 6-16 v6.445): 특수던전 최고 ★ → 요일던전 단계·보스전/토벌전 난이도 (런 로그 새 칸은 선택 필드)
  121: (save) => {
    if (isRec(save.shared) && isRec(save.shared.special) && isRec(save.shared.special.best)) {
      save.shared.special.best = migrateSpecialBest(save.shared.special.best as Record<string, number>, difficultyRefStat);
    }
  },
  // 122 → 123 (C.731, GDD 6-17 자동 진행 ② 자동 블록): 트랙마다 autoBlocks = true(기본 켜기). 원정 중간 저장·런 로그의 autoBlocks 는 선택 필드
  122: (save) => forEachTrack(save, (t) => { (t as unknown as Record<string, unknown>).autoBlocks = true; }),
  // 123 → 124 (C.733, GDD 6-17 v6.463 한 모험 = 여러 바퀴): 트랙 adventure.runs(모험 사이 회차) 버림 · 진행 중 스테이지 원정의 stage.run(옛 회차) → 1바퀴째(지금 미로 = 1바퀴 시드 그대로)
  123: (save) => {
    forEachTrack(save, (t) => {
      if (isRec(t.adventure)) delete (t.adventure as Record<string, unknown>).runs;
      const snap = t.activeExpedition as unknown;
      const ex = isRec(snap) && isRec(snap.exp) ? snap.exp : null;
      if (ex && isRec(ex.stage)) ex.stage.run = 1;
    });
  },
  // 124 → 125 (C.734, GDD 6-1 v6.464 옛 스토리 삭제 → 스토리 모험): 슬롯 story(스토리 진행) 칸 버림 · 진행 중이던 옛 스토리 화 원정 중간 저장은 버림(정산 없이 — 화 보상 자체가 없어졌다).
  //  런 로그 storyRuns·bossBattles.episode 는 읽기만 남긴다(옛 기록). 이미 받은 칭호·영옥·열린 붕옥·트랙은 그대로
  124: (save) => {
    delete (save as unknown as Record<string, unknown>).story;
    forEachTrack(save, (t) => {
      const snap = t.activeExpedition as unknown;
      if (isRec(snap) && isRec(snap.exp) && snap.exp.story != null) t.activeExpedition = null;
    });
  },
  // 125 → 126 (C.738, GDD 6-18 무한 모험): 트랙마다 새 무한 모험 기록(난이도 1 열림). 원정 중간 저장 stage.level·런 로그 stageLevel 은 선택 필드
  125: (save) => forEachTrack(save, (t) => { (t as unknown as Record<string, unknown>).endless = newEndlessState(); }),
  // 126 → 127 (C.748, GDD 9-1 v6.478 무기 100강 — 사용자 2026-12-09 "무기 강화 한 100강으로 하자. 수치는 지금꺼 100에 맞춰서 쪼개"): 부위 단계 ×10(옛 +n 효과 = 새 +10n 효과,
  //  각인 칸 +1·+5·+10 → +10·+50·+100 이라 열린 칸·박힌 각인석 그대로). 런 로그 무기 강화 기록의 단계(level)도 ×10(같은 눈금 — 히든 조건이 나중에 붙어도 한 눈금). 쓴 재화는 그대로
  126: (save) => forEachTrack(save, (t) => {
    const w = (t as unknown as Record<string, unknown>).weapon;
    if (isRec(w) && isRec(w.parts)) for (const p of WEAPON_SPOTS) if (typeof w.parts[p] === 'number') w.parts[p] = (w.parts[p] as number) * WEAPON_LEVEL_SCALE_126;
    const rl = (t as unknown as Record<string, unknown>).runLog;
    if (isRec(rl) && Array.isArray(rl.weapon)) for (const r of rl.weapon) if (isRec(r) && r.kind === 'enhance' && typeof r.level === 'number') r.level *= WEAPON_LEVEL_SCALE_126;
  }),
  // 127 → 128 (C.751, GDD 6-18 v6.481): 무한 모험 난이도 잠금 삭제 — endless.open 버림(난이도별 최고 기록·첫 '깸' 영옥은 그대로)
  127: (save) => forEachTrack(save, (t) => { const e = (t as unknown as Record<string, unknown>).endless; if (isRec(e)) delete e.open; }),
  // 128 → 129 (C.755, GDD 8-3 v6.485): 패시브·외형 파츠 삭제 — 칸·보유에서 빼고 하나당 그 속성 강화 +1(상한 100, 마스터 결정 = 16-3 '가장 가까운 새 것')
  128: (save) => migrateRetiredKindBlocks(save),
  // 129 → 130 (C.767, GDD 6-18): 런 로그 runs endReason 에 'time-over' 값이 더해졌을 뿐 — 옛 세이브는 그대로
  129: () => {},
  // 130 → 131 (C.777, GDD 3-8 v6.505): 대기 보상 남긴 장비 칸 — 옛 세이브는 0 (옛 넘친 장비는 이미 자동 판매됨)
  130: (save) => forEachTrack(save, (t) => { (t as unknown as Record<string, unknown>).idleGearHeld = 0; }),
  // 131 → 132 (C.792, GDD 6-2 v6.516): 모험 기억 — 옛 세이브 = 스토리 · 무한 난이도 없음(추천) · 타일 없음 (지금 기본 동작)
  131: (save) => forEachTrack(save, (t) => { const a = (t as unknown as Record<string, unknown>).adventure; if (isRec(a)) a.memory = newAdventureMemory(); }),
  // 132 → 133 (C.796, GDD 9-1 — 사용자 2026-12-10 "각인 슬롯 자체는 강화 없애. 아예 시스템상 없애."): 트랙마다 각인 부위 강화 단계(weapon.parts.engrave) 삭제 —
  //  그 단계까지 쓴 골드·제련석(weaponCostTo)을 슬롯 공유 재화로 돌려준다(provisional) · 각인 칸 = 늘 3칸(박혀 있던 각인석은 같은 칸 그대로, 나머지 빈 칸). 런 로그 옛 강화 기록(part 'engrave')은 그대로 둔다
  132: (save) => migrateEngraveTrack(save),
  134: (save) => migratePetUps(save), // C.820 펫 고유 특성 강화 한 축
  // 135 → 136 (C.840, GDD 10-2 v6.555): 각인석 드롭이 gearDrops → weaponDrops(무기 해금 뒤에만). 진행 중 원정 = 옛 gearDrops 이고 무기가 열린 슬롯이면 true, 아니면 없음
  135: (save) => migrateWeaponDrops(save),
  // 136 → 137 (C.850, GDD 15절 '시작 모습·속성 스킨'): 누적 속성 흡수 채우기 + 시작 스킨 보유(입지는 않는다 — 지금 모습 유지)
  136: (save) => migrateSkinUnlocks(save),
  // 137 → 138 (C.864, GDD 6-17 자동 ④): 옛 트랙 칸 autoRunStop(자동 진행 종료 조건) 추가 — C.880 칸 삭제로 할 일 없음(형식 번호만 이어 감)
  137: () => {},
  // 138 → 139 (C.870, GDD 8-1·11-4 v6.584): 환생 노력치 상한 몫 능력치별 — 옛 횟수 × 340(5회까지)을 똑같이 나눠 이어 쓴다
  138: (save) => forEachTrack(save, (t) => {
    const rb = (t as unknown as Record<string, unknown>).rebirth;
    if (isRec(rb) && !isRec(rb.evCapBonus)) rb.evCapBonus = legacyEvCapBonus(typeof rb.count === 'number' ? rb.count : 0);
  }),
  // 139 → 140 (C.878, GDD 6-11 v6.591): 런 로그 giveUp·원정 gaveUp 은 선택 필드 — 옛 세이브는 그대로(옛 [포기] 기록은 endReason 'abort' 로 남아 있다)
  139: () => {},
  // 형식 140 → 141 (C.915, GDD 3-5 v6.631): 과식 셈·패널티 — 옛 세이브는 0·false (옛 먹이 한도 칸 feedCount·foodStreak 은 그대로 남지만 한도로는 안 쓴다)
  140: (save) => forEachTrack(save, (t) => { if (isRec(t.nest)) Object.assign(t.nest as unknown as Record<string, unknown>, { overfeedCount: 0, overfed: false }); }),
  // 141 → 142 (C.919, GDD 4절 v6.635): 특식 잔칫상(feast) 삭제 — 세이브 어디든(런 로그 빼고) 잔칫상 개수·id 를 영력 차(tonic)로 옮긴다
  141: (save) => replaceRemovedFood(save as unknown, 'feast', 'tonic'),
  // 142 → 143 (C.934, GDD 16-4 v6.652): 기기 세이브는 그대로 — 클라우드 원문 꼴만 바뀌었다(cloudPack)
  142: () => {},
  // 143 → 144 (C.936, GDD 16-4 v6.654): 기기 세이브는 그대로 — 클라우드 조각 문서(cloudParts)를 모르는 옛 앱을 막으려 번호만
  143: () => {},
  // 144 → 145 (C.941, GDD 9-1 v6.658): 장비 능력치 줄 = 내 능력치의 % — 노말~영웅은 같은 종류·등급 범위의 가운데 값으로. 전설은 줄마다 굴린 위치(q)를 그대로 두고 값만 새 범위로(sanitizeGear). 단 칭호 칸은 없으면 안 단 것
  144: (save) => migratePercentGear(save),
  // 145 → 146: rank.pending·battleEntry 새 칸은 선택 칸 — 옛 세이브는 없는 그대로
  145: () => {},
  // 146 → 147 (C.947, GDD 5-2): 트랙마다 무기 스킨 칸(기본 = 지금 몸의 무기). 합친 단계 스킨(tier:4 → tier:3)은 sanitizeTrackFields 가 옮긴다
  146: (save) => forEachTrack(save, (t) => { t.weaponSkin ??= null; }),
  // 147 → 148 (C.949, GDD 11-3 v6.663): 칭호 누계 칸 + 두 종족이 같이 쓰던 히든 칭호를 받은 종족 것으로 (이미 받은 칭호는 그대로 유지)
  147: (save) => {
    save.titleCounts = {};
    const worn = (Array.isArray(save.titles) ? save.titles : []).find((u: unknown) => isRec(u) && u.titleId === save.titleWorn);
    for (const u of Array.isArray(save.titles) ? save.titles : []) if (isRec(u)) u.titleId = splitTitleId(u.titleId, u.snapshot?.factionId ?? save.factionId);
    if (worn) save.titleWorn = worn.titleId; // 단 칭호도 바뀐 id 를 따라간다
  },
  // C.950: 못 읽는 쉬는 트랙 보관 칸(stranded, 선택)뿐 — 할 일 없음
  148: () => {},
  // 149 → 150 (C.952, GDD 5-6 v6.666): 탈착 특성 = 종류마다 개수·강화. 옛 id 목록은 1개씩, 끼운 것은 그대로
  149: (save) => {
    if (!isRec(save.shared)) return;
    const old: unknown = save.shared.traits;
    if (Array.isArray(old)) save.shared.traits = Object.fromEntries(old.filter((id): id is string => typeof id === 'string').map((id) => [id, { n: 1, plus: 0 }]));
  },
  // 150 → 151 (C.953, GDD 9-4): 펫 공통 특성 남는 개수 — 옛 특성·강화·장착은 그대로, 남는 것은 0에서 시작
  150: (save) => { const p: unknown = save.shared?.pets; if (isRec(p)) p.spare ??= {}; },
  // 151 → 152 (C.954): 지나온 날 기록은 선택 칸 · 이미 합체한 초월자의 otherWeapons(다른 쪽 = 새 무기)는 sanitizeTrackFields 가 채운다
  151: () => {},
  133: (save) => forEachTrack(save, (t) => { if (isRec(t.build) && Array.isArray(t.build.slots) && Array.isArray(t.build.owned) && isRec(t.evolution)) syncTrackFormMain(t); }), // C.798 메인 블록 1번 칸
  // 152 → 153 (C.957): 특수던전 싸우는 중 표시·확정 타일 칸(둘 다 선택)뿐 — 할 일 없음
  152: () => {},
  // 153 → 154 (C.959): 소급 지급 기록·남긴 장비 칸(둘 다 선택) — 지급은 읽기 끝의 checkUnlocks 가 한다
  153: () => {},
  // 154 → 155 (C.966, GDD 9-1): 종류가 바뀐 전설(향전의 발톱 방어구 → 장신구)
  154: (save) => migrateLegendKinds(save),
  // 155 → 156 (C.977, GDD 6-17 ③): 자동 흡수에 블록 종류 — 전부 켜짐(지금까지와 같은 동작)
  155: (save) => forEachTrack(save, (t) => { if (isRec(t.autoAbsorb)) (t.autoAbsorb as unknown as Record<string, unknown>).families ??= [...AUTO_ABSORB_FAMILIES]; }),
  // 156 → 157 (C.980, GDD 8-3): 노멀 진화체의 원래 노멀 자리 = 착용 불가 — 낀 블록은 보유로. 다른 칸은 그대로(칸 순서 = 메인 + 서브라 옮길 것이 없다). 원정 중간 저장도 같이
  156: (save) => forEachTrack(save, (t) => {
    if (isRec(t.build) && Array.isArray(t.build.slots) && Array.isArray(t.build.owned) && isRec(t.evolution)) syncTrackFormMain(t);
    const snap = t.activeExpedition as unknown;
    const exp = isRec(snap) && isRec(snap.exp) ? snap.exp : null;
    const b = exp && isRec(exp.build) ? (exp.build as unknown as BuildState) : null;
    if (exp && b && Array.isArray(b.slots) && Array.isArray(b.owned)) tidySlots(b);
  }),
  // 157 → 158 (C.982, GDD 8-3): 서브 칸 = 모든 단계 3개(+ 메인 1). 네 번째부터의 서브에 낀 블록은 빈 서브 칸으로, 없으면 보유로. 전투 기반별 빌드·원정 중간 저장(바퀴 시작 칸 포함)도 같이
  157: refitSlots,
  // 158 → 159 (C.996, GDD 8-3): 노멀 블록 셋 = 처음부터 가진 블록. 비어 있던 서브 칸에 노멀 블록을 채운다(그 자리 계열부터) — 착용한 블록·빈 블록은 그대로
  158: refitSlots,
  // 159 → 160 (C.1008, GDD 8-5): 진행 중인 아란칼화·구상화 도전 칸(선택)뿐 — 할 일 없음
  159: () => {},
  // 160 → 161 (C.1011, GDD 8-9): 맡겨 두는 수련 — 수련 레벨·지난 배분·진행·결과 칸. 수련치·수련권·완료·종목 승리는 그대로
  160: (save) => forEachTrack(save, (t) => { if (isRec(t.training)) { t.training.level ??= 0; t.training.alloc ??= {}; t.training.active ??= null; t.training.result ??= null; } }),
};

/** 형식 54 이상 세이브를 지금 형식까지 한 단계씩 올린다. 빠진 단계가 있으면 false (못 연다) */
export function runSaveMigrations(save: SaveData): boolean {
  while (save.meta.format < SAVE_FORMAT_VERSION) {
    const step = SAVE_MIGRATIONS[save.meta.format];
    if (!step) return false;
    step(save);
    save.meta.format++;
  }
  return true;
}
