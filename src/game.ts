// 게임 상태와 세이브. 런 로그(GDD 9장)는 처음부터 저장 구조에 들어 있다 (CLAUDE.md 규칙 4)
// 게임 상태·세이브의 입구 — 내용은 src/game/ 에 역할별로 나눠 두었다 (다른 파일은 여기서 import 한다).
// 무엇을 고치려면 어느 파일인지는 docs/code-map.md. src/game/ 안의 파일은 이 입구를 import 하지 않는다(순환 방지).

export { gainHogyokuMaterial, materialHave } from './engine/hogyokuMaterials';
export {
  SAVE_FORMAT_VERSION, MIN_LOADABLE_SAVE_FORMAT, LEGACY_MIGRATION_FLOOR, saveFormatGate, type SaveFormatStatus, saveFormatStatus, SAVE_KEY,
} from './game/version';
export {
  type ScreenKey, SCREEN_KEYS, type SaveMeta, type SlotSettingsData, type SaveData, type DifficultyState, type TowerState,
  type MachineRecord, type WearState, TRACK_KEYS, type MazeMemory, type TrackKey, type TrackData, type HogyokuState,
  type TranscendentEntry, type StrandedTrack, type BossDexEntry, type TutorialClaim, type SharedState, type ShopDaily, type TileStock, type IdlePending,
} from './game/types';
export { statBonusOf, runsCompleted, failLineageOf, nextRunId } from './game/util';
export {
  sanitizeTower, sanitizeMazeMemory, rememberMaze, emptyHogyokuTracks, hogyokuPercent, newHogyokuState, sanitizeBossDex, freeCosmeticIds,
  defaultWear, newSharedState, sanitizeShared, earliestStamp, sanitizeMachine,
} from './game/account';
export {
  maxTierReached, sanitizeDifficulty, streakFor, settleStreak, unlockDifficultyFor, defaultDifficulty, activeTrackOf, allTracks,
  forEachTrack, TRANSCENDENT_TRACK_PREFIX, trackIdOf, trackRulesOf, characterTracks, trackNameOf, noEvolutionLabel, chapterBossCleared,
  canSwitchFaction,
} from './game/tracks';
export { newSaveMeta, newTileStock, referenceTileStock, newSaveData, newTrack } from './game/create';
export { logHomeHeal, logSpaEnd, recordBattle } from './game/runLogs';
export {
  type TutorialGrant, claimTutorialGoals, type DexGrant, dexCounts, claimDexRewards, isTutorialAbort, tutorialInProgress, tutorialFinished,
  firstRunPending,
} from './game/tutorial';
export {
  tilesUnlocked, grantStarterTiles, unlockProgressOf, checkUnlocks, petsUnlocked, petSlotsOf, carriedPetsOf, syncPetSlots, gearUnlocked,
  weaponUnlocked, battleItemUnlocked,
} from './game/unlocks';
export {
  foodReactionFor, feedNest, isFullyFed, careClockOf, tickCare, careNest, touchCharacter, absenceOf, applyAbsence, departHpOf, careBlock,
  departCareOf, battleCareOf, cureNest, deathReasonOf, markSeen, applyTrackRiskFloor,
} from './game/care';
export { type ReviveResult, performRevive } from './game/revive';
export {
  finishGuide, fastForward, sanitizeIdlePending, type IdleAccrual, accrueIdle, tickIdle, idleClaimable, idleStarOf, idlePendingYield,
  heldGearCount, idleGearOutlook, claimIdle, settleIdle,
} from './game/idle';
export {
  trainingBusy, battleBlock, maxTrainingRounds, trainingStartGate, startTraining, cancelTraining, settleTraining, finishTrainingNow, takeTrainingResult,
  trainingUpgradeCost, trainingUpgradeGate, payTrainingUpgrade, winTrainingUpgrade, type SessionBlock,
} from './game/training';
export {
  basisChoices, combatFactionIdOf, type BasisSwitchResult, switchCombatBasis, syncTrackFormMain, kitModeChoices, switchKitMode,
  upgradeTranscendentBlock,
} from './game/kit';
export {
  checkTrackOpen, switchTrack, checkResonance, rollHogyokuDrops, hogyokuDamageOfSave, type DevelopBlock, developGate, developHogyoku,
  developReach, type DevelopToResult, developHogyokuTo, developAll,
} from './game/hogyoku';
export {
  checkTitles, rankChallenge, rankRematchable, beginRankBattle, resumeRankBattle, recordRankBattle, ascensionAccess, recordAscension, finishAscension, towerTicketDrop,
  type TowerOutcome, recordTowerBattle, liberationAccess, settleLiberationRisk, recordTraining,
} from './game/records';
export { beginTrial, enterTrialBattle, trialCarryTo, spendTrialItem, type TrialOutcome, recordTrialBattle, quitTrial, resumeTrial } from './game/ascensionTrial';
export { summaryOf, trackIsTopRank, fusionInputOf, type FusionBlock, fusionGate, fusionPreview, type FusionResult, performFusion, inheritTranscendentTrack, carryWeapons } from './game/fusion';
export { specialState, specialKeyOf, dailyAvailable, enterSpecial, recordSpecialBattle, settleLeftSpecial, type SpecialOutcome, specialRunRA, settleSpecialRun } from './game/special';
export {
  firstEvolutionGated, evolutionWaitsForChapter, evolutionReady, evolutionCancelAllowed, pendingEvolution, evolveAfterReturn,
  cancelEvolution, performEvolution,
} from './game/evolution';
export { type RebirthResult, performRebirth } from './game/rebirth';
export { wandererHere, expireWanderer, holdWanderer, meetWanderer } from './game/wanderer';
export {
  type SynthResult, synthesizeTile, synthRandomPool, type SynthPreview, synthPreview, synthesizeTiles, tileGuideSynthTile, canSynthesize,
  sanitizeDeck,
} from './game/tiles';
export { BLANK_BLOCK, checkBlankBlock, hasBlankBlock } from './game/blankBlock';
export { type RecordExpeditionOptions, spendBranchTiles, grantMazeSupplies, recordExpedition, settleFreeBoss } from './game/expedition';
export {
  type ActiveExpeditionRead, resumeWindowMs, markBattleEntry, restoreBattleEntry, restartBattleOnResume, readActiveExpedition,
  resumeTarget,
} from './game/activeExpedition';
export { artTierIndexOf, claimSkinUnlocks, setIdentity, needsIdentity, artSkinOf, roomKeyOf, reachedTiers, equipSkin, pickStartLook, applyStartLook } from './game/skins';
export { ownedWeaponSkins, bodyWeaponOf, equipWeaponSkin } from './game/weaponSkin';
export { REFUND_PREFIX, refundArtlessSkins, sanitizeSlotSettings, sanitizeHogyoku, sanitizeTranscendentDex, sanitizeWear } from './game/sanitize';
export { remapSpecialVastoId, migrateLookDex } from './game/migrateLooks';
export {
  migrateSkinUnlocks, migrateWeaponDrops, migratePetUps, migrateEngraveTrack, migrateGearRework, migrateEngraveEffects,
  migrateRemovedReroll, migrateWeaponParts, migrateUniqueWeapon, migratePercentGear, migrateLegendGear, migrateRemovedPets,
  migrateSplitCrowButterfly,
} from './game/migrateItems';
export {
  migrateRetiredKindBlocks, settleOldBranchExpedition, migrateEvolutionCancel, migrateDailyDungeon, migrateWandererStay,
  migrateSpecialPathCounters, migrateMergedBlocks, migrateEnemyOnlyBlocks, migrateCombatBasis, migrateTranscendentTracks, migrateEvFree, raiseFromFusionRecord,
} from './game/migrateTracks';
export { SAVE_MIGRATIONS } from './game/migrations';
export { type StorageLike, migrateSave, lastLoadSaveError, saveRejectReason, loadSave, writeSave } from './game/migrate';
