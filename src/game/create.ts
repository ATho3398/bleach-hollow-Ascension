// 새 세이브·새 트랙 만들기

import { BALANCE_VERSION } from '../config/balance';
import { BALANCE } from '../config/balance';
import { newBuild } from '../engine/absorb';
import { newNest } from '../engine/nest';
import { newEvolution, nextStageSeed } from '../engine/evolution';
import { newAbilityLoadout } from '../engine/evolution';
import { emptyRunLog, emptySlotLog } from '../engine/runLog';
import { newRankState } from '../engine/rank';
import { newHelpState } from '../engine/tutorial';
import { PATCH_LABEL } from '../version';
import { newFoodStock } from '../engine/food';
import { DEFAULT_GENDER } from '../engine/gender';
import { newEndlessState } from '../engine/endless';
import { newAdventureState } from '../engine/adventure';
import { newRebirthState } from '../engine/rebirth';
import { newTrainingState } from '../engine/training';
import { newDexSortState } from '../engine/dexSort';
import { newTickets } from '../engine/specialDungeon';
import { defaultAutoAbsorbOptions } from '../engine/absorb/auto';
import { newWeaponState } from '../engine/weapon';
import { SAVE_FORMAT_VERSION } from './version';
import type { SaveData, SaveMeta, TileStock, TrackData } from './types';
import { defaultWear, newHogyokuState, newSharedState } from './account';

export function newSaveMeta(): SaveMeta {
  return { format: SAVE_FORMAT_VERSION, balanceVersion: BALANCE_VERSION, startPatch: PATCH_LABEL };
}

export function newTileStock(): TileStock {
  return { collection: { ...BALANCE.provisional.expedition.startingCollection }, presets: [], unlocked: false, draws: 0 };
}

/** 점검 도구·고정 덱 시험용 보유량 (C.119 까지의 시작 21장, 열린 상태). 게임 세이브에는 쓰지 않는다 */
export function referenceTileStock(): TileStock {
  return { collection: { ...BALANCE.provisional.expedition.referenceCollection }, presets: [], unlocked: true, draws: 0 };
}

export function newSaveData(factionId: string, nowMs: number = Date.now()): SaveData {
  return {
    meta: newSaveMeta(), ...newTrack(factionId, nowMs), formDex: [], lookDex: [], tiles: newTileStock(), titles: [], titleCounts: {}, help: { ...newHelpState(), guides: { 'first-run': 'pending', 'home-intro': 'pending' } }, shared: { ...newSharedState(), food: newFoodStock(), items: { ...BALANCE.provisional.startItems } }, // 시작 구급상자 (GDD 134장 1) · 시작 약 (241-C 5). 일반 먹이는 튜토리얼 첫 끼니 뒤 (245장 2)
    lastSeenAt: nowMs, idlePending: null, idleGearHeld: 0, bossDex: {}, enemyDex: {}, dexSort: newDexSortState(),
    otherTracks: [], trackNotice: null, hogyoku: newHogyokuState(), transcendentDex: [], slotLog: emptySlotLog(), machine: { createdAt: nowMs, playMs: 0 },
    settings: null, gender: DEFAULT_GENDER, name: null,
  };
}

export function newTrack(factionId: string, nowMs: number = Date.now(), seedSalt = 0): Omit<TrackData, 'parkedAt'> {
  return {
    factionId, transcendentId: null, nest: newNest(nowMs), build: newBuild(), evolution: { ...newEvolution(nextStageSeed((Math.floor(nowMs) + seedSalt) >>> 0, 0)), abilities: newAbilityLoadout() }, runLog: emptyRunLog(), activeExpedition: null,
    lastScreen: 'room', rank: newRankState(), training: newTrainingState(), skin: null, weaponSkin: null, rebirth: newRebirthState(), wear: defaultWear(), difficulty: { unlocked: 1, last: 1, streak: { star: 1, count: 0 } }, adventure: newAdventureState(), endless: newEndlessState(), tower: { best: 0, tickets: newTickets() }, weapon: newWeaponState(), autoAbsorb: defaultAutoAbsorbOptions(), autoBlocks: true, mazeMemory: {},
  };
}
