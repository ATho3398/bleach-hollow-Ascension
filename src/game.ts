// 게임 상태와 세이브. 런 로그(GDD 9장)는 처음부터 저장 구조에 들어 있다 (CLAUDE.md 규칙 4)

import { BLUEPRINT_IDS } from './engine/blueprint';
import { T4_PREFIX, traitPoolDef } from './engine/evolution/traitPool';
import { migrateSaveTrait4 } from './saveTrait4';
import { getDetachTrait } from './engine/traitShop';
import { BALANCE_VERSION } from './config/balance';
import { BALANCE } from './config/balance';
import { convertRetiredKindTraits, convertRetiredRareTraits, dropBasicBlockTraits, dropEnemyOnlyTraits, gainTrait, newBuild, type BuildState } from './engine/absorb';
import { applyAbsenceTime, applyExpeditionEnd, passNestFrozen, CARE_ACTIONS, collapseNest, cureStatus, departCare, dieNest, doNestAction, feedFood, touchNest, newNest, passNestTime, respondCare, reviveEvLossOf, tickCareRequest, tickNestOnline, homeHpOf, homeHpCap, leaveSpa, setHomeHp, type SpaEnd, type TouchOutcome, type AbsenceReport, type CareAction, type CareOutcome, type CareStatus, type NestState } from './engine/nest';
import { abortExpedition, buildRunRecord, reseatStoryBranch, settleNoReturnChoice, expeditionLeftAt, failExpedition, restoreExpedition, summarize, isTimeOver, type AbandonReason, type ExpeditionSnapshot, type ExpeditionState, type RestoreResult } from './engine/expedition';
import { addEv, canEvolve, capTierOf, evCaps, cloneEvolution, currentStats, evTotal, evolve, newEvolution, nextStageSeed, playerElementsOf, addEvFree, recordEvolutionBondCare, recordEvolutionCancel, type EvolutionPending, recordEvolutionBreakthrough, recordEvolutionCollapsedReturn, recordEvolutionFaint, recordEvolutionHunterRun, recordEvolutionLongAbsence, stepsNeeded, zeroStats, cloneBasisBuild, TRANSCENDENT_BASIS, type CombatBasis, type CombatBasisBuild, type EvolutionState, type EvolveResult } from './engine/evolution';
import { tryGetForm } from './data/evolution';
import { evoExtraPetPower, evoExtraPetSlots, evoReleaseBlocked } from './data/evolution/uniques';
import { kitModeDefOf, kitModesOf, kitRiskFloorOf, transcendShardsOfBattles, upgradableBlocks, upgradeKitBlock, type KitUpgradeResult } from './engine/transcendKit';
import { fitSkinToLock, skinAllowedNow, skinLockOf, type SkinLockSave } from './engine/skinLock';
import { SPECIAL_ELEMENT_IDS, isElement, isEnemyOnlyElement } from './data/elements';
import { abilitySlotCount, cloneLoadout, combatEvolutionOf, currentBasisOf, kitActive, newAbilityLoadout, setAbilitySlots, syncFormMain, type AbilityLoadout, type FormMainSync } from './engine/evolution';
import { migrateAbilities148, migrateAbilities149, migrateEvolutionTo4, remapOldFormId } from './saveTier4';
import { pickLook } from './engine/evolution/tierLook';
import { pickFormLook, pickTierLook } from './engine/evolution/tierLook';
import { lookCellOfSkin, lookCells, lookDexKey, lookSkinOf, lookUnitTable, recordLookDex } from './engine/evolution/lookDex';
import { migrateBuild, migrateEvolution } from './saveLegacy';
import { skinUnlocksDue } from './engine/skinUnlock';
import { absorbModeOf, emptyLegacyMatches, emptyRunLog, emptySlotLog, type BattleRecord, type EvolutionCancelRecord, type EvolutionRecord, type FusionCharacterSummary, type FusionRecord, type HogyokuDevRecord, type HogyokuMaterialRecord, type RankBattleRecord, type IdleRecord, type RebirthRecord, type RunLog, type SlotLog, type VitalRecord, type HomeHealRecord, type IdentityRecord } from './engine/runLog';
import { judgeCandidates, type JudgeContext } from './engine/evolution/judge';
import { LEGACY_PET_SPLIT, REMOVED_PET_IDS } from './data/pets';
import { applyChallenge, canChallenge, holderRA, newRankState, rankOf, resetRankKeepHistory, sanitizeRankState, type ChallengeResult, type RankState } from './engine/rank';
import { RANK_HOLDERS } from './data/ranks';
import { duelRuleOfHolder } from './data/ranks/rules';
import { FACTIONS, getFaction } from './data/factions';
import { TRANSCENDENTS, tryGetTranscendent, type TranscendentDef } from './data/transcendents';
import { DEFAULT_TRACK_KIND, getTrackKind, type TrackKindConfig } from './data/trackKinds';
import { EMPTY_LOOK, lookHasOwnArt, MOSAIC_LOOK_PREFIX } from './data/art/manifest';
import { allTranscendentsOwned, decideTranscendent, transcendentForPair, HOGYOKU_TRACK_IDS, hogyokuProgress, hogyokuDamageOf, slotStatBonus, trackCostSum, trackStepCost, type FusionInput, type HogyokuCost, type HogyokuTrackId } from './engine/transcend';
import { buildBattleRecord, elapsedSeconds, type CombatState } from './engine/combat';
import { baseTilesFor, deckTilesFor, getTile, upgradeIdOf } from './data/tiles';
import { TITLES, titleForFaction } from './data/titles';
import { guidePending, markGuideDone, newHelpState, queueGuide, sanitizeHelpState, type GuideId, type HelpState } from './engine/tutorial';
import { unlockTitles, type TitleTrigger, type UnlockedTitle } from './engine/titles';
import { STAT_IDS, formCategoryOf, type StatId, type Stats, type TitleDef } from './data/schema';
import { getTrait, isPlayerTrait, mergedTraitId, retiredKindElement, retiredRareElement, TRAITS } from './data/traits';
import { PATCH_LABEL } from './version';
import { encodeSave, parseSaveText } from './saveCodec';
import { addFood, newFoodStock, sanitizeFoodStock, settleFood, takeFood, type FoodSettlement, type FoodStock } from './engine/food';
import { FOOD_IDS, type DeathReason, type FactionConfig, type FoodId } from './engine/faction';
import { foodReactionOf, type FoodReaction } from './engine/foodPref';
import { TUTORIAL_GOALS, type TutorialGoalDef } from './data/tutorials';
import { newlyAchieved } from './engine/tutorialGoals';
import { DEX_MILESTONES, newlyReachedMilestones, type DexMilestoneDef } from './data/dexRewards';
import { DEFAULT_GROUND_ID } from './data/grounds';
import { DEFAULT_GENDER, parseGender, type Gender } from './engine/gender';
import { checkName, parseName } from './engine/playerName';
import { mergeEndless, newEndlessState, sanitizeEndless, settleEndless, type EndlessState } from './engine/endless';
import { chapterBossClearedIn, highestClearedStage, mergeAdventure, migrateStarsToAdventure, nearestOpenStage, newAdventureMemory, newAdventureState, sanitizeAdventure, settleStageClear, type AdventureState, type StageSettlement } from './engine/adventure';
import { difficultyRefStat, starForR } from './engine/difficulty';
import { clampExpeditionDifficulty, clampStreak, MAX_DIFFICULTY, MAX_EXPEDITION_DIFFICULTY, recommendedDifficulty, unlockedByTier } from './engine/difficulty';
import { canWear, getSkin, transcendentOfAnyLook, validModelLook, validTierLook } from './data/skins';
import { canRebirth, inheritableTraits, legacyEvCapBonus, newRebirthState, rebirthBuild, rebirthEvCapGain, statSum, nextCarry, sanitizeRebirth, startingCarry, type RebirthState } from './engine/rebirth';
import { addTrainingTicket, rollTrainingTicket, applyTraining, newTrainingState, sanitizeTraining, type TrainingGameId, type TrainingOutcome, type TrainingState } from './engine/training';
import { newDexSortState, sanitizeDexSort, type DexSortState } from './engine/dexSort';
import { enemyDexFromLogs, noteEnemyAbsorb, noteEnemyBattle, sanitizeEnemyDex, WHERE_TOWER, whereGround, type EnemyDex } from './engine/enemyDex';
import { isBossId } from './data/bosses';
import { nextTowerFloor, TOWER_FLOORS, type TowerFloor } from './engine/tower';
import { bossKey, bossRushEntry, bossRushOpen, bossRushReward, bossRushDiffRA, raidDiffRA, dailyRewardGearStar, migrateSpecialBest, raidEntry, raidKey, raidOpen, raidReward, dailyFeature, dailyKey, dailyOpenToday, dailyReward, isDailyDungeon, newSpecialState, newTickets, refillTickets, sanitizeSpecial, sanitizeTickets, spendTicket, ticketOf, type DailyDungeonId, type SpecialDungeonState, type SpecialMode, type SpecialTickets } from './engine/specialDungeon';
import { contentDiffOf, dailyLevelRA, type ContentDiff } from './engine/contentLevels';
import { FREE_COSMETICS, getCosmetic, getGoldItem, getWandererItem, skinItemId, WEAR_CATEGORIES, type WearCategory } from './data/shop';
import { firstVisitStock, newWandererState, rollWandererStock, rollWandererTier, sanitizeWanderer, wandererCellRng, wandererHereAt, wandererLeaveAt, type WandererState, type WandererVisit } from './engine/wanderer';
import { idleActiveHours, idleRateOf, idleCounts, idleYield, offlineHours, type IdleYield } from './engine/idle';
import { createRng, nextFloat } from './engine/rng';
import { gainHogyokuMaterial, materialHave, spendMaterial } from './engine/hogyokuMaterials';
export { gainHogyokuMaterial, materialHave } from './engine/hogyokuMaterials';
import { newSortieSlots, sanitizeSortie, SORTIE_IDS } from './engine/sortie';
import { defaultAutoAbsorbOptions, sanitizeAutoAbsorbOptions, type AutoAbsorbOptions } from './engine/absorb/auto';
import { newWeaponState, sanitizeWeapon, isEngraveId, legacyWeapon, oldEngraveGrade, rollEngrave, weaponCostTo, ENGRAVE_SLOTS, WEAPON_LEVEL_SCALE_126, WEAPON_SPOTS, type WeaponState } from './engine/weapon';
import { gainEngrave, gainRefine } from './weapon';
import { sanitizeWornTitle } from './titleWear';
import { uniqueRiskMult } from './engine/combat/legendUnique';
import { applyRoll, convertOldLegendary, gearFull, grantGear, legendOptsLines, legendRoll, midStatsOf, newGearState, rollGear, rollGrade, sanitizeGear, sellGold, type GearState } from './engine/gear';
import { GEAR_ITEM_KINDS, getGearLegend, isGearGrade, isGearItemKind, isGearKind, STARTER_GEAR, type GearKind, type GearGrade } from './data/gear';
import { getStage, STAGES } from './data/adventure';
import { applyUnlocks, featureUnlocked, newUnlockState, sanitizeUnlocks, UNLOCK_GUIDES, type FeatureId, type UnlockProgress, type UnlockState } from './engine/unlocks';
import { addPetLaps, carriedPet, carriedPet2, grantPet, newPetState, pickNewPet, petAllowed, petBonus, petUpsFrom, sanitizePets, type PetCarry, type PetState } from './engine/pet';
import { placementLimitOf, sanitizeTilePresets, type TilePreset } from './tilePresets';
import { BATTLE_ITEM_IDS, CONSUMABLE_IDS } from './inventory';
import { MATERIAL_IDS } from './data/materials';
import { EV_ITEM_IDS, rollEvBook } from './engine/evItems';
import { rollTileDraw, storeConsumable, tileDrawGroup } from './shop';
import { settleMatFinds } from './smith';
import { getMazeDungeon } from './data/maze';

/** 세이브 구조를 바꾸면 올린다. 올릴 때는 바로 아래 형식에서 이 형식으로 바꾸는 한 단계(SAVE_MIGRATIONS)를 같이 만들고 테스트한다 (GDD 123장 6, C.198 — 61장 폐기) */
export const SAVE_FORMAT_VERSION = 146; // C.943 (GDD 7-14·11-2): 번호 쟁탈전 싸우는 중 표시 rank.pending(상대·시드·소모품) · 원정 중간 저장 battleEntry.used·charges(소모품 사용 횟수) — 모두 선택 칸. 145 → 146 변환 SAVE_MIGRATIONS[145](할 일 없음)
// 이전: SAVE_FORMAT_VERSION = 145; // C.941 (GDD 9-1·11-3 v6.658): 장비 능력치 줄 = 내 능력치의 % · 단 칭호 칸(titleWorn, 선택). 144 → 145 변환 SAVE_MIGRATIONS[144](migratePercentGear)
// 이전: SAVE_FORMAT_VERSION = 144; // C.936 (GDD 16-4 v6.654): 필드 모양은 그대로 — 문서 한도를 넘는 클라우드 슬롯은 조각 문서를 가리킨다(cloudParts `bhp1:`). 옛 앱이 '더 새 버전' 으로 막히게 번호만. 143 → 144 변환 SAVE_MIGRATIONS[143](할 일 없음)
// 이전: SAVE_FORMAT_VERSION = 143; // C.934 (GDD 16-4 v6.652): 필드 모양은 그대로 — 클라우드 슬롯 원문을 묶어 올린다(cloudPack `bhz1:`). 묶은 꼴을 모르는 옛 앱이 '더 새 버전' 으로 막히게 번호만 올렸다. 142 → 143 변환 SAVE_MIGRATIONS[142](할 일 없음)
// 이전: SAVE_FORMAT_VERSION = 142; // C.919 (GDD 4절 v6.635): 특식 잔칫상(feast) 삭제. 141 → 142 변환 SAVE_MIGRATIONS[141](가진 잔칫상·받을 보상·진행 중 원정의 잔칫상 → 영력 차(tonic) 같은 개수, 런 로그는 그대로)
// 이전: SAVE_FORMAT_VERSION = 141; // C.915 (GDD 3-5 v6.631): 둥지 overfeedCount·overfed(과식 셈·다음 모험 최대 체력 −, 옛 먹이 한도 대체). 140 → 141 변환 SAVE_MIGRATIONS[140](두 트랙 0·false)
// 이전: SAVE_FORMAT_VERSION = 140; // C.878 (GDD 6-11 v6.591): 런 로그 runs giveUp(모험 [포기]로 끝냄 + 건 컨디션 패널티, 선택) · 원정 gaveUp(선택). 139 → 140 변환 SAVE_MIGRATIONS[139](구조 보정 없음, 옛 기록 그대로)
// 이전: SAVE_FORMAT_VERSION = 139; // C.870 (GDD 8-1·11-4 v6.584): 트랙 rebirth.evCapBonus(환생으로 오른 노력치 상한 몫, 능력치별 누적). 138 → 139 변환 SAVE_MIGRATIONS[138](옛 '환생마다 +340' × min(횟수, 5) 를 똑같이 나눠 이어 쓰기)
// 이전: SAVE_FORMAT_VERSION = 138; // C.864 (GDD 6-17 자동 ④ v6.577): 트랙 칸 autoRunStop(자동 진행 종료 조건 — 우라하라 상점 조우 시, 기본 끔). 137 → 138 변환 SAVE_MIGRATIONS[137](트랙마다 기본값)
// 이전: SAVE_FORMAT_VERSION = 137; // C.850 (GDD 15절 '시작 모습·속성 스킨' v6.565): 진화 상태 lifeElementAbsorbs(속성별 누적 흡수 — 진화해도 이어짐) · 런 로그 skinUnlocks(속성 스킨 얻음, 선택). 136 → 137 변환 SAVE_MIGRATIONS[136](누적 흡수 = 런 로그 흡수 기록에서 · 종족 설정 startSkin 보유만 추가, 지금 입은 모습 그대로)
// 이전: SAVE_FORMAT_VERSION = 136; // C.840 (GDD 10-2 v6.555): 원정 중간 저장 activeExpedition.exp.weaponDrops(무기 아이템 드롭 — 무기 해금 뒤에만, 장비와 따로). 135 → 136 변환 SAVE_MIGRATIONS[135](장비 드롭이 켜진 진행 중 원정 + 무기 열린 슬롯 = true)
// 이전: SAVE_FORMAT_VERSION = 135; // C.820 (GDD 9-4 v6.538, 사용자 2026-12-10 "강화하면 두 수치가 같이 조정돼야지"): 펫 강화 owned.up · 원정 펫 칸 up = { atk, spd, uniq } (옛 uval·uspd 두 축 → uniq 한 축 = 둘 중 큰 단계). 134 → 135 변환 SAVE_MIGRATIONS[134]
// 이전: SAVE_FORMAT_VERSION = 134; // C.798 (GDD 8-7 v6.522, 사용자 2026-12-10 "그 진화체 메인블록은 못빼게 하자"): 빌드 칸 main(1번 칸 잠금 = 진화체 메인 블록, 선택) · 런 로그 진화 기록 formMain(선택). 133 → 134 변환 SAVE_MIGRATIONS[133](트랙마다 syncTrackFormMain — 메인 블록을 1번 칸으로 옮겨 잠금, 1번 칸에 있던 블록은 빈 칸·가방으로, 없으면 1개 지급)
// 이전: SAVE_FORMAT_VERSION = 133; // C.798 (GDD 9-1, 사용자 2026-12-10 "각인 슬롯 자체는 강화 없애. 아예 시스템상 없애."): 트랙 weapon.parts 에서 각인 부위(engrave) 삭제 — 부위 3개 · weapon.engraves = 늘 3칸 · 각인석 id 에 강화 꼬리('eg:<효과>:<등급>:<1~3>', 강화 0 은 옛 id 그대로) · 런 로그 weapon kind 'plus'(각인석 강화)·'fuse'(합성, success·mats). 132 → 133 변환 SAVE_MIGRATIONS[132](각인 부위에 쓴 골드·제련석 환급 · 칸 3칸).
// 이전: SAVE_FORMAT_VERSION = 132; // C.792 (GDD 6-2 v6.516, 사용자 2026-12-10 "마지막에 무한모드 돌았으면, 모험 다시 켰을 때 무한모험으로 켜지게"): 트랙 adventure.memory(마지막 출발 모드·무한 난이도·가져간 타일). 131 → 132 변환 SAVE_MIGRATIONS[131](스토리·난이도 없음·타일 없음 = 지금 기본 동작)
// 이전: SAVE_FORMAT_VERSION = 131; // C.777 (GDD 3-8 v6.505, 사용자 2026-12-09 "넘치는 장비 가방 비워야 받을 수 있게"): 트랙 칸 idleGearHeld(대기 보상에서 가방이 차서 못 받고 남긴 장비 수 — 다음 [받기] 때 빈 칸만큼 받음) · 런 로그 idle.gearHeld(선택). 130 → 131 변환 SAVE_MIGRATIONS[130](idleGearHeld 0)
// 이전: SAVE_FORMAT_VERSION = 130; // C.767 (GDD 6-18·7-15 v6.498, 사용자 2026-12-09 "전투 한번에 2분 미만 … 넘어가면 그냥 모험 실패"): 런 로그 runs endReason 'time-over'(무한 모험 전투 시간 초과 = 모험 실패) 추가 — 129 → 130 변환 SAVE_MIGRATIONS[129](구조 보정 없음, 옛 기록 그대로)
// 이전: SAVE_FORMAT_VERSION = 129; // C.755 (GDD 8-3 v6.485 블록 칸·보유 = 공격 블록만, 마스터AW 2026-12-09): 패시브·외형 파츠 특성 삭제 — 빌드(트랙·전투 기반별·원정 중간 저장)의 패시브·파츠는 칸·보유에서 빼고 하나당 그 속성 강화 +1(상한 100). 128 → 129 변환 SAVE_MIGRATIONS[128](migrateRetiredKindBlocks)
// 이전: SAVE_FORMAT_VERSION = 128; // C.751 (GDD 6-18 v6.481, 사용자 2026-12-09 "무한은 걍 난이도 맘대로 선택"): 트랙 칸 endless.open(열린 최고 난이도) 삭제 — 난이도 1~20 처음부터 전부. 127 → 128 변환 SAVE_MIGRATIONS[127](open 버림, 기록·영옥 그대로)
// 이전: SAVE_FORMAT_VERSION = 127; // C.748 (GDD 9-1 v6.478 무기 100강, 사용자 2026-12-09): 트랙 weapon.parts 단계 눈금 0~10 → 0~100 · 런 로그 무기 강화 level 같은 눈금. 126 → 127 변환 SAVE_MIGRATIONS[126](부위 단계·강화 기록 level ×10)
// 이전: SAVE_FORMAT_VERSION = 126; // C.738 (GDD 6-18 무한 모험, 마스터AW 2026-12-09): 트랙 칸 endless(열린 최고 난이도·난이도별 최고 바퀴·보스 처치) · 원정 중간 저장 stage.level(선택) · 런 로그 stageLevel(선택). 125 → 126 변환 SAVE_MIGRATIONS[125](트랙마다 새 endless)
// 이전: SAVE_FORMAT_VERSION = 125; // C.734 (GDD 6-1 v6.464 옛 스토리 삭제 → 스토리 모험, 사용자 2026-12-09): 슬롯 story(스토리 진행) 칸 삭제 · 원정 중간 저장 exp.story 삭제. 124 → 125 변환 SAVE_MIGRATIONS[124](story 버림, 옛 스토리 화 중간 저장 버림)
// 이전: SAVE_FORMAT_VERSION = 124; // C.733 (GDD 6-17 v6.463 한 모험 = 여러 바퀴, 마스터AW 2026-12-08): 트랙 adventure.runs(모험 사이 회차) 삭제 · 원정 중간 저장 stage.run = 이번 모험 바퀴·stage.choices·branch.prevLaps(선택) · 런 로그 stageRun 뜻 = 이번 모험 바퀴 수·stageLapChoices·map.prevLaps(선택). 123 → 124 변환 SAVE_MIGRATIONS[123](runs 버림 · 진행 중 스테이지 원정 run → 1)
// 이전: SAVE_FORMAT_VERSION = 123; // C.731 (GDD 6-17 자동 진행 ② 자동 블록, 사용자 2026-12-08 "자동 블록 사용 끄기, 켜기 만들고"): 트랙 칸 autoBlocks(자동 진행 전투 자동 블록 켜짐, 기본 true)·원정 중간 저장 branch.autoBlocks·런 로그 map.autoBlocks(선택). 122 → 123 변환 SAVE_MIGRATIONS[122](트랙마다 autoBlocks = true)
// 이전: SAVE_FORMAT_VERSION = 122; // 코딩 F (GDD 6-16·11-2 v6.445 레벨 디자인 v3 — 탑·요일던전 8단계·보스전/토벌전 쉬움·노멀·어려움·번호 쟁탈전 R·A): 슬롯 공유 shared.special.best 값 뜻 = 요일던전 단계(1~8)·보스전/토벌전 난이도(1 쉬움·2 노멀·3 어려움) · 런 로그 specialRuns R·A·diff, towerBattles R·A, rankBattles R·A, 장비 기록 source 'tower'(모두 선택 필드). 121 → 122 변환 SAVE_MIGRATIONS[121](옛 최고 ★ → 단계·난이도 — migrateSpecialBest)
// 이전: SAVE_FORMAT_VERSION = 121; // C.702 (GDD 6-17 v6.430 모험 끝방 보스 = 회차 확률, 사용자 2026-12-08): 트랙 adventure.runs(갈래:스테이지 → 마지막 보스 처치 뒤 회차, 선택)·원정 stage.run·boss·런 로그 stageRun·stageBoss(선택). 120 → 121 변환 SAVE_MIGRATIONS[120](구조 보정 없음)
// 이전: SAVE_FORMAT_VERSION = 120; // 코딩393 보충 (GDD 8-6 특성 초기화권 = 고른 특성 칸 1개 비우기, 마스터AV 확정 — 사용자 "초기화시켜서 빈칸 만들어둬야지만 가능함"): 런 로그 traitRerolls → traitResets(비운 특성 id, 선택 필드). 119 → 120 변환 SAVE_MIGRATIONS[119](옛 traitRerolls 지움)
// 이전: SAVE_FORMAT_VERSION = 119; // C.685 코딩393 (GDD 8-6 v6.413 특성 초기화권, 사용자 2026-12-07 "특성이랑 노력치 관련 초기화권 만들어"): 런 로그 traitRerolls(이번 생 4단계 특성 다시 뽑기 — from·to·formId·n, 선택 필드) · 가방 품목 ev-reset-all·trait-reset. 118 → 119 변환 SAVE_MIGRATIONS[118](구조 보정 없음 — 없으면 빈 기록)
// 이전: SAVE_FORMAT_VERSION = 118; // C.680 (GDD 6-1·6-9 v6.407 일반 모험 8챕터, 레벨 디자인 v3 코딩 B): 트랙 칸 adventure(스테이지 클리어 비트·영옥 받은 비트·마지막 스테이지·챕터 맵 챕터)·원정 중간 저장 stage(스테이지·난이도, 선택)·런 로그 원정 기록 stage·stageDiff·chapter·stageClear(선택). 117 → 118 변환 SAVE_MIGRATIONS[117](옛 연 ★ → 노멀 클리어 + 옮긴 클리어 영옥 지급, 연속 버림, 진행 중 미로 원정 = 가까운 열린 스테이지)
// 이전: SAVE_FORMAT_VERSION = 117; // C.672 (GDD 7-3 v6.399 추가 데미지, 사용자 2026-12-07): 진화 상태 testExtraDamage(테스트 모드 추가 데미지 입력 % — 일반 공격·블록, 선택 필드). 116 → 117 변환 SAVE_MIGRATIONS[116](구조 보정 없음 — 없으면 0)
// 이전: SAVE_FORMAT_VERSION = 116; // C.663 (GDD 9-2 v6.390 대장장이, 사용자 2026-12-05 "대장장이는 해방하면 열리게 해."): 런 로그 smith(제작·다시 굴리기·전설 강화 재료·소모품 제작·재료 드롭)·원정 중간 저장 matFinds·해금 shared.unlocks.smith·장비 기록 source 'craft' — 모두 선택 필드. 115 → 116 변환 SAVE_MIGRATIONS[115](구조 보정 없음 — 해방 클리어한 슬롯은 불러올 때 checkUnlocks 가 대장장이를 연다)
// 이전: SAVE_FORMAT_VERSION = 115; // C.661 (GDD 9-1 v6.388 각인석 6종 — 공격속도·블록속도·힘·지능·속성·장착 블록, 사용자 2026-12-05): 필드 모양 그대로, 값 규칙 — 각인석 id = 'eg:<새 효과>:<등급>'. 114 → 115 변환 SAVE_MIGRATIONS[114](migrateEngraveEffects — 옛 각인석 → 같은 등급 새 각인석 무작위)
// 이전: SAVE_FORMAT_VERSION = 114; // C.661 (GDD 9-4 v6.388 펫 고유 특성 정정, 사용자 2026-12-05 "까마귀펫 말고 까마귀. 지옥나비도 있지 않음?"): 옛 pet-gold(호로 = 까마귀 · 사신 = 지옥나비 그림)를 까마귀(pet-gold)·지옥나비(pet-butterfly) 두 펫으로 나눔 — 사신 트랙만 있는 슬롯은 pet-gold → pet-butterfly(강화·칸·데리고 감·스킨 그대로), 두 종족 트랙이 다 있으면 까마귀는 그대로 + 지옥나비를 같은 친밀도로 하나 더. 숨긴 그림자 박쥐(pet-seek)를 데리고 있으면 빈 칸. 사신 트랙 원정 중간 저장의 펫 칸도 같이. 113 → 114 변환 SAVE_MIGRATIONS[113]
// 이전: SAVE_FORMAT_VERSION = 113; // C.657 (GDD 9-1 v6.384 장비 개편 1차, 사용자 2026-12-05 "신발도 없애 그냥 … 강화는 전설등급만"): 장비 칸 shoes 삭제 · 장비 기록 special 삭제·opt(방어구 5종/장신구 옵션)·extra(전설 랜덤 옵션) 추가. 112 → 113 변환 SAVE_MIGRATIONS[112](migrateGearRework — 신발 = 판매가 골드, 노말~영웅 강화 골드 환급·단계 0·줄 다시 굴림, 전설 유지·강화 유지·줄 다시 굴림, 옛 전설 신발 → 회피형 전설 방어구, 비염각의 장화 = 판매가 골드)
// 이전: SAVE_FORMAT_VERSION = 112; // C.650 (GDD 9-4 v6.377 펫 개편, 사용자 2026-12-05): 슬롯 공유 shared.pets — 펫마다 강화 owned.up(공격력·공격 속도·고유 수치·고유 속도)·공통 특성 칸 owned.slots(3) · 가진 공통 특성 traits·traitSeq · 펫 스킨 skin · 원정 펫 칸 up·traits·skin(선택) · 런 로그 pets 새 kind(upgrade·traitGet·traitEnhance·traitEquip·traitUnequip·skin)·전투 pet·itemUses(선택). 111 → 112 변환 SAVE_MIGRATIONS[111](친밀도·데리고 감 그대로, 강화 0·빈 칸·특성 없음·스킨 없음)
// 이전: SAVE_FORMAT_VERSION = 111; // C.648 (GDD 5-3 v6.375 다시 뽑기권 삭제, 사용자 2026-12-05 "다시뽑기권 아예 없애."): 슬롯 공유 shared.rerollTickets 삭제. 110 → 111 변환 SAVE_MIGRATIONS[110](남은 장수 × 120 골드 환급 — migrateRemovedReroll)
// 이전: SAVE_FORMAT_VERSION = 110; // 코딩381 (GDD 8-6 4단계 특성 풀, 사용자 2026-12-05 "특성은 구현 시키자 게임에 이제"): 특성 보유 evolution.abilities.owned 의 4단계 특성 id 가 t4:<특성 id>(칸 풀 무작위)로 — 옛 4단계 특성(evo:·el4:·4단계 히든 uniq:)은 같은 칸 풀의 첫 일반 특성으로, 런 로그 진화 기록 poolTrait(뜬 특성 id·히든) — 109 → 110 변환 SAVE_MIGRATIONS[109](src/saveTrait4.ts).
// 이전: SAVE_FORMAT_VERSION = 109; // C.618 (GDD 5-5 v6.333 우라하라 첫 마주침 안내·첫 품목 고정 반값, 사용자 2026-12-02): 슬롯 공유 shared.wanderer.met(한 번이라도 마주쳤나)·방문 visit.first(선택)·런 로그 우라하라 arrive first(선택)·안내 help.guides 'wanderer-intro'. 108 → 109 변환 SAVE_MIGRATIONS[108](옛 세이브 = 런 로그에 마주침이 있거나 지금 와 있으면 met = true → 안내·고정·반값 없음)
// 이전: SAVE_FORMAT_VERSION = 108; // C.609 (GDD 6-17 v6.311~ 사각 미로, 사용자 2026-12-01·02): 트랙 칸 mazeMemory(고정 던전 → 간 칸·체크포인트) · 원정 중간 저장 branch 새 모양(지금 칸 'x,y'·카드·던전·기억 칸) · 런 로그 map.cards·dungeon·checkpoint(선택). 107 → 108 변환 SAVE_MIGRATIONS[107](mazeMemory {} · 진행 중 옛 갈래 지도 원정 = 귀환 정산)
// 이전: SAVE_FORMAT_VERSION = 107; // C.600 (GDD 6-17 v6.294 자동 흡수 옵션, 사용자 2026-12-01): 트랙 칸 autoAbsorb(고른 속성·능력치) · 런 로그 흡수 기록 auto·autoOptions(선택). 106 → 107 변환 SAVE_MIGRATIONS[106](트랙마다 기본값 = 전부)
// 이전: SAVE_FORMAT_VERSION = 106; // C.597 (GDD 6-17 v6.305 갈래 지도 — 일반 모험 B형): 원정 중간 저장 branch(지도 시드·지금 칸·지나온 칸·자동·고른 타일·소모품 남은 횟수, 선택)·런 로그 원정 기록 map(시드·지나온 칸·자동·자동 고른 수·고른 타일, 선택)·끝 이유 map-clear. 105 → 106 변환 SAVE_MIGRATIONS[105](값 변환 없음 — 옛 바퀴 원정은 바퀴로 이어 감)
// 이전: SAVE_FORMAT_VERSION = 105; // C.595 (GDD 9-1 v6.297 무기 부위 4개, 사용자 2026-12-01): 트랙 칸 weapon = { parts: 손잡이·코등이·칼날·각인 단계(0~10), engraves: 각인 칸(각인 부위 단계로 열림) } — 옛 { level, engraves } 대체 · 런 로그 weapon enhance part(선택). 104 → 105 변환 SAVE_MIGRATIONS[104](옛 강화 단계 → 칼날, 박힌 각인석 → 각인 부위 칸·각인 단계 = 그 칸을 여는 최소 단계, 넘친 각인석 = 가방)
// 이전: SAVE_FORMAT_VERSION = 104; // C.583 (GDD 9-1 v6.269 무기 = 고유 무기, 사용자 2026-11-30): 트랙 칸 weapon(강화 단계·각인 칸)·슬롯 공유 shared.refineStones(제련석)·shared.engraves(각인석 개수)·런 로그 weapon·원정 중간 저장 engraveFinds(선택)·특수던전 기록 refine(선택). 값 규칙 — 장비 보관함에 무기 아이템 없음. 103 → 104 변환 SAVE_MIGRATIONS[103](옛 무기 아이템 = 판매가 골드, 무기 칸 비움, 트랙마다 새 무기)
// 이전: SAVE_FORMAT_VERSION = 103; // C.578 (GDD 9-1 v6.268 전설 = 이름 있는 장비만, 사용자 2026-11-30): 장비 shared.gear.items[].legend(전설 이름 장비 id, 선택)·런 로그 장비 기록 legend(선택)·원정 중간 저장 드롭 roll.legend. 값 규칙 — 전설 장비 = 이름 장비만(특수 효과 없음). 102 → 103 변환 SAVE_MIGRATIONS[102](옛 전설 → 같은 종류 이름 장비 무작위, 무기는 같은 종류 영웅 — 강화 유지)
// 이전: SAVE_FORMAT_VERSION = 102; // C.569 (GDD 9-4 v6.256 모델 없는 펫 삭제, 사용자 2026-11-28): 필드 모양은 그대로, 값 규칙 — 슬롯 공유 펫 shared.pets 에서 pet-belly·pet-guard 를 지우고, pet-seek 는 슬롯의 어느 트랙 종족 설정 pets 에도 없으면(사신만) 지운다. 데리고 가던 칸·원정 중간 저장의 펫 칸은 빈 칸(보상 없음) — 101 → 102 변환 SAVE_MIGRATIONS[101]
// 이전: SAVE_FORMAT_VERSION = 101; // C.568 (GDD 8-5 v6.254 진화 연출 = 묻지 않고 바로 진화 + 3번 터치 취소, 사용자 2026-11-28): 진화 상태 deferrals → cancels(취소 수 — 옛 미루기 수를 옮김)·excluded(배제 목록)·cancelRuns(마지막 취소 뒤 원정 수), choice → pending(연출 차례, forced = 강제 진화)·런 로그 tiers.cancels·진화 기록 cancels — 100 → 101 변환 SAVE_MIGRATIONS[100]
// 이전: SAVE_FORMAT_VERSION = 100; // C.564 (GDD 6-16 v6.246·v6.248 요일던전·입장권 3종, 사용자 2026-11-27): 트랙 칸 tower.tickets(요일던전권·보스전권·토벌전권 + 채운 날·주 — 옛 shared.special.weekStart·used 주 횟수 대체), shared.special = 최고 ★·이긴 수만(키 weekly:<트랙> → daily:<던전 id>), 런 로그 specialRuns mode 'daily'·practice·gear·items(선택)·장비 기록 source 'special'·붕옥 재료 기록 source 'daily'. 99 → 100 변환 SAVE_MIGRATIONS[99](트랙마다 새 입장권 칸 = 처음 열 때 가득, 옛 주간던전 기록 → 요일던전 키)
// 이전: SAVE_FORMAT_VERSION = 99; // C.549 (GDD 5-5 v6.224 우라하라 = 모험 중 마주침, 사용자 2026-11-27): shared.wanderer.lapsSince 삭제, visit.at = 마주친 실제 시각(떠나는 시각 = at + 15분)·원정 중간 저장 wandererMeets·런 로그 원정 기록 wandererMeets·우라하라 기록 lap·cell(선택). 98 → 99 변환 SAVE_MIGRATIONS[98](lapsSince 지움, 옛 '와 있음' 방문은 지금부터 15분 — at = 변환 시각)
// 이전: SAVE_FORMAT_VERSION = 98; // C.533 (GDD 8-2 v6.161 혈·독 블록 = 계열 없는 1종, 마스터AT 2026-11-24 — C.531 허무 블록과 같은 처리): 값 규칙 — 혈·독 블록은 계열 없는 1종(t-blood·t-poison, 옛 혈·독 조·탄·교 t-blood-a·c·b·t-poison-a·c·b 는 없다). 97 → 98 변환 SAVE_MIGRATIONS[97](migrateMergedBlocks — 옛 3종 → 1종 합침, 강화 횟수 그대로, 원정 중간 저장의 빌드·얻은 블록·흡수 후보도). 형식 97 이 이미 배포돼 그 마이그레이션에 얹지 않고 한 단계를 더 올렸다
// 이전: SAVE_FORMAT_VERSION = 97; // C.532 (GDD 8-5 v6.164·v6.165 혈·독 일반 진화 조건, 사용자 2026-11-23): 진화 상태 collapsedReturns(그 단계에서 빈사로 귀환한 원정 수)·dotKills(그 단계에서 지속 피해로 적을 쓰러뜨린 수, 속성 → 수) + 런 로그 전투 기록 dotKill(지속 피해 처치의 속성, 선택)·런 기록 collapsedReturn(선택)·진화 스냅샷 collapsedReturns·dotKills(선택). 96 → 97 변환 SAVE_MIGRATIONS[96](빈사 귀환 수 = 지금 단계에 들어선 뒤 런 로그의 패배 빈사 기록 수, 지속 피해 처치 = 0 — 옛 전투 기록엔 지속 피해의 속성이 없다)
// 이전: SAVE_FORMAT_VERSION = 96; // C.531 (GDD 8-8 v6.160~v6.166 허무 재설계, 사용자 2026-11-24 "재설계는 지금 해." — C.516 되돌림): 값 규칙 — 허무 블록을 다시 가질 수 있다(계열 없는 1종 t-kyo, 옛 허무 조·탄·교 t-kyo-a·c·b 는 없다)·허무 강화 가능 + 런 로그 전투 기록 foeExecutes(허무 적 처형 시도·막은 수, 선택)·lossReason 'executed'·흡수 기록 specialGates 'base'. 95 → 96 변환 SAVE_MIGRATIONS[95](옛 허무 조·탄·교 → 허무 블록 하나로 합침, 원정 중간 저장의 허무 적 흡수 화면에 허무 블록 후보를 돌려줌). 94 → 95 는 이제 허무를 지우지 않는다(형식 95 세이브는 이미 지워져 허무 블록 없이 시작).
// 이전: SAVE_FORMAT_VERSION = 95; // C.516 (GDD 8-2 v6.154 허무 = 적 전용, 사용자 2026-11-21): 필드 모양은 그대로, 값 규칙 — 빌드(트랙·전투 기반별·원정 중간 저장)에 허무(kyo) 블록이 없고 허무 강화도 없다. 94 → 95 변환 SAVE_MIGRATIONS[94](허무 블록 지우고 칸은 비움, 허무 강화 n → 노멀 강화 +n — provisional 마스터 결정. 바시오·허곡 몸·런 로그는 그대로).
// 이전: SAVE_FORMAT_VERSION = 94; // C.508 (GDD 8-5 진화 미루기): 진화 상태 choice(귀환 뒤 [진화] [미루기]를 묻는 중 — 그 원정 몸 상태·runId, 고르기 전에 껐다 켜도 방에서 창을 다시 띄움) — 93 → 94 변환 SAVE_MIGRATIONS[93](묻는 중 아님).
// 이전: SAVE_FORMAT_VERSION = 93; // C.506 (GDD 8-7 1차 추성 '펫 칸 +1'): 슬롯 공유 펫 상태 shared.pets.active2(2번째 펫 칸, 진화체 펫 칸 +1 일 때만) — 92 → 93 변환 SAVE_MIGRATIONS[92](빈 칸 null).
// 이전: SAVE_FORMAT_VERSION = 92; // C.497 (GDD 8-5 진화 미루기·8-8 허무형): 진화 상태 deferrals(그 단계에서 진화를 미룬 수)·런 로그 tiers.deferrals(미루기 기록)·진화 기록 deferrals·스냅샷 deferrals/collapsed(선택) — 91 → 92 변환 SAVE_MIGRATIONS[91](모든 트랙 미루기 0회, 빈 미루기 기록).
// 이전: SAVE_FORMAT_VERSION = 91; // C.470 (GDD v6.097 8-5 아쥬커스 진화체 = 능력치별 모델): 슬롯 필드 lookDex(모델 단위 진화체 도감 발견 '<모델>@<진화체 id>')·런 로그 진화 기록 look(선택) — 90 → 91 변환 SAVE_MIGRATIONS[90](진화체로 정한 칸(히든)은 formDex 로, 모델 칸은 트랙의 지금 외형 + 진화체로 복원, 못 하면 formDex(속성)만 남고 모델은 미발견).
// 이전: SAVE_FORMAT_VERSION = 90; // C.465 (GDD v6.094 12-4 초월자 전투 방식 = 스킨 잠금): 필드 모양은 그대로, 값 규칙 — 초월자 트랙의 전투 기반이 '초월자'면 save.skin 은 그 초월자·그 전투 모드 모델 묶음 안. 89 → 90 변환 SAVE_MIGRATIONS[89](묶음 밖 스킨 → 묶음 첫 모델). 이후 게임 안에서는 입기·기반·모드 바꾸기가 지킨다(테스트 패널 모델 바꾸기는 자유).
// 이전: SAVE_FORMAT_VERSION = 89; // C.460 (GDD v6.088 12-4 이치고 천년혈전): 진화 상태 kit.mode(전투 모드 id — 상태 화면 '전투 모드')·런 로그 전투 기록 kit 의 mode·stanceSwitches·parries·parryFails·breaks(선택 필드) — 88 → 89 변환 SAVE_MIGRATIONS[88](모드가 있는 초월자 트랙의 kit 에 첫 모드 = 기본).
// 이전: SAVE_FORMAT_VERSION = 88; // C.454 (GDD v6.069 12-4 이치고): 런 로그 전투 기록 kit 에 secondEnters(무월 진입)·finals(최후의 월아천충) 선택 필드, 원정 중간 저장 kitMastery(무월수련, 선택) — 87 → 88 변환 SAVE_MIGRATIONS[87](구조 보정 없음, 옛 기록·저장은 0).
// 이전: SAVE_FORMAT_VERSION = 87; // C.446 (GDD v6.055 8절): 능력치 7종 — 모든 능력치 칸(노력치·계승·장비 줄·런 로그)의 속도 spd → 공격속도 aspd + 블록속도 bspd. **옛 세이브는 이어 쓰지 않는다**(사용자 2026-11-13 '세이브 걍 날려') — MIN_LOADABLE_SAVE_FORMAT 도 87. SAVE_MIGRATIONS[86] 은 옛 마이그레이션 시험(legacyGate)만 쓰는 능력치 키 변환. SAVE_FORMAT_VERSION = 86; // C.442 (GDD v6.050 12-4): 런 로그 전투 기록 kit 에 붕옥 해방 모드 modeEnters·modeExits·riskSpent(선택 필드) — 85 → 86 변환 SAVE_MIGRATIONS[85](구조 보정 없음, 옛 기록은 0). C.441 (GDD v6.049 12-4): 초월자 전용 블록 evolution.kit(초월자 id·블록 강화 단계)·초월 조각 shared.transcendShards·런 로그 kitShards(얻음·강화)·전투 기록 kit(반격·흑관·되살아남) — 84 → 85 변환 SAVE_MIGRATIONS[84](이미 있는 초월자 트랙에 강화 0 kit, 조각 0). C.436 (GDD v6.039 12-4): 초월 특성 evolution.transcendentTraits(가진 초월 특성의 초월자 id — 전투 기반과 상관없이 늘 붙음) — 83 → 84 변환 SAVE_MIGRATIONS[83](이미 있는 초월자 트랙에 그 초월자의 초월 특성 칸). C.435 (GDD v6.037 12-4): 초월자 전투 기반 evolution.basis(지금 기반·기반별 빌드 — 초월자/키웠던 캐릭터)·런 로그 basisChanges — 82 → 83 변환 SAVE_MIGRATIONS[82](이미 있는 초월자 트랙 = 지금 합친 빌드를 '초월자' 기반으로, 키웠던 캐릭터 기반은 합체 순간 빌드가 없어 합친 빌드 복사 + 합체 기록의 그때 진화체). C.429 (GDD v6.028 12-4): 초월자 트랙 — 트랙 필드 transcendentId(null = 캐릭터)·진화 상태 final·런 로그 transcendence·합체 기록 baseFactionId — 81 → 82 변환 SAVE_MIGRATIONS[81](이미 얻은 초월자마다 지금 캐릭터 + 합체 기록으로 초월자 트랙).  C.427 (GDD v6.017 6-16): 특수던전 shared.special(주 시작·쓴 입장 수·최고 ★·이긴 수)·런 로그 specialRuns — 80 → 81 변환 SAVE_MIGRATIONS[80](이번 주 새로, 빈 기록). C.425 (GDD v6.014 12-3): 붕옥 개발 hogyoku.level(10단계) → hogyoku.tracks(재료별 강화 트랙 3개, 각 0~50강)·developed 단위 = 강, 런 로그 slotLog.hogyokuDev[].track — 79 → 80 변환 SAVE_MIGRATIONS[79](옛 n단계 → 세 트랙 n×5강, 오른 보너스 보존). C.414 (GDD 244장 2~6): 붕옥 개발 hogyoku.level·developed·resonance·resonatedAt(옛 fed·liberated·liberatedAt·fusionFed 대체)·재료 shared.hogyokuShards·resonanceEssence·런 로그 slotLog.hogyokuDev·hogyokuMaterials — 78 → 79 변환 SAVE_MIGRATIONS[78](해방 = 5단계, 2단계 게이지 비율 → 6~10단계, 남은 결정 돌려줌). C.412 (GDD 243장 1·3): 붕옥 등장 시각 hogyoku.appearedAt·장비 고정 이름 shared.gear.items[].name(낡은 장비) — 77 → 78 변환 SAVE_MIGRATIONS[77](이미 열린 붕옥은 0 = 언제인지 모름, 장비 이름 없음).  C.406 (GDD 241-C 4·6·7): 쇠약 시계 nest.lastMealAt·터치 nest.touch·숨은 모습 보너스 shared.specialLooks — 76 → 77 변환 SAVE_MIGRATIONS[76](쇠약 시계는 지금부터). C.404: 튜토리얼 전용 먹이 shared.food.tutorial(첫 끼니)·온천 nest.spa.soakAt(걸어 들어가 다 앉는 시각) (GDD 241-B 5·4) — 75 → 76 변환 SAVE_MIGRATIONS[75]. C.403 (GDD 241-0): shared.unlocks(기능 해금 — 타일·장비·전투 소모품·본능 수련·번호 쟁탈전·장신구·펫·출정품) 추가 — 74 → 75 변환 SAVE_MIGRATIONS[74](옛 세이브는 이미 쓰던 장비·전투 소모품·장신구·펫·타일·출정품을 열린 채로). C.400: 출정품 칸 shared.sortie·가방 출정품 개수 shared.items·원정 중간 저장 sortie/sortieFinds·런 로그 원정 기록 sortie (GDD 241-D 5) — 73 → 74 변환 SAVE_MIGRATIONS[73](빈 칸 2개). C.397: 장신구 3번째 칸 shared.gear.equipped.acc3 (GDD 241-D 2) — 72 → 73 변환 SAVE_MIGRATIONS[72](빈 칸 null). C.391: 영압 안정도 삭제 — nest.stability·원정 중간 저장 stability·런 로그 진화 기록 stability 지움, 먹이 특식 2종(flesh·purify) 0 (GDD 239장) — 71 → 72 변환 SAVE_MIGRATIONS[71]. C.388: C.388: 런 로그 팔기 기록 sales (GDD 236장 5) — 70 → 71 변환 SAVE_MIGRATIONS[70](빈 목록). C.387: C.387: 같은 먹이 한도 nest.foodStreak(종류별 개수·마지막 시각)·런 로그 vitals 'refuse'(같은 먹이 거절) (GDD 234장 3)·먹이 3유형 12종(shared.food 새 7종 0, 옛 id 그대로)·비선호 연속 nest.dislikeRun (GDD 235장) — 69 → 70 변환 SAVE_MIGRATIONS[69](빈 기록). C.365: C.365: 전투 재시작 — 원정 중간 저장 battleEntry(전투 직전 소모품)·런 로그 battleRestarts (GDD 222장 6) — 68 → 69 변환 SAVE_MIGRATIONS[68](빈 목록). C.363: 도감 정렬 기준 dexSort(진화체 도감·적 도감, GDD 220장 2) — 67 → 68 변환 SAVE_MIGRATIONS[67](기본 정렬). C.361: 노력치 상한 밖 몫 evolution.evFree(튜토리얼 보상, GDD 217장 2) — 66 → 67 변환 SAVE_MIGRATIONS[66](튜토리얼 끝난 이번 생 트랙은 받은 튜토리얼 노력치를 상한 밖으로). C.356: 모험 소모품 바퀴당 1번 — 원정 중간 저장 activeExpedition.lapItems(이번 바퀴 사용함)·런 로그 원정 기록 lapItems (GDD 212장 2·5) — 65 → 66 변환 SAVE_MIGRATIONS[65](구조 보정 없음). C.354: 런 로그 수련권 획득 기록 trainingTickets (GDD 216장 3) — 64 → 65 변환 SAVE_MIGRATIONS[64](빈 목록). C.330: 적 도감 enemyDex(슬롯 하나에 하나, 적 id → { seen, kills, where, firstAt })·런 로그 원정 기록 kills (GDD 200장 4~6) — 63 → 64 변환 SAVE_MIGRATIONS[63](런 로그에서 채움). C.326: 캐릭터 이름(name, null = 아직 안 정함 → 이어할 때 한 번 이름·성별 창)·슬롯 기록 slotLog.identities·런 로그 원정 기록 name (GDD 199장 6~8) — 62 → 63 변환 SAVE_MIGRATIONS[62]. C.311: 이어 하지 못한 원정 실패 정산 — 런 로그 runs endReason 'abandoned'·abandoned 이유, 원정 중간 저장 leftAtMs(나간 시각) (GDD 192장 1) — 61 → 62 변환 SAVE_MIGRATIONS[61](구조 보정 없음). C.227: 특성 상점 탈착 특성 — 보유 shared.traits · 끼운 칸 evolution.abilities.detached (GDD 150장 3·6) — 60 → 61 변환 SAVE_MIGRATIONS[60]. C.226: 4단계 진화 = 3단계 특성 → 4단계 특성(el4:·evolution.abilities.pending, enhanced 폐기)·히든 통로/망한 진화체/실패형 특성 (GDD 149장) — 59 → 60 변환 SAVE_MIGRATIONS[59]. C.225: 특성 = 3·4단계 진화 때만 1개·같은 루트 강화(evolution.abilities.enhanced)·받으면 영구(칸 = 보유 전부) (GDD 147·148장) — 58 → 59 변환 SAVE_MIGRATIONS[58]. C.220: 진화 5단계 → 4단계 (GDD 142장 9·126장) — 옛 5단계 → 같은 속성·타입 4단계 + 아란칼화/만해 구상화 깬 것으로, 옛 4단계 히든 → 가장 가까운 새 4단계, 특성 보유·칸(evolution.abilities), 단계 기록 faints·longAbsences·hunterRuns·practices·ascended — 57 → 58 변환 SAVE_MIGRATIONS[57]. C.223: 상점 회복 물건 하루 판매 기록(shared.shopDaily, GDD 145장 4)·튜토리얼 온천 표시(nest.spa.fast, 145장 1)·런 로그 homeHeals kind 'evolution'·'item'(145장 2·144장 3) — 56 → 57 변환 SAVE_MIGRATIONS[56]. C.213: 희귀 특성 삭제 — 가진 희귀 특성(t-<속성>-rare)은 같은 속성 강화 1단계로 (GDD 136장 1) — 55 → 56 변환 SAVE_MIGRATIONS[55]. C.198: 홈 체력 nest.hpFraction·온천 nest.spa·런 로그 homeHeals (GDD 123장 2·4) — 54 → 55 변환 SAVE_MIGRATIONS[54]. C.195: 원정 임시 타일(activeExpedition.tempHand·tempCells·tempLog)·영구 타일 굴림(permTile)·런 로그 continueRun (GDD 121장 4·5). C.193: 대기 보상 장비 — 런 로그 idle.gear·장비 기록 source 'idle' (GDD 119장 5). C.188: 슬롯 성별(gender)·런 로그 원정 기록 gender (GDD 114장). C.184: 노멀 skill 특성(노멀 조·탄·교) 보유·슬롯에서 정리 — 기본 블록이 그 역할 (GDD 111장 2). C.177: 원정 이어 오는 체력(activeExpedition.hpFraction, GDD 107장)·장비 합계 발동 효과(gear.active)·런 로그 전투 startHp·itemUsed·gearUses (GDD 105장 수정·107장). C.181: 둥지 먹이 한도 feedCount·lastFedAt, 런 로그 vitals 'spit' (GDD 109장 6). C.179: 장비 화면 소모품 칸(shared.battleItem, GDD 108장 3번). C.178: 슬롯 설정(settings, GDD 103장 5). C.175: 둥지 tired·collapsed·dead·cureOnReturn·bond·bondDay·bondToday, 런 로그 vitals, weakened 뜻 바뀜(패배 쇠약 → 배부름 쇠약) (GDD 102장). C.167: 해방 블록 슬롯(build.liberation) 폐지 (GDD 98장 B). C.150: 장비(shared.gear)·런 로그 gear (GDD 91장). C.147: 대기 모드 받을 보상(idlePending, GDD 92장)·같은 속성 흡수 = 강화만(94장 B — 중복 노멀 특성 정리). C.144: 펫(shared.pets)·런 로그 pets (GDD 90장). C.140: 타일 덱 삭제 → 배치 프리셋(tiles.presets)·보관함 소모품(shared.items)·우라하라(shared.wanderer)·런 로그 wanderer·idle (GDD 85장 5·6·11번, 86장). C.136(40): 빌드 속성 강화 횟수(build.enhance)·런 로그 흡수 enhance, 막기·회복 속성 특성 삭제 (GDD 84장 7·8번). C.134(39): 빌드 해방 블록 슬롯(build.liberation)·런 로그 전투 liberationUses·liberationChains (GDD 83장). C.133(38): 둥지 돌봄 요청(careRequest·nextCareAt)·런 로그 care (GDD 82장). C.120(37): 타일 보관·도움말 안내·런 로그 tutorialRewards·구매 기록 result

/** 이 형식보다 옛 세이브는 열지 않는다("이전 버전 세이브라 이어서 할 수 없다. 새로 시작한다.").
 *  C.120(형식 37)~C.195(형식 54)는 마이그레이션 없이 형식과 같이 올렸다(GDD 61장). **C.198 부터 54 로 고정** — 형식이 오르면 SAVE_MIGRATIONS 가 54 세이브부터 한 단계씩 올린다 (GDD 123장 6) */
export const MIN_LOADABLE_SAVE_FORMAT = 87; // C.446 (2026-11-13 사용자 지시 '세이브 걍 날려, 새로 하는 거에만 적용'): 형식 87 부터 새로 시작 — 86 이하 세이브는 열지 않고 saveSlots.archiveOldSaves 가 백업 키로 옮긴다. 옛 54 고정 규칙(C.198)의 예외.
/** 옛 마이그레이션 코드(형식 54 → 지금)가 시작하는 형식. 게임 문턱(MIN_LOADABLE_SAVE_FORMAT)과 별개 — 시험(legacyGate)이 문턱을 내렸을 때만 쓴다 */
export const LEGACY_MIGRATION_FLOOR = 54;
// 이전: MIN_LOADABLE_SAVE_FORMAT = 54; // C.198: 54 고정(이후 형식은 마이그레이션, GDD 123장 6). C.195: 형식 54 와 같이 올림. C.193: 형식 53 과 같이 올림. C.188: 형식 52 와 같이 올림. C.184: 형식 51 과 같이 올림. C.177: 형식 50 과 같이 올림. C.181: 형식 49 와 같이 올림. C.179: 형식 48 과 같이 올림. C.178: 형식 47 과 같이 올림. C.175: 형식 46 과 같이 올림. C.167: 형식 45 와 같이 올림. C.150: 형식 44 와 같이 올림 (C.147: 43, C.144: 42, C.140: 41) (GDD 61장, 마이그레이션 없음)

/** 실제로 쓰는 문턱. 게임은 늘 MIN_LOADABLE_SAVE_FORMAT 이고, 남겨 둔 옛 마이그레이션 코드(형식 1~36)를 시험할 때만 테스트가 1 로 내린다(tests/helpers/legacyGate.ts, C.120) */
export const saveFormatGate = { min: MIN_LOADABLE_SAVE_FORMAT };

/** 세이브 형식 번호가 이 버전에서 열리는가: ok / old(문턱보다 옛것) / newer(이 버전보다 새것) / invalid(번호가 이상함) */
export type SaveFormatStatus = 'ok' | 'old' | 'newer' | 'invalid';
export function saveFormatStatus(format: unknown, min: number = saveFormatGate.min, current: number = SAVE_FORMAT_VERSION): SaveFormatStatus {
  if (typeof format !== 'number' || !Number.isInteger(format) || format < 1) return 'invalid';
  if (format > current) return 'newer';
  return format < min ? 'old' : 'ok';
}

/** 이어하기가 바로 열 화면 키 (GDD 19-3, 형식 13). 원정 중이면 'expedition'(전투 중이었으면 14-1 대로 전투 직전), 아니면 'room' */
export type ScreenKey = 'room' | 'expedition';
export const SCREEN_KEYS: readonly ScreenKey[] = ['room', 'expedition'];

export interface SaveMeta {
  format: number;
  balanceVersion: number;
  /** 세이브를 시작한 패치 (docs/dev-log.md 소절) */
  startPatch: string;
}

export function newSaveMeta(): SaveMeta {
  return { format: SAVE_FORMAT_VERSION, balanceVersion: BALANCE_VERSION, startPatch: PATCH_LABEL };
}

/** 슬롯 설정 값 (C.178): 항목 id → 참/거짓·0~100. 어떤 항목이 있는지는 화면(settingsScope.ts)이 정한다 */
export type SlotSettingsData = Record<string, boolean | number>;

export interface SaveData {
  meta: SaveMeta;
  /** 선택한 종족 id (src/data/factions). 게임 시작 때 고른다 (GDD 12장) */
  factionId: string;
  /** 초월자 트랙이면 그 초월자 id, 호로·사신 같은 캐릭터 트랙이면 null (GDD 12-4 v6.028, 형식 82). 트랙이 무엇을 하는지는 trackRulesOf(트랙 종류 설정)로만 읽는다 */
  transcendentId: string | null;
  /** 둥지 상태: 허기·컨디션 (GDD 7장) */
  nest: NestState;
  /** 흡수 빌드: 가진 특성과 슬롯·장착 순서 (GDD 4장). 속성·특성은 임시 데이터 */
  build: BuildState;
  /** 진화 상태 (GDD 20-5, 형식 14): 단계·진화 경로·이 단계 걸음/흡수 속성/행동 기록·노력치·고유 특성. 수치·데이터는 임시 */
  evolution: EvolutionState;
  /** 진화체 도감 해금 목록 (진화체 id). 한 번 진화한 진화체가 해금된다 (C.11) */
  formDex: string[];
  /** 모델 단위 진화체 도감 발견 (GDD 8-5 v6.096, C.470 — 형식 91): '<모델 id>@<진화체 id>'(예 'wyrm@t3:water' = 거미형 물 색). 종족 설정 tierLooks[단계].lookUnit 단계만. 옛 세이브엔 없음 = [] */
  lookDex?: string[];
  /** 보유 타일 수량과 원정에 가져갈 덱 (GDD 6장). 시작 구성은 임시 */
  tiles: TileStock;
  /** 히든 조건용 영구 기록 */
  runLog: RunLog;
  /** 칭호 해금 목록 (C.14, 형식 8): 한 번 해금하면 영구. 해금 시각·시점·스냅샷 포함 */
  titles: UnlockedTitle[];
  /** 단 칭호 id (GDD 11-3, 형식 143 — 슬롯 공유). 안 달았으면 칸 없음. 규칙은 titleWear.ts */
  titleWorn?: string;
  /** 원정 중간 저장 (GDD 14-1, C.13). 완료된 런 로그와 섞이지 않는 별도 영역. 원정이 끝나면(귀환·패배) 비운다 */
  activeExpedition: ExpeditionSnapshot | null;
  /** 도움말 플래그 (C.19, 형식 11): 첫 플레이 튜토리얼을 봤는가. 이전 세이브는 false 로 올려 한 번 보여 준다 */
  help: HelpState;
  /** 슬롯 설정 (GDD 103장 5, C.178, 형식 46): 이 슬롯에서만 공통 설정보다 우선하는 항목(src/ui/settingsScope.ts SLOT_SETTING_KEYS). null = 공통을 따름. 트랙과 무관(슬롯 하나에 하나) */
  settings: SlotSettingsData | null;
  /** 성별 (GDD 114장, C.188, 형식 52): 슬롯(캐릭터)마다 하나, 기본 남성. 설정 [이 슬롯]에서 바꾼다. 외형이 갈리는 단계는 종족 설정 genderLookFromTier */
  gender: Gender;
  /** 캐릭터 이름 (GDD 199장 6~8, C.326, 형식 63): 슬롯(캐릭터)마다 하나, 두 트랙 공용. 규칙 = engine/playerName.ts. null = 아직 안 정함(옛 세이브) — 이어할 때 한 번 이름·성별 창 */
  name: string | null;
  /** 마지막으로 보던 화면 키 (GDD 19-3, 형식 13). 화면 키만 저장하고 화면 상태는 저장하지 않는다(원정 지점은 activeExpedition 이 갖고 있다) */
  lastScreen: ScreenKey;
  /** 등급전 상태 (GDD 21장, 형식 15): 번호 사다리·재도전 대기·전적 + 등급 이력(history, 환생해도 유지할 자리 — 22-2 해방 자격) */
  rank: RankState;
  /** 슬롯 공유 자원 (GDD 22-3, 형식 15·16·17): 두 트랙이 함께 쓰는 재화 — 영혼 결정, 먹이(23-1), 골드(23-4)·영옥(25-1), 튜토리얼 보상 수령 기록(23-3), 도감 보상 수령 기록(24-3) */
  shared: SharedState;
  /** 마지막 접속 시각(ms, GDD 24-1, 형식 17): 저장할 때마다 갱신. 다시 열 때 이 시각부터 꺼 둔 시간만큼 허기가 오른다. 시계를 되돌려도 줄지 않는다 */
  lastSeenAt: number;
  /** 대기 모드 받을 보상 (GDD 92장 3번, C.147, 형식 43): 꺼 둔 시간을 쌓아 두었다가 [받기] 때 한 번에 지급. 받기 전에 또 꺼 두면 시간을 더하고 합계 최대 maxHours. null = 쌓인 것 없음 */
  idlePending: IdlePending | null;
  /** 대기 보상 남긴 장비 수 (GDD 3-8 v6.505, C.777, 형식 131): [받기] 때 가방이 차서 못 받은 장비 — 자동 판매하지 않고 남겨 두었다가 다음 [받기] 때 가방 빈 칸만큼 받는다(등급·★ 은 받을 때 굴림). 24시간 한도·새로 쌓이는 보상과 상관없다 */
  idleGearHeld: number;
  /** 해방 수련 (GDD 22-4·22-5, 형식 18): 수련치·수련권(이 트랙의 원정 귀환으로만)·종목별 승리 수·완료 여부. 완료는 등급 이력처럼 환생해도 유지할 자리 */
  training: TrainingState;
  /** 입고 있는 스킨 id (GDD 25-1·26-5, 형식 19). null = 진화체 그림 그대로. 이 종족이 입을 수 있는 스킨이 아니면 null 로 고친다 */
  skin: string | null;
  /** 환생 (GDD 22-1·22-7, 형식 20): 환생 횟수·누적 계승 노력치. 환생해도 남는다 */
  rebirth: RebirthState;
  /** 착용한 꾸밈 (GDD 25-9, 형식 24): 분류(오라·색조·발밑·공격 이펙트 색·블록 바·기기 껍데기·이름표 테)마다 품목 id 하나. 스킨은 skin. 보유(shared.cosmetics)한 것만 */
  wear: WearState;
  /** 원정 난이도 (GDD 32-1, 형식 29): 연 ★ 최대(n단계에 처음 닿으면 ★n, 영구 — 환생해도 유지)·마지막으로 고른 ★. 트랙마다 */
  difficulty: DifficultyState;
  /** 일반 모험 진행 (GDD 6-1·6-9 v6.405, C.678 — 형식 118): 스테이지마다 깬 난이도·영옥 받은 난이도·마지막 고른 스테이지·챕터 맵에서 본 챕터. 트랙마다, 환생해도 유지 */
  adventure: AdventureState;
  /** 무한 모험 기록 (C.738, 형식 126 — GDD 6-18): 열린 최고 난이도 · 난이도별 최고 바퀴·보스 처치 */
  endless: EndlessState;
  /** 도전의 탑 (GDD 36장 9번, 형식 30): 깬 최고 층. 트랙마다, 환생해도 유지(기록) */
  tower: TowerState;
  /** 고유 무기 (GDD 9-1 v6.269, C.583 — 형식 104): 그 트랙 캐릭터의 무기 강화 단계·각인 칸. 진화·환생에도 남는다(트랙마다, 임시) */
  weapon: WeaponState;
  /** 자동 흡수 옵션 (GDD 6-17 v6.294 ③, C.600 — 형식 105): 흡수할 속성·능력치. 트랙마다, 기본 = 전부 */
  autoAbsorb: AutoAbsorbOptions;
  /** 자동 블록 (GDD 6-17 자동 진행 ②, C.731 — 형식 123): 자동 진행 전투에서 블록을 자동으로 쓰나. 트랙마다, 기본 켜기 */
  autoBlocks: boolean;
  /** 고정 던전 기억 (GDD 6-17 ⑪·⑫, C.609 — 형식 108): 던전 id → 이미 간 칸('x,y', 지도에 보임)·체크포인트에서 귀환했으면 그 칸(다음에 거기서 이어 감). 무작위 던전은 안 남김 */
  mazeMemory: Record<string, MazeMemory>;
  /** 보스 도감 (GDD 25-3, 형식 22): 보스 id → 처치 수·첫 처치 시각. 세이브 하나에 하나(도감처럼 트랙 구분 없음) */
  bossDex: Record<string, BossDexEntry>;
  /** 적 도감 (GDD 200장, C.330, 형식 64): 적 id → 만난 수·잡은 수·처음 만난 곳. 슬롯 하나에 하나(두 트랙 공용), 환생해도 그대로. 구조 = engine/enemyDex.ts */
  enemyDex: EnemyDex;
  /** 도감 정렬 기준 (GDD 220장 2, C.363, 형식 68): 진화체 도감·적 도감 정렬 버튼에서 고른 기준. 슬롯 하나에 하나. 구조 = engine/dexSort.ts */
  dexSort: DexSortState;
  /** 지금 키우지 않는 캐릭터 트랙 (GDD 22-3, 형식 23). 슬롯 = 캐릭터 트랙 최대 2(지금 트랙은 위 평평한 필드 TRACK_KEYS, 나머지는 여기) + 공유 + 붕옥 + 초월자 도감.
   *  트랙 전환은 둘을 맞바꾼다(switchTrack). 형식을 올릴 때 트랙 필드를 바꾸면 여기 트랙도 같이 올린다(forEachTrack) */
  otherTracks: TrackData[];
  /** 투트랙 개방 알림 (형식 23): 새로 열린 트랙 종족 id — 방에 들어가면 한 번 알리고 비운다 */
  trackNotice: string | null;
  /** 붕옥 (GDD 22-3, 형식 23): 탭 개방·1단계 게이지·해방·2단계 게이지 */
  hogyoku: HogyokuState;
  /** 초월자 도감 (GDD 22-3, 형식 23): 합체로 얻은 초월자(전시). 슬롯 단위, 합체해도 남는다 */
  transcendentDex: TranscendentEntry[];
  /** 슬롯 단위 런 로그 (GDD 9장·22-3, 형식 23): 합체·트랙 개방 기록 */
  slotLog: SlotLog;
  /** 기기 기록 (GDD 27장, 형식 25): 다마고치 모드 뒷면 기록 판 — 세이브를 만든 시각(처음 시작한 날·제조 번호)·켜 두고 논 시간. 슬롯 단위 */
  machine: MachineRecord;
}

export interface DifficultyState {
  /** 연 난이도 최대 (1~MAX_EXPEDITION_DIFFICULTY). 최고 도달 단계 번호와 같고, 마지막 단계면 '다 키운 몸' ★ 까지 (GDD 6-8 v6.367) */
  unlocked: number;
  /** 마지막으로 고른 난이도 (기록용·표시용; 기본 선택은 내 단계 = 권장) */
  last: number;
  /** 연속 클리어 (GDD 32-1 10번): 어느 ★를 몇 번 연속으로 클리어(귀환)했나. 지거나 다른 ★로 떠나면 0. 스토리 화는 세지 않는다 */
  streak: { star: number; count: number };
}

export interface TowerState {
  /** 깬 최고 층 (0 = 아직 없음, 1~TOWER_FLOORS) */
  best: number;
  /** 특수던전 입장권 (C.564, GDD 6-16 v6.248 — 트랙마다, 환생해도 유지): 요일던전권·보스전권·토벌전권 + 채운 날·주 */
  tickets: SpecialTickets;
}

/** 탑 상태 보정: best 는 0~꼭대기 정수 */
export function sanitizeTower(raw: unknown): TowerState {
  const r = (isRec(raw) ? raw : {}) as Partial<Record<keyof TowerState, unknown>>;
  const b = typeof r.best === 'number' && Number.isFinite(r.best) ? Math.floor(r.best) : 0;
  return { best: Math.min(TOWER_FLOORS, Math.max(0, b)), tickets: sanitizeTickets(r.tickets) };
}

export interface MachineRecord {
  /** 세이브를 만든 시각(ms). 형식 25 이전 세이브는 기록에 남은 가장 이른 시각 */
  createdAt: number;
  /** 화면을 켜 두고 논 시간(ms). 형식 25 이전은 0부터 센다 */
  playMs: number;
}

/** 트랙 하나의 꾸밈 착용 (GDD 25-9): 분류 → 품목 id. 없는 분류 = 기본 */
export type WearState = Partial<Record<WearCategory, string>>;

/** 캐릭터 트랙 하나가 가진 것 (GDD 22-3): 키우기(진화·특성·등급·환생·원정·수련)는 각자. 나머지 SaveData 필드는 슬롯 공유 */
export const TRACK_KEYS = ['factionId', 'transcendentId', 'nest', 'build', 'evolution', 'runLog', 'activeExpedition', 'lastScreen', 'rank', 'training', 'skin', 'rebirth', 'wear', 'difficulty', 'adventure', 'endless', 'tower', 'weapon', 'autoAbsorb', 'autoBlocks', 'mazeMemory'] as const;

/** 고정 던전 하나의 기억 (GDD 6-17 ⑫·⑪) */
export interface MazeMemory {
  known: string[];
  checkpoint: string | null;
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
export type TrackKey = (typeof TRACK_KEYS)[number];
export type TrackData = Pick<SaveData, TrackKey> & {
  /** 이 트랙에서 떠난 시각(ms): 돌아오면 그동안의 허기가 오른다 (GDD 24-1 과 같은 계산) */
  parkedAt: number;
};

export interface HogyokuState {
  /** 붕옥이 등장했나 = 붕옥 탭·방 붕옥 아이콘이 열렸나 (GDD 243장 1: 어느 종족이든 스토리 모험 3챕터 보스를 처음 잡으면(C.734), 영구) */
  tabOpen: boolean;
  /** 등장했다는 알림을 아직 안 보였나 (등장 컷은 안내 카드 hogyoku-appear) */
  tabNotice: boolean;
  /** 등장한 시각(ms). 옛 세이브에서 이미 열린 것은 0, 아직이면 null */
  appearedAt: number | null;
  /** 붕옥 강화 트랙 (GDD 12-3 v6.014, 형식 80): 재료 id → 지금 강(0~trackMax). 1~trackHalf강 = 반각성(등장)부터, 그 위 = 공명부터.
   *  개발 % = 세 트랙 평균 ÷ trackMax. 합체하면 트랙마다 afterFusionLevel(30강)로 (31~50강 진행만 0, GDD 12-4 v6.017) */
  tracks: HogyokuCost;
  /** 지금까지 올린 강 수 합 (영구 능력치 +0.1%씩 — 합체로 트랙이 내려가도 줄지 않는다). 형식 80 변환 = 옛 단계 1개 = 10강 몫(1%)으로 보존 */
  developed: number;
  /** 공명 (GDD 244장 2): 두 종족 모두 스토리 모험 3챕터 보스를 잡았다(C.734) — 6~10단계·합체가 열린다. 처음 한 번, 영구 */
  resonance: boolean;
  /** 공명한 시각. 옛 세이브에서 이미 공명한 것으로 친 경우 0, 아직이면 null */
  resonatedAt: number | null;
}

export interface TranscendentEntry {
  id: string;
  at: number;
  /** 몇 번째 합체로 얻었나 */
  fusionIndex: number;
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

export interface BossDexEntry {
  kills: number;
  firstAt: number;
}

export function sanitizeBossDex(raw: unknown): Record<string, BossDexEntry> {
  const out: Record<string, BossDexEntry> = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    const e = (v ?? {}) as { kills?: unknown; firstAt?: unknown };
    if (isBossId(id) && nonNegInt(e.kills) > 0) out[id] = { kills: nonNegInt(e.kills), firstAt: nonNegInt(e.firstAt) };
  }
  return out;
}

/** 튜토리얼 보상 수령 1건 (GDD 23-3) */
export interface TutorialClaim {
  goalId: string;
  at: number;
}

export interface SharedState {
  /** 고순도 윤활제(세공 재료, 옛 키 이름 = 영혼 결정). 사냥 드롭·우라하라 (GDD 12-3 v6.015). 슬롯 공유 */
  soulCrystals: number;
  /** 혼백 여과기(정제 재료, 옛 키 이름 = 붕옥 파편). 사냥 드롭·우라하라. 슬롯 공유 */
  hogyokuShards: number;
  /** 영압 결정(주입 재료, 옛 키 이름 = 공명의 정수). 사냥 드롭·우라하라. 슬롯 공유 */
  resonanceEssence: number;
  /** 초월 조각 (GDD 12-4 v6.048, C.441 — 형식 85): 초월자 트랙이 이긴 전투마다 얻는 재료(일반 1·강적 3·보스 8, provisional). 초월자 전용 블록 강화에 쓴다. 슬롯 공유 */
  transcendShards: number;
  /** 제련석 (GDD 9-1 v6.269, C.583 — 형식 104): 고유 무기 강화 재화(골드와 같이). 이름은 종족 설정 refineStoneName. 요일던전 장비 재료 던전·보스전·토벌전 보상. 슬롯 공유 */
  refineStones: number;
  /** 각인석 (GDD 9-1 v6.269, C.583 — 형식 104): 각인석 id('eg:<특수 효과>:<등급>') → 개수. 고유 무기 각인 칸에 박아 쓴다(박은 것은 여기서 빠짐). 강적·보스 드롭·우라하라. 슬롯 공유 */
  engraves: Record<string, number>;
  /** 먹이 종류별 보유 개수 (GDD 23-1, 형식 16). 상한 9, 시작 간식 5·보통 3 */
  food: FoodStock;
  /** 일반 재화 '골드' (GDD 23-4, 형식 16, v5.11 옛 이름 영전 — 키는 그대로): 원정 전투 승리·보물·갈림길로 얻고 원정 상인에게 쓴다(C.57, GDD 25-5). 상점은 준비 중 */
  tradeCoins: number;
  /** 꾸밈 재화 '영옥' (GDD 25-1 v5.11, 형식 17): 한 번만 받는 달성 보상(도감 이정표 등)에서만 */
  jade: number;
  /** 튜토리얼 보상 수령 기록 (GDD 23-3, 형식 16): 트랙(종족 id)마다 받은 목표 */
  tutorials: Record<string, TutorialClaim[]>;
  /** 도감 보상 수령 기록 (GDD 24-3, 형식 17): 받은 이정표 id. 도감은 세이브 하나에 하나라 트랙 구분 없음 */
  dexRewards: TutorialClaim[];
  /** 산 타일 덱 칸 (형식 24): 0~2, 영구. 원정 덱 = 기본 8 + 이 값 */
  deckSlots: number;
  /** 보유한 꾸밈 품목 id (형식 24, 스킨 = skin-<id>). 두 트랙이 같이 쓴다 — 착용은 트랙마다(wear·skin) */
  cosmetics: string[];
  /** 보관함 소모품 (GDD 86장 4번, 형식 41): 품목 id → 개수. 상점 정화제·각성제와 상인 소모품은 사면 여기 쌓이고 보관함에서 쓴다(inventory.ts) */
  items: Record<string, number>;
  /** 우라하라 (GDD 85장 5번, 형식 41): 지난 방문 뒤 바퀴 수·지금 와 있는 상인(숨은 티어·품목). 슬롯 공유 */
  wanderer: WandererState;
  /** 펫 (GDD 90장, 형식 42): 가진 펫·친밀도 바퀴·데리고 다니는 펫·첫 진화 선물. 슬롯 공유(진화·환생·트랙 바꿈에도 그대로) */
  pets: PetState;
  /** 장비 (GDD 91장, 형식 44): 가진 장비·강화·장착 5칸. 슬롯 공유(진화·환생·트랙 바꿈에도 그대로) */
  gear: GearState;
  /** 장비 화면 소모품 칸 (GDD 108장 3번, 형식 48): 전투용 소모품 품목 id(없으면 null). 전투 [소모품 사용]이 이것을 쓴다. 개수가 0 이어도 칸에 남는다 */
  battleItem: string | null;
  /** 상점 회복 물건 하루 판매 (GDD 145장 4, 형식 57): 기기 날짜(dayKey) · 그날 품목별 산 수. 날짜가 바뀌면 새로 센다 */
  shopDaily: ShopDaily;
  /** 특성 상점에서 산 탈착 특성 id (GDD 150장 3, 형식 61): 한 번 사면 계속 보유, 두 트랙이 같이 가진다. 끼운 칸은 트랙의 evolution.abilities.detached */
  traits: string[];
  /** 출정품 칸 (GDD 241-D 5, 형식 74): 칸마다 품목 id(없으면 null). 모험 출발 때 칸마다 1개 소모 → 그 원정 효과. 개수가 0 이어도 칸에 남는다 */
  sortie: (string | null)[];
  /** 숨은 모습 보너스를 받은 기록 (GDD 241-C 4, 형식 77): '<종족 id>:<숨은 모습 id>'. 세이브 전체에서 처음 1번만 주므로 슬롯 공유(환생·두 번째 트랙에도 다시 안 줌) */
  specialLooks: string[];
  /** 기능 해금 (GDD 241-0, 형식 75): 열린 기능 → 열린 시각. 슬롯 공유·한 번 열리면 영구. 판정은 engine/unlocks */
  unlocks: UnlockState;
  /** 특수던전 주간던전·보스전 (GDD 6-16 v6.017, C.427, 형식 81): 이번 주 시작·쓴 입장 수·이긴 최고 ★·이긴 수. 슬롯 공유(재료·골드가 슬롯 공유라 한 주 한도도 슬롯 하나) */
  special: SpecialDungeonState;
}

export interface ShopDaily {
  day: string;
  bought: Record<string, number>;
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
  return { soulCrystals: 0, hogyokuShards: 0, resonanceEssence: 0, transcendShards: 0, refineStones: 0, engraves: {}, food: newFoodStock(), tradeCoins: 0, jade: 0, tutorials: {}, dexRewards: [], deckSlots: 0, cosmetics: freeCosmeticIds(), items: {}, wanderer: newWandererState(), pets: newPetState(), gear: newGearState(), battleItem: null, shopDaily: { day: '', bought: {} }, traits: [], sortie: newSortieSlots(), unlocks: newUnlockState(), specialLooks: [], special: newSpecialState() };
}

const nonNegInt = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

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
    traits: Array.isArray(r.traits) ? [...new Set(r.traits.filter((id): id is string => typeof id === 'string' && getDetachTrait(id) !== undefined))] : [],
    sortie: sanitizeSortie(r.sortie),
    unlocks: sanitizeUnlocks(r.unlocks),
    specialLooks: Array.isArray(r.specialLooks) ? [...new Set(r.specialLooks.filter((x): x is string => typeof x === 'string'))] : [],
    special: sanitizeSpecial(r.special),
  };
}

/** 상점 하루 판매 기록 정리: 날짜 글자 + 회복 물건 id 의 1 이상 정수만 */
function sanitizeShopDaily(raw: unknown): ShopDaily {
  const r = isRec(raw) ? raw : {};
  const b = isRec(r.bought) ? r.bought : {};
  return { day: typeof r.day === 'string' ? r.day : '', bought: Object.fromEntries(BATTLE_ITEM_IDS.map((id) => [id, nonNegInt(b[id])] as const).filter(([, n]) => n > 0)) };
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

/** 지금 캐릭터가 이 먹이를 먹으면 반응 (GDD 235장 2·3): 진화체 속성의 선호·비선호(일반 먹이), 싸구려 = 억지로 */
export function foodReactionFor(save: Pick<SaveData, 'evolution'>, food: FoodId): FoodReaction {
  return foodReactionOf(food, playerElementsOf(save.evolution));
}

/** 둥지에서 먹이 주기 (GDD 23-1): 그 먹이가 있어야 먹일 수 있고, 하나 쓴다. 없으면 null (아무것도 바뀌지 않는다).
 *  C.915 (GDD 3-5 v6.631): 옛 한도(10분 3개 뱉음·같은 먹이 2개 거절·배부름 가득 거절) 삭제 — 늘 먹는다. 배부름이 가득한 채로 먹이면 과식 셈,
 *  nest.overfeed.freeTimes 번 넘게 먹이면 'overfed'(교감 −·다음 모험 최대 체력 −, 런 로그 vitals 'overfed') */
export function feedNest(save: SaveData, food: FoodId, nowMs: number = Date.now()): 'ate' | 'overfed' | null {
  if (save.nest.dead) return null;
  if ((save.shared.food[food] ?? 0) <= 0) return null;
  const r = feedFood(save.nest, food, nowMs, foodReactionFor(save, food));
  applyTrackRiskFloor(save); // 먹이 리스크 감소도 최솟값 밑으로 안 감 (GDD 12-4 v6.054)
  if (r === 'overfed') logVital(save, { at: nowMs, kind: 'overfed', food });
  takeFood(save.shared.food, food);
  return r;
}

/** 배부름이 가득인가 (GDD 243장 6): 화면 배부름(100 − 허기, 반올림)이 100 — 더 먹여도 넘치기만 한다 */
export function isFullyFed(nest: Pick<NestState, 'hunger'>): boolean {
  return Math.round(100 - nest.hunger) >= 100;
}

/** 튜토리얼 보상 1건의 실제 지급량 (먹이는 상한까지만) */
export interface TutorialGrant {
  goal: TutorialGoalDef;
  food: [FoodId, number][];
  /** 골드 (C.611 — 튜토리얼 중 채워지는 목표의 먹이 보상 대신) */
  gold?: number;
  /** 영옥 (GDD 25-9: 목표마다 +1) */
  jade: number;
}

/** 지금 트랙(종족)에서 새로 이룬 튜토리얼 목표를 판정해 보상을 준다 (GDD 23-3). 자동 판정·자동 지급 — 화면은 돌려준 목록으로 토스트를 띄운다.
 *  기존 세이브는 처음 부를 때 이미 이룬 목표를 한꺼번에 받는다 */
export function claimTutorialGoals(save: SaveData, nowMs: number = Date.now(), defs: readonly TutorialGoalDef[] = TUTORIAL_GOALS): TutorialGrant[] {
  const claims = (save.shared.tutorials[save.factionId] ??= []);
  const fresh = newlyAchieved(defs, claims.map((c) => c.goalId), {
    factionId: save.factionId, tutorialSeen: save.help.tutorialSeen, runLog: save.runLog, tierIndex: save.evolution.tierIndex, everRanked: save.rank.history.everRanked, trainingCompleted: save.training.completed, rebirths: save.rebirth.count,
  });
  return fresh.map((goal) => {
    claims.push({ goalId: goal.id, at: nowMs });
    const food: [FoodId, number][] = [];
    for (const [id, n] of Object.entries(goal.reward.food ?? {}) as [FoodId, number][]) food.push([id, addFood(save.shared.food, id, n)]);
    const gold = goal.reward.gold ?? 0;
    save.shared.tradeCoins += gold;
    // 영옥 (GDD 25-9): 목표 하나마다 +1 (기존 보상은 그대로)
    const jade = BALANCE.shop.tutorialJade;
    save.shared.jade += jade;
    return { goal, food, jade, ...(gold > 0 ? { gold } : {}) };
  });
}

/** 도감 보상 1건의 실제 지급량 (먹이는 상한까지만) */
export interface DexGrant {
  milestone: DexMilestoneDef;
  food: [FoodId, number][];
  jade: number;
}

/** 도감 등록 수 (GDD 24-3): 진화체 도감 = 해금한 진화체, 칭호 도감 = 해금한 칭호 */
export function dexCounts(save: Pick<SaveData, 'formDex' | 'titles'>): { forms: number; titles: number } {
  return { forms: save.formDex.length, titles: save.titles.length };
}

/** 도감 등록 수가 새 이정표에 닿았으면 보상을 준다 (GDD 24-3, 튜토리얼 보상과 같은 틀). 기존 세이브는 처음 부를 때 이미 닿은 이정표를 한꺼번에 받는다 */
export function claimDexRewards(save: SaveData, nowMs: number = Date.now(), defs: readonly DexMilestoneDef[] = DEX_MILESTONES): DexGrant[] {
  const claims = save.shared.dexRewards;
  const fresh = newlyReachedMilestones(defs, claims.map((c) => c.goalId), dexCounts(save));
  return fresh.map((milestone) => {
    claims.push({ goalId: milestone.id, at: nowMs });
    const food: [FoodId, number][] = [];
    for (const [id, n] of Object.entries(milestone.reward.food ?? {}) as [FoodId, number][]) food.push([id, addFood(save.shared.food, id, n)]);
    const jade = milestone.reward.jade ?? 0;
    save.shared.jade += jade;
    return { milestone, food, jade };
  });
}

/** 첫 모험 튜토리얼을 도중 [포기](C.862 — C.835~C.855 는 [귀환])로 나온 원정 기록 — 튜토리얼 완료로 치지 않는다 (런 로그는 그대로 남김) */
export function isTutorialAbort(r: { tutorial?: boolean; endReason?: string | null }): boolean {
  return r.tutorial === true && r.endReason === 'abort';
}

/** 튜토리얼 안내가 아직 남았다 (GDD 245장 8): 홈 안내·첫 모험·회복 안내·'다음 할 일' 중 하나라도 띄울 차례 */
export function tutorialInProgress(save: Pick<SaveData, 'help'>): boolean {
  return TUTORIAL_FLOW_GUIDES.some((id) => guidePending(save.help, id));
}
const TUTORIAL_FLOW_GUIDES = ['home-intro', 'first-run', 'recover', 'first-run-room'] as const;

/** 이 세이브가 튜토리얼을 끝까지 마쳤나 (GDD 13-1 v6.334 튜토리얼 건너뛰기, C.623): 각본 전투를 봤고(tutorialSeen) 튜토리얼 흐름 안내가 하나도 안 남았다.
 *  건너뛴 세이브도 마친 것으로 센다(같은 상태). 안내 키가 없는 옛 세이브는 tutorialSeen 만으로.
 *  튜토리얼이 아닌 원정을 한 번이라도 다녀왔으면 마친 것 (C.631 — 첫 원정이 튜토리얼 원정이 아니던 옛 세이브는 'first-run' 이 끝나지 않은 채 남아 마친 슬롯으로 안 셌다) */
export function tutorialFinished(save: Pick<SaveData, 'help'> & { runLog?: { runs?: readonly { tutorial?: boolean }[] } }): boolean {
  if (save.runLog?.runs?.some((r) => r.tutorial !== true)) return true;
  return save.help.tutorialSeen === true && !tutorialInProgress(save);
}

/** 돌봄 수치 시계 (GDD 13-5 v6.200, C.537): 첫 튜토리얼(tutorialInProgress)이 끝나기 전에는 시간·미접속으로 배부름·컨디션·교감·쇠약/빈사 시계·홈 체력 자연 회복이 변하지 않는다
 *  (수치가 안 닳는 트랙과 같은 passNestFrozen 길 + 대기 회복도 멈춤). 온천·먹이·구급상자 등 플레이어 행동은 그대로. 정산 시각(lastTickMs·lastSeenAt)은 평소처럼 지금으로 옮겨 — 끝난 뒤 튜토리얼 시간을 몰아 빼지 않는다 */
export function careClockOf(save: SaveData): { decay: boolean; idleHeal: boolean } {
  if (tutorialInProgress(save)) return { decay: false, idleHeal: false };
  return { decay: trackRulesOf(save).timeDecay, idleHeal: true };
}

/** 튜토리얼 흐름 안내를 마칠 때 (GDD 13-5 v6.200): 끝나기 직전까지 흐른 시간을 멈춘 시계로 먼저 정산한 뒤 끝낸다 — 1분 시계 사이 몫이 끝난 뒤 평소대로 빠지지 않게 */
export function finishGuide(save: SaveData, id: GuideId, nowMs: number = Date.now()): void {
  if (tutorialInProgress(save)) tickIdle(save, nowMs);
  markGuideDone(save.help, id);
}

/** 돌봄 요청 시계 (GDD 82장): 방을 열 때·방에 있는 동안 부른다. 놓친 요청은 런 로그 care.missed 에 센다. 새 요청이 막 생겼으면 true */
export function tickCare(save: SaveData, nowMs: number = Date.now(), rand: () => number = Math.random): boolean {
  // 돌봄 요청이 없는 트랙 (트랙 종류 careRequests: false — 초월자, GDD 12-4 v6.028): 배지를 만들지 않는다
  if (!trackRulesOf(save).careRequests) {
    save.nest.careRequest = null;
    save.nest.nextCareAt = nowMs + BALANCE.provisional.nest.careRequest.firstDelayMinutes * 60_000;
    return false;
  }
  // 튜토리얼 중에는 돌봄 요청(쓰다듬기·재우기 배지)을 만들지 않는다 — 끝난 뒤부터 첫 요청 시계(firstDelayMinutes)가 간다 (GDD 245장 8)
  if (tutorialInProgress(save)) {
    save.nest.careRequest = null;
    save.nest.nextCareAt = nowMs + BALANCE.provisional.nest.careRequest.firstDelayMinutes * 60_000;
    return false;
  }
  const r = tickCareRequest(save.nest, nowMs, rand);
  if (r.missed) save.runLog.care.missed++;
  return r.created;
}

/** 쓰다듬기·재우기 버튼 (GDD 82장): 요청에 응답하면 효과, 아니면 거절(효과 없음). 응답·거절을 런 로그 care 에 센다 */
export function careNest(save: SaveData, action: CareAction, nowMs: number = Date.now(), rand: () => number = Math.random): CareOutcome {
  if (save.nest.dead) return 'refused';
  tickCare(save, nowMs, rand);
  const out = respondCare(save.nest, action, nowMs, rand);
  applyTrackRiskFloor(save); // 재우기·쓰다듬기 리스크 감소도 최솟값 밑으로 안 감 (GDD 12-4 v6.054)
  save.runLog.care[out][action]++;
  if (out === 'answered' && action === 'pet') recordEvolutionBondCare(save.evolution); // 숨은 모습 조건 (GDD 241-C 4)
  return out;
}

/** 캐릭터를 눌러 말을 건다 (GDD 241-C 7, C.406): 횟수에 따라 좋아함(교감 +) · 싫어하는 티 · 싫어함(교감 −). 런 로그 care.touch 에 세고, 좋아한 터치는 이 단계 교감 수에 든다 */
export function touchCharacter(save: SaveData, nowMs: number = Date.now()): TouchOutcome | null {
  const out = touchNest(save.nest, nowMs);
  if (!out) return null;
  const t = (save.runLog.care.touch ??= { like: 0, dislike: 0, hate: 0 });
  t[out.kind]++;
  if (out.kind === 'like') recordEvolutionBondCare(save.evolution);
  return out;
}

/** 튜토리얼 회복 안내(GDD 123장 5 수정, C.199) 중에는 빈사 사망 시계가 흐르지 않는다: 시간을 반영하기 전에 빈사 시작 시각을 지금으로 */
function holdTutorialDying(save: SaveData, nowMs: number): void {
  if (guidePending(save.help, 'recover') && save.nest.collapsed && !save.nest.dead) save.nest.collapsedAt = nowMs;
}

/** 다시 열 때 꺼 둔 동안 (GDD 24-1 → 102장): 마지막 접속 시각부터 시간 흐름·교감 감소·쓰러짐·사망. 원정 중간 저장이 있으면 멈춤.
 *  쓰러짐·사망은 런 로그 vitals 에 남긴다(9장). 결과를 돌려주고 접속 시각을 지금으로(되돌린 시계면 그대로) */
export function absenceOf(save: SaveData, nowMs: number = Date.now()): AbsenceReport {
  holdTutorialDying(save, nowMs);
  const clock = careClockOf(save); // 튜토리얼 중엔 멈춘 시계 (GDD 13-5 v6.200)
  const r = applyAbsenceTime(save.nest, save.lastSeenAt, nowMs, save.activeExpedition != null, clock.decay, clock.idleHeal);
  const at = (h: number) => Math.round(save.lastSeenAt + h * 3_600_000);
  if (r.collapsed) logVital(save, { at: at(BALANCE.provisional.nest.care.collapseHours), kind: 'collapse', cause: 'absence', hours: r2(r.hours) });
  // 안정형 조건 (GDD 126장 7, C.220): 24시간 넘게 꺼 둔 수 — 원정 중간 저장이 있어도 실제로 꺼 둔 시간으로 센다
  if (r.hours > BALANCE.provisional.evolution.hidden.longAbsenceHours) recordEvolutionLongAbsence(save.evolution);
  if (r.died) logVital(save, { at: nowMs, kind: 'death', hours: r2(r.hours) });
  logSpaEnd(save, r.flow.spaEnded);
  markSeen(save, nowMs);
  return r;
}

/** 옛 이름: 꺼 둔 동안 오른 허기만 돌려준다 */
export function applyAbsence(save: SaveData, nowMs: number = Date.now()): number {
  return absenceOf(save, nowMs).flow.hunger;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/** 런 로그 홈 회복 기록 (GDD 123장 4·9장, C.198) */
export function logHomeHeal(t: Pick<SaveData, 'runLog' | 'factionId' | 'nest'>, rec: Omit<HomeHealRecord, 'factionId'>): void {
  (t.runLog.homeHeals ??= []).push({ ...rec, factionId: t.factionId, ...(t.nest.collapsed ? { dying: true } : {}) });
}

/** 온천에서 나온 결과를 런 로그에 (없으면 그대로) */
export function logSpaEnd(t: Pick<SaveData, 'runLog' | 'factionId' | 'nest'>, e: SpaEnd | null | undefined, tutorial = false): void {
  if (!e) return;
  logHomeHeal(t, { at: e.at, kind: 'spa', since: Math.round(e.at - e.minutes * 60_000), minutes: r2(e.minutes), hpFrom: r2(e.hpFrom), hpTo: r2(e.hpTo), fullnessFrom: Math.round(e.fullnessFrom), fullnessTo: Math.round(e.fullnessTo), reason: e.reason, ...(tutorial ? { tutorial: true } : {}) });
}

/** 원정 출발 체력 (GDD 123장 2): 홈 체력 그대로. 빈사 원정은 최대 체력이 상한(10%)만큼이라 그 안의 비율로 */
export function departHpOf(save: Pick<SaveData, 'nest'>): number {
  const cap = homeHpCap(save.nest);
  return cap > 0 ? Math.min(1, homeHpOf(save.nest) / cap) : 1;
}

/** 런 로그 돌봄 상태 기록 (GDD 102장·9장) */
function logVital(save: SaveData, rec: Omit<VitalRecord, 'factionId' | 'bond'>): void {
  save.runLog.vitals.push({ ...rec, factionId: save.factionId, bond: save.nest.bond });
  // 안정형 조건 (GDD 126장 7, C.220): 그 단계에 빈사가 된 수 (튜토리얼 빈사는 세지 않는다)
  if (rec.kind === 'collapse' && rec.cause !== 'tutorial') recordEvolutionFaint(save.evolution);
}

/** 지금 원정·훈련·탑·쟁탈전을 막는 상태 (GDD 102장 수정 v5.228): 사망뿐 — 빈사는 모험할 수 있다(출발 확인 창). 없으면 null */
export function careBlock(save: Pick<SaveData, 'nest'>): 'dead' | null {
  return save.nest.dead ? 'dead' : null;
}

/** 출발 (GDD 102-2): 이번 원정에 실을 쇠약·피곤·빈사 — 지금 수치가 문턱을 넘었으면 돌아올 때 풀린다. 원정을 만드는 쪽이 createExpedition 의 care 로 넘긴다 */
export function departCareOf(save: SaveData): { weak: boolean; tired: boolean; dying: boolean; overfed: boolean } {
  logSpaEnd(save, leaveSpa(save.nest, Date.now(), 'away')); // 온천에서 바로 나가는 길은 없지만, 남아 있으면 끊는다 (GDD 123장 4)
  return departCare(save.nest, Date.now());
}

/** 원정 밖 전투(탑·쟁탈전·훈련 인형)에 실을 빈사 (GDD 102장 수정: 체력 10%·속도 절반). 쇠약·피곤은 원정만 */
export function battleCareOf(save: Pick<SaveData, 'nest'>): { dying: boolean } {
  return { dying: save.nest.collapsed && !save.nest.dead };
}

/** 원정 밖 전투(탑·쟁탈전)에서 빈사로 지면 사망 (GDD 102장 수정). 죽었으면 true */
function dieIfDyingLost(save: SaveData, won: boolean, nowMs: number, cause: string): boolean {
  if (won || !save.nest.collapsed || save.nest.dead) return false;
  dieNest(save.nest);
  logVital(save, { at: nowMs, kind: 'death', cause: 'defeat', where: cause });
  return true;
}

/** 약으로 상태 풀기 (GDD 102-4): 런 로그 cure. 풀렸으면 true */
export function cureNest(save: SaveData, status: CareStatus, nowMs: number = Date.now()): boolean {
  if (!cureStatus(save.nest, status)) return false;
  logVital(save, { at: nowMs, kind: 'cure', status });
  return true;
}

/** 지금 사망의 이유 (GDD 3-6 v6.605, C.894): 런 로그 vitals 의 마지막 사망 기록(그 뒤에 부활 기록이 없을 때)에서 읽는다 — 세이브에 새 칸 없음.
 *  cause 없음 = 빈사 시간이 다 됨(time) · cause defeat + where(탑·쟁탈전·승급) = 체력 0(hp) · cause defeat + runId = 그 원정 기록의 끝난 이유
 *  (battle-lost → hp, exhausted → exhausted, abandoned → abandoned, 기록을 못 찾음 → hp). 기록이 없으면(옛 세이브·사망 아님) null → 종족 문구 unknown */
export function deathReasonOf(log: Pick<RunLog, 'vitals' | 'runs'>): DeathReason | null {
  const vitals = Array.isArray(log.vitals) ? log.vitals : [];
  for (let i = vitals.length - 1; i >= 0; i--) {
    const v = vitals[i]!;
    if (v.kind === 'revive') return null;
    if (v.kind !== 'death') continue;
    if (v.cause !== 'defeat') return 'time';
    if (v.runId === undefined) return 'hp';
    const run = (Array.isArray(log.runs) ? log.runs : []).find((r) => r.runId === v.runId);
    return run?.endReason === 'exhausted' ? 'exhausted' : run?.endReason === 'abandoned' ? 'abandoned' : 'hp';
  }
  return null;
}

/** 부활 결과 */
export type ReviveResult = { ok: true; evLoss: number; prevTierIndex: number; prevFormId: string | null } | { ok: false };

/** 부활 (GDD 102-3): 사망 상태에서만. 노력치 전부 × (1 − 손실 비율)(내림, 교감 문턱별 50·40·30%), 진화 초기화(1단계, 진화 경로·진화체 비움 — 도감은 유지),
 *  배부름·컨디션은 시작값, 상태 전부 해제. 가진 물건·골드·타일·흡수 특성·도감·칭호·스킨·환생 계승·런 기록은 유지. 환생(22-7)과 달리 보상·횟수 없음 */
export function performRevive(save: SaveData, nowMs: number = Date.now()): ReviveResult {
  if (!save.nest.dead || save.activeExpedition != null) return { ok: false };
  const prev = save.evolution;
  const evLoss = reviveEvLossOf(save.nest.bond);
  // 퇴화 없는 트랙 (트랙 종류 devolution: false — 초월자, GDD 12-4 v6.028): 진화체·단계는 그대로, 노력치 손실만
  const evolution = trackRulesOf(save).devolution ? newEvolution(nextStageSeed(prev.stageSeed, 200 + save.runLog.vitals.length)) : { ...cloneEvolution(prev), ev: zeroStats() };
  delete evolution.evFree;
  for (const id of STAT_IDS) evolution.ev[id] = Math.floor(prev.ev[id] * (1 - evLoss));
  // 상한 밖 몫(튜토리얼 보상, GDD 217장 2)도 같은 비율로 — 일반 노력치처럼 따라간다
  if (prev.evFree) {
    const free = zeroStats();
    for (const id of STAT_IDS) free[id] = Math.min(evolution.ev[id], Math.floor(prev.evFree[id] * (1 - evLoss)));
    if (STAT_IDS.some((id) => free[id] > 0)) evolution.evFree = free;
  }
  if (prev.carry) evolution.carry = { ...prev.carry };
  if (prev.evCapBonus !== undefined) evolution.evCapBonus = prev.evCapBonus; // 환생으로 오른 노력치 상한은 부활해도 유지 (GDD 3-6)
  if (prev.abilities) evolution.abilities = cloneLoadout(prev.abilities); // 보유 특성은 부활해도 남는다 (GDD 126-1 수정 1)
  save.evolution = evolution;
  syncTrackFormMain(save); // 퇴화하면 1번 칸 잠금이 풀린다 (C.798)
  const fresh = newNest(nowMs);
  save.nest = { ...fresh, bond: save.nest.bond, bondDay: save.nest.bondDay, bondToday: save.nest.bondToday, careRequest: null };
  save.skin = save.skin && ((canWear(save.factionId, save.skin) && !getSkin(save.skin)?.tierLook) || validModelLook(save.factionId, save.skin)) ? save.skin : null;
  save.lastScreen = 'room';
  logVital(save, { at: nowMs, kind: 'revive', evLoss, tierIndex: prev.tierIndex, formId: prev.formId });
  syncPetSlots(save, nowMs); // 퇴화로 펫 칸이 줄면 2번째 펫은 보유 목록으로 (C.508 점검B 2 — 진화·환생·트랙 바꾸기와 같이)
  return { ok: true, evLoss, prevTierIndex: prev.tierIndex, prevFormId: prev.formId };
}

/** 테스트 모드 시간 빨리 감기 (GDD 102-7): 마지막 접속·시간 흐름 시각을 지금 − hours 로 두고 다시 연 것처럼 셈한다 */
export function fastForward(save: SaveData, hours: number, nowMs: number = Date.now()): AbsenceReport {
  const back = hours * 3_600_000;
  save.lastSeenAt = nowMs - back;
  save.nest.lastTickMs = save.lastSeenAt;
  accrueIdle(save, nowMs); // 다시 열 때와 같은 순서: 대기 보상 쌓기 → 시간 흐름
  return absenceOf(save, nowMs);
}

/** 마지막 접속 시각 갱신 (저장할 때마다). 기기 시계를 되돌렸으면 앞선 값을 그대로 둔다 — 같은 시간을 두 번 세지 않는다 */
export function markSeen(save: SaveData, nowMs: number = Date.now()): void {
  if (!(save.lastSeenAt >= nowMs)) save.lastSeenAt = nowMs;
}

export interface TileStock {
  collection: Record<string, number>;
  /** 배치 프리셋 (GDD 85장 11번, 형식 41 — 옛 '가져갈 덱' 대신): 종족 id·이름·칸별 타일. tilePresets.ts */
  presets: TilePreset[];
  /** 타일이 열렸나 (C.120, 형식 37, GDD 64장): 첫 진화 때 시작 타일을 받으면 true. 그 전에는 덱·배치·뽑기가 잠기고 원정은 빈 길 */
  unlocked: boolean;
  /** 상점 타일 뽑기 횟수 (GDD 64장 2번: 첫 뽑기는 환경 확정) */
  draws: number;
}

export function newTileStock(): TileStock {
  return { collection: { ...BALANCE.provisional.expedition.startingCollection }, presets: [], unlocked: false, draws: 0 };
}

/** 점검 도구·고정 덱 시험용 보유량 (C.119 까지의 시작 21장, 열린 상태). 게임 세이브에는 쓰지 않는다 */
export function referenceTileStock(): TileStock {
  return { collection: { ...BALANCE.provisional.expedition.referenceCollection }, presets: [], unlocked: true, draws: 0 };
}

/** 타일이 열렸나 (GDD 64장): 첫 진화 전이면 false */
export function tilesUnlocked(save: Pick<SaveData, 'tiles'>): boolean {
  return save.tiles.unlocked === true;
}

/** 타일 해금 시작 타일 (GDD 64장 1번·241-0: 2단계에 닿을 때 = 첫 진화): 아직 안 받았으면 먹잇감 둥지 A·강적 소굴 A·휴식 1장씩 보관함에 넣고 타일 안내를 띄울 차례로. 준 타일 id (이미 받았으면 []) */
export function grantStarterTiles(save: Pick<SaveData, 'tiles' | 'help' | 'factionId'>): string[] {
  if (save.tiles.unlocked) return [];
  save.tiles.unlocked = true;
  const ids = BALANCE.provisional.expedition.starterTiles.filter((id) => deckTilesFor(save.factionId).some((t) => t.id === id));
  for (const id of ids) {
    save.tiles.collection[id] = (save.tiles.collection[id] ?? 0) + 1;
  }
  queueGuide(save.help, 'tile-intro'); // 옛 'tile-plan'(길 배치판 안내) 삭제 (C.790 — 미로 모험엔 길 배치판이 없다, GDD 6-17)
  return ids;
}

/** 첫 원정 튜토리얼을 할 차례인가 (GDD 67장 1·4번): 새 세이브에서 첫 원정을 아직 안 떠났다. 첫 원정이 지난 세이브에는 안 뜬다 */
export function firstRunPending(save: Pick<SaveData, 'help' | 'runLog'>): boolean {
  // 첫 모험 튜토리얼을 [포기](C.862 — C.835~C.855 는 [귀환])로 나온 원정(tutorial · abort)은 세지 않는다 — 다음 모험이 튜토리얼 그대로
  return guidePending(save.help, 'first-run') && save.runLog.runs.every((r) => isTutorialAbort(r));
}

export function newSaveData(factionId: string, nowMs: number = Date.now()): SaveData {
  return {
    meta: newSaveMeta(), ...newTrack(factionId, nowMs), formDex: [], lookDex: [], tiles: newTileStock(), titles: [], help: { ...newHelpState(), guides: { 'first-run': 'pending', 'home-intro': 'pending' } }, shared: { ...newSharedState(), food: newFoodStock(), items: { ...BALANCE.provisional.startItems } }, // 시작 구급상자 (GDD 134장 1) · 시작 약 (241-C 5). 일반 먹이는 튜토리얼 첫 끼니 뒤 (245장 2)
    lastSeenAt: nowMs, idlePending: null, idleGearHeld: 0, bossDex: {}, enemyDex: {}, dexSort: newDexSortState(),
    otherTracks: [], trackNotice: null, hogyoku: newHogyokuState(), transcendentDex: [], slotLog: emptySlotLog(), machine: { createdAt: nowMs, playMs: 0 },
    settings: null, gender: DEFAULT_GENDER, name: null,
  };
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

/** 새 캐릭터 트랙 (1단계 완전 초기 상태). seedSalt 로 같은 시각에 만든 두 트랙의 단계 시드를 다르게 한다 */
/** 해금 판정용 슬롯 진행 (GDD 241-0): 모든 트랙 중 닿아 본 최고 단계 · 해방 클리어 여부 · 가장 많은 환생 수 */
export function unlockProgressOf(save: Pick<SaveData, TrackKey | 'otherTracks'>): UnlockProgress {
  let maxTierIndex = 0;
  let rebirths = 0;
  let ascended = false;
  for (const t of [save, ...(save.otherTracks ?? [])]) {
    maxTierIndex = Math.max(maxTierIndex, maxTierReached(t));
    rebirths = Math.max(rebirths, t.rebirth?.count ?? 0);
    // 해방 클리어 = 아란칼화/만해 구상화를 이긴 적이 있다 (이번 생 표시 evolution.ascended 는 환생하면 지워지므로 런 로그 기록도 본다)
    if (t.evolution?.ascended === true || (t.runLog?.ascensions ?? []).some((a) => a.won)) ascended = true;
  }
  return { maxTierIndex, ascended, rebirths };
}

/** 해금 확인 (GDD 241-0, C.394): 진화·환생·불러오기 때. 조건을 채운 기능을 열고(영구) 안내 카드를 띄울 차례로, 런 로그에 남긴다.
 *  타일 = 시작 타일 3장 + 타일 안내 · 펫 = 안 가진 펫 1마리 선물(옛 첫 진화 선물을 첫 환생으로 옮김). 새로 열린 기능 id */
export function checkUnlocks(save: SaveData, nowMs: number = Date.now()): FeatureId[] {
  const p = unlockProgressOf(save);
  const fresh = applyUnlocks(save.shared.unlocks, p, nowMs);
  for (const id of fresh) {
    if (id === 'tiles') grantStarterTiles(save);
    else queueGuide(save.help, UNLOCK_GUIDES[id]);
    if (id === 'pet') giftFirstPet(save, nowMs);
    if (id === 'gear') giftStarterGear(save, nowMs);
    (save.runLog.unlocks ??= []).push({ at: nowMs, factionId: save.factionId, featureId: id, tierIndex: save.evolution.tierIndex, rebirths: p.rebirths });
  }
  return fresh;
}

/** 장비 해금 선물 (GDD 243장 3 → 9-1 v6.384 신발 삭제): 낡은 방어구 노멀 1개(★1, 종족 공통 이름 — data/gear starter). 해금 순간 한 번(checkUnlocks).
 *  착용은 장비 안내 카드에서 직접 끼워 본다. 보관함이 가득이면 그 장비는 주지 않는다 */
function giftStarterGear(save: SaveData, nowMs: number): void {
  const rng = createRng((nowMs ^ 0x1b873593) >>> 0);
  for (const s of STARTER_GEAR) {
    const roll = rollGear({ kind: s.kind, grade: 'normal', star: 1 }, () => nextFloat(rng));
    const it = grantGear(save.shared.gear, roll, nowMs);
    if (!it) continue;
    it.name = s.name;
    save.runLog.gear.push({ at: nowMs, factionId: save.factionId, kind: 'get', uid: it.uid, gearKind: it.kind, grade: it.grade, star: it.star, source: 'unlock' });
  }
}

/** 펫 해금 선물 (GDD 90장 4번 ③ → 241-0): 슬롯에서 한 번, 안 가진 펫 무작위 1마리. 열린 시각으로 굴린다 */
function giftFirstPet(save: SaveData, nowMs: number): void {
  const ps = save.shared.pets;
  if (ps.gifted) return;
  ps.gifted = true;
  const rng = createRng((nowMs ^ 0x3c6ef372) >>> 0);
  const id = pickNewPet(ps, () => nextFloat(rng), getFaction(save.factionId).pets); // 이 종족 펫 목록 안에서 (C.569)
  if (id && grantPet(ps, id, nowMs)) save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'get', petId: id, source: 'rebirth' });
}

/** 펫을 데려갈 수 있나 · 장비가 열렸나 · 전투 소모품 칸이 열렸나 (GDD 241-0): 원정 출발 때 펫 동행·펫 드롭·장비 드롭·소모품 버튼을 이것으로 정한다 */
export const petsUnlocked = (save: Pick<SaveData, 'shared'>): boolean => featureUnlocked(save, 'pet');

/** 펫 칸 수 (GDD 8-7 1차 추성, C.506): 1 + 지금 진화체의 펫 칸 +(진화체 × 종족 데이터 extraPetSlots — 종족 분기 없음) */
export function petSlotsOf(save: Pick<SaveData, 'factionId' | 'evolution'>): number {
  return 1 + (save.factionId ? evoExtraPetSlots(save.evolution.formId, save.factionId) : 0);
}

/** 원정·전투에 데리고 가는 펫 두 칸: 2번째 칸은 칸이 열렸을 때만(피해 배율 = 진화체 extraPetPower). 펫이 잠겼으면 둘 다 null */
export function carriedPetsOf(save: Pick<SaveData, 'shared' | 'factionId' | 'evolution'>): { pet: PetCarry | null; pet2: PetCarry | null } {
  if (!petsUnlocked(save)) return { pet: null, pet2: null };
  const ps = save.shared.pets;
  const allowed = getFaction(save.factionId).pets; // 이 종족이 못 쓰는 펫(사신 pet-seek 등, C.569)은 데려가지 않는다
  const pet2 = petSlotsOf(save) >= 2 && save.factionId ? carriedPet2(ps, evoExtraPetPower(save.evolution.formId, save.factionId)) : null;
  const pet = carriedPet(ps);
  return { pet: pet && petAllowed(pet.id, allowed) ? pet : null, pet2: pet2 && petAllowed(pet2.id, allowed) ? pet2 : null };
}

/** 진화체가 바뀌어 펫 칸이 줄면 2번째 칸 펫은 보유 목록으로 (C.506). 런 로그 pets leave. 내렸으면 true */
export function syncPetSlots(save: SaveData, nowMs: number = Date.now()): boolean {
  const ps = save.shared.pets;
  // 이 종족이 못 쓰는 펫(종족 설정 pets — 사신 pet-seek, C.569)을 데리고 있으면 보유 목록으로 (펫은 슬롯 공유라 트랙을 바꿀 때 생길 수 있다)
  const allowed = getFaction(save.factionId).pets;
  let dropped = false;
  for (const k of ['active', 'active2'] as const) {
    const id = ps[k];
    if (id && !petAllowed(id, allowed)) {
      ps[k] = null;
      save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'leave', petId: id });
      dropped = true;
    }
  }
  if (!ps.active2 || petSlotsOf(save) >= 2) return dropped;
  const id = ps.active2;
  ps.active2 = null;
  save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'leave', petId: id });
  return true;
}
export const gearUnlocked = (save: Pick<SaveData, 'shared'>): boolean => featureUnlocked(save, 'gear');
/** 무기 열렸나 (GDD 10-2·9-1 — 4단계): 무기 아이템(각인석·제련석)은 이게 열린 뒤에만 나온다 (C.840, 장비와 따로 판정) */
export const weaponUnlocked = (save: Pick<SaveData, 'shared'>): boolean => featureUnlocked(save, 'weapon');
export const battleItemUnlocked = (save: Pick<SaveData, 'shared'>): boolean => featureUnlocked(save, 'battleItem');

export function newTrack(factionId: string, nowMs: number = Date.now(), seedSalt = 0): Omit<TrackData, 'parkedAt'> {
  return {
    factionId, transcendentId: null, nest: newNest(nowMs), build: newBuild(), evolution: { ...newEvolution(nextStageSeed((Math.floor(nowMs) + seedSalt) >>> 0, 0)), abilities: newAbilityLoadout() }, runLog: emptyRunLog(), activeExpedition: null,
    lastScreen: 'room', rank: newRankState(), training: newTrainingState(), skin: null, rebirth: newRebirthState(), wear: defaultWear(), difficulty: { unlocked: 1, last: 1, streak: { star: 1, count: 0 } }, adventure: newAdventureState(), endless: newEndlessState(), tower: { best: 0, tickets: newTickets() }, weapon: newWeaponState(), autoAbsorb: defaultAutoAbsorbOptions(), autoBlocks: true, mazeMemory: {},
  };
}

/** 이 트랙이 닿아 본 최고 단계(tierIndex): 지금 단계·진화 기록·환생(4단계에서만 한다) (GDD 32-1 8번 마이그레이션·★ 열림) */
export function maxTierReached(t: Pick<SaveData, 'evolution' | 'runLog' | 'rebirth'>): number {
  let best = t.evolution?.tierIndex ?? 0;
  for (const e of t.runLog?.tiers?.evolutions ?? []) if (typeof e.toTier === 'number' && e.toTier > best) best = e.toTier;
  if ((t.rebirth?.count ?? 0) > 0) best = Math.max(best, MAX_DIFFICULTY - 1);
  return Math.max(0, Math.min(MAX_DIFFICULTY - 1, best));
}

/** 난이도 상태 보정: 연 ★ 는 최고 도달 단계 이상, 마지막 선택은 1~연 ★ 안 (없거나 깨졌으면 권장 ★) */
export function sanitizeDifficulty(t: Pick<SaveData, 'evolution' | 'runLog' | 'rebirth'> & Partial<Pick<SaveData, 'transcendentId'>> & { difficulty?: unknown }): DifficultyState {
  const d = (typeof t.difficulty === 'object' && t.difficulty !== null ? t.difficulty : {}) as Partial<DifficultyState>;
  // 원정 난이도 ★ 전부 열림 = 트랙 종류 allDifficulties (GDD 12-4 v6.028 — 초월자)
  // '다 키운 몸' ★ (GDD 6-8 v6.367, C.640): 일반 모험 ★ 범위 = 1~MAX_EXPEDITION_DIFFICULTY — 마지막 단계에 닿은 기록이 있으면 옛 세이브도 로드 때 열린다
  const unlocked = trackRulesOf(t).allDifficulties ? MAX_EXPEDITION_DIFFICULTY : Math.max(unlockedByTier(maxTierReached(t)), typeof d.unlocked === 'number' && Number.isFinite(d.unlocked) ? clampExpeditionDifficulty(d.unlocked) : 1);
  const want = typeof d.last === 'number' && Number.isFinite(d.last) ? clampExpeditionDifficulty(d.last) : recommendedDifficulty(t.evolution?.tierIndex ?? 0);
  const st = (typeof d.streak === 'object' && d.streak !== null ? d.streak : {}) as Partial<{ star: number; count: number }>;
  const streak = { star: typeof st.star === 'number' ? clampExpeditionDifficulty(st.star) : 1, count: typeof st.count === 'number' ? clampStreak(st.count) : 0 };
  return { unlocked, last: Math.min(unlocked, want), streak };
}

/** 이 ★로 떠날 때 적용될 연속 클리어 수: 세이브의 연속이 같은 ★일 때만 (GDD 32-1 10번) */
export function streakFor(save: Pick<SaveData, 'difficulty'>, star: number): number {
  const s = save.difficulty.streak;
  return s.star === star ? s.count : 0;
}

/** 자유 원정이 끝났을 때 연속 클리어 갱신: 귀환이면 같은 ★ +1(상한), 패배·도중 귀환(abort, GDD 81장)이면 0, 다른 ★였으면 그 ★부터 다시 */
export function settleStreak(save: Pick<SaveData, 'difficulty'>, exp: Pick<ExpeditionState, 'difficulty' | 'outcome'> & Partial<Pick<ExpeditionState, 'endReason'>>): void {
  const s = save.difficulty.streak;
  const same = s.star === exp.difficulty;
  save.difficulty.streak = exp.outcome === 'returned' && exp.endReason !== 'abort' ? { star: exp.difficulty, count: clampStreak((same ? s.count : 0) + 1) } : { star: exp.difficulty, count: 0 };
}

/** 단계에 닿으면 그 ★ 를 연다 (진화·로드 때). 새로 열렸으면 true */
export function unlockDifficultyFor(save: Pick<SaveData, 'difficulty' | 'evolution'>): boolean {
  const star = unlockedByTier(save.evolution.tierIndex);
  if (star <= save.difficulty.unlocked) return false;
  save.difficulty.unlocked = star;
  return true;
}

/** 원정 출발 때 기본 난이도 = 내 단계(권장, GDD 32-1 4번). 연 범위 안 */
export function defaultDifficulty(save: Pick<SaveData, 'difficulty' | 'evolution'>): number {
  return Math.min(save.difficulty.unlocked, recommendedDifficulty(save.evolution.tierIndex));
}

/** 지금 트랙의 필드만 떼어 낸다 (같은 객체를 가리킨다) */
export function activeTrackOf(save: SaveData, nowMs: number = Date.now()): TrackData {
  const t = { parkedAt: nowMs } as TrackData;
  for (const k of TRACK_KEYS) (t as Record<string, unknown>)[k] = save[k];
  return t;
}

function putActiveTrack(save: SaveData, t: Omit<TrackData, 'parkedAt'>): void {
  for (const k of TRACK_KEYS) (save as unknown as Record<string, unknown>)[k] = (t as Record<string, unknown>)[k];
}

/** 슬롯의 모든 트랙 (지금 트랙 먼저) */
export function allTracks(save: SaveData): Pick<SaveData, TrackKey>[] {
  return [save, ...save.otherTracks];
}

/** 트랙마다 같은 일을 한다 (마이그레이션·보정): 지금 트랙(세이브 자신)과 쉬는 트랙 */
export function forEachTrack(save: SaveData, fn: (t: Pick<SaveData, TrackKey>) => void): void {
  for (const t of allTracks(save)) fn(t);
}

// ── 트랙 종류 (GDD 12-4 v6.028, C.429): 호로·사신 = 캐릭터, 합체로 얻은 초월자 = 초월자 트랙(최대 초월자 종 수). 무엇을 하고 안 하는지는 트랙 종류 설정(src/data/trackKinds)만 본다 ──

/** 트랙을 가리키는 키 (전환 메뉴·알림): 캐릭터 = 종족 id, 초월자 = 'tr:' + 초월자 id */
export const TRANSCENDENT_TRACK_PREFIX = 'tr:';
export function trackIdOf(t: Pick<SaveData, 'factionId'> & Partial<Pick<SaveData, 'transcendentId'>>): string {
  return t.transcendentId ? `${TRANSCENDENT_TRACK_PREFIX}${t.transcendentId}` : t.factionId;
}

/** 이 트랙의 종류 설정: 초월자면 그 초월자 데이터의 trackKind, 아니면 기본(캐릭터) */
export function trackRulesOf(t: Partial<Pick<SaveData, 'transcendentId'>>): TrackKindConfig {
  const def = t.transcendentId ? tryGetTranscendent(t.transcendentId) : undefined;
  return getTrackKind(def?.trackKind ?? DEFAULT_TRACK_KIND);
}

/** 합체 재료·두 번째 캐릭터 개방 셈에 드는 트랙 (= 트랙 종류 fusion) — 지금 트랙 먼저 */
export function characterTracks(save: SaveData): Pick<SaveData, TrackKey>[] {
  return allTracks(save).filter((t) => trackRulesOf(t).fusion);
}

/** 트랙 이름 (전환 메뉴·이름표): 초월자 = 초월자 이름, 캐릭터 = 종족 이름 */
export function trackNameOf(t: Pick<SaveData, 'factionId'> & Partial<Pick<SaveData, 'transcendentId'>>): string {
  const def = t.transcendentId ? tryGetTranscendent(t.transcendentId) : undefined;
  return def?.name ?? getFaction(t.factionId).name;
}

/** 진화 단계·진화체 이름 대신 보일 이름 (사용자 2026-11-15 "초월자에 진화 단계나 진화체 왜 나옴. 그냥 초월자만 써 놔", GDD 12-4):
 *  진화가 없는 트랙(트랙 종류 evolution false — 초월자)이면 { 이름 = 트랙 이름(초월자 이름), 종류 = 트랙 종류 이름('초월자') }, 아니면 null(진화체 그대로).
 *  종족·초월자 id 로 가르지 않고 트랙 종류 설정만 본다 */
export function noEvolutionLabel(t: Pick<SaveData, 'factionId'> & Partial<Pick<SaveData, 'transcendentId'>>): { name: string; kind: string } | null {
  const rules = trackRulesOf(t);
  if (rules.evolution) return null;
  return { name: trackNameOf(t), kind: rules.label };
}

/** 스토리 모험 n챕터 보스 첫 처치 (C.734, GDD 6-1 — 옛 스토리 장·전부 클리어 조건을 옮김, 마스터 결정 2026-12-09): 그 종족의 캐릭터 트랙(지금·쉬는 트랙)이
 *  일반 갈래 n챕터 마지막 스테이지를 깼나. factionId 를 안 주면 지금 트랙. 특수던전 열림·붕옥 등장·두 번째 트랙·공명이 이것 하나만 본다 — 종족 id 분기 없음 */
export function chapterBossCleared(save: Pick<SaveData, 'factionId' | 'adventure' | 'otherTracks'> & Partial<Pick<SaveData, 'transcendentId'>>, chapter: number, factionId: string = save.factionId): boolean {
  const tracks = [save, ...save.otherTracks].filter((t) => !t.transcendentId && t.factionId === factionId);
  return tracks.some((t) => !!t.adventure && chapterBossClearedIn(t.adventure, chapter));
}

/** 붕옥·두 번째 트랙을 여는 챕터 (balance adventure.unlockChapter.track) */
const trackOpenChapter = (): number => BALANCE.provisional.adventure.unlockChapter.track;

/** 붕옥 등장 (GDD 243장 1 · 242장 1 → C.734): 어느 종족이든 스토리 모험 3챕터(라스노체스) 보스를 처음 잡으면 같은 순간 한 번 — 붕옥 탭·방 붕옥 아이콘(hogyoku.tabOpen) + 등장 컷(안내 카드 hogyoku-appear)
 *  + 두 번째 트랙(종족 데이터 순서에서 아직 없는 첫 종족, 트랙 칸이 남았으면). 옛 '5단계에 닿으면 트랙'(twoTrack.openTierIndex)은 폐기 — 옛 세이브에서 이미 열린 트랙·탭은 닫지 않는다.
 *  새로 연 트랙의 종족 id 를 돌려준다 (없으면 null) */
export function checkTrackOpen(save: SaveData, nowMs: number = Date.now(), factions: readonly { id: string }[] = FACTIONS): string | null {
  const by = factions.find((f) => chapterBossCleared(save, trackOpenChapter(), f.id));
  if (!by) return null;
  if (!save.hogyoku.tabOpen) {
    save.hogyoku.tabOpen = true;
    save.hogyoku.tabNotice = true;
    save.hogyoku.appearedAt = nowMs;
    queueGuide(save.help, 'hogyoku-appear');
  }
  checkResonance(save, nowMs, factions);
  const tracks = characterTracks(save);
  if (tracks.length >= BALANCE.provisional.twoTrack.maxTracks) return null;
  const next = factions.find((f) => !tracks.some((t) => t.factionId === f.id));
  if (!next) return null;
  save.otherTracks.push({ ...newTrack(next.id, nowMs, 1), parkedAt: nowMs });
  save.slotLog.trackOpens.push({ at: nowMs, factionId: next.id, byFactionId: by.id });
  save.trackNotice = next.id;
  return next.id;
}

/** 다른 종족으로 갈 수 있나 (C.63, GDD 22-3·28장 7번 → 243장 1): 다른 트랙이 열렸을 때만 — 트랙은 스토리 모험 3챕터 보스를 잡아 붕옥이 등장해야 checkTrackOpen 이 연다.
 *  그 전에는 어떤 길로도 종족을 바꿀 수 없다(종족 id 분기 없음, 열린 트랙 수만 본다) */
export function canSwitchFaction(save: Pick<SaveData, 'otherTracks'>): boolean {
  return save.otherTracks.length > 0;
}

/** 트랙 전환 (GDD 22-3): 지금 트랙을 쉬게 하고 그 종족 트랙을 꺼낸다. 쉬는 동안의 허기는 돌아올 때 오른다(원정 중간 저장이 있으면 오르지 않음).
 *  원정 중간 저장은 트랙마다 따로 남는다. 그 종족 트랙이 없으면 false */
export function switchTrack(save: SaveData, trackId: string, nowMs: number = Date.now()): boolean {
  const i = save.otherTracks.findIndex((t) => trackIdOf(t) === trackId);
  if (!canSwitchFaction(save) || i < 0 || trackId === trackIdOf(save)) return false;
  const next = save.otherTracks[i]!;
  const parked = activeTrackOf(save, nowMs);
  const { parkedAt, ...track } = next;
  // 쉬던 트랙의 시간 흐름 (GDD 102-1): 수치·쇠약·피곤만 — 쓰러짐·사망은 실제 미접속에만 (그동안 다른 트랙으로 접속해 있었다, 코드 판단).
  // 수치가 안 닳는 트랙(트랙 종류 timeDecay: false — 초월자, GDD 12-4 v6.028)은 시계만 멈춘 채 홈 체력만 흐른다
  if (track.activeExpedition == null && Number.isFinite(parkedAt) && nowMs > parkedAt) {
    const hours = (nowMs - parkedAt) / 3_600_000;
    logSpaEnd(track, (trackRulesOf(track).timeDecay ? passNestTime(track.nest, hours, true, nowMs) : passNestFrozen(track.nest, hours, nowMs)).spaEnded);
  }
  track.nest.lastTickMs = nowMs;
  putActiveTrack(save, track);
  save.otherTracks.splice(i, 1, parked);
  syncPetSlots(save, nowMs); // 펫은 슬롯 공유 — 새 트랙 진화체에 2번째 칸이 없으면 보유 목록으로 (C.506)
  return true;
}

/** 공명 (GDD 244장 2 → C.734): 스토리 모험 3챕터 보스를 잡은 종족 수가 트랙 수(twoTrack.maxTracks)에 닿으면 처음 한 번 — 6~10단계 개발·합체가 열리고 공명의 정수 +30, 짧은 컷(안내 카드 hogyoku-resonance).
 *  종족 id 분기 없음 — 종족 데이터와 트랙의 모험 기록만 본다. 이번에 공명했으면 true */
export function checkResonance(save: SaveData, nowMs: number = Date.now(), factions: readonly { id: string }[] = FACTIONS): boolean {
  const h = save.hogyoku;
  if (!h.tabOpen || h.resonance) return false;
  const cleared = factions.filter((f) => chapterBossCleared(save, trackOpenChapter(), f.id)).length;
  if (cleared < Math.min(factions.length, BALANCE.provisional.twoTrack.maxTracks)) return false;
  h.resonance = true;
  h.resonatedAt = nowMs;
  queueGuide(save.help, 'hogyoku-resonance');
  return true;
}


/** 사냥 드롭 (GDD 12-3 v6.015): 모험에서 이긴 전투마다 — 일반 = 확률로 1개, 강적·보스 = 확정 여러 개(+ 바퀴 변이 폭풍의 강적 추가분 = 첫 재료). 재료는 weights 비율.
 *  난수 = 그 원정 runId 로 고정 (같은 원정 = 같은 드롭). 재료별 개수를 돌려준다 */
export function rollHogyokuDrops(battles: readonly Pick<BattleRecord, 'won' | 'enemyClass'>[], runId: number, bonus = 0): HogyokuCost {
  const D = BALANCE.provisional.hogyokuDrops;
  const rng = createRng(((runId >>> 0) * 2654435761 + 0x5bd1e995) >>> 0);
  const ids = HOGYOKU_TRACK_IDS;
  const total = ids.reduce((a, id) => a + Math.max(0, D.weights[id] ?? 0), 0);
  const pick = (): HogyokuTrackId => {
    let r = nextFloat(rng) * total;
    for (const id of ids) { r -= Math.max(0, D.weights[id] ?? 0); if (r < 0) return id; }
    return ids[ids.length - 1]!;
  };
  const out = emptyHogyokuTracks();
  for (const b of battles) {
    if (!b.won) continue;
    const n = b.enemyClass === 'boss' ? D.bossCount : b.enemyClass === 'elite' ? D.eliteCount : nextFloat(rng) < D.normalChance ? 1 : 0;
    for (let k = 0; k < n; k++) out[pick()] += 1;
  }
  if (bonus > 0) out[ids[0]!] += Math.floor(bonus);
  return out;
}

/** 슬롯 보너스 (GDD 12-4 v6.406, C.679): 초월자 1종마다 전 능력치 +2%(999 위로도). 지금 캐릭터 둘 모두에. 옛 붕옥 강화 % 몫은 삭제 → hogyokuDamageOfSave */
export function statBonusOf(save: Pick<SaveData, 'transcendentDex'>): ReturnType<typeof slotStatBonus> {
  return slotStatBonus(save.transcendentDex.length);
}

/** 붕옥 데미지 (GDD 12-3 v6.406, C.679): 세 트랙 강 수 합 × 1% = 내 피해 + 비율. 붕옥이 아직 안 나왔으면 강 수가 0 이라 0.
 *  합체를 한 번이라도 했으면(slotLog.fusions — 합체 조건 = 세 트랙 50강) 합체 직전 값(+150%)을 유지 (C.714 — 세이브 칸 없음, 옛 세이브도 불러올 때 같은 계산) */
export function hogyokuDamageOfSave(save: Pick<SaveData, 'hogyoku'> & { slotLog?: { fusions?: readonly unknown[] } }): number {
  return hogyokuDamageOf(save.hogyoku.tracks, (save.slotLog?.fusions?.length ?? 0) > 0);
}

/** 다음 강화가 막힌 이유 (GDD 12-3 v6.014): 붕옥 미등장 · 그 트랙 50강 · 26강부터 공명 필요 · 그 트랙 재료 부족('short') */
export type DevelopBlock = 'tab' | 'max' | 'resonance' | 'short';

/** 트랙 track 을 1강 더 올릴 수 있나. next = 올라갈 강, cost = 그 트랙 재료 수(50강이면 null). 막힌 이유를 모두 */
export function developGate(save: SaveData, track: HogyokuTrackId): { ok: boolean; next: number; cost: number | null; have: number; missing: DevelopBlock[] } {
  const HX = BALANCE.provisional.hogyoku;
  const h = save.hogyoku;
  const cur = h.tracks[track] ?? 0;
  const have = materialHave(save, track);
  const missing: DevelopBlock[] = [];
  if (!h.tabOpen) missing.push('tab');
  if (cur >= HX.trackMax) return { ok: false, next: cur, cost: null, have, missing: [...missing, 'max'] };
  const next = cur + 1;
  const cost = trackStepCost(track, next);
  if (next > HX.trackHalf && !h.resonance) missing.push('resonance');
  if (have < cost) missing.push('short');
  return { ok: missing.length === 0, next, cost, have, missing };
}

/** 붕옥 강화 1강 (GDD 12-3 v6.014): 그 트랙 재료만 바치고 그 트랙 +1강 — 두 캐릭터 붕옥 데미지(내 피해) +1%(C.679). 런 로그(slotLog.hogyokuDev)에 트랙·강·쓴 재료.
 *  막혔으면 null */
export function developHogyoku(save: SaveData, track: HogyokuTrackId, nowMs: number = Date.now()): HogyokuDevRecord | null {
  const g = developGate(save, track);
  if (!g.ok || g.cost === null) return null;
  const h = save.hogyoku;
  spendMaterial(save, track, g.cost);
  h.tracks[track] = g.next;
  h.developed += 1;
  const spent = { ...emptyHogyokuTracks(), [track]: g.cost } as HogyokuCost;
  const rec: HogyokuDevRecord = { at: nowMs, track, level: g.next, ...spent, factionId: save.factionId, cycle: save.slotLog.fusions.length + 1 };
  (save.slotLog.hogyokuDev ??= []).push(rec);
  return rec;
}

/** 이 트랙이 지금 가진 재료·공명으로 갈 수 있는 최고 강 (일괄 강화 상한): +1 씩, 누적 재료가 가진 것 안이고 막힘(붕옥 미등장·공명 전 26강)이 없는 데까지, 최대 trackMax. 한 강도 못 가면 지금 강 */
export function developReach(save: SaveData, track: HogyokuTrackId): number {
  const HX = BALANCE.provisional.hogyoku;
  const h = save.hogyoku;
  const cur = h.tracks[track] ?? 0;
  if (!h.tabOpen) return cur;
  const have = materialHave(save, track);
  let t = cur;
  while (t < HX.trackMax && (t + 1 <= HX.trackHalf || h.resonance) && trackCostSum(track, cur, t + 1) <= have) t++;
  return t;
}

export type DevelopToResult = { ok: true; track: HogyokuTrackId; from: number; level: number; spent: number } | { ok: false; reason: DevelopBlock | 'target' };

/** 붕옥 일괄 강화 = 트랙 하나 목표 강까지 한 번에 (GDD 12-3 v6.542 — 무기 부위 일괄 강화와 같은 흐름, 사용자 2026-12-10 "붕옥 강화도 장비 강화처럼 수정 ㄱㄱ"):
 *  실패 없는 강화라 1강을 (목표 − 지금)번 한 것과 결과·재료·런 로그가 같다. 목표가 갈 수 있는 최고(developReach)보다 높거나 틀리면 아무것도 안 바뀐다 */
export function developHogyokuTo(save: SaveData, track: HogyokuTrackId, target: number, nowMs: number = Date.now()): DevelopToResult {
  const from = save.hogyoku.tracks[track] ?? 0;
  const g = developGate(save, track);
  if (!g.ok) return { ok: false, reason: g.missing[0] ?? 'max' };
  if (!Number.isInteger(target) || target <= from || target > developReach(save, track)) return { ok: false, reason: 'target' };
  let spent = 0;
  while ((save.hogyoku.tracks[track] ?? 0) < target) {
    const rec = developHogyoku(save, track, nowMs);
    if (!rec) break; // developReach 로 확인했으니 닿지 않는다
    spent += rec[track];
  }
  return { ok: true, track, from, level: save.hogyoku.tracks[track] ?? 0, spent };
}

/** 일괄 강화 (GDD 12-3 v6.014 [일괄 강화]): 가진 재료로 세 트랙 모두 갈 수 있는 데까지. 순서 = 지금 강이 가장 낮은 트랙부터 1강씩 번갈아
 *  (같으면 트랙 목록 순서) — 한 트랙만 먼저 치솟지 않게. 오른 강 수를 트랙별로 돌려준다 */
export function developAll(save: SaveData, nowMs: number = Date.now()): { gained: HogyokuCost; records: HogyokuDevRecord[] } {
  const gained = emptyHogyokuTracks();
  const records: HogyokuDevRecord[] = [];
  for (;;) {
    const open = HOGYOKU_TRACK_IDS.filter((id) => developGate(save, id).ok);
    if (open.length === 0) break;
    const pick = open.reduce((a, b) => ((save.hogyoku.tracks[b] ?? 0) < (save.hogyoku.tracks[a] ?? 0) ? b : a));
    const rec = developHogyoku(save, pick, nowMs);
    if (!rec) break;
    gained[pick] += 1;
    records.push(rec);
  }
  return { gained, records };
}

/** 이 트랙이 지금 등급 1위인가 (1위 번호는 등급 데이터의 맨 위 번호) */
export function trackIsTopRank(t: Pick<SaveData, 'rank'>): boolean {
  return rankOf(t.rank) === RANK_HOLDERS[0]!.rank;
}

/** 합체 판정에 쓰는 한 캐릭터의 상태 */
export function fusionInputOf(t: Pick<SaveData, 'evolution' | 'rebirth' | 'factionId'>): FusionInput {
  const form = t.evolution.formId ? tryGetForm(t.evolution.formId) : undefined;
  return { rebirths: t.rebirth.count, hidden: form?.hidden === true, elements: playerElementsOf(t.evolution), category: (form ? formCategoryOf(form, t.factionId) : undefined) ?? 'mixed' };
}

export type FusionBlock = 'tab' | 'resonance' | 'tracks' | 'develop' | 'rank' | 'expedition' | 'dead' | 'owned';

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
  if (tracks.some((t) => t.activeExpedition != null)) missing.push('expedition');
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

function summaryOf(t: Pick<SaveData, TrackKey>): FusionCharacterSummary {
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
  const record: FusionRecord = { at: nowMs, index, transcendentId: def.id, matched, characters, soulSpent, jade, baseFactionId: transcendent.factionId };
  save.slotLog.fusions.push(record);
  save.transcendentDex.push({ id: def.id, at: nowMs, fusionIndex: index });
  // 세 트랙 31~50강 진행만 0 으로 (GDD 12-4 v6.017, 돌아갈 강 = afterFusionLevel 30 = 개발 60%): 강화로 오른 능력치(developed)는 그대로
  for (const id of HOGYOKU_TRACK_IDS) save.hogyoku.tracks[id] = Math.min(save.hogyoku.tracks[id] ?? 0, HX.afterFusionLevel);
  save.shared.jade += jade;
  // 새 두 캐릭터: 같은 종족들, 1단계 완전 초기. 스킨(꾸밈)만 그대로 입는다. 이미 있던 초월자 트랙은 그대로
  const fresh = (t: Pick<SaveData, TrackKey>, salt: number) => ({ ...newTrack(t.factionId, nowMs, salt), skin: t.skin, wear: { ...t.wear } });
  const parked: TrackData[] = [activeTrackOf(save, nowMs), ...save.otherTracks].map((t, i) => (trackRulesOf(t).fusion ? { ...fresh(t, i), parkedAt: nowMs } : t));
  // 합체 직후 = 새 초월자의 방 (지금 트랙 = 초월자, 두 캐릭터는 쉬는 트랙으로)
  putActiveTrack(save, transcendent);
  save.otherTracks = parked;
  save.trackNotice = trackIdOf(transcendent);
  checkTitles(save, 'fusion', nowMs);
  return { ok: true, def, record, jade, completed: allTranscendentsOwned(save.transcendentDex.map((x) => x.id)) };
}

const jsonClone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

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
    for (const id of t.build.owned) if (!build.owned.includes(id)) build.owned.push(id);
    for (const id of t.build.slots) {
      if (id === null || build.slots.includes(id)) continue;
      const i = build.slots.indexOf(null);
      if (i < 0) break;
      build.slots[i] = id;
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
    rank: newRankState(), training: jsonClone(base.training), skin, rebirth, wear: { ...base.wear },
    difficulty: { unlocked, last: Math.min(unlocked, tierStar), streak: { star: Math.min(unlocked, tierStar), count: 0 } },
    endless: mergeEndless(chars.map((t) => t.endless)), // 무한 모험 기록 (C.738): 높은 쪽
    adventure: mergeAdventure(chars.map((t) => t.adventure)), // 일반 모험 진행 (C.678): 탑처럼 높은 쪽 — 키웠던 캐릭터들의 클리어·영옥 기록 합침(영옥 다시 안 줌)
    tower: { best: Math.max(...chars.map((t) => t.tower.best)), tickets: newTickets() },
    autoAbsorb: sanitizeAutoAbsorbOptions(base.autoAbsorb), // 자동 흡수 옵션 (C.600): 키웠던 캐릭터 것을 그대로
    autoBlocks: base.autoBlocks !== false, // 자동 블록 (C.731): 키웠던 캐릭터 것을 그대로
    mazeMemory: {}, // 고정 던전 기억 (C.609): 초월자 트랙은 새로
    weapon: newWeaponState(), // 고유 무기 (C.583, 임시): 초월자 트랙은 새 무기로 시작 — 키웠던 캐릭터 트랙의 무기는 그 트랙에 그대로
  };
}

/** 한 캐릭터의 지금 전투 빌드 (합체 순간 저장 — GDD 12-4 v6.037) */
function basisBuildOf(t: Pick<SaveData, 'factionId' | 'build' | 'evolution'>): CombatBasisBuild {
  const e = t.evolution;
  return { factionId: t.factionId, formId: e.formId, formHistory: [...e.formHistory], ...(e.ascended ? { ascended: true } : {}), build: cloneBuildOf(t.build), abilities: e.abilities ? cloneLoadout(e.abilities) : newAbilityLoadout() };
}

/** 초월자 전투 기반 상태: '초월자' = 합친 빌드, 키웠던 캐릭터마다(종족 id 키, 먼저 온 것) 그 캐릭터 빌드. 처음 고른 것 = 초월자 */
function combatBasisFor(chars: readonly Pick<SaveData, 'factionId' | 'build' | 'evolution'>[], merged: CombatBasisBuild): CombatBasis {
  const builds: Record<string, CombatBasisBuild> = { [TRANSCENDENT_BASIS]: cloneBasisBuild({ ...merged, formHistory: [...merged.formHistory] }) };
  if (!merged.ascended) delete builds[TRANSCENDENT_BASIS]!.ascended;
  for (const t of chars) if (!(t.factionId in builds)) builds[t.factionId] = basisBuildOf(t);
  return { current: TRANSCENDENT_BASIS, builds };
}

/** 전투 기반 고르기 칸 (GDD 12-4 v6.037): 초월자 / 키웠던 <종족 이름>(종족 설정 순서). 초월자 트랙이 아니면 빈 목록 */
export function basisChoices(save: Pick<SaveData, 'transcendentId' | 'evolution'>): { key: string; label: string; factionId: string | null; current: boolean }[] {
  const b = save.transcendentId ? save.evolution.basis : undefined;
  if (!b) return [];
  const out: { key: string; label: string; factionId: string | null; current: boolean }[] = [];
  if (b.builds[TRANSCENDENT_BASIS]) out.push({ key: TRANSCENDENT_BASIS, label: '초월자', factionId: null, current: b.current === TRANSCENDENT_BASIS });
  for (const f of FACTIONS) if (b.builds[f.id]) out.push({ key: f.id, label: `키웠던 ${f.name}`, factionId: f.id, current: b.current === f.id });
  return out;
}

/** 전투에 쓰는 종족 설정 id (블록 계열 이름·분류): 초월자 트랙이면 고른 전투 기반의 종족, 아니면 트랙 종족 (GDD 12-4 v6.037) */
export function combatFactionIdOf(save: Pick<SaveData, 'factionId' | 'evolution'>): string {
  const b = save.evolution.basis;
  return b?.builds[b.current]?.factionId ?? save.factionId;
}

export type BasisSwitchResult = { ok: true; changed: boolean } | { ok: false; reason: 'not-transcendent' | 'unknown' | 'expedition' };

/** 전투 기반 바꾸기 (GDD 12-4 v6.037): 지금 기반의 빌드·특성(편집한 것 포함)을 그 기반 자리에 넣어 두고, 고른 기반의 빌드·특성을 트랙에 꺼낸다(기반별 편집은 따로 유지).
 *  능력치·외형은 그대로. 원정 중엔 못 바꾼다(추천안). 런 로그 basisChanges 에 남긴다 */
export function switchCombatBasis(save: SaveData, key: string, nowMs: number = Date.now()): BasisSwitchResult {
  const b = save.transcendentId ? save.evolution.basis : undefined;
  if (!b) return { ok: false, reason: 'not-transcendent' };
  const next = b.builds[key];
  if (!next) return { ok: false, reason: 'unknown' };
  if (save.activeExpedition != null) return { ok: false, reason: 'expedition' };
  if (b.current === key) return { ok: true, changed: false };
  const cur = b.builds[b.current];
  if (cur) {
    cur.build = cloneBuildOf(save.build);
    cur.abilities = save.evolution.abilities ? cloneLoadout(save.evolution.abilities) : newAbilityLoadout();
  }
  save.build = cloneBuildOf(next.build);
  save.evolution.abilities = cloneLoadout(next.abilities);
  (save.runLog.basisChanges ??= []).push({ at: nowMs, from: b.current, to: key });
  b.current = key;
  syncTrackFormMain(save); // 기반이 바뀌면 메인 블록도 그 기반 진화체 것으로 (C.798)
  fitSkinToLock(save); // 초월자 기반으로 오면 묶음 밖 스킨 → 그 묶음 첫 모델 (GDD 12-4 v6.093, C.465)
  return { ok: true, changed: true };
}

/** 귀환 정산 선택: holdEvolution = 진화 기준에 닿았어도 여기서 진화하지 않고 연출 차례(evolution.pending)만 남긴다 — 화면이 진화 연출을 틀고
 *  끝나면 evolveAfterReturn, 3번 터치 취소면 cancelEvolution 을 부른다 (GDD 8-5 v6.254, C.568). 튜토리얼 중이면 차례 없이 바로 진화(연출은 터치 취소 없음) */
export interface RecordExpeditionOptions {
  holdEvolution?: boolean;
}

/** 미로 타일 = 소모품 (GDD 6-17 v6.314 사용자 "모험에 쓰면 그냥 사라지게 해", C.611): 출발 전 골라 간 타일(exp.branch.picked)을 가방 타일(tiles.collection)에서 1장씩 뺀다.
 *  출발하는 순간 쓴 것으로 — 이벤트 칸을 밟았는지·자동 모드와 무관. 쓴 것을 돌려준다(런 로그 map.picked 가 같은 값) */
export function spendBranchTiles(save: Pick<SaveData, 'tiles'>, exp: Pick<ExpeditionState, 'branch'>): string[] {
  const picked = exp.branch?.picked ?? [];
  const col = save.tiles.collection;
  const used: string[] = [];
  for (const id of picked) {
    if ((col[id] ?? 0) <= 0) continue;
    col[id] = (col[id] ?? 0) - 1;
    if (col[id] === 0) delete col[id];
    used.push(id);
  }
  return used;
}

/** 보급 칸 정산 (튜토리얼 미로 — GDD 13-2 v6.313, C.611): 밟은 보급 칸이 있으면 던전 데이터 supply 를 가방으로. 물건·먹이마다 이미 그 개수만큼 가졌으면 안 준다
 *  (사용자 "어느길로 가도 그 튜토리얼에서 쓰이는 먹이랑 구급상자 있잖아. 그거 줘" — 13-5 회복 안내 지급은 이미 가졌으면 건너뜀). 준 것을 돌려준다 */
export function grantMazeSupplies(save: SaveData, map: { dungeon?: string; supplies?: number } | undefined): { items: [string, number][]; food: [FoodId, number][] } {
  const out = { items: [] as [string, number][], food: [] as [FoodId, number][] };
  if (!map?.dungeon || !map.supplies) return out;
  const sup = getMazeDungeon(map.dungeon)?.supply;
  if (!sup) return out;
  for (const [id, n] of Object.entries(sup.items)) {
    const add = n - (save.shared.items[id] ?? 0);
    if (add > 0) {
      storeConsumable(save, id, add);
      out.items.push([id, add]);
    }
  }
  for (const [id, n] of Object.entries(sup.food) as [FoodId, number][]) {
    const add = n - (save.shared.food[id] ?? 0);
    if (add > 0) out.food.push([id, addFood(save.shared.food, id, add)]);
  }
  return out;
}

/** 끝난 원정을 세이브에 반영: 전투 기록·런 기록, 보존된 타일을 보유에 더함, 둥지 상태 갱신.
 *  진화 타이밍(걸음 수)에 닿았으면 둥지에 돌아온 그 순간 상태로 자동 진화한다 (GDD 20-5 v4.1, 패배로 돌아와도). 진화했으면 그 결과를 돌려준다(화면이 연출).
 *  opts.holdEvolution 이고 물어도 되는 때면(GDD 8-5) 진화하지 않고 null — evolutionChoicePending 이 true 가 된다 */
export function recordExpedition(save: SaveData, exp: ExpeditionState, nowMs: number = Date.now(), opts: RecordExpeditionOptions = {}): EvolveResult | null {
  const log = save.runLog;
  log.battles.push(...exp.battles);
  log.runs.push({ ...buildRunRecord(exp), gender: save.gender, ...(save.name ? { name: save.name } : {}) });
  // 고정 던전 기억 (GDD 6-17 ⑫·⑪, C.609): 간 칸 · 체크포인트에서 귀환했으면 거기서 이어 감
  rememberMaze(save, log.runs[log.runs.length - 1]!.map);
  grantMazeSupplies(save, log.runs[log.runs.length - 1]!.map); // 보급 칸 (튜토리얼 미로 — C.611)
  // 적 도감 (GDD 200장 3·4): 치른 전투마다 만남 +1, 이겼으면 잡은 수 +1 (일반·강적·보스 모두). 처음 만난 곳 = 이 원정의 사냥터
  for (const b of exp.battles) noteEnemyBattle((save.enemyDex ??= {}), b.enemyId, b.won, whereGround(exp.groundId), nowMs);
  for (const a of exp.absorbRecords) noteEnemyAbsorb(save.enemyDex, a.enemyId, absorbModeOf(a), nowMs); // 흡수 종류별 횟수 (200장 9)
  log.absorbs.push(...exp.absorbRecords);
  // 첫 원정 튜토리얼 (GDD 67장 3·4번): 흡수 기록 대신 '튜토리얼 보상'으로 따로, 방에서 다음 할 일 안내를 띄울 차례로
  // 튜토리얼 [포기](endReason abort — C.862, 옛 C.835 [귀환]): 튜토리얼 완료로 치지 않는다 — 'first-run' 그대로, 보상·회복 안내 없음 → 다음 모험에서 다시 (provisional)
  const tutorialAbort = isTutorialAbort(exp);
  if (exp.tutorial && !tutorialAbort) {
    const r = exp.tutorialReward;
    if (r) (log.tutorialRewards ??= []).push({ at: nowMs, runId: exp.runId, factionId: exp.factionId, kind: 'first-absorb', enemyId: r.enemyId, element: r.element, ev: { ...r.ev }, tierIndex: exp.evolution.tierIndex });
    markGuideDone(save.help, 'first-run');
  }
  // 리스크 기록: 최고치, 폭주(호로화) 횟수, 돌파 후 생존(= 돌파하고도 귀환) 횟수 (GDD 9장)
  log.risk.peak = Math.max(log.risk.peak, exp.riskPeak);
  if (exp.breakthrough) {
    log.risk.breakthroughs++;
    if (exp.outcome === 'returned') log.risk.survivedBreakthroughs++;
  }
  // 속성 보너스 완성 기록(runLog.lineages)은 C.150 에 멈춤 — 같은 속성 3개 보너스 삭제 (GDD 94장 B 후속). 옛 기록 자리는 그대로 둔다
  // 전투 시간 초과 = 모험 실패 (C.767, GDD 6-18): 이 모험에서 받을 것 전부 없음 — 전리품·드롭·흡수(빌드·노력치·걸음)·펫 친밀도·무한 기록·영옥. 기록(런 로그·도감 만남)과 둥지 상태(리스크·허기·체력)는 남긴다
  const forfeit = isTimeOver(exp);
  // 붕옥 재료 사냥 드롭 (GDD 12-3 v6.015): 이 원정에서 이긴 전투마다 (+ 바퀴 변이 폭풍의 강적 추가분, GDD 25-5). 런 로그 slotLog.hogyokuMaterials 'hunt'
  const drops = forfeit ? null : rollHogyokuDrops(exp.battles, exp.runId, exp.bonusSoul ?? 0);
  if (drops) for (const id of HOGYOKU_TRACK_IDS) gainHogyokuMaterial(save, id, drops[id], 'hunt', nowMs);
  // 초월 조각 (GDD 12-4 v6.048, C.441): 초월자 트랙이 이긴 전투마다 일반 1·강적 3·보스 8 (승패 무관 — 이긴 전투만 셈). 런 로그 kitShards 'gain'
  if (!forfeit && save.transcendentId && exp.evolution.kit) {
    const shards = transcendShardsOfBattles(exp.battles.map((b) => ({ won: b.won, enemyClass: b.enemyClass, boss: isBossId(b.enemyId) })));
    if (shards > 0) {
      save.shared.transcendShards += shards;
      (save.runLog.kitShards ??= []).push({ at: nowMs, kind: 'gain', runId: exp.runId, amount: shards });
    }
    exp.transcendShards = shards;
  }
  // 먹이 전리품 (GDD 23-1): 지킨 먹이를 보유에 넣고(보관 상한 없음 — GDD v6.005), 그래도 하나도 없으면 간식 2개 (막힘 방지). 결과 화면이 exp.foodSettled 를 읽는다
  const sum = summarize(exp);
  exp.foodSettled = settleFood(save.shared.food, sum.keptFood, sum.lostFood);
  // 골드 (C.57): 번 것 − 상인에게 쓴 것 (패배하면 마지막 바퀴에 번 것은 잃는다)
  save.shared.tradeCoins = Math.max(0, save.shared.tradeCoins + sum.keptGold);
  // 시간 초과 실패 (C.767): 빌드·진화 사본을 합치지 않는다 — 떠날 때 그대로 (흡수한 블록·노력치·걸음 없음)
  if (!forfeit) {
    save.build = cloneBuildOf(exp.build);
    // 진화 상태: 원정 중 쌓인 걸음·흡수 속성·노력치·행동 기록을 합친다. 폭주(호로화)는 원정당 한 번 센다 (아란칼 행동 히든, GDD 20-5)
    const prevAbilities = save.evolution.abilities;
    save.evolution = cloneEvolution(exp.evolution);
    // 특성 보유·장착 (C.220): 원정 사본에 없으면(옛 원정 저장) 세이브 것을 그대로
    if (!save.evolution.abilities) save.evolution.abilities = prevAbilities ? cloneLoadout(prevAbilities) : { ...newAbilityLoadout(), slots: abilitySlotCount(save.rebirth.count, false) };
    if (exp.breakthrough) recordEvolutionBreakthrough(save.evolution);
    // 사냥꾼 조건 (GDD 126장 7, C.220): hunterLap 바퀴째 이상에서 강적을 hunterElites 마리 이상 쓰러뜨린 원정
    const HD = BALANCE.provisional.evolution.hidden;
    if (exp.battles.filter((b) => b.won && b.enemyClass === 'elite' && b.lap >= HD.hunterLap).length >= HD.hunterElites) recordEvolutionHunterRun(save.evolution);
  }
  for (const id of sum.kept) save.tiles.collection[id] = (save.tiles.collection[id] ?? 0) + 1;
  // 놓지 않고 남은 획득 타일은 이미 보유에 들어 있다 — 덱이 없어져(C.140) 따로 넣을 곳이 없다
  if (!forfeit) { // 시간 초과 실패 (C.767): 펫·장비·각인석·출정품·재료 드롭 없음
    settlePets(save, exp, nowMs);
    settleGear(save, exp, nowMs);
    settleEngraves(save, exp, nowMs);
    settleSortieFinds(save, exp);
    settleMatFinds(save, exp.matFinds ?? [], exp.runId, nowMs); // 장비 재료 (C.663)
  }
  settleWanderer(save, nowMs);
  const end = applyExpeditionEnd(save.nest, exp, nowMs);
  // 돌봄 상태 (GDD 102장·9장): 패배 = 쓰러짐, 귀환으로 풀린 쇠약·피곤
  if (end.collapsed) logVital(save, { at: nowMs, kind: 'collapse', cause: 'defeat', runId: exp.runId });
  if (end.died) logVital(save, { at: nowMs, kind: 'death', ...(summarize(exp).outcome === 'defeated' ? { cause: 'defeat' as const } : {}), runId: exp.runId });
  for (const st of end.recovered) logVital(save, { at: nowMs, kind: 'recover', status: st, runId: exp.runId });
  // 빈사로 귀환 (GDD 8-5 v6.164 혈 진화 조건, C.532): 정산 뒤 둥지가 빈사(져서 빈사가 됐거나 빈사로 떠나 빈사로 돌아옴) — 그 단계 기록 +1 · 런 기록 collapsedReturn.
  // 튜토리얼 빈사(아래)·사망은 세지 않는다
  if (save.nest.collapsed && !save.nest.dead && !exp.tutorial) {
    recordEvolutionCollapsedReturn(save.evolution);
    const run = log.runs[log.runs.length - 1];
    if (run && run.runId === exp.runId) run.collapsedReturn = true;
  }
  // 튜토리얼 회복 안내 (GDD 123장 5 수정 v5.280, C.199): 첫 원정을 마치면 빈사로 복귀 → 방에서 회복 안내(recover). '다음 할 일'은 그 안내를 마친 뒤 (recoverTutorial.recoverFeed)
  if (exp.tutorial && !tutorialAbort && !save.nest.dead) {
    if (collapseNest(save.nest, nowMs)) logVital(save, { at: nowMs, kind: 'collapse', cause: 'tutorial', runId: exp.runId });
    queueGuide(save.help, 'recover');
  }
  // 수련권 (GDD 216장 1·3, C.354): 귀환 지급은 없다 — 이 원정에서 강적·보스를 잡아 나온 수련권(ticketFinds)을 승패 무관 더하고 런 로그에 남긴다. 개수 제한 없음
  if (!forfeit) settleTrainingTickets(save, exp, nowMs); // 시간 초과 실패 (C.767): 수련권도 없음
  save.activeExpedition = null;
  save.lastScreen = 'room';
  // 연속 클리어 (GDD 32-1 10번): 자유 원정 귀환 +1 / 패배 0 — 스테이지 모험은 연속 클리어 없음(C.678, GDD 6-9 v6.405)
  if (!exp.stage) settleStreak(save, exp);
  // 스테이지 클리어 (C.678, GDD 6-1 v6.405): 목적지 보스를 쓰러뜨리고 귀환(map-clear) = 클리어 — 기록·영옥(노멀·어려움 첫 클리어 각 1)·다음 스테이지 열림
  // 무한 모험 (C.738, GDD 6-18): 귀환·쓰러짐 모두 기록 — 난이도별 최고 바퀴·보스 · 첫 '깸' 영옥 (C.751 난이도 잠금 없음). 스테이지 클리어·마지막 스테이지는 안 건드린다
  // 시간 초과 실패 (C.767): 최고 바퀴·보스 기록·첫 '깸' 영옥 갱신 없음
  if (exp.stage?.mode === 'endless') {
    if (!forfeit) {
      const r = settleEndless(save.endless, exp.stage.level ?? 1, exp.stage.run ?? 1, exp.stage.bossKills ?? 0);
      save.shared.jade += r.jade;
      exp.endlessSettled = r;
    }
  } else if (exp.stage) {
    save.adventure.last = { stage: exp.stage.id, diff: exp.stage.diff };
    // 끝방 보스 확률 = 이번 모험 안의 바퀴 수 (v6.463) — 모험 사이에 남기는 회차는 없다
    if (exp.endReason === 'map-clear') {
      const r = settleStageClear(save.adventure, exp.stage.id, exp.stage.diff);
      if (r) {
        save.shared.jade += r.jade;
        // 챕터 보스 스테이지 어려움 첫 클리어 = 영웅 장신구 1개 (C.712, balance adventure.hardBossFirstGear — 가득이면 판 골드)
        if (r.firstClear && exp.stage.diff === 'hard' && getStage(exp.stage.id)?.kind === 'boss' && gearUnlocked(save)) r.gear = grantStageGear(save, exp.seed, nowMs);
        exp.stageSettled = r;
        const run = log.runs[log.runs.length - 1];
        if (run && run.runId === exp.runId) run.stageClear = { first: r.firstClear, jade: r.jade, ...(r.opened ? { opened: r.opened } : {}) };
      }
      // 스토리 모험 3챕터 보스 첫 처치면 붕옥 등장 + 두 번째 트랙 (C.734 — 옛 '스토리 전부 클리어')
      checkTrackOpen(save, nowMs);
    }
  }
  // 모험 보스 (GDD 37장 → C.734 스토리 모험 끝방 보스): 도감 처치 수·런 로그·첫 처치 영옥 (골드·잔치는 원정 전리품으로 이미 들어왔다)
  settleFreeBoss(save, exp, nowMs);
  checkTitles(save, 'expedition', nowMs);
  if (!canEvolve(save.evolution) || firstEvolutionGated(save)) return null;
  // 진화 연출 취소·배제 (GDD 8-5 v6.254, C.568): 마지막 취소 뒤 둥지로 돌아온 원정 수(패배 포함, 튜토리얼 제외 — 특수던전은 이 정산을 거치지 않는다).
  // 배제를 뺀 후보가 없는데 forceAfterRuns 번째 귀환이면 배제를 풀고 그 순간 판정으로 강제 진화(터치 취소 없음)
  const ev = save.evolution;
  let forced = false;
  if ((ev.excluded?.length ?? 0) > 0) {
    if (!exp.tutorial) ev.cancelRuns = (ev.cancelRuns ?? 0) + 1;
    if (!evolutionReady(save, exp) && (ev.cancelRuns ?? 0) >= BALANCE.provisional.evolution.cancel.forceAfterRuns) {
      delete ev.excluded;
      delete ev.cancelRuns;
      forced = true;
    }
  }
  if (!evolutionReady(save, exp)) return null; // 배제된 진화체뿐 — 다른 진화체 조건을 채울 때까지 연출 없음
  // 화면이 연출을 튼다 — 여기서는 진화하지 않고 차례만 세이브에 남긴다(연출 도중 껐다 켜도 방에서 다시 튼다, 공짜 취소 막음). 튜토리얼 중이면 바로 진화
  if (opts.holdEvolution && !exp.tutorial && !tutorialInProgress(save)) {
    ev.pending = { hunger: exp.hunger, condition: exp.condition, runId: exp.runId, ...(forced ? { forced: true } : {}) };
    return null;
  }
  return evolveAfterReturn(save, exp, nowMs);
}

/** 진화 판정 문맥 (진화 순간 돌봄·리스크·교감·계보·능력치 합계) — performEvolution 과 후보 확인이 같은 값을 쓴다 */
function judgeContextOf(save: SaveData, care: { hunger: number; condition: number }): JudgeContext {
  return {
    factionId: save.factionId, build: save.build, hunger: care.hunger, condition: care.condition, rebirths: save.rebirth.count,
    risk: save.nest.risk, bond: save.nest.bond, failLineage: failLineageOf(save), collapsed: save.nest.collapsed === true, // 허무형 (GDD 8-8, C.497): 빈사로 귀환
    statTotal: STAT_IDS.reduce((a, k) => a + currentStats(save.evolution, save.factionId, statBonusOf(save).total)[k], 0),
  };
}

/** 첫 진화 관문 (GDD 8-1 v6.563, C.848 — 사용자 2026-12-14 "적어도 1챕은 다 밀어야 진화하게 하자"): 1단계 몸이고 그 종족 트랙이 스토리 모험
 *  balance evolution.firstGateChapter 챕터 보스 스테이지를 아직 못 깼으면 true — 걸음을 채워도 진화하지 않는다. 이미 진화한 몸·초월자 트랙은 관문 없음 */
export function firstEvolutionGated(save: SaveData): boolean {
  const n = BALANCE.provisional.evolution.firstGateChapter;
  return n > 0 && save.evolution.tierIndex === 0 && !save.transcendentId && !chapterBossCleared(save, n);
}

/** 관문에 걸려 기다리는 중인가 (걸음은 채웠는데 챕터를 못 깸) — 결과·원정 화면 안내 */
export function evolutionWaitsForChapter(save: SaveData): boolean {
  return canEvolve(save.evolution) && firstEvolutionGated(save);
}

/** 지금 진화할 수 있나 (GDD 8-5 v6.254, C.568): 진화 기준(걸음 수)에 닿았고, 배제 목록을 뺀 판정 후보가 하나라도 있다 */
export function evolutionReady(save: SaveData, care: { hunger: number; condition: number } = save.nest): boolean {
  return canEvolve(save.evolution) && !firstEvolutionGated(save) && judgeCandidates(save.evolution, judgeContextOf(save, care)).length > 0;
}

/** 진화 연출을 3번 터치로 취소할 수 있나 (GDD 8-5 v6.254, C.568): 강제 진화(취소 뒤 원정 7번)·튜토리얼 원정·튜토리얼 안내 중이면 못 한다 */
export function evolutionCancelAllowed(save: SaveData, pending: Pick<EvolutionPending, 'forced'> | null = save.evolution.pending ?? null): boolean {
  return pending?.forced !== true && !tutorialInProgress(save);
}

/** 방에 들어올 때·결과 화면 뒤에 틀 진화 연출 차례 (GDD 8-5 v6.254, C.568): 그 원정의 몸 상태. 이제 진화할 수 없으면(옛 표시·배제) 지우고 null */
export function pendingEvolution(save: SaveData): EvolutionPending | null {
  const p = save.evolution.pending;
  if (!p) return null;
  if (!evolutionReady(save, p)) {
    delete save.evolution.pending;
    return null;
  }
  return p;
}

/** 귀환 뒤 진화 (GDD 8-5 — 연출이 끝났을 때): 돌보기 판정은 원정을 마친 몸 상태로 (패배 페널티 쇠약은 넣지 않는다: 지고 돌아왔다고 실패형이 되지는 않는다, C.47 정한 것).
 *  허무형 빈사 판정은 둥지 상태(귀환 정산 뒤 — 패배면 빈사) */
export function evolveAfterReturn(save: SaveData, exp: Pick<ExpeditionState, 'hunger' | 'condition'>, nowMs: number = Date.now()): EvolveResult {
  return performEvolution(save, nowMs, { hunger: exp.hunger, condition: exp.condition });
}

/** 진화 연출을 취소했다 (GDD 8-5 v6.254, C.568 — 3번 터치 → [취소한다]): 그 단계에 머문다(걸음·흡수·노력치는 그대로 쌓임). 그 순간 판정 후보 진화체 전부를
 *  배제 목록에 더하고 취소 수 +1 · 마지막 취소 뒤 원정 수 0 · 연출 차례 지움 · 런 로그 tiers.cancels 1건. 진화할 수 없는 때(기준 미달·후보 없음)·강제 진화면 아무것도 안 하고 null */
export function cancelEvolution(save: SaveData, nowMs: number = Date.now()): EvolutionCancelRecord | null {
  const p = save.evolution.pending;
  const care = p ?? save.nest;
  if (p?.forced || !canEvolve(save.evolution) || firstEvolutionGated(save)) return null;
  const candidates = judgeCandidates(save.evolution, judgeContextOf(save, care)).map((c) => c.formId);
  if (candidates.length === 0) return null;
  const count = recordEvolutionCancel(save.evolution, candidates);
  const rec: EvolutionCancelRecord = { at: nowMs, tier: save.evolution.tierIndex, count, formId: save.evolution.formId, steps: save.evolution.steps, excluded: candidates, ...(p ? { runId: p.runId } : {}) };
  (save.runLog.tiers.cancels ??= []).push(rec);
  return rec;
}

/** 원정에서 나온 수련권 정산 (GDD 216장 1·3): 수련권 + 런 로그 trainingTickets */
function settleTrainingTickets(save: SaveData, exp: ExpeditionState, nowMs: number): void {
  for (const f of exp.ticketFinds ?? []) {
    addTrainingTicket(save.training);
    (save.runLog.trainingTickets ??= []).push({ at: nowMs, factionId: save.factionId, source: 'expedition', from: f.from, enemyId: f.enemyId, runId: exp.runId, lap: f.lap });
  }
}

/** 우라하라 (GDD 5-5, C.549): 원정 귀환 때는 머무는 시간이 끝났으면 떠나보내기만 한다 (등장은 모험 중 마주침 — meetWanderer) */
function settleWanderer(save: SaveData, nowMs: number): void {
  expireWanderer(save, nowMs);
}

/** 우라하라가 지금 와 있나 (GDD 5-5): 방문이 있고 마주친 뒤 15분 전 */
export function wandererHere(save: Pick<SaveData, 'shared'>, nowMs: number = Date.now()): boolean {
  return wandererHereAt(save.shared.wanderer, nowMs);
}

/** 머무는 시간이 끝났으면 떠나보낸다 (GDD 5-5): 런 로그 leave(at = 떠난 시각). 떠났으면 true — 부른 쪽이 저장·화면 갱신 */
export function expireWanderer(save: SaveData, nowMs: number = Date.now()): boolean {
  const v = save.shared.wanderer.visit;
  if (!v || nowMs < wandererLeaveAt(v)) return false;
  save.runLog.wanderer.push({ at: wandererLeaveAt(v), factionId: save.factionId, kind: 'leave', tier: v.tier, unsold: v.stock.filter((x) => !x.sold).length });
  save.shared.wanderer.visit = null;
  return true;
}

/** 모험 중 우라하라와 마주쳤다 (GDD 5-5, C.549 — 엔진 이벤트 wanderer-meet 를 받은 화면이 부른다): 이 순간부터 15분 시장에 와 있다.
 *  품목은 기존 규칙 그대로 오는 순간 뽑는다(원정 시드·바퀴·칸으로 재현 가능, 펫 해금 전 펫 알 빼기). 런 로그 wanderer arrive(lap·cell).
 *  이미 와 있으면 아무것도 안 하고 null (엔진이 이미 막지만 한 번 더) */
export function meetWanderer(save: SaveData, exp: Pick<ExpeditionState, 'seed' | 'runId'> & { difficulty?: number }, m: { lap: number; cell: number; at: number }): WandererVisit | null {
  expireWanderer(save, m.at);
  if (save.shared.wanderer.visit) return null;
  const rand = wandererCellRng(exp.seed, m.lap, m.cell, 1);
  const tier = rollWandererTier(rand, exp.difficulty); // 높은 ★ 일수록 높은 티어 (C.681, 사용자 2026-12-07)
  // 펫이 열리기 전(첫 환생 전)에는 펫 품목이 목록에 안 나온다 (GDD 241-0, C.408)
  // 정해진 펫·타일 품목(C.684): 이미 가진 펫·이 종족이 못 쓰는 타일은 그 칸에 안 뜬다
  const petsOpen = petsUnlocked(save);
  const gearOpen = gearUnlocked(save);
  const weaponOpen = weaponUnlocked(save);
  const rarePool = tileDrawGroup('rare', save.factionId);
  const skip = (id: string): boolean => {
    const w = getWandererItem(id);
    if (w?.kind === 'pet') return !petsOpen || (w.item !== undefined && (save.shared.pets.owned[w.item] !== undefined || !getFaction(save.factionId).pets.includes(w.item)));
    if (w?.kind === 'rareTile') return !save.tiles.unlocked || (w.item !== undefined && !rarePool.includes(w.item)); // 타일 해금 전에는 안 나온다 (GDD 5-5)
    // 장비·무기 해금 전에는 그 품목이 목록에 안 나온다 (C.840, GDD 10-2 — 장비 = 장비 품목 · 무기 = 각인석·제련석, 따로 판정)
    if (w?.kind === 'gear') return !gearOpen;
    if (w?.kind === 'engrave' || w?.kind === 'refine') return !weaponOpen;
    return false;
  };
  // 처음 마주친 방문 (GDD 5-5 v6.333, C.618): 품목 고정(provisional)·모두 반값 + 방(홈)에 돌아오면 우라하라 안내. 한 번만(shared.wanderer.met)
  const first = !save.shared.wanderer.met;
  const stock = first ? firstVisitStock(skip) : rollWandererStock(tier, rand, skip);
  const visit: WandererVisit = { at: m.at, runId: exp.runId, tier, stock, ...(first ? { first: true as const } : {}) };
  save.shared.wanderer.visit = visit;
  save.shared.wanderer.met = true;
  if (first) queueGuide(save.help, 'wanderer-intro');
  save.runLog.wanderer.push({ at: m.at, factionId: save.factionId, kind: 'arrive', tier, runId: exp.runId, lap: m.lap, cell: m.cell, ...(first ? { first: true as const } : {}) });
  return visit;
}

/** 펫 정산 (GDD 90장): 바퀴 끝 보상 펫을 보관함에(이미 가졌으면 골드), 데리고 간 펫에 마친 바퀴를 친밀도로. 런 로그 pets */
function settlePets(save: SaveData, exp: ExpeditionState, nowMs: number): void {
  const ps = save.shared.pets;
  const log = save.runLog.pets;
  for (const f of exp.petFinds ?? []) {
    if (grantPet(ps, f.petId, nowMs)) log.push({ at: nowMs, factionId: save.factionId, kind: 'get', petId: f.petId, source: 'lap', runId: exp.runId });
    else {
      const gold = BALANCE.provisional.pets.dupGold;
      save.shared.tradeCoins += gold;
      log.push({ at: nowMs, factionId: save.factionId, kind: 'dupGold', petId: f.petId, runId: exp.runId, gold });
    }
  }
  if (exp.pet) petLaps(save, exp.pet.id, exp.lapsCompleted, nowMs, exp.runId);
  if (exp.pet2) petLaps(save, exp.pet2.id, exp.lapsCompleted, nowMs, exp.runId); // 2번째 칸 펫도 친밀도 (C.506)
}

/** 출정품 드롭 정산 (GDD 241-D 5): 원정에서 나온 출정품을 가방에(보유 상한 없음, C.651). 지고 와도 받는다(장비와 같이) */
function settleSortieFinds(save: SaveData, exp: ExpeditionState): void {
  for (const f of exp.sortieFinds ?? []) storeConsumable(save, f.id);
}

/** 각인석 정산 (GDD 9-1 v6.269, C.583): 원정에서 나온 각인석을 가방에(상한 없음, 지고 와도 받음). 런 로그 weapon stone */
function settleEngraves(save: SaveData, exp: ExpeditionState, nowMs: number): void {
  if (!weaponUnlocked(save)) return; // 무기 해금 전 = 각인석 없음 (C.840 — 원정 드롭 자체가 꺼져 있지만 옛 중간 저장까지 막는다)
  for (const f of exp.engraveFinds ?? []) gainEngrave(save, f.stone, 'drop', nowMs, { from: f.from, runId: exp.runId });
}

/** 장비 정산 (GDD 91장 2번): 원정에서 나온 장비를 보관함에(지고 와도 받음 — 펫과 같이). 가득이면 바로 판 골드. 런 로그 gear */
function settleGear(save: SaveData, exp: ExpeditionState, nowMs: number): void {
  if (!gearUnlocked(save)) return; // 장비 해금 전 = 장비 없음 (C.840)
  for (const f of exp.gearFinds ?? []) {
    const base = { at: nowMs, factionId: save.factionId, gearKind: f.roll.kind, grade: f.roll.grade, star: f.roll.star, ...(f.roll.legend ? { legend: f.roll.legend } : {}), source: 'drop' as const, from: f.from, runId: exp.runId, lap: f.lap };
    // 아이템이 아닌 종류(무기 — 형식 103 이전 원정 중간 저장에 남은 드롭, GDD 9-1 v6.269)는 판매가 골드로
    const it = isGearItemKind(f.roll.kind) ? grantGear(save.shared.gear, f.roll, nowMs) : null;
    if (it) save.runLog.gear.push({ ...base, kind: 'get', uid: it.uid });
    else {
      const gold = sellGold(f.roll);
      save.shared.tradeCoins += gold;
      save.runLog.gear.push({ ...base, kind: 'autoSell', gold });
    }
  }
}

/** 펫에 바퀴를 더하고 친밀도가 오르면 런 로그 level */
function petLaps(save: SaveData, petId: string, laps: number, nowMs: number, runId?: number): void {
  const up = addPetLaps(save.shared.pets, petId, laps);
  if (up) save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'level', petId, level: up.to, ...(runId !== undefined ? { runId } : {}) });
}

/** 노력치 n 을 지금 노력치 비율대로 나눈다 (노력치가 없으면 고르게). 소수는 큰 몫부터 1씩 */
function splitEv(ev: Stats, n: number): Partial<Record<(typeof STAT_IDS)[number], number>> {
  const total = evTotal(ev);
  const w = STAT_IDS.map((k) => (total > 0 ? ev[k] : 1));
  const sum = w.reduce((a, b) => a + b, 0);
  const raw = w.map((x) => (n * x) / sum);
  const out = raw.map(Math.floor);
  let left = n - out.reduce((a, b) => a + b, 0);
  for (const i of raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i)) {
    if (left <= 0) break;
    out[i]!++;
    left--;
  }
  return Object.fromEntries(STAT_IDS.map((k, i) => [k, out[i]!]));
}

/** 대기 모드 받을 보상 (GDD 92장 3번): 쌓인 시간만 둔다 — 지급량은 받을 때 activeHours 로 셈(idleYield). from = 처음 쌓기 시작한 시각(마지막 접속) */
export interface IdlePending {
  from: number;
  /** 쌓인 꺼 둔 시간 (합계 최대 maxHours) · 그중 자동 모험이 돈 시간(허기·쇠약 반영, 쌓을 때의 둥지 상태로) */
  hours: number;
  activeHours: number;
}

/** 깨진 받을 보상은 버린다(null), 시간은 0~maxHours 로 자른다 */
export function sanitizeIdlePending(raw: unknown): IdlePending | null {
  if (!isRec(raw)) return null;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
  const from = num(raw.from);
  const hours = num(raw.hours);
  const active = num(raw.activeHours);
  if (from === null || hours === null || active === null || hours <= 0) return null;
  const max = BALANCE.provisional.idle.maxHours;
  const h = Math.min(max, hours);
  return { from, hours: h, activeHours: Math.min(h, active) };
}

/** 다시 열었을 때 쌓은 결과: awayHours = 이번에 꺼 둔 실제 시간(자르지 않음, 복귀 창 "○시간 ○분 만에"), added = 이번에 받을 보상에 더한 시간(24시간 상한에 막히면 줄어듦) */
export interface IdleAccrual {
  awayHours: number;
  added: number;
  pending: IdlePending;
}

/** 대기 모드 쌓기 (GDD 85장 6번·92장 3번·95장 B1): 마지막 정산 시각(lastSeenAt) 뒤로 흐른 실제 시간을 받을 보상(idlePending)에 더한다 — 지급은 claimIdle([받기]).
 *  정산 시각은 하나(lastSeenAt)뿐이다: 다시 열 때(꺼 둔 시간) · 켜 둔 동안 1분마다와 저장할 때(tickIdle) 모두 여기서 쌓고, 쌓은 뒤에는 늘 markSeen 으로 시각을 지금으로 옮긴다 → 같은 시간을 두 번 세지 않는다.
 *  다시 열 때는 applyAbsence(허기·접속 시각 갱신) 보다 먼저 부른다 — 자동 모험 시간은 쌓을 때의 허기로 정하고, 이 함수는 접속 시각을 바꾸지 않는다.
 *  첫 원정 전이면 쌓지 않는다(null). 꺼 둔 시간(online false)은 원정 중간 저장이 있으면 쌓지 않는다(허기도 안 오르는 C.140 규칙) — 켜 둔 동안은 원정·전투 중에도 쌓인다.
 *  10분 미만 버림(minMinutes)은 쌓인 합계 기준(95장 B1): 조각도 더해 두고, 합계가 minMinutes 이상일 때만 배지·[받기](idleClaimable). 합계는 maxHours 까지 — 넘친 시간은 버린다 */
export function accrueIdle(save: SaveData, nowMs: number = Date.now(), online = false): IdleAccrual | null {
  if (save.runLog.runs.length === 0) return null;
  if (!online && save.activeExpedition != null) return null;
  const hours = offlineHours(save.lastSeenAt, nowMs);
  if (!(hours > 0)) return null;
  const IX = BALANCE.provisional.idle;
  const prev = save.idlePending;
  // GDD 241-A 7: 아직 받을 게 없는(한 바퀴도 못 돈) 쌓인 시간이 상한에 닿아 있으면 오래된 빈 시간을 밀어내고 새 시간을 받는다 — 상한에 막혀 영영 못 받는 일이 없게
  const stale = prev !== null && !idleClaimable(save);
  const room = stale ? hours : Math.max(0, IX.maxHours - (prev?.hours ?? 0));
  const added = Math.min(hours, room);
  const active = idleActiveHours(hours, save.nest) * (added / hours);
  const sumHours = (prev?.hours ?? 0) + added;
  const pending: IdlePending = { from: prev?.from ?? save.lastSeenAt, hours: Math.min(IX.maxHours, sumHours), activeHours: Math.min(IX.maxHours, (prev?.activeHours ?? 0) + active) };
  if (pending.hours > 0) save.idlePending = pending;
  return { awayHours: Math.max(0, (nowMs - save.lastSeenAt) / 3_600_000), added, pending };
}

/** 켜 둔 동안 쌓기 (95장 B1): 방·원정·전투 어디서든 1분마다·저장할 때 부른다 — 흐른 시간을 쌓고 정산 시각을 지금으로. 쌓였으면 true */
export function tickIdle(save: SaveData, nowMs: number = Date.now()): boolean {
  // 켜 둔 동안 시간 흐름 (GDD 102-1): 허기·컨디션 — 원정 중이면 원정이 자기 수치를 쓴다
  const alive = !save.nest.dead;
  holdTutorialDying(save, nowMs);
  const clock = careClockOf(save); // 튜토리얼 중엔 멈춘 시계 (GDD 13-5 v6.200)
  logSpaEnd(save, tickNestOnline(save.nest, nowMs, save.activeExpedition != null, clock.decay, clock.idleHeal)?.spaEnded);
  if (alive && save.nest.dead) logVital(save, { at: nowMs, kind: 'death' }); // 빈사 시간이 켜 둔 동안 다 됐다 (GDD 102장 수정)
  const r = accrueIdle(save, nowMs, true);
  markSeen(save, nowMs);
  return r !== null && r.added > 0;
}

/** 대기 보상 시간 몫을 받을 수 있나 (95장 B1): 쌓인 합계가 minMinutes 이상이고 한 바퀴 이상 */
function idleTimeClaimable(save: Pick<SaveData, 'idlePending'> & { nest?: Partial<Pick<NestState, 'bond'>> }): boolean {
  const p = save.idlePending;
  // GDD 241-A 7: 쌓인 시간만 차고 실제로 한 바퀴도 못 돌았으면(배고픔·쇠약·빈사로 덜 돎) '받을 수 있다'·배지·[받기]를 켜지 않는다
  return p != null && idleCounts(p.hours) && idleYield(p.activeHours, idleRateOf(save.nest ?? {})).laps >= 1; // 받을 수 있나 = 바퀴 수만 (★ 와 무관)
}

/** 남긴 장비를 지금 받을 수 있나 (GDD 3-8 v6.505, C.777): 남긴 장비가 있고 가방에 빈 칸이 있다 */
function idleHeldClaimable(save: { idleGearHeld?: number; shared?: Pick<SharedState, 'gear'> & Partial<Pick<SharedState, 'unlocks'>> }): boolean {
  return (save.idleGearHeld ?? 0) > 0 && save.shared !== undefined && featureUnlocked({ shared: save.shared }, 'gear') && !gearFull(save.shared.gear);
}

/** 받을 수 있나 (95장 B1 · GDD 3-8 v6.505): 시간 몫(합계 minMinutes 이상·한 바퀴 이상) 또는 남긴 장비(가방 빈 칸 있음) — 배지·[받기]·복귀 창의 기준 */
export function idleClaimable(save: Pick<SaveData, 'idlePending'> & { nest?: Partial<Pick<NestState, 'bond'>>; idleGearHeld?: number; shared?: Pick<SharedState, 'gear'> }): boolean {
  return idleTimeClaimable(save) || idleHeldClaimable(save);
}

/** 대기 보상 기준 ★ (C.915, GDD 3-8 v6.631 — 사용자 2026-12-17 "그 대기보상은 지금까지 열어 놓은 스토리 스테이지까지 기준으로 보상 주자"):
 *  지금 트랙이 깬 가장 높은 일반 스토리 스테이지의 R → ★(starForR). 하나도 못 깼으면 첫 스테이지 기준. 골드 배율·장비 ★ 가 이것을 쓴다 */
export function idleStarOf(save: Pick<SaveData, 'adventure'>): number {
  return starForR((highestClearedStage(save.adventure) ?? STAGES[0]!).R);
}

/** 받을 보상 미리 보기 (아이콘 창·복귀 창): 지금 받으면 들어올 기준량 (타일은 장 수만 — 무엇이 나올지는 받을 때 뽑는다). 진화 걸음·노력치·먹이는 받을 때 상한에서 잘릴 수 있다 */
export function idlePendingYield(save: Pick<SaveData, 'idlePending' | 'tiles' | 'nest' | 'shared' | 'adventure'>): IdleYield | null {
  const p = save.idlePending;
  if (!p) return null;
  const y = idleYield(p.activeHours, idleRateOf(save.nest), idleStarOf(save));
  // 장비 해금 전 = 장비 몫 0 (C.840, GDD 3-8 — 다른 보상으로 바꾸지 않고 뺀다)
  const g = gearUnlocked(save) ? y : { ...y, gear: 0, gearChance: 0 };
  return save.tiles.unlocked ? g : { ...g, tiles: 0 };
}

/** 대기 보상 장비 칸 미리 보기 (GDD 3-8 v6.505): 받을 장비(이번 확정 수 + 남긴 수) · 가방 빈 칸 · 가방이 차서 못 받을 수 */
export function idleGearOutlook(save: Pick<SaveData, 'idlePending' | 'tiles' | 'nest' | 'idleGearHeld' | 'shared' | 'adventure'>): { owed: number; space: number; blocked: number } {
  const y = idleTimeClaimable(save) ? idlePendingYield(save) : null;
  const owed = gearUnlocked(save) ? (y?.gear ?? 0) + (save.idleGearHeld ?? 0) : 0;
  const space = Math.max(0, BALANCE.provisional.gear.cap - save.shared.gear.items.length);
  return { owed, space, blocked: Math.max(0, owed - space) };
}

/** 장비 n개를 받는다(가방 빈 칸만큼, 등급 = 일반 전투 드롭표, ★ = 대기 보상 기준 ★ idleStarOf). 받은 수.
 *  C.915 (GDD 3-8 v6.631): 장신구가 아직 안 열렸으면(unlocks.accessory — 해방 클리어 뒤) 방어구만 — 옛 규칙은 종류를 방어구·장신구 중 무작위로 골라
 *  해방 전에 끼지도 못하는 장신구가 대기 보상으로 들어왔다(사용자 2026-12-17 "장비 아쥬커스까지 못끼는데, 대기보상으로 받은건가? 왜 가지고 있지.") */
function grantIdleGear(save: SaveData, n: number, nowMs: number, rand: () => number): number {
  const G = BALANCE.provisional.gear;
  const star = idleStarOf(save);
  const kind = featureUnlocked(save, 'accessory') ? undefined : 'armor';
  let got = 0;
  for (let i = 0; i < n && !gearFull(save.shared.gear); i++) {
    const roll = rollGear({ grade: rollGrade(G.dropGrades.normal!, rand), star, ...(kind ? { kind } : {}) }, rand);
    const it = grantGear(save.shared.gear, roll, nowMs);
    if (!it) break;
    save.runLog.gear.push({ at: nowMs, factionId: save.factionId, gearKind: roll.kind, grade: roll.grade, star: roll.star, ...(roll.legend ? { legend: roll.legend } : {}), source: 'idle' as const, kind: 'get', uid: it.uid });
    got++;
  }
  return got;
}

/** [받기] (GDD 92장 3번 · 3-8 v6.505): 쌓인 받을 보상을 한 번에 지급하고 비운다. 런 로그에는 요약 1건만 (88장 7번). 받을 것이 없으면 null.
 *  지급: 골드 · 걸음(다음 진화에 필요한 만큼까지 — 진화는 다음 원정 귀환 때 평소처럼) · 노력치(지금 비율대로, 상한까지) · 타일(열렸을 때, 뽑기 표) · 먹이(보관 상한까지) · 데리고 다니는 펫 친밀도(90장 5번)
 *  장비 = 가방 빈 칸만큼만, 넘치는 장비는 팔지 않고 idleGearHeld 로 남긴다(다음 [받기] 때 — 남긴 장비만 있어도 가방에 빈 칸이 있으면 받는다) */
export function claimIdle(save: SaveData, nowMs: number = Date.now(), rand: () => number = Math.random): IdleRecord | null {
  if (!idleClaimable(save)) return null;
  const p = save.idlePending;
  const timed = idleTimeClaimable(save) && p !== null;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const IX = BALANCE.provisional.idle;
  if (!timed) {
    // 남긴 장비만 (GDD 3-8 v6.505): 가방 빈 칸만큼 받고 나머지는 계속 남긴다. 시간 몫(idlePending)은 그대로
    const got = grantIdleGear(save, save.idleGearHeld, nowMs, rand);
    save.idleGearHeld -= got;
    const rec: IdleRecord = { at: nowMs, factionId: save.factionId, from: nowMs, hours: 0, activeHours: 0, share: 0, laps: 0, steps: 0, gold: 0, ev: 0, tiles: [], food: 0, gear: got, ...(save.idleGearHeld > 0 ? { gearHeld: save.idleGearHeld } : {}) };
    save.runLog.idle.push(rec);
    return rec;
  }
  const rate = idleRateOf(save.nest);
  const y = idleYield(p.activeHours, rate, idleStarOf(save));
  if (y.laps < 1) return null; // 한 바퀴도 못 돌았으면 받지 않고 쌓인 시간을 그대로 둔다 (GDD 222장 3)
  save.idlePending = null;
  save.shared.tradeCoins += y.gold;
  // 진화 걸음·노력치는 C.915 (GDD 3-8 v6.631)부터 대기 보상에서 뺐다 — 기록은 0
  const steps = 0;
  const ev = 0;
  const tiles: string[] = [];
  if (save.tiles.unlocked) {
    for (let i = 0; i < y.tiles; i++) {
      const id = rollTileDraw(save.factionId, false, rand);
      save.tiles.collection[id] = (save.tiles.collection[id] ?? 0) + 1;
      tiles.push(id);
    }
  }
  // 장비 (GDD 119장 5 · 3-8 v6.505): 남긴 장비 먼저 + 이번 정수 부분 + 남은 확률 굴림 — 가방 빈 칸만큼 받고 넘치면 남긴다(자동 판매 없음)
  // 장비 해금 전(C.840)에는 장비 몫 없음 — 굴리지도 않는다
  const gearOpen = gearUnlocked(save);
  const gearN = !gearOpen ? 0 : y.gear + (y.gearChance > 0 && rand() < y.gearChance ? 1 : 0);
  const owed = gearOpen ? save.idleGearHeld + gearN : 0;
  const gotGear = grantIdleGear(save, owed, nowMs, rand);
  save.idleGearHeld = owed - gotGear;
  // 음식 (GDD 3-8 v6.650, C.932): 정수 부분 + 남은 확률 굴림 (자주 받아도 평균이 같다)
  const food = addFood(save.shared.food, IX.foodId as FoodId, y.food + (y.foodChance > 0 && rand() < y.foodChance ? 1 : 0));
  // 대기 모드 바퀴도 데리고 다니는 펫의 친밀도에 센다 (GDD 90장 5번, 바퀴는 이미 × 효율) — 받을 때 반영
  const pet = carriedPet(save.shared.pets);
  const pet2 = carriedPetsOf(save).pet2;
  if (pet) petLaps(save, pet.id, y.laps, nowMs);
  if (pet2) petLaps(save, pet2.id, y.laps, nowMs); // 2번째 칸 펫 (C.506)
  const rec: IdleRecord = { at: nowMs, factionId: save.factionId, from: p.from, hours: r2(p.hours), activeHours: r2(p.activeHours), share: r2(rate), laps: y.laps, steps, gold: y.gold, ev, tiles, food, gear: gotGear, ...(save.idleGearHeld > 0 ? { gearHeld: save.idleGearHeld } : {}) };
  save.runLog.idle.push(rec);
  return rec;
}

/** 쌓고 바로 받기 (C.140 의 자동 정산과 같은 결과 — 시험·도구용). 이번에 셀 만큼 꺼 두지 않았으면 null */
export function settleIdle(save: SaveData, nowMs: number = Date.now(), rand: () => number = Math.random): IdleRecord | null {
  return accrueIdle(save, nowMs) && idleClaimable(save) ? claimIdle(save, nowMs, rand) : null;
}

/** 모험 보스전 정산 (GDD 37장 4·6번 → C.734 스토리 모험 끝방 보스): 이기면 보스 도감 처치 수 +1, 런 로그 bossBattles 에 source "free"·원정 ★.
 *  보스 첫 처치(도감 처치 0 → 1)면 영옥 boss.reward.firstJade (옛 스토리 보스 첫 처치 영옥을 옮김). 칭호(보스 처치)는 칭호 평가가 런 로그로 준다 */
export function settleFreeBoss(save: SaveData, exp: ExpeditionState, nowMs: number = Date.now()): void {
  // 무한 모험은 바퀴마다 보스를 만난다 — 지난 바퀴 몫(past)까지 만난 순서대로 모두
  for (const br of [...(exp.freeBoss?.past ?? []), ...(exp.freeBoss?.result ? [exp.freeBoss.result] : [])]) settleBossResult(save, exp, br, nowMs);
}

function settleBossResult(save: SaveData, exp: ExpeditionState, br: NonNullable<NonNullable<ExpeditionState['freeBoss']>['result']>, nowMs: number): void {
  const dex = save.bossDex[br.bossId];
  const firstKill = br.won && !dex;
  if (br.won) save.bossDex[br.bossId] = { kills: (dex?.kills ?? 0) + 1, firstAt: dex?.firstAt ?? nowMs };
  if (firstKill && BALANCE.provisional.boss.reward.firstJade > 0) { // C.840: firstJade 0 — 모험에서 영옥 없음
    save.shared.jade += BALANCE.provisional.boss.reward.firstJade;
    exp.bossFirstJade = BALANCE.provisional.boss.reward.firstJade;
  }
  save.runLog.bossBattles.push({
    at: nowMs, runId: exp.runId, factionId: save.factionId, bossId: br.bossId, won: br.won, firstKill, durationSeconds: br.durationSeconds, phase: br.phase, seals: br.seals,
    lossReason: br.lossReason, tierIndex: exp.evolution.tierIndex, episode: null, source: 'free', difficulty: exp.difficulty,
  });
}

export type SynthResult = { ok: true; upgradedId: string; /** 서로 다른 재료 → 무작위 '+' (GDD 6-6 v6.375) */ random?: true } | { ok: false; reason: string };

/** 같은 타일 synthCost(3)장 합성 (옛 호출 — synthesizeTiles 의 같은 타일 경우) */
export function synthesizeTile(save: SaveData, tileId: string): SynthResult {
  return synthesizeTiles(save, Array.from({ length: BALANCE.provisional.tileVariants.synthCost }, () => tileId));
}

/** 이 종족의 합성 재료가 되는 바탕 타일인가 (상위·이벤트·메아리·다른 종족 타일 아님) */
function synthMaterialOk(factionId: string, tileId: string): boolean {
  try {
    return upgradeIdOf(tileId) !== null && deckTilesFor(factionId).some((t) => t.id === tileId);
  } catch {
    return false;
  }
}

/** 무작위 합성 결과 후보 (GDD 6-6 v6.375): 이 종족의 합성 가능한 바탕 타일의 '+' 타일 전부 — 균등 */
export function synthRandomPool(factionId: string): string[] {
  return baseTilesFor(factionId).filter((t) => synthMaterialOk(factionId, t.id)).map((t) => upgradeIdOf(t.id)!);
}

/** 합성 창 결과 칸 (GDD 6-6 v6.375): 재료 칸이 덜 찼으면 none · 같은 타일 3장 = 그 타일 '+' · 하나라도 다르면 random('?') */
export type SynthPreview = { kind: 'none' } | { kind: 'same'; upgradedId: string } | { kind: 'random' };
export function synthPreview(factionId: string, ids: readonly (string | null)[]): SynthPreview {
  const cost = BALANCE.provisional.tileVariants.synthCost;
  const got = ids.filter((x): x is string => typeof x === 'string');
  if (got.length < cost || !got.every((id) => synthMaterialOk(factionId, id))) return { kind: 'none' };
  return got.every((id) => id === got[0]) ? { kind: 'same', upgradedId: upgradeIdOf(got[0]!)! } : { kind: 'random' };
}

/** 타일 합성 (GDD 6-6 v6.375, 사용자 2026-12-05 "같은 블록 3개 넣으면 그 블록 +로 바뀌고, 서로 다른 블록 3개 넣으면, ?로 띄우고 랜덤 +블록 나오게 해"):
 *  재료 칸 synthCost(3)장 — 모두 같은 타일이면 그 타일의 '+', 하나라도 다르면 이 종족 '+' 타일 중 균등 무작위 1장(rand 주입 — 시험은 시드 난수로 재현).
 *  재료는 장수만큼 가방에서 빠진다(같은 타일을 두 칸에 넣으면 2장) */
export function synthesizeTiles(save: SaveData, ids: readonly string[], rand: () => number = Math.random): SynthResult {
  const cost = BALANCE.provisional.tileVariants.synthCost;
  if (ids.length !== cost) return { ok: false, reason: `타일 ${cost}장이 필요합니다` };
  for (const id of ids) {
    try {
      getTile(id);
    } catch {
      return { ok: false, reason: '모르는 타일입니다' };
    }
    if (!synthMaterialOk(save.factionId, id)) return { ok: false, reason: '합성할 수 없는 타일입니다' };
  }
  const need = new Map<string, number>();
  for (const id of ids) need.set(id, (need.get(id) ?? 0) + 1);
  for (const [id, n] of need) if ((save.tiles.collection[id] ?? 0) < n) return { ok: false, reason: ids.every((x) => x === ids[0]) ? `같은 타일 ${cost}장이 필요합니다` : '가진 장수가 모자랍니다' };
  const pv = synthPreview(save.factionId, ids);
  let up: string;
  if (pv.kind === 'same') up = pv.upgradedId;
  else {
    const pool = synthRandomPool(save.factionId);
    if (pool.length === 0) return { ok: false, reason: '합성할 수 없는 타일입니다' };
    up = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
  }
  for (const [id, n] of need) save.tiles.collection[id] = (save.tiles.collection[id] ?? 0) - n;
  save.tiles.collection[up] = (save.tiles.collection[up] ?? 0) + 1;
  return { ok: true, upgradedId: up, ...(pv.kind === 'random' ? { random: true } : {}) };
}

/**
 * 타일 안내 합성 따라 하기 재료 (GDD 13-6 v6.568, C.854): 이 종족의 합성 가능한 바탕 타일 중 synthCost 장 이상 가진 것이 있으면 그 타일(지급 없음),
 * 없으면 시작 타일 중 첫 합성 가능 타일을 guideSynthGrant 장 1번만 준다(안내 상태 'tile-synth-grant' = done 으로 한 번). 돌려주는 값 = 재료로 쓸 타일 id (없으면 null)
 */
export function tileGuideSynthTile(save: Pick<SaveData, 'tiles' | 'help' | 'factionId'>): string | null {
  const cost = BALANCE.provisional.tileVariants.synthCost;
  const bases = baseTilesFor(save.factionId).filter((t) => synthMaterialOk(save.factionId, t.id)).map((t) => t.id);
  const have = bases.find((id) => (save.tiles.collection[id] ?? 0) >= cost);
  if (have) return have;
  const pick = BALANCE.provisional.expedition.starterTiles.find((id) => bases.includes(id)) ?? bases[0] ?? null;
  if (!pick || save.help.guides['tile-synth-grant'] === 'done') return pick;
  save.help.guides['tile-synth-grant'] = 'done';
  save.tiles.collection[pick] = (save.tiles.collection[pick] ?? 0) + BALANCE.provisional.tileVariants.guideSynthGrant;
  return pick;
}

/** 합성할 수 있는 타일인가 (보유 수량 무관) */
export function canSynthesize(tileId: string): boolean {
  const t = getTile(tileId);
  return !t.upgradeOf && upgradeIdOf(tileId) !== null;
}


export type ActiveExpeditionRead =
  | (RestoreResult & { ok: true })
  | { ok: false; reason: 'none' }
  /** 이어 하지 못한 원정 (C.311, GDD 192장 1): settled = 모험 실패(패배)로 정산해 런 로그·둥지에 반영했다(exp 는 끝난 상태), false = 기록만 남기거나(손상) 첫 모험 튜토리얼이라 그냥 비웠다 */
  | { ok: false; reason: AbandonReason; settled: boolean; exp: ExpeditionState | null };

/** 이어 하기 시한(ms) (GDD 192장 1, provisional) */
export function resumeWindowMs(): number {
  return BALANCE.provisional.expedition.resumeWindowMinutes * 60_000;
}

/** 전투 들어가기 직전 소모품을 원정 상태에 적는다 (GDD 222장 6): 그 전투(pending.seed)에 처음 들어갈 때만 — 다시 켜서 같은 전투를 다시 하면 그대로 둔다.
 *  적었으면 true (부르는 쪽이 원정 중간 저장을 다시 쓴다) */
export function markBattleEntry(save: Pick<SaveData, 'shared'>, exp: ExpeditionState): boolean {
  if (exp.phase !== 'battle' || !exp.pending) return false;
  if (exp.battleEntry?.seed === exp.pending.seed) return false;
  const itemId = save.shared.battleItem ?? null;
  exp.battleEntry = {
    seed: exp.pending.seed, itemId, itemCount: itemId ? save.shared.items[itemId] ?? 0 : 0,
    used: exp.lapItems?.length ?? 0, ...(exp.branch ? { charges: exp.branch.itemCharges } : {}),
  };
  return true;
}

/** 전투 도중 다시 켰을 때 소모품을 전투 직전 값으로 되돌린다 (GDD 222장 6). 여러 번 불러도 같은 결과. 되돌린(전투 중 썼던) 소모품 id, 없으면 null */
export function restoreBattleEntry(save: Pick<SaveData, 'shared'>, exp: ExpeditionState): string | null {
  const e = exp.battleEntry;
  if (exp.phase !== 'battle' || !exp.pending || !e || e.seed !== exp.pending.seed) return null;
  const changed = e.itemId !== null && (save.shared.items[e.itemId] ?? 0) !== e.itemCount;
  if (e.itemId !== null) {
    if (e.itemCount > 0) save.shared.items[e.itemId] = e.itemCount;
    else delete save.shared.items[e.itemId];
  }
  save.shared.battleItem = e.itemId;
  if (e.used !== undefined && exp.lapItems) exp.lapItems.length = Math.min(exp.lapItems.length, e.used);
  if (e.charges !== undefined && exp.branch) exp.branch.itemCharges = e.charges;
  return changed ? e.itemId : null;
}

/** 전투 재시작 (GDD 222장 6): 원정 전투 도중 다시 켜서 이어 하면 그 전투를 들어가기 직전 상태로 처음부터 — 소모품 되돌림 + 런 로그 battleRestarts. 전투 단계가 아니면 아무것도 안 함(false) */
export function restartBattleOnResume(save: SaveData, exp: ExpeditionState, nowMs: number = Date.now()): boolean {
  if (exp.phase !== 'battle' || !exp.pending) return false;
  const item = restoreBattleEntry(save, exp);
  (save.runLog.battleRestarts ??= []).push({
    at: nowMs, factionId: save.factionId, runId: exp.runId, lap: exp.lap, cell: exp.pending.cell, enemyId: exp.pending.boss ?? exp.pending.enemy.id,
    ...(item ? { itemRestored: item } : {}),
  });
  return true;
}

/** 이어할 원정이 있는가 (GDD 192장 1, C.311). 원정 중간 저장이 ① 나간 뒤(leftAtMs, 없으면 savedAtMs) 시한(resumeWindowMinutes)을 넘겼거나 ② 밸런스 버전이 다르면(새 패치) 이어 하지 않고
 *  **모험 실패(패배)로 정산**한다(recordExpedition 의 패배 경로 그대로: 쓰러짐·마지막 바퀴 획득물·골드 상실, 런 로그 runs endReason 'abandoned' + 이유). ③ 손상이면 상태가 없어 기록만(읽히는 만큼) 남기고 비운다.
 *  첫 모험 튜토리얼은 정산하지 않고 비운다(처음부터 다시 — 튜토리얼 보상·안내가 runs 기록 수를 본다). 시한 안 + 같은 버전이면 그대로 이어 한다(밸런스 수치는 지금 값).
 *  옛 동작(C.302 까지): 버전이 다르면 통째로 지워 흡수·노력치·블록·전리품·기록이 다 사라졌다 */
export function readActiveExpedition(save: SaveData, nowMs: number = Date.now()): ActiveExpeditionRead {
  if (save.activeExpedition == null) return { ok: false, reason: 'none' };
  const raw = save.activeExpedition;
  const r = restoreExpedition(raw);
  if (!r.ok) {
    save.activeExpedition = null;
    return { ok: false, reason: 'corrupt', settled: logCorruptExpedition(save, raw), exp: null };
  }
  // 옛 스토리 맵(C.736 갈림길 맵) 위 판 = 지금 외길 맵으로 옮겨 앉힌다 (C.746, GDD 6-17 v6.476) — 이어 하든 실패 정산하든 지도가 깨지지 않게
  if (r.exp.phase !== 'ended') reseatStoryBranch(r.exp);
  // 도중 귀환이 없는 모험(스토리·튜토리얼, C.856)이 귀환/계속 창에서 저장돼 있었으면(C.855 까지) 이어 간다 — 바퀴 끝 = 다음 바퀴, 휴식 칸 = 걷기
  if (r.exp.phase !== 'ended') settleNoReturnChoice(r.exp);
  const why: Exclude<AbandonReason, 'corrupt'> | null = r.balanceVersion !== BALANCE_VERSION ? 'version' : nowMs - expeditionLeftAt(r) > resumeWindowMs() ? 'stale' : null;
  if (why === null) return r; // 이어 하면 restartBattleOnResume 이 소모품을 되돌리고 기록한다 (222장 6)
  restoreBattleEntry(save, r.exp); // 222장 6: 전투 도중 저장을 실패 정산 — 소모품은 전투 직전 값
  if (r.exp.tutorial) {
    save.activeExpedition = null;
    return { ok: false, reason: why, settled: false, exp: null };
  }
  failExpedition(r.exp, why);
  // activeExpedition 을 비우고 lastScreen 을 방으로. 진화 기준에 닿았어도 여기선 연출이 없어 진화하지 않는다 — 연출 차례(evolution.pending)를 남겨 방에 들어오면 연출 (GDD 8-5 v6.254, C.568)
  recordExpedition(save, r.exp, nowMs, { holdEvolution: true });
  return { ok: false, reason: why, settled: true, exp: r.exp };
}

/** 손상된 원정 중간 저장 (C.311): 상태를 되살릴 수 없어 정산은 못 하고, 읽히는 값(runId·seed·종족)이 있으면 런 로그 runs 에 실패 기록 한 줄만 남긴다(9장). 남겼으면 true */
function logCorruptExpedition(save: SaveData, raw: unknown): boolean {
  const snap = isRec(raw) && isRec(raw.exp) ? raw.exp : null;
  if (!snap || !Number.isInteger(snap.runId) || !Number.isInteger(snap.seed) || typeof snap.factionId !== 'string') return false;
  if (snap.tutorial === true) return false;
  const lap = Number.isInteger(snap.lap) && (snap.lap as number) >= 1 ? (snap.lap as number) : 1;
  save.runLog.runs.push({
    runId: snap.runId as number, laps: lap, outcome: 'defeated', gained: [], lost: [], endReason: 'abandoned', seed: snap.seed as number, factionId: snap.factionId,
    gainedTraits: [], lostTraits: [], riskPeak: 0, breakthrough: false,
    ...(typeof snap.groundId === 'string' ? { groundId: snap.groundId } : {}),
    ...(Number.isInteger(snap.difficulty) ? { difficulty: snap.difficulty as number } : {}),
    gold: 0, abandoned: 'corrupt', gender: save.gender, ...(save.name ? { name: save.name } : {}),
  });
  return true;
}

/** 이어하기가 열 화면 (GDD 19-3): 마지막 화면이 원정이고 원정 중간 저장이 남아 있으면 원정, 아니면 방. 저장 내용의 손상 검사는 readActiveExpedition 이 한다 */
export function resumeTarget(save: Pick<SaveData, 'lastScreen' | 'activeExpedition'>): ScreenKey {
  return save.lastScreen === 'expedition' && save.activeExpedition != null ? 'expedition' : 'room';
}

function cloneBuildOf(b: BuildState): BuildState {
  return { owned: [...b.owned], slots: [...b.slots], equipOrder: [...(b.equipOrder ?? [])], enhance: { ...(b.enhance ?? {}) }, ...(b.main ? { main: b.main } : {}) };
}

/** 이 트랙의 1번 칸 = 진화체 메인 블록으로 맞춘다 (C.798, GDD 8-7): 전투에서 쓰는 몸(전투 기반 포함)의 진화체 기준, 초월자 kit 몸이면 메인 블록 없음(1번 칸 자유) */
export function syncTrackFormMain(t: Pick<SaveData, 'build' | 'evolution' | 'factionId'>): FormMainSync {
  const e = t.evolution;
  const ce = kitActive(e) ? null : combatEvolutionOf(e);
  return syncFormMain(t.build, ce?.formId ?? null, currentBasisOf(e)?.factionId ?? t.factionId);
}

/** 숨은 모습 (GDD 241-C 4, C.406): 종족 설정 specialLooks 중 이번 진화 단계·교감 수 조건을 채운 것이 있으면 단계 외형 대신 그 외형으로.
 *  보너스(모든 능력치 +bonusEv = 상한 밖 노력치, 노력치 상한이 그만큼 넓어진다)는 세이브 전체에서 처음 1번만 — 환생·두 번째 트랙에서 다시 나와도 외형만 */
function applySpecialLook(save: SaveData, record: EvolutionRecord, bondCare: number): void {
  const fac = getFaction(save.factionId);
  const sp = (fac.specialLooks ?? []).find((x) => x.toTierIndex === save.evolution.tierIndex && bondCare >= x.minBondCare);
  if (!sp) return;
  save.evolution.look = sp.look;
  if (getSkin(save.skin)?.startOnly) save.skin = null;
  const key = `${save.factionId}:${sp.id}`;
  const bonus = !save.shared.specialLooks.includes(key);
  if (bonus) {
    save.shared.specialLooks.push(key);
    const gain: Partial<Record<StatId, number>> = {};
    for (const k of STAT_IDS) gain[k] = sp.bonusEv;
    addEvFree(save.evolution, gain);
  }
  record.specialLook = { id: sp.id, bondCare, bonus };
}

/** 둥지에서 진화를 확정한다 (원정 중에는 부르지 않는다, 귀환 때 recordExpedition 이 부른다). 그 순간 장착 특성·허기·컨디션으로 판정.
 *  슬롯 +1, 단계 기록 리셋(노력치 유지), 도감 해금, 런 로그에 기록. 리스크는 그대로 */
export function performEvolution(save: SaveData, nowMs: number = Date.now(), care: { hunger: number; condition: number } = save.nest, opts: { forceFormId?: string } = {}): EvolveResult {
  const bondCare = save.evolution.bondCare ?? 0; // 이 단계 동안 교감한 수 — 진화하면 지워지므로 먼저 읽는다 (GDD 241-C 4)
  const { build: _build, ...ctx } = judgeContextOf(save, care);
  // opts.forceFormId = 테스트 모드 '진화'(GDD 17절 v6.313, C.607)만 넘긴다: 그 진화체로(조건 무시) · 런 로그 test 표시. 진짜 게임 진화(귀환·연출)는 넘기지 않는다
  const force = opts.forceFormId !== undefined ? tryGetForm(opts.forceFormId) : undefined;
  if (opts.forceFormId !== undefined && !force) return { ok: false, reason: '없는 진화체입니다' };
  const r = evolve(save.evolution, save.build, ctx, nowMs, undefined, force);
  if (r.ok && force) r.record.test = true;
  if (r.ok) {
    applySpecialLook(save, r.record, bondCare);
    save.runLog.tiers.evolutions.push(r.record);
    // 진화하면 체력 가득 (GDD 145장 2): 체력만 — 빈사·상태 이상은 그대로(빈사면 상한 10%까지)
    const hpFrom = homeHpOf(save.nest);
    const hpTo = setHomeHp(save.nest, 1);
    if (hpTo > hpFrom + 1e-9) logHomeHeal(save, { at: nowMs, kind: 'evolution', hpFrom: Math.round(hpFrom * 100) / 100, hpTo: Math.round(hpTo * 100) / 100 });
    // 진화마다 하나씩 열린다 (GDD 241-0): 2단계 타일(시작 타일 3장 + 타일 안내, 64장 1번)·전투 소모품(C.518) · 3단계 장비 · 4단계 본능 수련·번호 쟁탈전
    checkUnlocks(save, nowMs);
    // n단계에 처음 닿으면 원정 난이도 ★n 이 열린다 (GDD 32-1 4번, 영구)
    unlockDifficultyFor(save);
    if (!save.formDex.includes(r.form.id)) save.formDex.push(r.form.id);
    // 모델 단위 진화체 (GDD 8-5 v6.096, C.470): 외형 모델·색 발견 기록과 런 로그 진화 기록의 외형 id (숨은 모습까지 정해진 뒤)
    r.record.look = save.evolution.look ?? null;
    recordLookDex(save, getFaction(save.factionId), r.form, save.evolution.look);
    // 단계 외형이 정해지면 시작 외형(시작 전용 스킨)은 그 외형에 덮인다 (GDD 53). 상점에서 산 스킨은 그대로. 스킨 패널에서 다시 고를 수 있다
    if (save.evolution.look && getSkin(save.skin)?.startOnly) save.skin = null;
    checkTitles(save, 'evolution', nowMs);
  }
  syncPetSlots(save, nowMs); // 펫 칸이 줄면 2번째 펫은 보유 목록으로 (C.506)
  return r;
}

/** C.106 (형식 32): 옛 4단계 일반 특수 속성 진화체 id → 같은 속성 히든 특수형 id. 표에 그 특수형이 있을 때만 */
export function remapSpecialVastoId<T extends string | null | undefined>(id: T): T {
  // 옛 5단계 트리 id 끼리의 변환이라 지금 진화체 표(C.220 4단계)로 확인하지 않는다 — 옛 특수 속성 바스트로데 t4:<혈·독·허>만
  if (typeof id !== 'string' || !/^t4:[a-z]+$/.test(id) || !SPECIAL_ELEMENT_IDS.includes(id.slice(3))) return id;
  return `h4:special:${id.slice(3)}` as T;
}

/** 형식 33: 트랙마다 단계 외형을 채운다. 종족 설정 표에 없는 단계·종족은 null */
function migrateTierLooks(save: SaveData): void {
  const tracks = [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])] as Partial<Pick<SaveData, TrackKey>>[];
  for (const t of tracks) {
    const e = t.evolution;
    if (!e || typeof e !== 'object' || typeof t.factionId !== 'string') continue;
    const form = typeof e.formId === 'string' ? tryGetForm(e.formId) : undefined;
    const ev = e.ev && typeof e.ev === 'object' ? e.ev : null;
    let look: string | null = null;
    if (form && ev && typeof e.tierIndex === 'number') {
      try {
        look = pickTierLook(getFaction(t.factionId), e.tierIndex + 1, ev, form);
      } catch {
        look = null;
      }
    }
    e.look = look;
  }
}

/** 형식 35: 5단계 트랙의 진화체 외형을 채운다. 이미 외형이 있는 트랙·표에 없는 진화체는 그대로 */
function migrateFormLooks(save: SaveData): void {
  const tracks = [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])] as Partial<Pick<SaveData, TrackKey>>[];
  for (const t of tracks) {
    const e = t.evolution;
    if (!e || typeof e !== 'object' || typeof t.factionId !== 'string' || typeof e.formId !== 'string') continue;
    const form = tryGetForm(e.formId);
    if (!form || typeof e.stageSeed !== 'number') continue;
    try {
      const look = pickFormLook(getFaction(t.factionId), form.id, e.stageSeed);
      if (look !== null) e.look = look;
    } catch {
      // 모르는 종족은 건드리지 않는다
    }
  }
}

function migrateSpecialVasto(save: SaveData): void {
  const m = remapSpecialVastoId;
  const tracks = [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])] as Partial<Pick<SaveData, TrackKey>>[];
  for (const t of tracks) {
    const e = t.evolution;
    if (e && typeof e === 'object') {
      e.formId = m(e.formId);
      if (Array.isArray(e.formHistory)) e.formHistory = e.formHistory.map(m);
    }
    const log = t.runLog;
    if (!log) continue;
    for (const r of log.tiers?.evolutions ?? []) {
      r.formId = m(r.formId);
      r.toFormId = m(r.toFormId);
      r.fromFormId = m(r.fromFormId);
    }
    for (const r of log.rebirths ?? []) r.prevFormId = m(r.prevFormId);
    for (const r of log.rankBattles ?? []) r.formId = m(r.formId);
    for (const r of log.towerBattles ?? []) r.formId = m(r.formId);
  }
  if (Array.isArray(save.formDex)) save.formDex = [...new Set(save.formDex.map(m))];
  if (Array.isArray(save.titles)) {
    for (const u of save.titles) {
      // 종족별로 나뉜 칭호: 해금한 종족이 옛 id 의 종족이 아니면, 그 id 에서 갈라진(splitFrom) 그 종족 칭호로
      const fid = u.snapshot?.factionId ?? save.factionId;
      const def = TITLES.find((d) => d.id === u.titleId);
      if (def && !titleForFaction(def, fid)) u.titleId = TITLES.find((d) => d.splitFrom?.includes(u.titleId) && titleForFaction(d, fid))?.id ?? u.titleId;
      if (u.snapshot) u.snapshot.formId = m(u.snapshot.formId);
    }
  }
}

/** 칭호 평가 훅 (원정 종료·진화·로드). 새로 해금된 칭호 정의를 돌려주고, 알림은 UI 가 unlocked.seen 으로 띄운다 */
export function checkTitles(save: SaveData, trigger: TitleTrigger, nowMs: number = Date.now(), defs: readonly TitleDef[] = TITLES): TitleDef[] {
  // 합체 기록은 슬롯 단위라 지금 트랙의 런 로그에 붙여 읽는다 (칭호 '붕옥 완성')
  const e = save.evolution;
  const stats = currentStats(e, save.factionId, statBonusOf(save).total);
  const statTotal = STAT_IDS.reduce((a, k) => a + stats[k], 0);
  const live = { lineageKinds: e.formHistory.map((id) => tryGetForm(id)?.label.kind).filter((k): k is NonNullable<typeof k> => k !== undefined), tier: e.tierIndex + 1, statTotal };
  // 장비·칭호는 슬롯 공유라 전설 제작 기록은 다른 트랙 것도 읽는다 (칭호 '슈퍼 부대장')
  const smith = [save.runLog, ...(save.otherTracks ?? []).map((t) => t.runLog)].flatMap((l) => l?.smith ?? []).filter((r) => r.kind === 'craft');
  const fresh = unlockTitles({ ...save.runLog, smith, fusions: save.slotLog?.fusions ?? [] }, { ...save, titles: save.titles, live }, defs, trigger, nowMs);
  // 런 로그 (GDD 9장): 칭호 해금 순간의 트랙 상태 — 특별 태그(최초의 호로 등) 지급 기록
  for (const d of fresh) (save.runLog.titleUnlocks ??= []).push({ at: nowMs, titleId: d.id, factionId: save.factionId, trigger, tierIndex: e.tierIndex, formHistory: [...e.formHistory], statTotal });
  return fresh;
}

/** 지금까지 마친 원정 수 (등급전 재도전 대기 기준, GDD 21-1) */
export function runsCompleted(save: SaveData): number {
  return save.runLog.runs.length;
}

/** 등급전 도전 가능 여부 (GDD 21장): 아란칼 이상 · 바로 위 1칸 · 진 상대는 다음 원정 1회 후 */
export function rankChallenge(save: SaveData): ReturnType<typeof canChallenge> {
  return canChallenge(save.rank, save.evolution.tierIndex, runsCompleted(save));
}

/** 번호 쟁탈전에 들어간다: 싸우는 중 표시를 남기고 전투 시드를 준다. 도중에 껐다 다시 온 도전이면 그때 시드 그대로 */
export function beginRankBattle(save: SaveData, opponentId: string, seed: number): number {
  const p = save.rank.pending;
  if (p?.opponentId === opponentId) return p.seed;
  const itemId = save.shared.battleItem ?? null;
  save.rank.pending = { opponentId, seed, itemId, itemCount: itemId ? save.shared.items[itemId] ?? 0 : 0 };
  return seed;
}

/** 쟁탈전 도중 껐다 켰으면 다시 싸울 상대 id (소모품은 들어가기 직전으로 되돌린다). 아니면 null — 더는 도전할 수 없는 표시는 지운다 */
export function resumeRankBattle(save: SaveData): string | null {
  const p = save.rank.pending;
  if (!p) return null;
  const c = rankChallenge(save);
  if (save.nest.dead || !c.ok || c.opponentId !== p.opponentId) {
    delete save.rank.pending;
    return null;
  }
  if (p.itemId !== null && p.itemCount > 0) save.shared.items[p.itemId] = p.itemCount;
  save.shared.battleItem = p.itemId;
  (save.runLog.battleRestarts ??= []).push({ at: Date.now(), factionId: save.factionId, runId: 0, lap: 0, cell: 0, enemyId: p.opponentId }); // 원정 밖 = runId 0
  return p.opponentId;
}

/** 등급전 결과를 세이브에 반영한다: 사다리(번호 뺏기/한 칸 하락)·등급 이력, 전투 기록(enemyClass 'rank')과 등급전 기록을 런 로그에,
 *  이기면 영혼 결정 +3. 도전 가능 여부는 부르는 쪽이 rankChallenge 로 먼저 본다 */
/** quit = 일시정지 [그만두기]로 나옴 (GDD 7절 '모든 전투에 복귀', provisional): 패배로 치되 사망 판정 없음 — 빈사여도 죽지 않는다 */
export function recordRankBattle(save: SaveData, s: CombatState, nowMs: number = Date.now(), quit = false): ChallengeResult {
  const won = s.status === 'won';
  const runs = runsCompleted(save);
  const r = applyChallenge(save.rank, won, runs, nowMs);
  delete save.rank.pending;
  const battle = buildBattleRecord(s, { factionId: save.factionId, tierIndex: save.evolution.tierIndex });
  battle.enemyClass = 'rank'; // 강적 처치 수(칭호·히든)에 섞이지 않게
  save.runLog.battles.push(battle);
  const rec: RankBattleRecord = {
    at: nowMs, runsCompleted: runs, opponentId: r.opponentId, won, rankBefore: r.before, rankAfter: r.after, firstRanked: r.firstRanked,
    seed: s.seed, durationSeconds: battle.durationSeconds, tierIndex: save.evolution.tierIndex, formId: save.evolution.formId,
    ...rankRecordRA(r.opponentId),
  };
  save.runLog.rankBattles.push(rec);
  if (!quit) dieIfDyingLost(save, won, nowMs, 'rank'); // 그만두기 = 사망 판정 없음
  checkTitles(save, 'rank', nowMs);
  return r;
}

/** 그림 단계 (0부터, 그림 키 char.<종족>.<n+1>·성별 그림 단계와 같은 수): 아란칼화를 깨 외형이 바뀌는 종족(ascension.lookChange)은 ascension.artTier, 그 밖에는 육성 단계 (GDD 126장 3, C.220) */
export function artTierIndexOf(t: Pick<SaveData, 'evolution' | 'factionId'>): number {
  const A = getFaction(t.factionId).ascension;
  return t.evolution.ascended && A.lookChange && A.artTier !== undefined ? A.artTier - 1 : t.evolution.tierIndex;
}

/** 아란칼화 / 만해 구상화 도전 가능 여부 (GDD 126장 3): 4단계(liberation.minTierIndex)부터, 이번 생에 아직 안 깼고, 사망이 아님 */
export function ascensionAccess(save: Pick<SaveData, 'evolution' | 'nest'> & Partial<Pick<SaveData, 'factionId'>>): { ok: true } | { ok: false; reason: 'tier' | 'done' | 'dead' | 'none' } {
  if (save.evolution.ascended) return { ok: false, reason: 'done' };
  // 해방 없음 진화체 (GDD 8-7 프레네시, C.499): 도전 자체가 없다(칸을 숨긴다)
  if (save.factionId && evoReleaseBlocked(save.evolution.formId, save.factionId)) return { ok: false, reason: 'none' };
  if (save.evolution.tierIndex < BALANCE.provisional.liberation.minTierIndex) return { ok: false, reason: 'tier' };
  if (careBlock(save)) return { ok: false, reason: 'dead' };
  return { ok: true };
}

/** 아란칼화 / 만해 구상화 도전 결과 (GDD 126장 3): 이기면 이번 생 레스렉시온/만해 해금(특성 칸은 151장부터 4단계 진화 때), 호로는 외형이 아란칼로(종족 설정 ascension.lookChange).
 *  전투 기록(enemyClass 'ascension')·도전 기록을 런 로그에. 지면 잃는 것 없음(빈사로 지면 사망 규칙은 그대로) */
/** quit = [그만두기]로 나옴: 패배로 치되 사망 판정 없음 (GDD 7절 '모든 전투에 복귀') */
export function recordAscension(save: SaveData, s: CombatState, nowMs: number = Date.now(), quit = false): { won: boolean } {
  const won = s.status === 'won';
  const AX = BALANCE.provisional.ascension;
  const battle = buildBattleRecord(s, { factionId: save.factionId, tierIndex: save.evolution.tierIndex });
  battle.enemyClass = 'ascension';
  save.runLog.battles.push(battle);
  (save.runLog.ascensions ??= []).push({ at: nowMs, factionId: save.factionId, bossId: AX.bossId, difficulty: AX.difficulty, won, seed: s.seed, durationSeconds: battle.durationSeconds, tierIndex: save.evolution.tierIndex, formId: save.evolution.formId });
  if (won && !save.evolution.ascended) {
    const e = save.evolution;
    e.ascended = true;
    checkUnlocks(save, nowMs); // 해방 클리어 = 장신구 3칸이 열린다 (GDD 241-0)
    const fac = getFaction(save.factionId);
    const form = e.formId ? tryGetForm(e.formId) : undefined;
    if (fac.ascension.lookChange && form) {
      e.look = pickLook(fac, form, e.ev, e.stageSeed, true);
      if (e.look && getSkin(save.skin)?.startOnly) save.skin = null; // 진화 때처럼 시작 전용 스킨은 벗겨진다 (C.110)
    }
  }
  if (!quit) dieIfDyingLost(save, won, nowMs, 'ascension'); // 그만두기 = 사망 판정 없음
  checkTitles(save, 'rank', nowMs);
  return { won };
}

/** 탑 수련권 굴림 (GDD 216장 1): 강적·보스 층만, 이 판 전투 시드 ^ 전용 값. 일반 층은 없음 */
export function towerTicketDrop(f: Pick<TowerFloor, 'kind'>, seed: number): boolean {
  if (f.kind === 'normal') return false;
  const rng = createRng((seed ^ 0x4cf5ad43) >>> 0);
  return rollTrainingTicket(f.kind, () => nextFloat(rng));
}

/** 탑 한 판 결과 (화면이 결과 줄에 쓴다) */
export interface TowerOutcome {
  won: boolean;
  /** 이 판이 그 층 첫 클리어 (보상을 받았다) */
  firstClear: boolean;
  /** 실제로 받은 보상 (첫 클리어가 아니면 0) */
  gold: number;
  food: [FoodId, number] | null;
  jade: number;
  /** 이 판에서 수련권 1장이 나왔다 (GDD 216장 1) */
  ticket: boolean;
  /** 다음 도전 층 (꼭대기를 깼으면 null) */
  next: number | null;
  /** 붕옥 파편 (GDD 244장 3): 10층마다 첫 클리어 */
  shards?: number;
  /** 영웅 장신구 (GDD 6-16 v6.445 코딩 F — 10층마다 첫 클리어). 보관함이 가득이면 sold = 바로 판 골드 */
  gear?: { kind: string; grade: string; star: number; sold: number; opt?: string };
}

/** 탑 영웅 장신구 1개 (GDD 6-16 v6.445 — 10층마다 첫 클리어, 무작위 옵션 1줄, ★ = 층 ★). 가득이면 바로 판 골드 — 런 로그 gear source 'tower' */
function grantTowerAccessory(save: SaveData, f: TowerFloor, seed: number, nowMs: number): NonNullable<TowerOutcome['gear']> {
  const rng = createRng(((seed >>> 0) ^ 0x51ed270b) >>> 0);
  const roll = rollGear({ kind: 'accessory', grade: 'epic', star: f.star, epicAccessory: true }, () => nextFloat(rng));
  const base = { at: nowMs, factionId: save.factionId, gearKind: roll.kind, grade: roll.grade, star: roll.star, source: 'tower' as const };
  const it = grantGear(save.shared.gear, roll, nowMs);
  if (it) {
    save.runLog.gear.push({ ...base, kind: 'get', uid: it.uid });
    return { kind: roll.kind, grade: roll.grade, star: roll.star, sold: 0, ...(roll.opt ? { opt: roll.opt } : {}) };
  }
  const gold = sellGold(roll);
  save.shared.tradeCoins += gold;
  save.runLog.gear.push({ ...base, kind: 'autoSell', gold });
  return { kind: roll.kind, grade: roll.grade, star: roll.star, sold: gold, ...(roll.opt ? { opt: roll.opt } : {}) };
}

/** 탑 전투 결과를 세이브에 반영한다 (GDD 36장 6~10번): 런 로그(towerBattles·전투 기록 enemyClass 'tower'), 이기면 최고 층·첫 클리어 보상·보스 도감, 칭호 평가.
 *  리스크·허기·컨디션은 바꾸지 않는다(해방 리스크도 쌓지 않는다). 도전할 수 있는 층은 다음 층(best + 1)뿐 — 다른 층이면 기록만 */
export function recordTowerBattle(save: SaveData, f: TowerFloor, s: CombatState, nowMs: number = Date.now()): TowerOutcome {
  const won = s.status === 'won';
  const battle = buildBattleRecord(s, { factionId: save.factionId, tierIndex: save.evolution.tierIndex });
  battle.enemyClass = 'tower'; // 강적 처치 수(칭호·히든)에 섞이지 않게
  save.runLog.battles.push(battle);
  const firstClear = won && f.floor === save.tower.best + 1;
  const out: TowerOutcome = { won, firstClear, gold: 0, food: null, jade: 0, ticket: won && towerTicketDrop(f, s.seed), next: nextTowerFloor(save.tower.best) };
  // 수련권 (GDD 216장 1): 강적 층 20%·보스 층 50% — 이 판 전투 시드로 굴림(같은 판 = 같은 결과). 첫 클리어가 아니어도 이기면 굴린다
  if (out.ticket) {
    addTrainingTicket(save.training);
    (save.runLog.trainingTickets ??= []).push({ at: nowMs, factionId: save.factionId, source: 'tower', from: f.kind === 'boss' ? 'boss' : 'elite', enemyId: f.bossId ?? f.enemy.id, floor: f.floor });
  }
  if (firstClear) {
    save.tower.best = f.floor;
    out.gold = save.nest.collapsed ? Math.floor(f.reward.gold * BALANCE.provisional.nest.care.dying.rewardMult) : f.reward.gold; // 빈사 보상 절반
    save.shared.tradeCoins += out.gold;
    if (f.reward.food) out.food = [f.reward.food, addFood(save.shared.food, f.reward.food, 1)];
    out.jade = f.reward.jade;
    save.shared.jade += out.jade;
    if (f.reward.accessory && gearUnlocked(save)) out.gear = grantTowerAccessory(save, f, s.seed, nowMs);
    out.next = nextTowerFloor(save.tower.best);
  }
  // 보스 층은 보스 도감에도 처치 수를 센다 (첫 처치 영옥·보스 특성은 스토리에서만)
  if (won && f.bossId) {
    const dex = save.bossDex[f.bossId];
    save.bossDex[f.bossId] = { kills: (dex?.kills ?? 0) + 1, firstAt: dex?.firstAt ?? nowMs };
  }
  noteEnemyBattle((save.enemyDex ??= {}), f.bossId ?? f.enemy.id, won, WHERE_TOWER, nowMs); // 적 도감 (GDD 200장): 탑 층도 만남·잡은 수
  save.runLog.towerBattles.push({
    at: nowMs, factionId: save.factionId, floor: f.floor, star: f.star, R: Math.round(f.ra.R * 10) / 10, A: Math.round(f.ra.A * 1000) / 1000, enemyId: f.enemy.id, bossId: f.bossId, won, durationSeconds: battle.durationSeconds,
    tierIndex: save.evolution.tierIndex, formId: save.evolution.formId, firstClear,
  });
  dieIfDyingLost(save, won, nowMs, 'tower');
  checkTitles(save, 'tower', nowMs);
  return out;
}

// ── 특수던전 요일던전·보스전 (GDD 6-16 v6.017 → v6.246, C.427·C.564) ──

/** 특수던전 상태 (슬롯 공유 최고 ★·이긴 수) + 지금 트랙 입장권을 날·주에 맞춰 채운다 */
export function specialState(save: SaveData, nowMs: number = Date.now()): SpecialDungeonState {
  save.shared.special ??= newSpecialState();
  save.tower.tickets ??= newTickets();
  refillTickets(save.tower.tickets, nowMs);
  return save.shared.special;
}

/** 기록 칸 키: 'daily:<던전 id>' · 'boss:<보스 칸 id>' */
export function specialKeyOf(mode: SpecialMode, target: string): string {
  return mode === 'daily' ? dailyKey(target as DailyDungeonId) : mode === 'raid' ? raidKey(target) : bossKey(target);
}

/** 요일던전이 지금 열렸나 (C.564): 오늘 요일(05:00 KST 기준)에 열리는 던전 + 그 기능 해금(장비 던전 = 장비, 장신구 던전 = 장신구 칸) */
export function dailyAvailable(save: SaveData, id: string, nowMs: number = Date.now()): boolean {
  if (!isDailyDungeon(id) || !dailyOpenToday(id, nowMs)) return false;
  const f = dailyFeature(id);
  return !f || featureUnlocked(save, f);
}

/** 입장: 그 종류 입장권 1장 차감 (없거나 오늘 닫힌 요일던전이면 false). 실패·중간 나가기도 돌려주지 않는다. 연습은 이 함수를 부르지 않는다 */
export function enterSpecial(save: SaveData, mode: SpecialMode, target: string, nowMs: number = Date.now()): boolean {
  if (mode === 'daily' && !dailyAvailable(save, target, nowMs)) return false;
  specialState(save, nowMs);
  if (mode === 'boss') { // C.565: 보스전 보스(앞 보스를 이긴 뒤 열림)만
    const e = bossRushEntry(target);
    if (!e || !bossRushOpen(e, save.shared.special.clears)) return false;
  }
  if (mode === 'raid') { // C.566: 끝 보스를 보스전에서 이긴 작전만
    const e = raidEntry(target);
    if (!e || !raidOpen(e, save.shared.special.clears)) return false;
  }
  return spendTicket(save.tower.tickets, ticketOf(mode), nowMs);
}

/** 특수던전 전투 한 판을 런 로그·적 도감에 남긴다 (리스크·배부름·컨디션은 그대로 — 탑과 같다) */
export function recordSpecialBattle(save: SaveData, s: CombatState, nowMs: number = Date.now()): void {
  const battle = buildBattleRecord(s, { factionId: save.factionId, tierIndex: save.evolution.tierIndex });
  battle.enemyClass = 'tower'; // 강적 처치 수(칭호·히든)에 섞이지 않게 (탑과 같은 분류)
  save.runLog.battles.push(battle);
  noteEnemyBattle((save.enemyDex ??= {}), s.boss?.setup.id ?? s.enemy.def.id, s.status === 'won', WHERE_TOWER, nowMs);
}

export interface SpecialOutcome {
  won: boolean;
  gold: number;
  /** 받은 붕옥 재료 (트랙 id → 개수) */
  materials: Partial<Record<HogyokuTrackId, number>>;
  /** 받은 장비 (C.564 장비·장신구 던전). 보관함이 가득이면 sold = 바로 판 골드 */
  gear: { kind: string; grade: string; star: number; sold: number; legend?: string }[];
  /** 받은 보관함 물건 (C.564 장비 재료 던전: 재료 id → 개수 — C.583 부터 장비 재료 던전은 제련석이라 비어 있다) */
  items: Record<string, number>;
  /** 받은 제련석 (C.583, GDD 9-1 v6.269): 장비 재료 던전·보스전·토벌전 */
  refine: number;
}

/** 챕터 보스 어려움 첫 클리어 장신구 (C.712): 등급·종류 = balance adventure.hardBossFirstGear, ★ = 장비 ★(gearStarOf 없이 — 장비 표 맨 위 ★4), 옵션 1줄 무작위(시드). 가득이면 바로 판 골드 */
function grantStageGear(save: SaveData, seed: number, nowMs: number): { kind: GearKind; grade: string; opt?: string; sold: number } {
  const G = BALANCE.provisional.adventure.hardBossFirstGear;
  const rng = createRng((seed ^ 0x2545f491) >>> 0);
  const roll = rollGear({ kind: G.kind as GearKind, grade: G.grade as GearGrade, star: MAX_DIFFICULTY, epicAccessory: true }, () => nextFloat(rng));
  const base = { at: nowMs, factionId: save.factionId, gearKind: roll.kind, grade: roll.grade, star: roll.star, source: 'stage' as const };
  const it = grantGear(save.shared.gear, roll, nowMs);
  if (it) {
    save.runLog.gear.push({ ...base, kind: 'get', uid: it.uid });
    return { kind: roll.kind, grade: roll.grade, ...(roll.opt ? { opt: roll.opt } : {}), sold: 0 };
  }
  const gold = sellGold(roll);
  save.shared.tradeCoins += gold;
  save.runLog.gear.push({ ...base, kind: 'autoSell', gold });
  return { kind: roll.kind, grade: roll.grade, ...(roll.opt ? { opt: roll.opt } : {}), sold: gold };
}

/** 요일던전 장비 1개 지급 (등급 = gear.dropGrades[grades] 표, ★ = 고른 ★). 가득이면 바로 판 골드 — 런 로그 gear source 'special' */
function grantSpecialGear(save: SaveData, kinds: readonly GearKind[], grades: string, star: number, rand: () => number, nowMs: number): SpecialOutcome['gear'][number] {
  const GX = BALANCE.provisional.gear;
  const kind = kinds[Math.min(kinds.length - 1, Math.floor(rand() * kinds.length))]!;
  const roll = rollGear({ kind, grade: rollGrade(GX.dropGrades[grades] ?? GX.dropGrades.elite!, rand), star }, rand);
  const lg = roll.legend ? { legend: roll.legend } : {};
  const base = { at: nowMs, factionId: save.factionId, gearKind: roll.kind, grade: roll.grade, star: roll.star, ...lg, source: 'special' as const };
  const it = grantGear(save.shared.gear, roll, nowMs);
  if (it) {
    save.runLog.gear.push({ ...base, kind: 'get', uid: it.uid });
    return { kind: roll.kind, grade: roll.grade, star: roll.star, sold: 0, ...lg };
  }
  const gold = sellGold(roll);
  save.shared.tradeCoins += gold;
  save.runLog.gear.push({ ...base, kind: 'autoSell', gold });
  return { kind: roll.kind, grade: roll.grade, star: roll.star, sold: gold, ...lg };
}

/** 한 입장을 끝낸다 (연습이면 결과만 — 아무것도 주지 않는다): 다 이기면 보상(요일던전 = 던전마다 — 붕옥 재료 + 골드 / 골드 / 장비 / 장신구 / 장비 재료, 보스전 = 재료 세 종 + 골드)·최고 ★·이긴 수, 보스전은 보스 도감 처치 +1(첫 처치 보상·칭호·특성 없음).
 *  런 로그 specialRuns 에 입장·판마다 결과·보상. 빈사로 지면 탑처럼 사망 규칙. 빈사면 골드 절반 */
/** 보스전·토벌전 승리 보상의 노력치 책 (GDD 8-1 v6.266 '보스전·토벌전 승리 보상에서 가끔', C.582 — 확률 provisional evItems.drops, 능력치 무작위):
 *  붙으면 가방(shared.items) + 결과 items + 런 로그 evItems 'gain' */
function grantSpecialEvBook(save: SaveData, out: SpecialOutcome, source: 'bossRush' | 'raid', rand: () => number, nowMs: number): void {
  const id = rollEvBook(source, rand);
  if (!id) return;
  save.shared.items[id] = (save.shared.items[id] ?? 0) + 1;
  out.items[id] = (out.items[id] ?? 0) + 1;
  (save.runLog.evItems ??= []).push({ at: nowMs, factionId: save.factionId, kind: 'gain', itemId: id, source, count: 1 });
}

/** 번호 보유자의 R·A·상대 규칙 (런 로그 — 코딩 F, GDD 11-2) */
function rankRecordRA(opponentId: string): { R?: number; A?: number; ruleId?: string } {
  const h = RANK_HOLDERS.find((x) => x.id === opponentId);
  if (!h) return {};
  const ra = holderRA(h);
  const rule = duelRuleOfHolder(opponentId);
  return { R: Math.round(ra.R * 10) / 10, A: Math.round(ra.A * 1000) / 1000, ...(rule ? { ruleId: rule.id } : {}) };
}

/** 특수던전 입장의 R·A·난이도 (런 로그, 코딩 F — GDD 6-16 v6.445): 요일던전 = 단계 R·A, 보스전·토벌전 = 난이도 R·A + 난이도 이름 */
export function specialRunRA(mode: SpecialMode, target: string, n: number): { R?: number; A?: number; diff?: ContentDiff } {
  const round = (ra: { R: number; A: number }) => ({ R: Math.round(ra.R * 10) / 10, A: Math.round(ra.A * 1000) / 1000 });
  if (mode === 'daily') return round(dailyLevelRA(n));
  if (mode === 'boss') { const e = bossRushEntry(target); return e ? { ...round(bossRushDiffRA(e, n)), diff: contentDiffOf(n) } : {}; }
  const e = raidEntry(target);
  return e ? { ...round(raidDiffRA(e, n)), diff: contentDiffOf(n) } : {};
}

export function settleSpecialRun(
  save: SaveData,
  run: { mode: SpecialMode; target: string; bossId?: string; star: number; battles: CombatState[]; total: number; quit: boolean; practice?: boolean },
  nowMs: number = Date.now(),
): SpecialOutcome {
  const st = specialState(save, nowMs);
  const won = !run.quit && run.battles.length >= run.total && run.battles.every((b) => b.status === 'won');
  const out: SpecialOutcome = { won, gold: 0, materials: {}, gear: [], items: {}, refine: 0 };
  if (run.practice) {
    // 연습 (C.564, GDD 6-16 v6.248): 보상·도감·열림 진행·기록 없음 — 런 로그에는 연습 표시만, 빈사 사망 규칙도 없음
    save.runLog.specialRuns.push({ at: nowMs, factionId: save.factionId, mode: run.mode, target: run.target, star: run.star, ...specialRunRA(run.mode, run.target, run.star), won, quit: run.quit, practice: true, battles: [], gold: 0, materials: {}, tierIndex: save.evolution.tierIndex, formId: save.evolution.formId });
    return out;
  }
  const half = save.nest.collapsed ? BALANCE.provisional.nest.care.dying.rewardMult : 1; // 빈사 골드 절반 (탑과 같다)
  if (won) {
    const key = specialKeyOf(run.mode, run.target);
    st.best[key] = Math.max(st.best[key] ?? 0, run.star);
    st.clears[key] = (st.clears[key] ?? 0) + 1;
    if (run.mode === 'daily' && isDailyDungeon(run.target)) {
      const r = dailyReward(run.target, run.star);
      const rng = createRng(((nowMs >>> 0) ^ 0x2545f491) >>> 0);
      const rand = () => nextFloat(rng);
      out.gold = Math.floor(r.gold * half);
      if (r.hogyoku) out.materials[r.hogyoku.track] = gainHogyokuMaterial(save, r.hogyoku.track, r.hogyoku.amount, 'daily', nowMs);
      if (r.gear && gearUnlocked(save)) out.gear.push(grantSpecialGear(save, r.gear.kinds, r.gear.grades, dailyRewardGearStar(run.star), rand, nowMs)); // 장비 ★ = 단계 → 1~4 (코딩 F)
      // 장비 재료 던전 = 제련석 n개 (GDD 9-1 v6.269, C.583) + 재료 22종 중 무작위 n개 (GDD 6-16 v6.289, C.589 — 쓰임은 U-21 [미정] 그대로, 가방 기타). 런 로그 = specialRuns items·weapon refine
      if (r.gearMats > 0 && weaponUnlocked(save)) out.refine = gainRefine(save, r.gearMats, 'daily', nowMs);
      for (let i = 0; i < r.materials && MATERIAL_IDS.length > 0; i++) {
        const id = MATERIAL_IDS[Math.min(MATERIAL_IDS.length - 1, Math.floor(rand() * MATERIAL_IDS.length))]!;
        out.items[id] = (out.items[id] ?? 0) + 1;
      }
      for (const [id, n] of Object.entries(out.items)) save.shared.items[id] = (save.shared.items[id] ?? 0) + n;
    } else if (run.mode === 'raid') {
      // 토벌전 (C.566): 보스전 보상 × 1.5 + 장비 1개, 끝 보스 도감 처치 +1
      const re = raidEntry(run.target);
      const r = re ? raidReward(re, run.star) : { each: 0, gold: 0, refine: 0, gear: { grades: BALANCE.provisional.specialDungeon.raid.gearGrades, star: 1 } };
      out.gold = Math.floor(r.gold * half);
      for (const t of HOGYOKU_TRACK_IDS) out.materials[t] = gainHogyokuMaterial(save, t, r.each, 'raid', nowMs);
      const rng = createRng(((nowMs >>> 0) ^ 0x6c8e9cf5) >>> 0);
      if (gearUnlocked(save)) out.gear.push(grantSpecialGear(save, GEAR_ITEM_KINDS, r.gear.grades, r.gear.star, () => nextFloat(rng), nowMs)); // 무기는 아이템이 아님 (C.583)
      grantSpecialEvBook(save, out, 'raid', () => nextFloat(rng), nowMs); // 노력치 책 가끔 (GDD 8-1 v6.266, C.582)
      if (weaponUnlocked(save)) out.refine = gainRefine(save, r.refine, 'raid', nowMs); // 무기 해금 전 = 제련석 없음 (C.840)
      if (run.bossId) {
        const dex = save.bossDex[run.bossId];
        save.bossDex[run.bossId] = { kills: (dex?.kills ?? 0) + 1, firstAt: dex?.firstAt ?? nowMs };
      }
    } else if (run.mode === 'boss') {
      const be = bossRushEntry(run.target);
      const r = be ? bossRushReward(be, run.star) : { each: 0, gold: 0, refine: 0 };
      out.gold = Math.floor(r.gold * half);
      for (const t of HOGYOKU_TRACK_IDS) out.materials[t] = gainHogyokuMaterial(save, t, r.each, 'bossRush', nowMs);
      if (weaponUnlocked(save)) out.refine = gainRefine(save, r.refine, 'boss', nowMs); // 제련석 (C.583) — 무기 해금 전 없음 (C.840)
      const rng = createRng(((nowMs >>> 0) ^ 0x3b1f5e27) >>> 0);
      grantSpecialEvBook(save, out, 'bossRush', () => nextFloat(rng), nowMs); // 노력치 책 가끔 (GDD 8-1 v6.266, C.582)
      if (run.bossId) {
        const dex = save.bossDex[run.bossId];
        save.bossDex[run.bossId] = { kills: (dex?.kills ?? 0) + 1, firstAt: dex?.firstAt ?? nowMs };
      }
    }
    save.shared.tradeCoins += out.gold;
  }
  save.runLog.specialRuns.push({
    at: nowMs, factionId: save.factionId, mode: run.mode, target: run.target, star: run.star, ...specialRunRA(run.mode, run.target, run.star), won, quit: run.quit,
    battles: run.battles.map((b) => ({ enemyId: b.boss?.setup.id ?? b.enemy.def.id, won: b.status === 'won', durationSeconds: Math.round(elapsedSeconds(b) * 10) / 10, startHp: Math.round(b.params.playerStartHpFraction * 1000) / 1000 })),
    gold: out.gold, materials: { ...out.materials } as Record<string, number>, tierIndex: save.evolution.tierIndex, formId: save.evolution.formId,
    ...(out.gear.length > 0 ? { gear: out.gear.map((g) => ({ ...g })) } : {}),
    ...(Object.keys(out.items).length > 0 ? { items: { ...out.items } } : {}),
    ...(out.refine > 0 ? { refine: out.refine } : {}),
  });
  if (!won && !run.quit) dieIfDyingLost(save, false, nowMs, 'tower');
  return out;
}

/** 해방 (GDD 83장, C.134): 22-2 의 해금 조건(수련 완료·등급 이력)은 폐기 — 1단계부터 영력 해방, 5단계부터 레스렉시온/만해(고유 효과).
 *  trained = 수련 완료(22-4) → 고유 효과 강화 (applyEvolutionToParams 의 trained) */
export function liberationAccess(save: Pick<SaveData, 'training'>): { usable: true; trained: boolean } {
  return { usable: true, trained: save.training.completed };
}

/** 원정 밖 전투(등급전·연습)에서 해방이 끝나며 오른 리스크를 둥지 게이지에 더한다 (원정 전투는 finishBattle 이 원정 게이지에) */
export function settleLiberationRisk(save: SaveData, s: Pick<CombatState, 'liberation'> & { params?: Pick<CombatState['params'], 'unique'> }): void {
  if (s.liberation.risk > 0) save.nest.risk = Math.min(BALANCE.provisional.risk.limit, save.nest.risk + s.liberation.risk * uniqueRiskMult(s.params?.unique));
}

/** 수련 한 판 결과를 세이브에 반영한다 (GDD 22-5): 수련권 1장, 수련치·노력치·둥지 비용, 런 로그, 완료면 칭호 평가. 시작 가능 여부는 부르는 쪽이 trainingGate 로 먼저 본다 */
export function recordTraining(save: SaveData, game: TrainingGameId, won: boolean, nowMs: number = Date.now()): TrainingOutcome {
  const out = applyTraining(save.training, save.nest, save.evolution, game, won, nowMs);
  save.runLog.trainings.push({ at: nowMs, factionId: save.factionId, game, won, level: out.level, points: out.points, completedNow: out.completedNow });
  checkTitles(save, 'training', nowMs);
  return out;
}

/** 환생 결과 (화면이 연출·안내에 쓴다) */
export type RebirthResult =
  | { ok: true; record: RebirthRecord; jade: number }
  | { ok: false; reason: 'tier' | 'expedition' | 'track' | 'dead' };

/** 환생 (GDD 22-1·22-7): 4단계에서 둥지로부터. 되돌릴 수 없다 — 자동 백업(24-5 stashSlot 'rebirth')은 부르는 쪽(화면)이 먼저 한다.
 *  초기화: 단계·진화체·경로·걸음·등급 사다리(번호·전적)·노력치(10% 누적 계승)·리스크 0·허기·컨디션 기본값·원정 중간 저장.
 *  남김: 흡수한 블록·속성 강화 전부(C.866), 도감·칭호, 등급 이력, 수련(완료·수련치·수련권), 공유 자원(먹이·골드·영옥·영혼 결정), 타일, 스킨, 런 로그.
 *  보상: 첫 환생만 영옥 10 (튜토리얼 first-rebirth 는 다음 저장 때 claimTutorialGoals 가 준다) */
export function performRebirth(save: SaveData, nowMs: number = Date.now()): RebirthResult {
  if (!trackRulesOf(save).rebirth) return { ok: false, reason: 'track' }; // 환생 없는 트랙 (초월자)
  if (save.nest.dead) return { ok: false, reason: 'dead' }; // 사망하면 [부활]만 할 수 있다 (GDD 3-6)
  if (!canRebirth(save.evolution)) return { ok: false, reason: 'tier' };
  if (save.activeExpedition != null) return { ok: false, reason: 'expedition' };
  const kept = inheritableTraits(save.build);
  const prev = save.evolution;
  const carry = nextCarry(save.rebirth, prev);
  const count = save.rebirth.count + 1;
  // 노력치 상한 몫 (GDD 8-1·11-4 v6.584, C.870): 이번 생 능력치별 노력치 비례, 5회까지
  const capGain = rebirthEvCapGain(save.rebirth, prev);
  const evCapBonus = { ...save.rebirth.evCapBonus };
  for (const k of STAT_IDS) evCapBonus[k] += capGain[k];
  save.rebirth = { count, carry, evCapBonus };
  // 첫 환생에 펫·출정품이 열린다 (GDD 241-0): 안 가진 펫 1마리 선물 + 안내
  checkUnlocks(save, nowMs);
  const evolution = newEvolution(nextStageSeed(prev.stageSeed, 100 + count));
  evolution.carry = startingCarry(carry);
  evolution.evCapBonus = statSum(evCapBonus); // 4단계 총 상한 = 3200 + 능력치별 몫 합 (GDD 8-1·11-4 v6.584, C.870)
  // 특성 (GDD 126-1 수정 1·2): 보유·장착은 환생해도 남고, 칸은 환생 1회당 +1 (최대 4)
  if (prev.abilities) {
    evolution.abilities = cloneLoadout(prev.abilities);
    setAbilitySlots(evolution.abilities, abilitySlotCount(count, evolution.abilities.tier4Ever));
  }
  save.evolution = evolution;
  save.build = rebirthBuild(save.build); // 흡수한 블록·속성 강화 전부 이어진다 (GDD 11-4 v6.580, C.866 — 옛 '가지고 갈 블록 1개' 폐기)
  save.rank = resetRankKeepHistory(save.rank);
  const fresh = newNest(nowMs);
  save.nest = { ...save.nest, hunger: fresh.hunger, condition: fresh.condition, risk: 0, weakened: false, lastMealAt: nowMs }; // 쇠약 시계도 새로 (GDD 241-C 6)
  save.activeExpedition = null;
  save.lastScreen = 'room';
  const RB = BALANCE.provisional.rebirth;
  const jade = count === 1 ? RB.firstJade : 0; // 붕옥 재료는 주지 않는다 (GDD 12-3 v6.015)
  save.shared.jade += jade;
  const record: RebirthRecord = {
    at: nowMs, count, factionId: save.factionId, prevFormId: prev.formId, prevTierIndex: prev.tierIndex, prevElements: playerElementsOf(prev),
    keptTraitId: null, keptTraitIds: kept, evCapGain: { ...capGain }, carry: { ...evolution.carry }, runsCompleted: runsCompleted(save),
  };
  save.runLog.rebirths.push(record);
  syncPetSlots(save, nowMs); // 펫 칸이 줄면 2번째 펫은 보유 목록으로 (C.506)
  return { ok: true, record, jade };
}

/** 실패형(망한 진화체 포함)을 거친 적 있는 계보 (각성형 ①, GDD 126장 협의 답): 이 슬롯 런 로그의 진화 기록·지금 진화 경로 */
export function failLineageOf(save: Pick<SaveData, 'runLog' | 'evolution'>): boolean {
  const isFail = (id: string | null | undefined) => !!id && tryGetForm(id)?.label.kind === 'fail';
  return save.runLog.tiers.evolutions.some((r) => isFail(r.toFormId)) || save.evolution.formHistory.some(isFail);
}

/** 새 원정의 runId = 지금까지 기록된 원정 수 + 1 */
export function nextRunId(save: SaveData): number {
  return save.runLog.runs.length + 1;
}

/** 세이브에 전투 기록을 더한다 */
export function recordBattle(save: SaveData, record: BattleRecord): void {
  save.runLog.battles.push(record);
}

// ── 저장·불러오기 (localStorage) ──
export const SAVE_KEY = 'bleach-hollow-ascension.save';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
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
    if (isRec(save.shared)) save.shared.traits = [];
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
  // 그리고 이미 4단계에 닿아 본 슬롯의 본능 수련·번호 쟁탈전은 안내 없이 연 것으로. 출정품(새 기능)과 나머지는 불러온 뒤 checkUnlocks 가 조건대로 열고 안내를 건다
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
  133: (save) => forEachTrack(save, (t) => { if (isRec(t.build) && Array.isArray(t.build.slots) && Array.isArray(t.build.owned) && isRec(t.evolution)) syncTrackFormMain(t); }), // C.798 메인 블록 1번 칸
};

/** 형식 141 → 142 (C.919): 없어진 먹이 id(from)를 다른 먹이(to)로 옮긴다. { from: n } 개수는 to 에 더하고, [from, n] 짝·문자열 from 은 to 로 바꾼다.
 *  개수가 아닌 from 키(같은 먹이 기록 등)는 지운다. 런 로그(runLog)는 지난 기록이라 그대로 둔다 */
function replaceRemovedFood(node: unknown, from: string, to: string): void {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      const v = node[i];
      if (v === from) node[i] = to;
      else replaceRemovedFood(v, from, to);
    }
    return;
  }
  if (!isRec(node)) return;
  const r = node as Record<string, unknown>;
  for (const k of Object.keys(r)) {
    if (k === 'runLog' || k === 'name') continue; // 지은 이름은 먹이 id 가 아니다 (S13, C.936)
    const v = r[k];
    if (k === from) {
      if (typeof v === 'number' && Number.isFinite(v)) r[to] = (typeof r[to] === 'number' && Number.isFinite(r[to] as number) ? (r[to] as number) : 0) + v;
      delete r[k];
      continue;
    }
    if (v === from) r[k] = to;
    else replaceRemovedFood(v, from, to);
  }
}

/** 형식 136 → 137 (C.850, GDD 15절 '시작 모습·속성 스킨'): 캐릭터 트랙마다 진화 상태 lifeElementAbsorbs = 런 로그 흡수 기록(흡수함·속성 있음·능력치만 아님)의 속성별 수와
 *  지금 단계 elementAbsorbs 중 큰 값. 종족 설정 startSkin 이 있는 트랙이면 그 스킨을 슬롯 공유 보유 목록에 넣는다(장착은 안 한다 — 지금 모습 그대로) */
export function migrateSkinUnlocks(save: SaveData): void {
  const owned = (save.shared as unknown as Record<string, unknown> | undefined)?.cosmetics;
  forEachTrack(save, (t) => {
    const evo = (t as unknown as Record<string, unknown>).evolution;
    if (!isRec(evo)) return;
    const life: Record<string, number> = {};
    const log = (t as unknown as Record<string, unknown>).runLog;
    const absorbs = isRec(log) && Array.isArray(log.absorbs) ? log.absorbs : [];
    for (const a of absorbs) {
      if (!isRec(a) || a.absorbed !== true || typeof a.element !== 'string' || a.mode === 'stat') continue;
      life[a.element] = (life[a.element] ?? 0) + 1;
    }
    if (isRec(evo.elementAbsorbs)) for (const [k, v] of Object.entries(evo.elementAbsorbs)) if (typeof v === 'number' && v > (life[k] ?? 0)) life[k] = v;
    evo.lifeElementAbsorbs = life;
    const start = FACTIONS.find((f) => f.id === t.factionId)?.startSkin;
    if (start && !t.transcendentId && Array.isArray(owned) && !owned.includes(skinItemId(start))) owned.push(skinItemId(start));
  });
}

/** 속성 스킨 받기 (GDD 15절 '속성 스킨', C.850): 지금 캐릭터 트랙이 숨은 조건(속성 누적 흡수)을 채운 스킨을 보유 목록에 넣고 런 로그에 남긴다.
 *  홈(방)에 올 때 부른다. 돌려주는 값 = 이번에 새로 얻은 스킨 id(없으면 빈 목록) — 한 번 얻으면 다시 안 나온다(창은 한 번만) */
export function claimSkinUnlocks(save: SaveData, nowMs: number): string[] {
  if (save.transcendentId) return [];
  const life = save.evolution.lifeElementAbsorbs;
  const due = skinUnlocksDue(save.factionId, life, save.shared.cosmetics);
  for (const s of due) {
    save.shared.cosmetics.push(skinItemId(s.id));
    (save.runLog.skinUnlocks ??= []).push({ at: nowMs, skinId: s.id, element: s.unlockElement!, absorbs: life?.[s.unlockElement!] ?? 0, tierIndex: save.evolution.tierIndex });
  }
  return due.map((s) => s.id);
}

/** 형식 135 → 136 (C.840, GDD 10-2 v6.555): 트랙마다 원정 중간 저장(activeExpedition.exp)에 weaponDrops — 옛 gearDrops 가 켜졌고 슬롯 공유 해금에 무기가 있으면 true */
export function migrateWeaponDrops(save: SaveData): void {
  const unlocks = (save.shared as unknown as Record<string, unknown> | undefined)?.unlocks;
  const open = isRec(unlocks) && unlocks.weapon !== undefined;
  forEachTrack(save, (t) => {
    const a = (t as unknown as Record<string, unknown>).activeExpedition;
    const e = isRec(a) ? a.exp : null;
    if (!isRec(e)) return;
    if (open && e.gearDrops === true) e.weaponDrops = true;
    else delete e.weaponDrops;
  });
}

/** 형식 134 → 135 (C.820, GDD 9-4 v6.538): 펫 강화 옛 두 축(uval 고유 특성 수치·uspd 고유 특성 속도) → 한 축 uniq = 둘 중 큰 단계.
 *  슬롯 공유 펫 owned.up · 트랙마다 원정 중간 저장(activeExpedition.exp.pet·pet2).up */
export function migratePetUps(save: SaveData): void {
  const fix = (up: unknown) => {
    if (!isRec(up)) return;
    const u = petUpsFrom(up);
    delete up.uval; delete up.uspd;
    Object.assign(up, u);
  };
  const pets = (save.shared as unknown as Record<string, unknown>).pets;
  if (isRec(pets) && isRec(pets.owned)) for (const o of Object.values(pets.owned)) if (isRec(o)) fix(o.up);
  forEachTrack(save, (t) => {
    const ae = (t as unknown as Record<string, unknown>).activeExpedition;
    const exp = isRec(ae) ? ae.exp : null;
    if (isRec(exp)) for (const k of ['pet', 'pet2']) { const p = exp[k]; if (isRec(p)) fix(p.up); }
  });
}

/** 형식 132 → 133 (C.796): 각인 부위 강화 삭제 — 쓴 재화 환급 + 각인 칸 3칸 고정 */
export function migrateEngraveTrack(save: SaveData): void {
  const sh = save.shared as unknown as Record<string, unknown>;
  forEachTrack(save, (t) => {
    const w = (t as unknown as Record<string, unknown>).weapon;
    if (!isRec(w)) return;
    if (isRec(w.parts) && typeof w.parts.engrave === 'number' && Number.isFinite(w.parts.engrave)) {
      const back = weaponCostTo(w.parts.engrave);
      if (isRec(sh)) {
        sh.tradeCoins = (typeof sh.tradeCoins === 'number' ? sh.tradeCoins : 0) + back.gold;
        sh.refineStones = (typeof sh.refineStones === 'number' ? sh.refineStones : 0) + back.stones;
      }
    }
    if (isRec(w.parts)) delete w.parts.engrave;
    const src = Array.isArray(w.engraves) ? w.engraves : [];
    w.engraves = Array.from({ length: ENGRAVE_SLOTS }, (_, i) => src[i] ?? null);
  });
}

/** 형식 128 → 129 (C.755, GDD 8-3 v6.485 — 사용자 2026-12-09 "블록 시발뭔데 이게"): 패시브·외형 파츠 특성(t-<속성>-passive·part)은 C.220 부터 흡수 후보에 안 나와 정상 경로가 없었고
 *  옛 세이브·테스트 패널에만 남았다. 트랙 빌드·전투 기반별 빌드·원정 중간 저장(빌드·한 바퀴 시작 칸·얻은 블록·흡수 후보·제단 강화)에서 뺀다. 빌드마다 하나당 그 속성 강화 +1(상한 100).
 *  런 로그 옛 기록(absorbs.traitId 등)은 그대로 둔다(traitName 이 '○ 강화(옛 기록)'으로 읽는다). 종족·속성 분기 없음 */
export function migrateRetiredKindBlocks(save: SaveData): void {
  const gone = (id: unknown): boolean => typeof id === 'string' && retiredKindElement(id) !== null;
  const fix = (b: unknown): void => {
    if (isRec(b) && Array.isArray(b.owned) && Array.isArray(b.slots)) convertRetiredKindTraits(b as unknown as BuildState);
  };
  forEachTrack(save, (t) => {
    fix(t.build);
    const basis = isRec(t.evolution) ? (t.evolution as EvolutionState).basis : undefined;
    if (isRec(basis) && isRec(basis.builds)) for (const v of Object.values(basis.builds)) if (isRec(v)) fix(v.build);
    const exp = isRec(t.activeExpedition) && isRec(t.activeExpedition.exp) ? t.activeExpedition.exp as unknown as Record<string, unknown> : null;
    if (!exp) return;
    fix(exp.build);
    if (Array.isArray(exp.lapStartSlots)) exp.lapStartSlots = exp.lapStartSlots.map((id: unknown) => (gone(id) ? null : id));
    if (Array.isArray(exp.acquiredTraits)) exp.acquiredTraits = exp.acquiredTraits.filter((a: unknown) => !(isRec(a) && gone((a as { traitId?: unknown }).traitId)));
    if (isRec(exp.traitBoosts)) for (const id of Object.keys(exp.traitBoosts)) if (gone(id)) delete (exp.traitBoosts as Record<string, unknown>)[id];
    const o = exp.absorbOffer;
    if (isRec(o) && Array.isArray(o.candidates)) o.candidates = o.candidates.filter((id: unknown) => !gone(id));
  });
}

/** 형식 112 → 113 (C.657, GDD 9-1 v6.384 장비 개편 1차 — 기획 초안 gear-plan-1205 '옛 세이브' 추천안, 마스터AV 지시):
 *  보관함(shared.gear.items) — 신발(낡은 신발 포함) = 등급 판매가 + 쓴 강화 골드를 돌려주고 지움(옛 전설 신발 은밀기동 각반·향전의 발톱은 회피형 전설 방어구로 옮김 — 강화 유지,
 *  비염각의 장화는 판매가 골드) · 노말~영웅 = 쓴 강화 골드 전액 환급 + 단계 0 + 줄을 새 규칙으로 다시 굴림(종류·등급·★·이름 그대로) · 전설 = 강화 유지 + 기본·랜덤 옵션 다시 굴림.
 *  장신구는 일반·영웅·전설(레어 없음 — 사용자 2026-12-05): 옛 노말·레어 장신구 → 일반, 영웅 → 영웅 유지(줄 다시 굴림). 착용 칸 shoes 삭제. 원정 중간 저장(트랙마다 activeExpedition)의 아직 안 받은 드롭(gearFinds[].roll)도 새 규칙으로(신발 → 같은 등급 방어구).
 *  난수 = uid(드롭은 순번) 바탕 고정 시드 — 같은 세이브는 같은 결과. 지운 신발은 런 로그 gear 'sell'(골드) 한 줄씩 */
export function migrateGearRework(save: SaveData, nowMs: number = Date.now()): void {
  const GX = BALANCE.provisional.gear;
  const seedOf = (key: string): number => {
    let h = 0x9e3779b9;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
    return h >>> 0;
  };
  const randOf = (key: string): (() => number) => {
    const rng = createRng(seedOf(`gear113:${key}`));
    return () => nextFloat(rng);
  };
  const enhanceRefund = (grade: string, plus: number): number => (GX.oldEnhanceCost[grade] ?? 0) * ((plus * (plus + 1)) / 2);
  const starOf = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(1, Math.floor(v)) : 1);
  /** 새 규칙으로 다시 굴린 값을 rec 에 덮어쓴다. 지울 것이면 false */
  const reroll = (rec: Record<string, unknown>, key: string): boolean => {
    const grade = isGearGrade(rec.grade) ? rec.grade : 'normal';
    const star = starOf(rec.star);
    const rand = randOf(key);
    if (grade === 'legendary') {
      const def = typeof rec.legend === 'string' ? getGearLegend(rec.legend) : undefined;
      if (!def) return false;
      applyRoll(rec, legendRoll(def, star, rand));
      return true;
    }
    if (!isGearKind(rec.kind) || !isGearItemKind(rec.kind)) return false;
    applyRoll(rec, rollGear({ kind: rec.kind, grade, star, epicAccessory: true }, rand)); // 장신구: 노말·레어 → 일반, 영웅 유지
    return true;
  };
  const sh = save.shared as unknown;
  if (isRec(sh) && isRec(sh.gear) && Array.isArray(sh.gear.items)) {
    const keep: unknown[] = [];
    let gold = 0;
    for (const it of sh.gear.items) {
      if (!isRec(it)) continue;
      const uid = typeof it.uid === 'string' ? it.uid : 'g?';
      const grade = isGearGrade(it.grade) ? it.grade : 'normal';
      const plus = nonNegInt(it.plus);
      if (it.kind === 'weapon') { keep.push(it); continue; } // 옛 무기 아이템은 형식 103 → 104 가 이미 정리 — sanitizeGear 가 버린다
      if (grade !== 'legendary') {
        // 노말~영웅 강화 삭제: 쓴 골드 전액 환급, 단계 0
        gold += enhanceRefund(grade, plus);
        it.plus = 0;
      }
      if (it.kind === 'shoes' && !(grade === 'legendary' && typeof it.legend === 'string' && getGearLegend(it.legend)?.kind === 'armor')) {
        // 신발(전설 신발 중 비염각의 장화 포함) = 판매가 골드로 지움 (전설 신발의 강화 골드도 돌려줌)
        const g = sellGold({ grade }) + (grade === 'legendary' ? enhanceRefund(grade, plus) : 0);
        gold += g;
        save.runLog.gear.push({ at: nowMs, factionId: save.factionId, kind: 'sell', uid, gearKind: 'shoes', grade, star: starOf(it.star), gold: sellGold({ grade }), plus, ...(typeof it.legend === 'string' ? { legend: it.legend } : {}) });
        continue;
      }
      if (reroll(it, uid)) keep.push(it);
      else gold += sellGold({ grade }); // 데이터에 없는 전설 등 — 판매가 골드
    }
    sh.gear.items = keep;
    if (isRec(sh.gear.equipped)) {
      const eq = sh.gear.equipped;
      // 옛 신발 칸에 끼던 회피형 전설 방어구: 방어구 칸이 비어 있으면 그리로
      const shoeUid = eq.shoes;
      if (typeof shoeUid === 'string' && eq.armor == null && keep.some((x) => isRec(x) && x.uid === shoeUid)) eq.armor = shoeUid;
      delete eq.shoes;
    }
    if (gold > 0) sh.tradeCoins = nonNegInt(sh.tradeCoins) + gold;
  }
  forEachTrack(save, (t) => {
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (!exp || !Array.isArray(exp.gearFinds)) return;
    exp.gearFinds = exp.gearFinds.filter((f, i) => {
      if (!isRec(f) || !isRec(f.roll)) return false;
      const r = f.roll;
      if (r.kind === 'shoes') {
        const lg = r.grade === 'legendary' && typeof r.legend === 'string' ? getGearLegend(r.legend) : undefined;
        if (!lg) {
          r.kind = 'armor';
          if (r.grade === 'legendary') r.grade = 'epic';
          delete r.legend;
        }
      }
      return reroll(r, `find:${i}`);
    });
  });
}

/** 형식 114 → 115 (C.661, 사용자 2026-12-05 "무기 각인도 만들자. 일단 공속, 블속, 깡 힘, 깡 지능, 깡 속성, 내 블록 확률 증가 만들어." — 마스터AV '같은 등급 새 각인석 무작위'):
 *  옛 각인석 id('eg:<옛 장비 특수 효과>:<등급>') → rollEngrave(같은 등급). 가방 shared.engraves(개수마다 따로 굴림) · 트랙마다 무기 각인 칸 · 원정 중간 저장 engraveFinds. 런 로그 weapon 기록은 옛 기록 그대로 */
export function migrateEngraveEffects(save: SaveData, rand: () => number): void {
  const conv = (id: unknown): unknown => { const g = oldEngraveGrade(id); return g ? rollEngrave(g, rand) : id; };
  const sh = save.shared as unknown;
  if (isRec(sh) && isRec(sh.engraves)) {
    const out: Record<string, number> = {};
    for (const [id, raw] of Object.entries(sh.engraves)) {
      const n = nonNegInt(raw);
      if (oldEngraveGrade(id)) for (let i = 0; i < n; i++) { const k = conv(id) as string; out[k] = (out[k] ?? 0) + 1; }
      else if (n > 0) out[id] = (out[id] ?? 0) + n;
    }
    sh.engraves = out;
  }
  forEachTrack(save, (t) => {
    const tr = t as unknown as Record<string, unknown>;
    if (isRec(tr.weapon) && Array.isArray(tr.weapon.engraves)) tr.weapon.engraves = tr.weapon.engraves.map(conv);
    const snap = tr.activeExpedition as unknown;
    const e = isRec(snap) && isRec((snap as { exp?: unknown }).exp) ? (snap as { exp: Record<string, unknown> }).exp : null;
    if (e && Array.isArray(e.engraveFinds)) e.engraveFinds = e.engraveFinds.map((f: unknown) => (isRec(f) ? { ...f, stone: conv(f.stone) } : f));
  });
}

/** 형식 110 → 111 (C.648, 사용자 2026-12-05 "다시뽑기권 아예 없애." — 환급 = 마스터 결정 '상점가 120 × 개수 골드'): shared.rerollTickets 를 골드(tradeCoins)로 바꾸고 지운다.
 *  원정 중간 저장의 흡수 후보 rerolled 표시는 남아도 읽지 않는다(엔진 필드 삭제). 런 로그 흡수 기록 rerolled 는 옛 기록 그대로 */
export function migrateRemovedReroll(save: SaveData): void {
  const sh = save.shared as unknown;
  if (!isRec(sh)) return;
  const n = nonNegInt(sh.rerollTickets);
  if (n > 0) sh.tradeCoins = nonNegInt(sh.tradeCoins) + n * BALANCE.shop.rerollRefundGold;
  delete sh.rerollTickets;
}

/** 형식 107 → 108 (C.609, GDD 6-17 사각 미로): 진행 중이던 옛 갈래 지도 원정(지금 칸 null·'층:줄')은 새 미로로 이어 갈 수 없다 —
 *  지금 트랙은 걷기 중 귀환과 같이 정산(얻은 것 지킴, 진화 연출은 방에서), 다른 트랙에 남은 것은 정산할 수 없어 지운다(드묾). 이렇게 이해했다(마스터AT '끝내고 귀환 처리') */
export function settleOldBranchExpedition(save: SaveData): void {
  const old = (raw: unknown): boolean => {
    if (!isRec(raw) || !isRec(raw.exp) || !isRec(raw.exp.branch)) return false;
    const at = raw.exp.branch.at;
    return !(typeof at === 'string' && /^\d+,\d+$/.test(at));
  };
  for (const t of Array.isArray(save.otherTracks) ? save.otherTracks : []) if (old(t.activeExpedition)) t.activeExpedition = null;
  const raw = save.activeExpedition as unknown;
  if (!old(raw)) return;
  delete ((raw as Record<string, Record<string, unknown>>).exp)!.branch;
  const r = restoreExpedition(raw);
  if (!r.ok) {
    save.activeExpedition = null;
    return;
  }
  const exp = r.exp;
  if (exp.phase !== 'ended') {
    restoreBattleEntry(save, exp);
    exp.phase = 'moving';
    exp.pending = null;
    exp.absorbOffer = null;
    exp.eventPending = null;
    if (exp.tutorial) {
      save.activeExpedition = null;
      return;
    }
    abortExpedition(exp, { migration: true });
  }
  recordExpedition(save, exp, Date.now(), { holdEvolution: true });
}

/** 형식 104 → 105 (C.595, GDD 9-1 v6.297 ④): 트랙마다 옛 무기(강화 단계 하나 + 각인 칸)를 부위 4개로 — 옛 강화 단계 = 칼날 단계, 박혀 있던 각인석 = 각인 부위 칸(앞부터),
 *  각인 부위 단계 = 박힌 수만큼 칸을 여는 최소 단계(+1·+5·+10), 칸보다 많으면 남는 각인석은 가방(shared.engraves). 손잡이·코등이 0. 이미 새 모양이면 그대로 */
export function migrateWeaponParts(save: SaveData): void {
  const sh = save.shared as unknown as Record<string, unknown>;
  if (!isRec(sh.engraves)) sh.engraves = {};
  const bag = sh.engraves as Record<string, number>;
  forEachTrack(save, (t) => {
    const tr = t as unknown as Record<string, unknown>;
    const w = tr.weapon;
    if (!isRec(w) || isRec(w.parts)) {
      if (!isRec(w)) tr.weapon = newWeaponState();
      return;
    }
    const { weapon, overflow } = legacyWeapon(w);
    for (const id of overflow) bag[id] = (typeof bag[id] === 'number' ? bag[id] : 0) + 1;
    tr.weapon = weapon;
  });
}

/** 형식 103 → 104 (C.583, GDD 9-1 v6.269): 무기는 장비 아이템이 아니라 그 캐릭터의 고유 무기. 보관함의 무기 아이템을 팔아 판매가(sellGold, 강화와 무관)를 골드로 주고 지운다 —
 *  무기 칸은 비운다. 트랙마다 weapon = 단계 0(옛 무기 강화는 옮기지 않는다, 임시)·runLog.weapon = []. shared.refineStones 0·engraves {}. 원정 중간 저장의 아직 안 받은 무기 드롭은 귀환 정산(settleGear)이 골드로 */
export function migrateUniqueWeapon(save: SaveData): void {
  const sh = save.shared as unknown;
  if (isRec(sh)) {
    if (isRec(sh.gear) && Array.isArray(sh.gear.items)) {
      let gold = 0;
      sh.gear.items = sh.gear.items.filter((it) => {
        if (!isRec(it) || it.kind !== 'weapon') return true;
        gold += isGearGrade(it.grade) ? sellGold({ grade: it.grade }) : 0;
        return false;
      });
      if (isRec(sh.gear.equipped)) sh.gear.equipped.weapon = null;
      sh.tradeCoins = nonNegInt(sh.tradeCoins) + gold;
    }
    sh.refineStones = nonNegInt(sh.refineStones);
    if (!isRec(sh.engraves)) sh.engraves = {};
  }
  forEachTrack(save, (t) => {
    const tr = t as unknown as Record<string, unknown>;
    if (!isRec(tr.weapon)) tr.weapon = newWeaponState();
    if (isRec(tr.runLog) && !Array.isArray(tr.runLog.weapon)) tr.runLog.weapon = [];
  });
}

/** 형식 142 → 143: 보관함과 원정 중간 저장(트랙마다)의 아직 안 받은 드롭을 % 줄로. 원정이 들고 있는 장비 합계(exp.gear)는 옛 고정값 그대로 끝까지 쓴다 */
export function migratePercentGear(save: SaveData): void {
  const conv = (v: unknown): void => {
    if (!isRec(v) || (v.kind !== 'armor' && v.kind !== 'accessory') || v.grade === 'legendary') return;
    const { extra: _x, ...rest } = v; // 옛 랜덤 옵션 줄(지금은 없음)도 새 줄로 합쳐진다
    v.stats = midStatsOf({ ...rest, stats: isRec(v.stats) ? v.stats : {} } as unknown as Parameters<typeof midStatsOf>[0]);
    delete v.extra;
  };
  const g = isRec(save.shared as unknown) ? (save.shared as unknown as Record<string, unknown>).gear : null;
  if (isRec(g) && Array.isArray(g.items)) g.items.forEach(conv);
  forEachTrack(save, (t) => {
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (!exp || !Array.isArray(exp.gearFinds)) return;
    for (const f of exp.gearFinds) {
      if (!isRec(f) || !isRec(f.roll)) continue;
      conv(f.roll);
      const r = f.roll;
      if (r.grade === 'legendary' && Array.isArray(r.opts) && (r.kind === 'armor' || r.kind === 'accessory')) r.stats = legendOptsLines(r.kind, r.opts as Parameters<typeof legendOptsLines>[1]);
    }
  });
}

/** 형식 102 → 103 (C.578, GDD 9-1 v6.268): 보관함(shared.gear.items)의 옛 전설(이름 없는 '전설 + 종류')을 convertOldLegendary 로 — 같은 종류 이름 장비 중 무작위
 *  (★·강화·uid·착용 칸 그대로, 능력치 줄은 그 이름 장비 것으로, 특수 효과 없음), 같은 종류 이름 장비가 없으면(무기) 같은 종류 영웅으로 다시 굴림.
 *  원정 중간 저장(트랙마다 activeExpedition)의 아직 안 받은 드롭(gearFinds[].roll)도 같이. 난수 = uid(드롭은 순번) 바탕 고정 시드 — 같은 세이브는 같은 결과. 런 로그 옛 기록은 그대로 */
export function migrateLegendGear(save: SaveData): void {
  const seedOf = (key: string): number => {
    let h = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
    return h >>> 0;
  };
  const conv = (rec: unknown, key: string): void => {
    if (!isRec(rec)) return;
    const rng = createRng(seedOf(key));
    convertOldLegendary(rec, () => nextFloat(rng));
  };
  const sh = save.shared as unknown;
  if (isRec(sh) && isRec(sh.gear) && Array.isArray(sh.gear.items)) for (const it of sh.gear.items) conv(it, isRec(it) && typeof it.uid === 'string' ? it.uid : 'g?');
  forEachTrack(save, (t) => {
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (!exp || !Array.isArray(exp.gearFinds)) return;
    exp.gearFinds.forEach((f, i) => { if (isRec(f)) conv(f.roll, `find:${i}`); });
  });
}

/** 형식 101 → 102 (C.569, GDD 9-4 v6.256): 삭제 펫(REMOVED_PET_IDS)과, 슬롯의 어느 트랙 종족 설정 pets 에도 없는 펫(사신만 있는 슬롯의 pet-seek)을
 *  shared.pets 보유에서 지우고 데리고 가던 칸은 빈 칸. 원정 중간 저장(트랙마다 activeExpedition)의 펫 칸도 그 트랙 종족이 못 쓰는 펫이면 빈 칸. 보상·런 로그 없음(옛 기록은 그대로) */
export function migrateRemovedPets(save: SaveData): void {
  const factions: string[] = [];
  forEachTrack(save, (t) => {
    const f = (t as { factionId?: unknown }).factionId;
    if (typeof f === 'string' && FACTIONS.some((x) => x.id === f)) factions.push(f);
  });
  const usable = new Set(factions.flatMap((f) => getFaction(f).pets));
  const keep = (id: unknown): boolean => typeof id === 'string' && !REMOVED_PET_IDS.includes(id) && (usable.size === 0 || usable.has(id));
  const sh = save.shared as unknown;
  if (isRec(sh) && isRec(sh.pets)) {
    const ps = sh.pets;
    if (isRec(ps.owned)) for (const id of Object.keys(ps.owned)) if (!keep(id)) delete ps.owned[id];
    for (const k of ['active', 'active2'] as const) if (ps[k] !== null && ps[k] !== undefined && !keep(ps[k])) ps[k] = null;
  }
  forEachTrack(save, (t) => {
    const f = (t as { factionId?: unknown }).factionId;
    const allowed = typeof f === 'string' && FACTIONS.some((x) => x.id === f) ? getFaction(f).pets : null;
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (!exp) return;
    for (const k of ['pet', 'pet2'] as const) {
      const c = exp[k];
      if (isRec(c) && (typeof c.id !== 'string' || REMOVED_PET_IDS.includes(c.id) || (allowed && !allowed.includes(c.id)))) exp[k] = null;
    }
  });
}

/** 형식 113 → 114 (C.659, GDD 9-4 v6.386): 옛 pet-gold 는 종족마다 그림이 달랐다(호로 뼈 까마귀 · 사신 지옥나비). 이제 까마귀(pet-gold)·지옥나비(pet-butterfly)는 다른 펫 —
 *  사신 트랙만 있는 슬롯 = pet-gold 기록을 pet-butterfly 로 옮김(데리고 감·스킨·공통 특성 칸 포함) · 두 종족 = 까마귀 그대로 + 지옥나비 하나 더(같은 친밀도, 강화 0) ·
 *  호로만 = 그대로. 그림자 박쥐(pet-seek, 숨김)를 데리고 있으면 빈 칸(가진 기록은 남김). 사신 트랙 원정 중간 저장의 pet-gold 칸 → pet-butterfly */
export function migrateSplitCrowButterfly(save: SaveData): void {
  const { from, to } = LEGACY_PET_SPLIT; // 데이터 (pets.json legacySplit) — 종족 분기 없음
  const factions = new Set<string>();
  forEachTrack(save, (t) => { const f = (t as { factionId?: unknown }).factionId; if (typeof f === 'string') factions.add(f); });
  const targets = [...new Set([...factions].map((f) => to[f]).filter((x): x is string => !!x))];
  const keepsOld = [...factions].some((f) => !to[f]); // 옛 그림 그대로 쓰던 종족 트랙이 있나
  const sh = save.shared as unknown;
  if (isRec(sh) && isRec(sh.pets)) {
    const ps = sh.pets;
    const owned = isRec(ps.owned) ? ps.owned : {};
    const old = owned[from];
    if (isRec(old)) {
      targets.forEach((id, i) => {
        if (owned[id]) return;
        if (!keepsOld && i === 0) {
          owned[id] = old;
          delete owned[from];
          for (const k of ['active', 'active2', 'skin'] as const) if (ps[k] === from) ps[k] = id;
        } else owned[id] = { laps: old.laps, gotAt: old.gotAt };
      });
    }
    for (const k of ['active', 'active2', 'skin'] as const) if (typeof ps[k] === 'string' && !PET_POOL_VISIBLE.has(ps[k] as string)) ps[k] = null;
  }
  forEachTrack(save, (t) => {
    const f = (t as { factionId?: unknown }).factionId;
    const id = typeof f === 'string' ? to[f] : undefined;
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (!exp || !id) return;
    for (const k of ['pet', 'pet2'] as const) { const c = exp[k]; if (isRec(c) && c.id === from) c.id = id; }
  });
}
/** 어느 종족 펫 목록에든 든 펫 (숨긴 펫 = 아무 목록에도 없음 — 그림자 박쥐) */
const PET_POOL_VISIBLE: ReadonlySet<string> = new Set(FACTIONS.flatMap((f) => f.pets));

/** 형식 100 → 101 (C.568, GDD 8-5 v6.254): 트랙마다 진화 상태 deferrals → cancels(지움), choice(숫자 셋이 맞으면) → pending(터치 취소 가능한 보통 연출), 런 로그 tiers.cancels = [].
 *  옛 미루기 기록 tiers.deferrals 는 기록으로 남긴다 */
export function migrateEvolutionCancel(save: SaveData): void {
  forEachTrack(save, (t) => {
    if (isRec(t.evolution)) {
      const e = t.evolution as EvolutionState & { deferrals?: unknown; choice?: unknown };
      e.cancels = nonNegInt(e.cancels) + nonNegInt(e.deferrals);
      delete e.deferrals;
      const c = e.choice;
      if (isRec(c) && [c.hunger, c.condition, c.runId].every((v) => typeof v === 'number' && Number.isFinite(v))) e.pending = { hunger: c.hunger as number, condition: c.condition as number, runId: c.runId as number };
      delete e.choice;
    }
    if (isRec(t.runLog) && isRec(t.runLog.tiers) && !Array.isArray(t.runLog.tiers.cancels)) t.runLog.tiers.cancels = [];
  });
}

/** 형식 99 → 100 (C.564, GDD 6-16 v6.248): 옛 주간던전·보스전 주 횟수(shared.special.weekStart·used) → 트랙마다 입장권 tower.tickets(채운 날·주 0 = 처음 열 때 가득).
 *  옛 주간던전 키(weekly:<트랙>)의 최고 ★·이긴 수는 요일던전 키(daily:<트랙>)로 옮긴다 */
export function migrateDailyDungeon(save: SaveData): void {
  const sh = (save as unknown as { shared?: unknown }).shared;
  if (isRec(sh) && isRec(sh.special)) {
    const sp = sh.special;
    delete sp.weekStart;
    delete sp.used;
    for (const k of ['best', 'clears'] as const) {
      const m = sp[k];
      if (!isRec(m)) continue;
      for (const key of Object.keys(m)) {
        if (!key.startsWith('weekly:')) continue;
        const v = m[key];
        delete m[key];
        m[`daily:${key.slice('weekly:'.length)}`] = v;
      }
    }
  }
  const tracks: unknown[] = [save, ...(Array.isArray((save as unknown as { otherTracks?: unknown }).otherTracks) ? save.otherTracks : [])];
  for (const t of tracks) if (isRec(t) && isRec(t.tower)) t.tower.tickets = newTickets();
}

/** 형식 98 → 99 (C.549): shared.wanderer.lapsSince 삭제, 와 있던 방문의 at = nowMs (떠나는 시각 = nowMs + 15분). 슬롯 공유라 트랙과 상관없이 한 번 */
export function migrateWandererStay(save: SaveData, nowMs: number): void {
  const sh = (save as unknown as { shared?: unknown }).shared;
  if (!isRec(sh) || !isRec(sh.wanderer)) return;
  delete sh.wanderer.lapsSince;
  if (isRec(sh.wanderer.visit)) sh.wanderer.visit.at = nowMs;
}

/** 형식 96 → 97 (C.532): 진화 상태 collapsedReturns 를 채운다(트랙 + 원정 중간 저장의 진화 사본 — 귀환 정산이 사본으로 덮어쓰므로 같이). 0 이면 칸을 만들지 않는다(없음 = 0).
 *  빈사 귀환 수 = 지금 단계에 들어선 진화(런 로그 마지막 진화 기록의 toTier = 지금 단계) 뒤의 패배 빈사 기록(vitals collapse·defeat) 수 — 그 진화 기록이 없으면(1단계·환생 직후·옛 기록) 0.
 *  빈사로 떠나 빈사로 돌아온 원정은 옛 기록에 남지 않아 못 센다. 지속 피해 처치 dotKills 는 만들지 않는다(= 0 — 옛 전투 기록의 dot 마무리는 독인지 알 수 없다) */
export function migrateSpecialPathCounters(save: SaveData): void {
  forEachTrack(save, (t) => {
    if (!isRec(t.evolution)) return;
    const evo = t.evolution as unknown as EvolutionState;
    const log = isRec(t.runLog) ? t.runLog : null;
    const evolutions = log && isRec(log.tiers) && Array.isArray(log.tiers.evolutions) ? (log.tiers.evolutions as unknown[]) : [];
    const last = evolutions[evolutions.length - 1];
    const since = isRec(last) && last.toTier === evo.tierIndex && typeof last.at === 'number' ? last.at : null;
    const vitals = log && Array.isArray(log.vitals) ? (log.vitals as unknown[]) : [];
    const returns = since === null ? 0 : vitals.filter((v) => isRec(v) && v.kind === 'collapse' && v.cause === 'defeat' && typeof v.at === 'number' && v.at >= since).length;
    const set = (e: unknown): void => {
      if (isRec(e) && returns > 0 && typeof e.collapsedReturns !== 'number') e.collapsedReturns = returns;
    };
    set(evo);
    if (isRec(t.activeExpedition) && isRec(t.activeExpedition.exp)) set(t.activeExpedition.exp.evolution);
  });
}

/** 형식 95 → 96 (C.531 허무) · 97 → 98 (C.533 혈·독): 계열 없는 1종으로 합친 블록의 옛 id(mergedTraitId — 허무·혈·독 조·탄·교 → 허무·혈·독 블록)를 지금 id 로. 트랙 빌드·전투 기반별 빌드·원정 중간 저장(빌드·얻은 블록·흡수 후보).
 *  같은 블록이 여럿이 되면 하나만 남긴다(슬롯은 앞 칸, 뒤 칸은 비움). 흡수 화면이 '블록 없음'(blockless, C.516)인데 그 속성이 이제 적 전용이 아니면 그 속성 블록 후보를 돌려준다. 종족·속성 분기 없음 */
export function migrateMergedBlocks(save: SaveData): void {
  const now = (id: unknown): unknown => (typeof id === 'string' ? mergedTraitId(id) ?? id : id);
  const uniq = <T,>(list: T[]): T[] => list.filter((x, i) => x === null || list.indexOf(x) === i);
  const fix = (b: unknown): void => {
    if (!isRec(b) || !Array.isArray(b.owned) || !Array.isArray(b.slots)) return;
    b.owned = uniq(b.owned.map(now));
    const slots = b.slots.map(now);
    b.slots = slots.map((id, i) => (id !== null && slots.indexOf(id) !== i ? null : id));
    if (Array.isArray(b.equipOrder)) {
      const order = b.equipOrder.map(now);
      b.equipOrder = order.filter((id, i) => order.lastIndexOf(id) === i); // 가장 최근 장착 순번을 남긴다
    }
  };
  forEachTrack(save, (t) => {
    fix(t.build);
    const basis = isRec(t.evolution) ? (t.evolution as EvolutionState).basis : undefined;
    if (isRec(basis) && isRec(basis.builds)) for (const v of Object.values(basis.builds)) if (isRec(v)) fix(v.build);
    const exp = isRec(t.activeExpedition) && isRec(t.activeExpedition.exp) ? t.activeExpedition.exp : null;
    if (!exp) return;
    fix(exp.build);
    if (Array.isArray(exp.acquiredTraits)) for (const a of exp.acquiredTraits as unknown[]) if (isRec(a)) a.traitId = now(a.traitId);
    const offer = isRec(exp.absorbOffer) ? exp.absorbOffer : null;
    if (!offer || !Array.isArray(offer.candidates)) return;
    offer.candidates = uniq((offer.candidates as unknown[]).map(now)) as typeof offer.candidates;
    if (offer.blockless === true && typeof offer.element === 'string' && !isEnemyOnlyElement(offer.element)) {
      delete offer.blockless;
      offer.candidates = TRAITS.filter((x) => !x.boss && !x.formOnly && x.kind === 'skill' && x.element === offer.element).map((x) => x.id);
    }
  });
}

/** 형식 94 → 95 (C.516): 트랙 빌드·전투 기반별 빌드·원정 중간 저장(빌드·흡수 화면)에서 적 전용 속성 블록을 뺀다. 종족 분기 없음 — 속성 데이터 enemyOnly 만 본다.
 *  C.531 (GDD 8-8 v6.160): 허무가 적 전용이 아니게 돼 지금은 아무것도 빼지 않는다 — 옛 허무 블록은 다음 단계(95 → 96 migrateMergedBlocks)가 허무 블록 하나로 합친다 */
export function migrateEnemyOnlyBlocks(save: SaveData): void {
  const fix = (b: unknown): void => {
    if (isRec(b) && Array.isArray(b.owned) && Array.isArray(b.slots)) dropEnemyOnlyTraits(b as unknown as BuildState);
  };
  forEachTrack(save, (t) => {
    fix(t.build);
    const basis = isRec(t.evolution) ? (t.evolution as EvolutionState).basis : undefined;
    if (isRec(basis) && isRec(basis.builds)) for (const v of Object.values(basis.builds)) if (isRec(v)) fix(v.build);
    const exp = isRec(t.activeExpedition) && isRec(t.activeExpedition.exp) ? t.activeExpedition.exp : null;
    if (!exp) return;
    fix(exp.build);
    const offer = isRec(exp.absorbOffer) ? exp.absorbOffer : null;
    if (offer && Array.isArray(offer.candidates)) {
      if (typeof offer.element === 'string' && isEnemyOnlyElement(offer.element)) {
        offer.candidates = [];
        offer.blockless = true;
      } else offer.candidates = offer.candidates.filter((id) => typeof id !== 'string' || !TRAITS.some((t) => t.id === id) || isPlayerTrait(getTrait(id)));
    }
  });
}

/** 형식 90 → 91 (C.470): lookDex 복원. ① 진화체로 정한 칸(히든 — 모델이 진화체로 정해짐)은 formDex 에 있으면 발견 ② 모델 칸은 트랙마다 지금 외형(evolution.look, 예 wyrmwater)과
 *  지금 진화체로 (모델, 색) 복원. 지난 진화의 외형은 남아 있지 않아(런 로그 진화 기록에 외형이 없었다) 복원 못 하면 formDex(속성)만 남고 모델은 미발견. 종족 분기 없음 — 종족 설정 tierLooks 만 본다 */
export function migrateLookDex(save: SaveData): void {
  const dex = Array.isArray(save.lookDex) ? save.lookDex.filter((x): x is string => typeof x === 'string') : [];
  save.lookDex = dex;
  const formDex = Array.isArray(save.formDex) ? save.formDex : [];
  for (const fac of FACTIONS) {
    for (const tier of Object.keys(fac.tierLooks ?? {}).map(Number)) {
      for (const cell of lookCells(fac, tier)) if (cell.fixed && formDex.includes(cell.key)) {
        const k = lookDexKey(cell.model, cell.key);
        if (!dex.includes(k)) dex.push(k);
      }
    }
  }
  forEachTrack(save, (t) => {
    if (!isRec(t) || !isRec(t.evolution) || typeof t.evolution.formId !== 'string') return;
    const form = tryGetForm(t.evolution.formId);
    const fac = FACTIONS.find((f) => f.id === t.factionId);
    if (!form || !fac) return;
    const look = typeof t.evolution.look === 'string' ? t.evolution.look : null;
    const cell = lookCellOfSkin(fac, form.tier, look);
    if (cell && cell.forms.some((f) => f.id === form.id) && lookSkinOf(lookUnitTable(fac, form.tier)!, cell.model, form) === look) recordLookDex(save, fac, form, look);
  });
}

/** 형식 86 → 87 시험용 변환: 세이브 안의 모든 능력치 칸에서 숫자 spd → aspd, 능력치 7칸 꼴(hp·atk 숫자)이면 빠진 bspd = 0 */
function renameSpeedStat(node: unknown, depth = 0): void {
  if (depth > 40 || node === null || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const x of node) renameSpeedStat(x, depth + 1);
    return;
  }
  const o = node as Record<string, unknown>;
  if (typeof o.spd === 'number' && o.aspd === undefined) {
    o.aspd = o.spd;
    delete o.spd;
  }
  if (typeof o.hp === 'number' && typeof o.atk === 'number' && typeof o.aspd === 'number' && o.bspd === undefined) o.bspd = 0;
  for (const v of Object.values(o)) renameSpeedStat(v, depth + 1);
}

/** 형식 82 → 83 (C.435, GDD 12-4 v6.037): 초월자 트랙마다 전투 기반을 만든다. 합체 순간 두 캐릭터 빌드가 저장돼 있지 않으므로 (마스터 추천안)
 *  '초월자' = 지금 빌드(C.429 합친 빌드), 키웠던 캐릭터 기반 = 지금 빌드 복사 + 진화체는 슬롯 합체 기록의 그 캐릭터 진화체(있고 아는 것이면, 없으면 지금 진화체).
 *  키웠던 종족 = 합체 기록 → 런 로그 transcendence.from → 바탕 종족 순서로 찾는다. 처음 기반 = 초월자. 초월자 id 는 조합과 안 맞아도 그대로 */
export function migrateCombatBasis(save: SaveData): void {
  const fusions = Array.isArray(save.slotLog?.fusions) ? save.slotLog.fusions : [];
  forEachTrack(save, (t) => {
    if (!isRec(t) || !isRec(t.evolution) || typeof t.transcendentId !== 'string' || !t.transcendentId || !isRec(t.build)) return;
    const e = t.evolution;
    const merged: CombatBasisBuild = { factionId: t.factionId, formId: e.formId ?? null, formHistory: Array.isArray(e.formHistory) ? [...e.formHistory] : [], ...(e.ascended ? { ascended: true } : {}), build: cloneBuildOf(t.build), abilities: e.abilities ? cloneLoadout(e.abilities) : newAbilityLoadout() };
    const rec = fusions.find((f) => isRec(f) && f.transcendentId === t.transcendentId);
    const recChars = rec && Array.isArray(rec.characters) ? rec.characters.filter((c) => isRec(c) && typeof c.factionId === 'string') : [];
    const from = recChars.length > 0 ? recChars.map((c) => c.factionId) : Array.isArray(t.runLog?.transcendence?.from) ? t.runLog.transcendence.from : [t.factionId];
    const builds: Record<string, CombatBasisBuild> = { [TRANSCENDENT_BASIS]: merged };
    for (const fid of from) {
      if (typeof fid !== 'string' || fid in builds || !FACTIONS.some((f) => f.id === fid)) continue;
      const form = recChars.find((c) => c.factionId === fid)?.formId;
      const useForm = typeof form === 'string' && tryGetForm(form) ? form : null;
      builds[fid] = { ...cloneBasisBuild(merged), factionId: fid, ...(useForm ? { formId: useForm, formHistory: [useForm] } : {}) };
      if (useForm) delete builds[fid]!.ascended;
    }
    e.basis = { current: TRANSCENDENT_BASIS, builds };
  });
}

/** 형식 81 → 82 (C.429, GDD 12-4 v6.028): 모든 트랙 transcendentId = null(캐릭터), 이미 얻은 초월자마다 초월자 트랙을 만든다 (쉬는 트랙으로, 지금 트랙은 그대로).
 *  합체 순간 두 캐릭터 데이터가 없으므로 (마스터 추천안) 지금 캐릭터들로 합체와 같은 이어받기를 하고, 슬롯 합체 기록(slotLog.fusions)의 그때 캐릭터가 더 높은 단계였으면
 *  그 진화체·단계·노력치 합(능력치마다 고르게, 상한 안)·환생 수로 올린다. 런 로그 transcendence.migrated = true. 만들 수 없는 트랙(깨진 데이터)은 건너뛴다 */
export function migrateTranscendentTracks(save: SaveData, nowMs: number): void {
  if (!Array.isArray(save.otherTracks)) save.otherTracks = [];
  forEachTrack(save, (t) => { if (isRec(t)) (t as { transcendentId: string | null }).transcendentId = null; });
  const dex = Array.isArray(save.transcendentDex) ? save.transcendentDex : [];
  const fusions = Array.isArray(save.slotLog?.fusions) ? save.slotLog.fusions : [];
  for (const entry of dex) {
    const def = isRec(entry) && typeof entry.id === 'string' ? tryGetTranscendent(entry.id) : undefined;
    if (!def) continue;
    try {
      const chars = allTracks(save).filter((t) => isTrackShape(t) && t.transcendentId === null);
      const track = inheritTranscendentTrack(chars, def, entry.fusionIndex, nowMs, true);
      const rec = fusions.find((f) => isRec(f) && f.transcendentId === def.id);
      if (rec) raiseFromFusionRecord(track, rec);
      save.otherTracks.push({ ...track, parkedAt: nowMs });
    } catch {
      // 깨진 트랙 데이터 — 이 초월자 트랙은 만들지 않는다 (도감·보너스는 그대로)
    }
  }
}

/** 형식 82 변환 보조: 합체 기록의 그때 캐릭터가 지금 이어받은 것보다 높은 단계였으면 그 진화체·단계·노력치 합·환생 수로 올린다 */
function raiseFromFusionRecord(track: Omit<TrackData, 'parkedAt'>, rec: FusionRecord): void {
  const chars = Array.isArray(rec.characters) ? rec.characters.filter((c) => isRec(c)) : [];
  if (chars.length === 0) return;
  const best = chars.reduce((a, c) => ((c.tierIndex ?? 0) > (a.tierIndex ?? 0) ? c : a), chars[0]!);
  const e = track.evolution;
  if ((best.tierIndex ?? 0) > e.tierIndex && typeof best.formId === 'string' && tryGetForm(best.formId) && FACTIONS.some((f) => f.id === best.factionId)) {
    track.factionId = best.factionId;
    e.tierIndex = best.tierIndex;
    e.formId = best.formId;
    e.formHistory = [best.formId];
    delete e.look;
  }
  const cap = evCaps(capTierOf(e));
  const even = Math.floor(Math.min(cap.total, Math.max(0, ...chars.map((c) => c.evTotal ?? 0))) / STAT_IDS.length);
  for (const k of STAT_IDS) e.ev[k] = Math.max(e.ev[k], Math.min(cap.perStat, even));
  track.rebirth.count = Math.max(track.rebirth.count, ...chars.map((c) => c.rebirths ?? 0));
  if (isRec(track.rebirth) && !isRec((track.rebirth as unknown as Record<string, unknown>).evCapBonus)) track.rebirth.evCapBonus = legacyEvCapBonus(track.rebirth.count);
  e.evCapBonus = statSum(track.rebirth.evCapBonus);
  if (track.runLog.transcendence) Object.assign(track.runLog.transcendence, { baseFactionId: track.factionId, tierIndex: e.tierIndex, formId: e.formId, evTotal: evTotal(e.ev) });
}

/** 옛 안정 수치 필드를 버린다 (GDD 239장 4, 형식 72 · 불러올 때도 한 번 더) */
function stripStability(t: Record<string, unknown>): void {
  if (isRec(t.nest)) delete (t.nest as Record<string, unknown>).stability;
  const ex = t.activeExpedition;
  if (isRec(ex)) {
    delete (ex as Record<string, unknown>).stability;
    if (isRec((ex as Record<string, unknown>).exp)) delete ((ex as Record<string, unknown>).exp as Record<string, unknown>).stability;
  }
  const evos = isRec(t.runLog) && isRec((t.runLog as Record<string, unknown>).tiers) ? (((t.runLog as Record<string, unknown>).tiers as Record<string, unknown>).evolutions) : null;
  if (Array.isArray(evos)) for (const e of evos) if (isRec(e)) delete (e as Record<string, unknown>).stability;
}

/** 형식 67: 트랙 하나의 튜토리얼 노력치를 상한 밖 몫으로 (SAVE_MIGRATIONS[66]) */
export function migrateEvFree(t: Partial<Pick<SaveData, TrackKey>>): void {
  const log = t.runLog, e = t.evolution;
  if (!isRec(log) || !isRec(e) || !isRec(e.ev)) return;
  if (isRec(t.rebirth) && (t.rebirth.count ?? 0) > 0) return;
  const rewards = Array.isArray(log.tutorialRewards) ? log.tutorialRewards.filter((r) => isRec(r) && isRec(r.ev)) : [];
  const r = rewards[rewards.length - 1];
  if (!r) return;
  const free = zeroStats();
  for (const k of STAT_IDS) free[k] = typeof r.ev[k] === 'number' && Number.isFinite(r.ev[k]) ? Math.max(0, r.ev[k]!) : 0;
  const vitals = Array.isArray(log.vitals) ? log.vitals : [];
  for (const v of vitals) {
    if (!isRec(v) || v.kind !== 'revive' || !(v.at >= r.at)) continue;
    const loss = typeof v.evLoss === 'number' ? v.evLoss : 0;
    for (const k of STAT_IDS) free[k] = Math.floor(free[k] * (1 - loss));
  }
  const apply = (ev: EvolutionState): void => {
    const out = zeroStats();
    for (const k of STAT_IDS) out[k] = Math.max(0, Math.min(free[k], typeof ev.ev[k] === 'number' ? ev.ev[k] : 0));
    if (STAT_IDS.some((k) => out[k] > 0)) ev.evFree = out;
    else delete ev.evFree;
  };
  apply(e);
  const ax = (t.activeExpedition as { exp?: { evolution?: EvolutionState } } | null | undefined)?.exp;
  if (isRec(ax) && isRec(ax.evolution) && isRec(ax.evolution.ev)) apply(ax.evolution);
}

/** 형식 54 이상 세이브를 지금 형식까지 한 단계씩 올린다. 빠진 단계가 있으면 false (못 연다) */
function runSaveMigrations(save: SaveData): boolean {
  while (save.meta.format < SAVE_FORMAT_VERSION) {
    const step = SAVE_MIGRATIONS[save.meta.format];
    if (!step) return false;
    step(save);
    save.meta.format++;
  }
  return true;
}

/** 마지막 migrateSave 가 형식 문턱 뒤(변환 단계·값 검사)에서 null 을 돌려준 까닭 (saveRejectReason 이 읽는다, C.522 점검D TOP 7) */
let migrateRejectDetail: string | null = null;

/** 이전 형식 세이브를 현재 형식으로 올린다. 알 수 없는 데이터는 null */
export function migrateSave(raw: unknown, min: number = saveFormatGate.min): SaveData | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as { meta?: { format?: number }; factionId?: unknown; runLog?: RunLog };
  if (typeof r.factionId !== 'string' || !r.runLog || typeof r.meta?.format !== 'number') return null;
  const save = r as SaveData;
  if (save.meta.format > SAVE_FORMAT_VERSION) return null;
  // 형식 번호가 정수가 아니면(NaN 등) 어느 단계도 타지 않고 다음 저장 때 null 로 써져 세이브를 잃는다 → 읽지 않는다 (C.70)
  if (!Number.isInteger(save.meta.format) || save.meta.format < 1) return null;
  if (save.meta.format < min) return null; // 문턱보다 옛 세이브는 열지 않는다 (GDD 61장)
  repairRunLog(save.runLog);
  if (save.meta.format < 2) {
    // 형식 1 → 2: BattleRecord 에 enemyId, factionId, seed, riskGained, absorbGained, lossReason 추가
    save.runLog.battles = save.runLog.battles.map((b) => ({
      ...b,
      enemyId: b.enemyId ?? 'unknown',
      factionId: b.factionId ?? save.factionId,
      seed: b.seed ?? 0,
      riskGained: b.riskGained ?? 0,
      absorbGained: b.absorbGained ?? 0,
      lossReason: b.lossReason ?? null,
    }));
    save.meta.format = 2;
  }
  if (save.meta.format < 3) {
    // 형식 2 → 3: 둥지 상태·타일 보유 추가, RunRecord 에 endReason/seed/factionId 추가
    save.nest = newNest(Date.now());
    save.tiles = newTileStock();
    save.runLog.runs = (save.runLog.runs ?? []).map((r) => ({
      ...r,
      endReason: r.endReason ?? (r.outcome === 'returned' ? 'returned' : 'battle-lost'),
      seed: r.seed ?? 0,
      factionId: r.factionId ?? save.factionId,
    }));
    save.meta.format = 3;
  }
  if (save.meta.format < 4) {
    // 형식 3 → 4 (P3): 둥지에 리스크 게이지·안정 수치, 흡수 빌드 추가, AbsorbRecord·RunRecord 필드 추가
    save.nest = { ...save.nest, risk: save.nest.risk ?? 0 }; // 옛 안정 수치는 형식 72(C.391)에서 지운다
    save.build = save.build ?? newBuild();
    save.runLog.absorbs = (save.runLog.absorbs ?? []).map((a) => ({ ...a, traitId: a.traitId ?? null, lap: a.lap ?? 0 }));
    save.runLog.runs = save.runLog.runs.map((r) => ({
      ...r,
      gainedTraits: r.gainedTraits ?? [],
      lostTraits: r.lostTraits ?? [],
      riskPeak: r.riskPeak ?? 0,
      breakthrough: r.breakthrough ?? false,
    }));
    save.meta.format = 4;
  }
  if (save.meta.format < 5) {
    // 형식 4 → 5 (C.6 전투 v2): BattleRecord 에 전투 시간·블록 사용·체인3·막기·공허·필살·마무리 일격·흡수 조건 필드 추가.
    // 매치3 시절 기록은 그 값이 없으므로 0/빈 값으로 채운다 (기존 필드는 그대로)
    save.runLog.battles = save.runLog.battles.map((b) => ({
      ...b,
      matchesByRole: { ...emptyLegacyMatches(), ...(b.matchesByRole ?? {}) },
      durationSeconds: b.durationSeconds ?? 0,
      blocksByTrait: b.blocksByTrait ?? {},
      blocksByChain: b.blocksByChain ?? [0, 0, 0],
      chain3Count: b.chain3Count ?? 0,
      guardSuccesses: b.guardSuccesses ?? 0,
      voidUsed: b.voidUsed ?? 0,
      specialUsed: b.specialUsed ?? false,
      finisherKind: b.finisherKind ?? null,
      finisherTraitId: b.finisherTraitId ?? null,
      finisherLineageId: b.finisherLineageId ?? null,
      absorbable: b.absorbable ?? false,
    }));
    save.meta.format = 5;
  }
  if (save.meta.format < 6) {
    // 형식 5 → 6 (C.9 조합 진화): 진화 상태 추가(1단계), RunLog.tiers.evolutions 추가. (옛 계통 누적 옮기기는 형식 14 에서 버리므로 생략)
    save.evolution = newEvolution();
    save.runLog.tiers = { ...save.runLog.tiers, evolutions: save.runLog.tiers?.evolutions ?? [] };
    save.meta.format = 6;
  }
  if (save.meta.format < 7) {
    // 형식 6 → 7 (C.11 단계별 진화체 테이블): 현재 단계만 유지 (진화 경로는 형식 14 가 옛 진화체 id 를 읽어 새 트리로 만든다)
    save.evolution = save.evolution ?? newEvolution();
    save.formDex = [];
    save.meta.format = 7;
  }
  if (save.meta.format < 8) {
    // 형식 7 → 8 (C.14 칭호 도감): 해금 목록 추가. 지금까지의 런 로그로 충족된 칭호는 로드 때 평가되어 해금된다
    save.titles = [];
    save.meta.format = 8;
  }
  save.titles = save.titles ?? [];
  if (save.meta.format < 9) {
    // 형식 8 → 9 (C.13 원정 중간 저장): 원정 중 저장 영역 추가. 이전 세이브는 중간 저장이 없다
    save.activeExpedition = null;
    save.meta.format = 9;
  }
  if (save.meta.format < 10) {
    // 형식 9 → 10 (C.17 저장형 필살기): BattleRecord 에 저장 필살 사용 횟수·충전 낭비 추가 (옛 기록은 0)
    save.runLog.battles = save.runLog.battles.map((b) => ({ ...b, storedUsed: b.storedUsed ?? 0, storedWasted: b.storedWasted ?? 0 }));
    save.meta.format = 10;
  }
  if (save.meta.format < 11) {
    // 형식 10 → 11 (C.19 튜토리얼): 도움말 플래그 추가. 이전 세이브는 '이미 봄'으로 두지 않고 한 번 보여 준다
    save.help = newHelpState();
    save.meta.format = 11;
  }
  if (save.meta.format < 12) {
    // 형식 11 → 12 (C.34 체인 계열 개편): BattleRecord 에 계열별 체인·콤보 횟수 추가 (옛 기록은 빈 객체/0).
    // 장착 특성은 id 만 저장하고 계열은 데이터(특성 family)에서 읽으므로 빌드·슬롯은 그대로 열린다
    save.runLog.battles = save.runLog.battles.map((b) => ({ ...b, chainsByFamily: b.chainsByFamily ?? {}, combosTriggered: b.combosTriggered ?? 0, comboBlocksUsed: b.comboBlocksUsed ?? 0 }));
    save.meta.format = 12;
  }
  if (save.meta.format < 13) {
    // 형식 12 → 13 (C.46 이어하기): 마지막 화면 키 추가. 원정 중간 저장이 있으면 원정, 없으면 방
    save.lastScreen = save.activeExpedition != null ? 'expedition' : 'room';
    save.meta.format = 13;
  }
  if (save.meta.format < 14) {
    // 형식 13 → 14 (C.47 속성·능력치·진화 간략화, GDD 20장): 옛 특성 id → 속성 특성, 진화 경로 → 새 트리의 대응 형태(단계 유지), 계통 누적은 버림, 걸음 0부터.
    // 도감은 새 경로로 다시 채운다. 원정 중간 저장은 옛 전투·빌드 구조라 이어할 수 없어 비운다(빌드는 원정 출발 전 세이브 값이 남아 있다).
    // 런 로그 옛 기록은 그대로 두고 새 필드(흡수 속성·마무리 속성)는 null 로 채운다
    save.build = migrateBuild(save.build, save.build?.slots?.length ?? BALANCE.absorb.slotCount);
    save.evolution = migrateEvolution(save.evolution, save.build, save.factionId, save.runLog.runs?.length ?? 0);
    save.formDex = [...save.evolution.formHistory];
    save.activeExpedition = null;
    if (save.lastScreen === 'expedition') save.lastScreen = 'room';
    save.runLog.absorbs = (save.runLog.absorbs ?? []).map((a) => ({ ...a, element: a.element ?? null }));
    save.runLog.battles = save.runLog.battles.map((b) => ({ ...b, finisherElement: b.finisherElement ?? null }));
    save.meta.format = 14;
  }
  if (save.meta.format < 15) {
    // 형식 14 → 15 (C.49 등급전, GDD 21장·22-3): 등급전 상태(무번호에서 시작, 등급 이력 없음)·슬롯 공유 자원(영혼 결정 0부터)·등급전 기록 추가.
    // 지난 강적 처치로 영혼 결정을 소급하지 않는다(연습 전투 기록과 섞여 있어 원정 처치만 가려낼 수 없다)
    save.rank = newRankState();
    save.shared = newSharedState();
    save.runLog.rankBattles = [];
    save.meta.format = 15;
  }
  if (save.meta.format < 16) {
    // 형식 15 → 16 (C.52, GDD 23장): 먹이 개수제(시작 지급량 간식 5·보통 3으로 채움)·거래 재화(지금 골드) 0·튜토리얼 보상 기록(빈 기록 —
    // 이미 이룬 목표는 처음 저장할 때 claimTutorialGoals 가 한꺼번에 지급한다)
    save.shared = { ...newSharedState(), soulCrystals: save.shared?.soulCrystals ?? 0 };
    save.meta.format = 16;
  }
  if (save.meta.format < 17) {
    // 형식 16 → 17 (C.53, GDD 24장·25-1): 꾸밈 재화 영옥 0·마지막 접속 시각(옛 둥지 방치 시각으로, 미래 값이면 지금)·도감 보상 기록(빈 기록 — 이미 닿은 이정표는 처음 저장 때
    // claimDexRewards 가 한꺼번에 지급)·원정 기록의 사냥터(옛 기록은 기본 사냥터)
    const t = save.nest?.lastTickMs;
    save.lastSeenAt = typeof t === 'number' && Number.isFinite(t) && t >= 0 ? Math.min(t, Date.now()) : Date.now();
    save.shared = { ...(save.shared ?? newSharedState()), jade: 0, dexRewards: [] };
    save.runLog.runs = (save.runLog.runs ?? []).map((r) => ({ ...r, groundId: r.groundId ?? DEFAULT_GROUND_ID }));
    save.meta.format = 17;
  }
  if (save.meta.format < 18) {
    // 형식 17 → 18 (C.54, GDD 22-5): 해방 수련 상태(수련치 0·수련권 0·미완료), 수련 기록(빈 목록), 전투 기록의 해방 사용(옛 기록은 안 씀)
    save.training = newTrainingState();
    save.runLog.trainings = [];
    save.runLog.battles = save.runLog.battles.map((b) => ({ ...b, liberationUsed: b.liberationUsed ?? false, liberationAt: b.liberationAt ?? null }));
    save.meta.format = 18;
  }
  if (save.meta.format < 19) {
    // 형식 18 → 19 (C.55, GDD 26-5): 입고 있는 스킨 (옛 세이브는 진화체 그림 그대로)
    save.skin = null;
    save.meta.format = 19;
  }
  if (save.meta.format < 20) {
    // 형식 19 → 20 (C.56, GDD 22-7): 환생 상태(0회·계승 없음)·환생 기록(빈 목록). 진화 상태의 계승 노력치는 없음(0)
    save.rebirth = newRebirthState();
    save.runLog.rebirths = [];
    save.meta.format = 20;
  }
  if (save.meta.format < 21) {
    // 형식 20 → 21 (C.57, GDD 25-5 타일 변수): 원정 기록에 발동한 시너지·바퀴 변이·이벤트 선택·드래프트·골드(옛 기록은 빈 목록·0).
    // 상위 타일은 보유 수량(tiles.collection)에 id 로 들어가므로 따로 옮길 것이 없다. 원정 중간 저장은 형식 5 가 아니면 이어하지 않는다(readActiveExpedition)
    save.runLog.runs = (save.runLog.runs ?? []).map((r) => ({ ...r, synergies: r.synergies ?? [], mutations: r.mutations ?? [], events: r.events ?? [], drafts: r.drafts ?? [], gold: r.gold ?? 0 }));
    save.meta.format = 21;
  }
  if (save.meta.format < 22) {
    // 형식 21 → 22 (C.58, GDD 25-3·25-4): 보스 도감(빈 도감)·보스전·스토리 화 기록(빈 목록). 원정 중간 저장은 형식 6 이 아니면 이어하지 않는다 (옛 스토리 진행 칸은 C.734 에 삭제)
    save.bossDex = {};
    save.runLog.bossBattles = [];
    save.runLog.storyRuns = [];
    save.meta.format = 22;
  }
  if (save.meta.format < 23) {
    // 형식 22 → 23 (C.59, GDD 22-3 투트랙·붕옥): 지금 세이브 = 트랙 1개(위 평평한 필드 그대로 — 데이터 손실 없음), 쉬는 트랙 없음, 붕옥 처음 상태,
    // 초월자 도감·합체 기록 빈 값. 이미 5단계에 닿은 세이브는 로드 때 checkTrackOpen 이 다른 종족 트랙을 연다
    save.otherTracks = [];
    save.trackNotice = null;
    save.hogyoku = newHogyokuState();
    save.transcendentDex = [];
    save.slotLog = emptySlotLog();
    save.meta.format = 23;
  }
  if (save.meta.format < 24) {
    // 형식 23 → 24 (C.60, GDD 25-9 상점): 꾸밈 착용 없음·상점 구매 기록 빈 목록(트랙마다), 다시 뽑기권 0·덱 칸 +0·보유 꾸밈 —
    // 지금 스킨을 입고 있는 트랙이 있으면 그 스킨을 보유로 넣는다(입은 옷을 벗기지 않는다). 튜토리얼 목표 영옥 +1 은 이미 받은 목표만큼 소급
    const owned: string[] = [];
    let claimed = 0;
    forEachTrack(save, (t) => {
      t.wear = {};
      if (isRec(t.runLog)) t.runLog.shopPurchases = [];
      if (typeof t.skin === 'string' && canWear(t.factionId, t.skin) && !owned.includes(skinItemId(t.skin))) owned.push(skinItemId(t.skin));
    });
    const tut = save.shared?.tutorials;
    if (tut && typeof tut === 'object') for (const list of Object.values(tut)) if (Array.isArray(list)) claimed += list.length;
    save.shared = { ...(save.shared ?? newSharedState()), deckSlots: 0, cosmetics: owned };
    save.shared.jade = (typeof save.shared.jade === 'number' ? save.shared.jade : 0) + claimed * BALANCE.shop.tutorialJade;
    save.meta.format = 24;
  }
  if (save.meta.format < 25) {
    // 형식 24 → 25 (C.62, GDD 27장 다마고치 모드 뒷면): 기기 기록 — 처음 시작한 날은 기록에 남은 가장 이른 시각(없으면 지금), 논 시간은 0부터
    if (!isRec(save.machine)) save.machine = { createdAt: earliestStamp(save) ?? Date.now(), playMs: 0 };
    save.meta.format = 25;
  }
  if (save.meta.format < 26) {
    // 형식 25 → 26 (C.64, GDD 29장 기본 키링): 기본 꾸밈(영옥 구슬)을 보유로 주고, 같은 분류를 입은 것이 없는 트랙은 한 번 입힌다(그 뒤 해제는 그대로 둔다)
    save.shared = { ...(save.shared ?? newSharedState()), cosmetics: [...new Set([...freeCosmeticIds(), ...(Array.isArray(save.shared?.cosmetics) ? save.shared.cosmetics : [])])] };
    forEachTrack(save, (t) => {
      const w: WearState = isRec(t.wear) ? t.wear : {};
      for (const c of FREE_COSMETICS) if (w[c.category as WearCategory] === undefined) w[c.category as WearCategory] = c.id;
      t.wear = w;
    });
    save.meta.format = 26;
  }
  if (save.meta.format < 27) {
    // 형식 26 → 27 (C.65, GDD 30장 기본 기기 디자인 사신대행증): 기본 제공 기기 디자인을 보유로 주고, 기기 디자인을 입은 것이 없는 트랙(쉬는 트랙 포함)은 한 번 입힌다.
    // 키링은 형식 26 에서 이미 한 번 입혔으므로 건드리지 않는다(해제한 것을 다시 입히지 않음). 이 뒤 [기본형]으로 바꾸면 그대로 둔다
    const defaults = FREE_COSMETICS.filter((c) => c.category === 'device');
    save.shared = { ...(save.shared ?? newSharedState()), cosmetics: [...new Set([...freeCosmeticIds(), ...(Array.isArray(save.shared?.cosmetics) ? save.shared.cosmetics : [])])] };
    forEachTrack(save, (t) => {
      const w: WearState = isRec(t.wear) ? t.wear : {};
      for (const c of defaults) if (w[c.category as WearCategory] === undefined) w[c.category as WearCategory] = c.id;
      t.wear = w;
    });
    save.meta.format = 27;
  }
  if (save.meta.format < 28) {
    // 형식 27 → 28 (C.72, GDD 24-5 저장 압축): 세이브 구조는 그대로. 저장할 때 긴 런 로그 목록을 덩어리로 압축하고(saveCodec), 읽을 때 풀어서 여기로 온다.
    // 옛 비압축 세이브는 그대로 열리고 다음 저장부터 압축된다
    save.meta.format = 28;
  }
  if (save.meta.format < 29) {
    // 형식 28 → 29 (C.75, GDD 32-1 8번 원정 난이도): 트랙마다 difficulty — 연 ★ = 최고 도달 단계(지금 단계·진화 기록·환생), 마지막 선택 = 권장 ★.
    // 옛 원정 기록의 difficulty 는 채우지 않는다(그때는 적이 내 단계 기준이었다). 원정 중간 저장은 형식 7 이 아니면 이어하지 않는다
    forEachTrack(save, (t) => { t.difficulty = sanitizeDifficulty({ ...t, difficulty: undefined }); });
    save.meta.format = 29;
  }
  if (save.meta.format < 30) {
    // 형식 29 → 30 (C.85, GDD 36장 9번 도전의 탑): 트랙마다 tower { best: 0 }, 런 로그 towerBattles 빈 목록(repairRunLog 가 채운다)
    forEachTrack(save, (t) => { t.tower = { best: 0, tickets: newTickets() }; });
    save.meta.format = 30;
  }
  if (save.meta.format < 31) {
    // 형식 30 → 31 (UI담당자A, 기본 제공 기기 디자인 11번대 추가): 새 기본 제공 꾸밈을 보유로 더한다. 착용은 건드리지 않는다(입던 기기 그대로)
    save.shared = { ...(save.shared ?? newSharedState()), cosmetics: [...new Set([...freeCosmeticIds(), ...(Array.isArray(save.shared?.cosmetics) ? save.shared.cosmetics : [])])] };
    save.meta.format = 31;
  }
  if (save.meta.format < 32) {
    // 형식 31 → 32 (C.106, GDD 49-7 ②·49-8): 4단계 일반 특수 속성 진화체(t4:blood·poison·kyo)가 없어져 같은 속성 히든 특수형(h4:special:*)으로 옮긴다.
    // 진화 상태·진화 기록·환생/등급전/탑 기록·진화체 도감. 특별 태그 tag-1 의 사신 몫(은밀기동대장)은 사신 전용 태그 tag-1-shinigami 로
    migrateSpecialVasto(save);
    save.meta.format = 32;
  }
  if (save.meta.format < 33) {
    // 형식 32 → 33 (C.109, GDD 53): 진화 상태에 단계 외형 `look` 이 생겼다. 지금 그 단계에 있는 트랙(아쥬커스)은 지금 노력치 순위로 정해 준다(진화 순간 값은 남아 있지 않다)
    migrateTierLooks(save);
    save.meta.format = 33;
  }
  if (save.meta.format < 34) {
    // 형식 33 → 34 (C.108, GDD 52): 진화 상태 `bias`(시작 외형 스탯 편향, 새 세이브만)·흡수 기록 `mode`(흡수 갈래)가 생겼다. 옛 세이브는 편향 없음·옛 흡수 기록은 둘 다 흡수로 본다 — 값을 채우지 않는다
    save.meta.format = 34;
  }
  if (save.meta.format < 35) {
    // 형식 34 → 35 (C.110, GDD 54): 진화체 외형 표(formLooks)가 생겼다. 이미 아란칼(5단계)인 트랙은 지금 진화체로 외형을 채운다(같은 분류에 칸이 둘이면 그 단계 시드로 하나 고정)
    migrateFormLooks(save);
    save.meta.format = 35;
  }
  if (save.meta.format < 36) {
    // 형식 35 → 36 (C.112, GDD 56 4번): 기본 기기는 [기본형]이다. 옛 기본값(사신대행증)이 자꾸 입혀져 있던 트랙은 벗긴다(다른 디자인을 고른 것은 그대로)
    forEachTrack(save, (t) => {
      if (isRec(t.wear) && t.wear.device === 'device-badge') delete t.wear.device;
    });
    save.meta.format = 36;
  }
  // 형식 37~54 (C.120~C.195) 는 마이그레이션을 만들지 않았다 (GDD 61장): 게임은 54 미만을 위 문턱에서 이미 거절한다.
  // 테스트가 옛 마이그레이션 코드를 시험하려고 문턱을 내렸을 때만 끝까지 올라간 옛 세이브를 54 로 찍는다(그사이 새 필드는 아래 보정의 기본값)
  if (min < LEGACY_MIGRATION_FLOOR && save.meta.format < LEGACY_MIGRATION_FLOOR) save.meta.format = LEGACY_MIGRATION_FLOOR;
  // 형식 54 부터는 한 단계씩 (GDD 123장 6, C.198)
  if (!runSaveMigrations(save)) {
    migrateRejectDetail = `형식 ${save.meta.format} → ${save.meta.format + 1} 변환 단계가 없습니다`;
    return null;
  }
  if (!repairCore(save)) {
    migrateRejectDetail = `값 검사 실패: ${trackShapeProblem(save) ?? '트랙 구조'}`;
    return null;
  }
  syncTrackFormMain(save); // 1번 칸 메인 블록 (C.798) — 깨진 값·테스트 편집도 여기서 맞춘다
  // 트랙 = 캐릭터 최대 twoTrack.maxTracks + 초월자 최대 초월자 종 수 (GDD 12-4 v6.028). 모르는 초월자 id 는 캐릭터 트랙으로 읽힌다(겹치면 버림)
  save.transcendentId = sanitizeTranscendentId(save.transcendentId);
  const activeId = trackIdOf(save);
  const tracksIn = (Array.isArray(save.otherTracks) ? save.otherTracks : []).filter((t): t is TrackData => isTrackShape(t));
  for (const t of tracksIn) t.transcendentId = sanitizeTranscendentId(t.transcendentId);
  const uniq = tracksIn.filter((t, i, a) => trackIdOf(t) !== activeId && a.findIndex((x) => trackIdOf(x) === trackIdOf(t)) === i);
  const charRoom = BALANCE.provisional.twoTrack.maxTracks - (trackRulesOf(save).fusion ? 1 : 0);
  const trRoom = TRANSCENDENTS.length - (trackRulesOf(save).fusion ? 0 : 1);
  save.otherTracks = [...uniq.filter((t) => trackRulesOf(t).fusion).slice(0, charRoom), ...uniq.filter((t) => !trackRulesOf(t).fusion).slice(0, trRoom)];
  for (const t of save.otherTracks) if (typeof t.parkedAt !== 'number' || !Number.isFinite(t.parkedAt)) t.parkedAt = Date.now();
  save.trackNotice = typeof save.trackNotice === 'string' && allTracks(save).some((t) => trackIdOf(t) === save.trackNotice) ? save.trackNotice : null;
  save.hogyoku = sanitizeHogyoku(save.hogyoku);
  save.transcendentDex = sanitizeTranscendentDex(save.transcendentDex);
  save.slotLog = {
    fusions: Array.isArray(save.slotLog?.fusions) ? save.slotLog.fusions : [], trackOpens: Array.isArray(save.slotLog?.trackOpens) ? save.slotLog.trackOpens : [], identities: sanitizeIdentities(save.slotLog?.identities),
    hogyokuDev: Array.isArray(save.slotLog?.hogyokuDev) ? save.slotLog.hogyokuDev : [], hogyokuMaterials: Array.isArray(save.slotLog?.hogyokuMaterials) ? save.slotLog.hogyokuMaterials : [],
  };
  save.shared = sanitizeShared(save.shared);
  // 처음 시작한 날이 멀쩡하면 런 로그 전체를 훑는 earliestStamp 를 건너뛴다 (C.72: 1000판 세이브 로드가 CPU 4배 감속에서 수백 ms 걸렸다)
  const mc = (isRec(save.machine) ? save.machine.createdAt : undefined) as unknown;
  save.machine = sanitizeMachine(save.machine, typeof mc === 'number' && Number.isFinite(mc) && mc >= 0 ? mc : earliestStamp(save) ?? Date.now());
  // 없앤 외형(종족 설정 skinColors.replaces, C.884)을 입고 있었으면 그 색 카드의 첫 색(보라)으로 — 환급 없음, 형식 변화 없음
  forEachTrack(save, (t) => {
    const to = typeof t.skin === 'string' ? getSkin(t.skin)?.replacedBy : undefined;
    if (!to) return;
    t.skin = to;
    if (!save.shared.cosmetics.includes(skinItemId(to))) save.shared.cosmetics.push(skinItemId(to));
  });
  forEachTrack(save, (t) => sanitizeTrackFields(t, save.shared.cosmetics));
  // 시작 외형 스탯 편향 삭제 (GDD 78, C.132): C.108~C.131 세이브의 진화 상태 bias 는 형식 그대로 두고 불러올 때 버린다
  forEachTrack(save, (t) => { delete (t.evolution as { bias?: unknown }).bias; });
  // 끼운 탈착 특성은 보유한 것만 (GDD 150장 3)
  forEachTrack(save, (t) => {
    const ab = t.evolution.abilities;
    if (!ab?.detached) return;
    ab.detached = ab.detached.filter((id) => save.shared.traits.includes(id));
    if (ab.detached.length === 0) delete ab.detached;
  });
  delete (save as unknown as Record<string, unknown>).story; // 옛 스토리 진행 (C.734 삭제 — 형식 125 변환이 지운다, 혹시 남았으면)
  save.bossDex = sanitizeBossDex(save.bossDex);
  save.enemyDex = sanitizeEnemyDex(save.enemyDex);
  save.dexSort = sanitizeDexSort(save.dexSort);
  if (typeof save.lastSeenAt !== 'number' || !Number.isFinite(save.lastSeenAt)) save.lastSeenAt = Date.now();
  save.idlePending = sanitizeIdlePending(save.idlePending);
  save.idleGearHeld = typeof save.idleGearHeld === 'number' && Number.isFinite(save.idleGearHeld) && save.idleGearHeld > 0 ? Math.floor(save.idleGearHeld) : 0;
  save.formDex = (save.formDex ?? []).filter((id) => tryGetForm(id) !== undefined);
  save.help = sanitizeHelpState(save.help);
  // 해금 (GDD 241-0): 타일을 이미 받은 슬롯은 타일이 열린 것, 그리고 조건을 이미 채운 기능은 여기서 연다(안내 카드 대기)
  if (save.tiles.unlocked && save.shared.unlocks.tiles === undefined) save.shared.unlocks.tiles = 0;
  checkUnlocks(save);
  save.settings = sanitizeSlotSettings(save.settings);
  save.gender = parseGender(save.gender);
  save.name = parseName(save.name);
  return save;
}

/** 이름·성별 기록 보정 (C.326): 모양이 맞는 것만 */
function sanitizeIdentities(raw: unknown): IdentityRecord[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((r): r is IdentityRecord => isRec(r) && typeof r.at === 'number' && typeof r.name === 'string' && typeof r.factionId === 'string'
    && (r.source === 'new' || r.source === 'old' || r.source === 'settings')).map((r) => ({ ...r, gender: parseGender(r.gender), tierIndex: Number.isInteger(r.tierIndex) ? r.tierIndex : 0 }));
}

/** 이름·성별을 정한다 (GDD 199장 6~8, C.326): 이름은 규칙(checkName)에 맞을 때만. 바뀌었으면 슬롯 기록에 남긴다. 받아들였으면 true */
export function setIdentity(save: SaveData, name: string, gender: Gender, source: IdentityRecord['source'], nowMs: number = Date.now()): boolean {
  const c = checkName(name);
  if (!c.ok) return false;
  const g = parseGender(gender);
  if (save.name === c.name && save.gender === g && source === 'settings') return true;
  save.name = c.name;
  save.gender = g;
  (save.slotLog.identities ??= []).push({ at: nowMs, name: c.name, gender: g, source, factionId: save.factionId, tierIndex: save.evolution.tierIndex });
  return true;
}

/** 이어할 때 이름·성별 창을 띄워야 하는가 (옛 세이브 — GDD 199장 8) */
export function needsIdentity(save: Pick<SaveData, 'name'>): boolean {
  return save.name === null;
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
function repairRunLog(log: RunLog): void {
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

/** 지금 트랙의 핵심 구조 보정 (C.70). 둥지·빌드·타일·도감 같은 빠진 영역은 처음 값으로 채우고, 진화 상태가 없으면 고칠 수 없으므로 false(→ 백업 복구).
 *  예전에는 빠진 영역을 그대로 열어 방·원정 화면이 그리다 멈췄다 */
function repairCore(save: SaveData): boolean {
  const now = Date.now();
  const nestDef = newNest(now) as unknown as Record<string, unknown>;
  const nest: Record<string, unknown> = isRec(save.nest) ? save.nest as unknown as Record<string, unknown> : {};
  for (const [k, v] of Object.entries(nestDef)) if (typeof nest[k] !== typeof v || (typeof v === 'number' && !Number.isFinite(nest[k] as number))) nest[k] = v;
  save.nest = nest as unknown as NestState;
  const b = save.build as Partial<BuildState> | undefined;
  if (!isRec(b) || !Array.isArray(b.owned) || !Array.isArray(b.slots)) save.build = newBuild();
  else {
    if (!Array.isArray(b.equipOrder)) b.equipOrder = [];
    if (typeof b.main !== 'string' || b.slots[0] !== b.main) delete b.main; // 1번 칸 메인 블록 (C.798) — 아래 syncTrackFormMain 이 다시 맞춘다
    // 속성 강화 횟수 (C.136, GDD 84장 8번): 0 이상 정수만 남긴다
    const en = isRec(b.enhance) ? b.enhance as Record<string, unknown> : {};
    b.enhance = Object.fromEntries(Object.entries(en).filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0).map(([k, v]) => [k, Math.floor(v as number)]));
    // 해방 블록 슬롯은 C.167(GDD 98장 B)에 폐지 — 남아 있으면 지운다
    delete (b as Record<string, unknown>).liberation;
    // 노멀 skill 특성은 기본 블록이 그 역할 (C.184, GDD 111장 2) — 보유·슬롯에 남아 있으면 지운다
    dropBasicBlockTraits(b as BuildState);
  }
  const t = save.tiles as Partial<TileStock> | undefined;
  save.tiles = isRec(t)
    ? { collection: isRec(t.collection) ? t.collection as Record<string, number> : newTileStock().collection, presets: sanitizeTilePresets(t.presets, FACTIONS.map((f) => f.id)), unlocked: t.unlocked === true, draws: nonNegInt(t.draws) }
    : newTileStock();
  save.titles = Array.isArray(save.titles) ? save.titles : [];
  if (save.titleWorn !== undefined) sanitizeWornTitle(save);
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

/** 리스크 최솟값 보정 (GDD 12-4 v6.054 — 아이젠 붕옥 감응도 20, 데이터 kit.riskFloor): 둥지 리스크가 그 트랙의 최솟값 밑이면 최솟값으로.
 *  불러올 때(옛 세이브 포함 — 형식 그대로, 읽을 때 보정)·저장할 때·정화제 뒤에 부른다. 원정 안은 changeRisk 가 막는다 */
export function applyTrackRiskFloor(t: Pick<SaveData, 'nest' | 'transcendentId'>): void {
  const floor = kitRiskFloorOf(t.transcendentId);
  if (t.nest && t.nest.risk < floor) t.nest.risk = floor;
}

/** 트랙 필드 보정 (깨진 값·없는 기록). 지금 트랙과 쉬는 트랙에 똑같이 */
function sanitizeTrackFields(t: Pick<SaveData, TrackKey>, owned: readonly string[]): void {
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

/** 전투 모드 고르기 (GDD 12-4 이치고 기본/천년혈전, C.460 — 상태 화면 '전투 모드'): 모드 체인지 초월자 트랙만, 모험 중엔 잠김(force = 테스트 모드) */
export function kitModeChoices(save: SaveData): { id: string; name: string; current: boolean }[] {
  const k = save.evolution.kit;
  if (!save.transcendentId || !k) return [];
  const cur = kitModeDefOf(k)?.id;
  return kitModesOf(save.transcendentId).map((m) => ({ ...m, current: m.id === cur }));
}

export function switchKitMode(save: SaveData, modeId: string, force = false): { ok: true; changed: boolean } | { ok: false; reason: 'not-mode' | 'unknown' | 'expedition' } {
  const k = save.evolution.kit;
  const choices = kitModeChoices(save);
  if (!k || choices.length === 0) return { ok: false, reason: 'not-mode' };
  if (!choices.some((c) => c.id === modeId)) return { ok: false, reason: 'unknown' };
  if (save.activeExpedition != null && !force) return { ok: false, reason: 'expedition' };
  if (choices.find((c) => c.current)?.id === modeId) return { ok: true, changed: false };
  k.mode = modeId;
  fitSkinToLock(save, true); // 전투 모드를 바꾸면 그 모드의 첫 모델로 (GDD 12-4 v6.093 추천안, C.465) — 전투 기반이 초월자일 때만
  return { ok: true, changed: true };
}

/** 초월자 전용 블록 1강 올리기 (GDD 12-4 v6.048, C.441): 지금 트랙이 초월자이고 그 초월자에 전용 블록이 있어야. 초월 조각(슬롯 공유)을 쓰고 런 로그 kitShards 'upgrade' */
export function upgradeTranscendentBlock(save: SaveData, blockId: string, nowMs: number = Date.now()): KitUpgradeResult {
  const k = save.evolution.kit;
  if (!save.transcendentId || !k) return { ok: false, reason: '초월자만 강화할 수 있습니다' };
  if (save.activeExpedition) return { ok: false, reason: '모험 중에는 강화할 수 없습니다' };
  const r = upgradeKitBlock(k, blockId, save.shared.transcendShards);
  if (!r.ok) return r;
  save.shared.transcendShards -= r.cost;
  (save.runLog.kitShards ??= []).push({ at: nowMs, kind: 'upgrade', blockId, level: r.level, cost: r.cost });
  return r;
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

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 초월자 트랙 id 보정: 아는 초월자 id 만, 아니면 null(캐릭터 트랙) */
function sanitizeTranscendentId(v: unknown): string | null {
  return typeof v === 'string' && tryGetTranscendent(v) ? v : null;
}

/** 쉬는 트랙의 뼈대 검사: 화면·엔진이 바로 읽는 구조가 있어야 쓴다 (없으면 그 트랙은 버린다) */
function isTrackShape(t: unknown): boolean {
  return trackShapeProblem(t) === null;
}

/** 트랙 뼈대·값 검사에서 처음 걸린 까닭 (한 줄, 문제없으면 null) — isTrackShape 와 같은 순서 (C.522 점검D TOP 7: 거절 이유를 구체적으로) */
function trackShapeProblem(t: unknown): string | null {
  if (!isRec(t)) return '트랙 내용이 객체가 아닙니다';
  if (typeof t.factionId !== 'string' || !FACTIONS.some((f) => f.id === t.factionId)) return `모르는 종족 id(${String(t.factionId)})`;
  const evo = t.evolution, b = t.build, log = t.runLog;
  if (!isRec(t.nest)) return '둥지(nest) 값이 없습니다';
  if (!isRec(b) || !Array.isArray(b.owned) || !Array.isArray(b.slots)) return '블록 보유·슬롯 목록이 없습니다';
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
  // 슬롯은 최소 slotCount 칸(옛 형식의 남는 칸은 허용 — 옛 세이브 마이그레이션 테스트가 4칸)
  if (slots.length < BALANCE.absorb.slotCount) return `블록 슬롯 칸 수가 모자랍니다(${slots.length}/${BALANCE.absorb.slotCount})`;
  const main = typeof b.main === 'string' && slots[0] === b.main && TRAITS.some((x) => x.id === b.main) ? b.main : null; // 노멀 메인 블록(1번 칸 잠금, C.798)은 보유 목록에 없다
  const badSlot = slots.find((id, i) => !(id === null || (typeof id === 'string' && (owned.includes(id) || (i === 0 && id === main)))));
  if (badSlot !== undefined) return `슬롯에 보유하지 않은(모르는) 블록 id(${String(badSlot)})`;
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

/** 스킨 입기/벗기 (GDD 26-5·25-9). 이 종족이 입을 수 없거나 보유(상점에서 산 것)하지 않은 스킨이면 false(바뀌지 않는다). null = 기본(진화체)으로 되돌리기 */
/** 그림에 쓰는 스킨 id: 입은 스킨이 먼저, 없으면 진화 때 정해진 단계 외형 (GDD 53) */
export function artSkinOf(s: Pick<SaveData, 'skin' | 'evolution'> & Partial<Pick<SaveData, 'transcendentId'>>): string | null {
  // 초월자 트랙 (GDD 12-4, C.430·C.505): 진화체 그림을 빌리지 않는다 — 지금 입은 초월자 외형·인간형 스킨(v6.052 현현·디버깅, C.443)이 실제 그림으로 풀리면 그것,
  // 아니면 초월자 데이터 그림 키(art)·조각 모델(C.431), 그것도 그림이 없으면 빈 자리(EMPTY_LOOK = 카드 창과 같은 자리 표시)
  const def = s.transcendentId ? tryGetTranscendent(s.transcendentId) : undefined;
  if (def) {
    const own = [transcendentOfAnyLook(s.skin) ? s.skin! : null, def.art ?? null, def.model ? `${MOSAIC_LOOK_PREFIX}${def.id}` : null];
    return own.find((k): k is string => !!k && lookHasOwnArt(k)) ?? EMPTY_LOOK;
  }
  return s.skin ?? s.evolution.look ?? null;
}

/** 지금 트랙의 방 키 (GDD 12-4 v6.032, C.432): 초월자 데이터 room — 없으면 null(종족 방) */
export function roomKeyOf(s: Partial<Pick<SaveData, 'transcendentId'>>): string | null {
  return (s.transcendentId ? tryGetTranscendent(s.transcendentId)?.room : undefined) ?? null;
}

/** 스킨 입기. 모델 고르기 전용 외형 (C.434, GDD 17절 v6.036): 단계 모델(tier:)은 테스트 모드에서만, 초월자 외형(transcendent:)은 이 슬롯이 그 초월자를 얻었거나 테스트 모드 */
export function equipSkin(save: SaveData, skinId: string | null, opts: { test?: boolean } = {}): boolean {
  // 초월자 전투 방식 = 스킨 잠금 (GDD 12-4 v6.093, C.465): 전투 기반이 초월자면 그 초월자·그 전투 모드 모델끼리만 (테스트 모드 가방도 같음 — 테스트 패널은 따로 자유)
  if (!skinAllowedNow(save, skinId)) return false;
  const tr = transcendentOfAnyLook(skinId); // 초월자 외형·인간형 스킨 (GDD 12-4 v6.052) — 그 초월자를 얻었거나 테스트 모드
  if (skinId !== null && validTierLook(save.factionId, skinId)) {
    if (!opts.test) return false;
  } else if (skinId !== null && tr) {
    if (!opts.test && !save.transcendentDex.some((x) => x.id === tr.id)) return false;
  } else if (skinId !== null && (!canWear(save.factionId, skinId) || !save.shared.cosmetics.includes(skinItemId(skinId)))) return false;
  save.skin = skinId;
  return true;
}

/** 새 세이브 시작 외형 추첨 (GDD 51): 기본(null) + 종족 설정 startLooks 중 입을 수 있는 스킨을 균등하게 하나. rnd = 0 이상 1 미만 난수 */
export function pickStartLook(faction: Pick<FactionConfig, 'id' | 'startLooks'>, rnd: number): string | null {
  const looks = (faction.startLooks ?? []).filter((id) => canWear(faction.id, id));
  const i = Math.min(looks.length, Math.max(0, Math.floor(rnd * (looks.length + 1))));
  return i === 0 ? null : looks[i - 1]!;
}

/** 뽑은 외형을 새 세이브에 입힌다: 스킨을 보유 목록에 넣고 장착(기본 외형 null 이면 스킨은 그대로). 외형은 그림만 — 능력치 편향 없음 (GDD 78, C.132).
 *  환생·트랙 만들기는 부르지 않는다(외형 유지). 돌려주는 값 = 뽑힌 스킨 id(기본이면 null) */
export function applyStartLook(save: SaveData, faction: Pick<FactionConfig, 'id' | 'startLooks' | 'startSkin'>, rnd: number): string | null {
  // 시작 스킨 (GDD 15절 '시작 모습', C.850): 종족 설정 startSkin 이 있으면 추첨 없이 그 스킨
  const look = faction.startSkin && canWear(faction.id, faction.startSkin) ? faction.startSkin : pickStartLook(faction, rnd);
  if (look === null) return null;
  if (!save.shared.cosmetics.includes(skinItemId(look))) save.shared.cosmetics.push(skinItemId(look));
  return equipSkin(save, look) ? look : null;
}

/** 마지막 loadSave 가 세이브를 못 연 이유 (한 줄, 열었거나 비어 있으면 null) — 시작 화면 안내에 붙인다 (C.509, 점검B 9) */
let lastLoadError: string | null = null;
export function lastLoadSaveError(): string | null {
  return lastLoadError;
}

/** migrateSave 가 null 을 돌려준 까닭 (같은 순서로 본다) */
export function saveRejectReason(raw: unknown, min: number = saveFormatGate.min): string {
  if (typeof raw !== 'object' || raw === null) return '세이브 내용이 객체가 아닙니다';
  const r = raw as { meta?: { format?: unknown }; factionId?: unknown; runLog?: unknown };
  if (typeof r.factionId !== 'string' || !r.runLog || typeof r.meta?.format !== 'number') return '세이브에 종족·런 로그·형식 번호가 없습니다';
  const f = r.meta.format;
  if (f > SAVE_FORMAT_VERSION) return `더 새 버전의 세이브(형식 ${f})입니다`;
  if (!Number.isInteger(f) || f < 1) return `형식 번호가 이상합니다(${String(f)})`;
  if (f < min) return `옛 형식(${f})이라 이 버전에서 열지 않습니다(형식 ${min}부터)`;
  // 형식 문턱은 지났다 → 변환 단계·값 검사(모르는 블록 id 등)에서 걸린 것. 사본으로 한 번 더 돌려 처음 걸린 까닭을 읽는다 (C.522 점검D TOP 7)
  let copy: unknown;
  try {
    copy = JSON.parse(JSON.stringify(raw));
  } catch {
    return '알 수 없는 이유';
  }
  migrateRejectDetail = null;
  if (migrateSave(copy, min)) return '알 수 없는 이유';
  return migrateRejectDetail ?? '알 수 없는 이유';
}

export function loadSave(storage: StorageLike, key: string = SAVE_KEY): SaveData | null {
  lastLoadError = null;
  try {
    const text = storage.getItem(key);
    const parsed = text ? parseSaveText(text, false, storage) : null;
    const save = text ? migrateSave(parsed) : null;
    if (text && !save) {
      lastLoadError = saveRejectReason(parsed);
      console.warn(`[세이브] ${key} 를 열지 않았다: ${lastLoadError}`);
    }
    if (save) {
      checkTitles(save, 'load');
      checkTrackOpen(save); // 이미 스토리 모험 3챕터 보스를 잡은 세이브는 여기서 붕옥이 등장하고 두 번째 트랙이 열린다 (C.734)
      syncPetSlots(save);
    }
    return save;
  } catch (e) {
    // 깨진 JSON·마이그레이션 중 예외: 이유를 남기고 null (백업 복구·시작 화면 안내는 부른 쪽이 한다)
    const msg = e instanceof Error ? e.message : String(e);
    lastLoadError = `읽다가 오류: ${msg.split('\n')[0]!.slice(0, 80)}`;
    console.warn(`[세이브] ${key} 를 읽다가 오류`, e);
    return null;
  }
}

/** 저장. 긴 런 로그는 덩어리 키에 압축해 두고 본문엔 해시만 (C.72, saveCodec).
 *  쓰기가 막히면(시크릿 모드·저장 공간 가득) false — 공간 확보·알림은 슬롯 쪽(writeSlotSave)이 한다 */
export function writeSave(storage: StorageLike, save: SaveData, key: string = SAVE_KEY): boolean {
  try {
    storage.setItem(key, encodeSave(save, storage));
    return true;
  } catch {
    return false;
  }
}

/** 점검 도구·봇·시험이 쓰는 고정 '보상 타일 목록' (C.140 전 덱 규칙 그대로): 이 종족이 쓰는 타일만, 보유 수량 이내로, size 장. 고른 목록(deck)이 비면 보유량 순으로 채운다.
 *  게임은 덱이 없다(GDD 85장 11번) — 출발 때 가진 타일 전부(ownedTileList)를 손에 쥐고 놓은 타일이 보상 목록이 된다 */
export function sanitizeDeck(stock: Pick<TileStock, 'collection'> & { deck?: readonly string[] }, factionId: string, size: number = BALANCE.provisional.expedition.deckSize): string[] {
  const options = deckTilesFor(factionId).map((t) => t.id);
  const used: Record<string, number> = {};
  const deck: string[] = [];
  for (const id of stock.deck ?? []) {
    if (deck.length >= size || !options.includes(id)) continue;
    if ((used[id] ?? 0) >= (stock.collection[id] ?? 0)) continue;
    used[id] = (used[id] ?? 0) + 1;
    deck.push(id);
  }
  if (deck.length === 0) {
    for (let round = 0; deck.length < size; round++) {
      let added = false;
      for (const id of options) {
        if (deck.length < size && (stock.collection[id] ?? 0) > round) {
          deck.push(id);
          added = true;
        }
      }
      if (!added) break;
    }
  }
  return deck;
}
