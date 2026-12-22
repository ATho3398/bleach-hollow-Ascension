// 화면 흐름: 종족 선택 → 둥지 → 원정(12칸 길) → 전투 → 원정 결과 → 둥지. DOM/CSS 만 쓴다.
// 화면 텍스트는 FactionConfig·데이터 스킨에서 읽고, 종족 id 로 분기하지 않는다.
import { trait4CondsOfNest } from '../engine/evolution/traitPool';
import { ENEMIES } from '../data/enemies';
import { FACTIONS, getFaction } from '../data/factions';
import { DEFAULT_GENDER, setActiveGender, type Gender } from '../engine/gender';
import type { EnemyDef } from '../data/schema';
import { mutationName, synergyName, tileName } from '../data/tiles';
import { buildBattleRecord, createAutoPilot, createCombat, elapsedSeconds, forfeitCombat, liberationStartGaugeOf, myBlockRuleOf, newCombatScript, type CombatParams, type CombatState } from '../engine/combat';
import { tryGetForm } from '../data/evolution';
import { formCategoryOf } from '../data/schema';
import { buildCombatParams } from '../engine/absorb';
import { combatPowerOfSave, homeHp, setHomeHpOf, SPA_BLOCK_TEXT, spaEnter, spaLeave, evolutionStatSnapshot } from '../home';
import type { StatDisplay } from '../statDisplay';
import type { StatId } from '../data/schema';
import { GUIDES, guideVars, HOME_INTRO, RECOVER_SCENES, type SceneGuideId, type TutorialScene } from '../data/help';
import { fixParticles } from '../engine/josa';
import { cureRewardText, grantCureReward, grantFirstMealReward, grantRecoverFood, recoverFeedDone, recoverGrantBag, recoverStep } from '../recoverTutorial';
import { dismissAllTutorials, tutorialOverlay, type TutorialAct } from './tutorialOverlay';
import { runActGuide } from './actGuide';
import { spaExitFx, spaView } from './spaView';
import { applyEvolutionToParams, baseStatsOf, currentStats, formDisplayName, isFailLine, playerElementsOf, recordEvolutionPractice, type EvolveResult } from '../engine/evolution';
import { applyDifficultyToParams, bossAtDifficulty, enemyAtDifficulty, recommendedDifficulty } from '../engine/difficulty';
import { TITLES, titleName } from '../data/titles';
import { EVOLVE_HINT, evolveGateHint, type GrowthInput } from './bha/growthLogic';
import { abortExpedition, canReturnMidway, hasLaps, giveUpConditionLoss, beginPlanning, finishPlanning, pickBranchTiles, battleTimeFailOf, hpShownOf, autoAbsorb, autoRunUnlocked, setBranchAuto, branchAutoBlocksOn, setBranchAutoBlocks, settleStageClear, autoRunStopReason, type AutoRunStop, markExpeditionBack, markExpeditionLeft, type AbandonReason, applyCareToParams, bossSetupOf, createExpedition, drainEvents, finishBattle, hpFractionOf, inFrenzy, serializeExpedition, startBattle, summarize, ticketDropOf, type ExpeditionState } from '../engine/expedition';
import { towerResultView, towerView } from './towerView';
import { bossRushName, dailyName, powerText, raidName, specialDungeonView, specialHead, specialHubView, specialResultView } from './specialDungeonView';
import { bossRushDiffRA, bossRushEnemy, createSpecialCombat, dailyRA, raidDiffRA, dailyEnemies, dayStartOf, hpFractionAfter, type BossRushEntry, type DailyDungeonId, type RaidEntry, type SpecialMode, type SpecialTab } from '../engine/specialDungeon';
import { contentStar, rankHolderRA } from '../engine/contentLevels';
import type { HogyokuTrackId } from '../engine/transcend';
import { createTowerCombat, towerFloor, towerOpen, type TowerFloor } from '../engine/tower';
import { difficultyText, specialDungeonLabels, towerFloorText, towerLabels } from '../engine/faction';
import { absenceLossLines, careBlockText, lossOnlyReturnShown } from './bha/roomLogic';
import { fullnessOfNest, previewHomeHp, type AbsenceReport } from '../engine/nest';
import { NORMAL_FOODS } from '../engine/foodPref';
import type { FactionConfig, WorldPlace } from '../engine/faction';
import {
  absenceOf, battleCareOf, markBattleEntry, restartBattleOnResume, careBlock, departCareOf, departHpOf, performRevive, applyStartLook, artSkinOf, firstRunPending, tilesUnlocked, petsUnlocked, carriedPetsOf, gearUnlocked, weaponUnlocked, battleItemUnlocked, claimDexRewards, claimTutorialGoals, liberationAccess, loadSave, lastLoadSaveError, newSaveData, nextRunId, rankChallenge, readActiveExpedition, recordBattle, recordExpedition, recordRankBattle, spendBranchTiles, resumeTarget, resumeWindowMs, accrueIdle, claimIdle, claimSkinUnlocks, idleClaimable, idlePendingYield, tickIdle, type IdleAccrual,
  performRebirth, recordTraining, recordTowerBattle, enterSpecial, recordSpecialBattle, settleSpecialRun, specialState, towerTicketDrop, settleLiberationRisk, ascensionAccess, recordAscension, artTierIndexOf, type SaveData,
  canSwitchFaction, allTracks, trackIdOf, trackNameOf, trackRulesOf, developHogyoku, developHogyokuTo, hogyokuPercent, performFusion, statBonusOf, hogyokuDamageOfSave, switchTrack, defaultDifficulty, streakFor, setIdentity, needsIdentity,
  combatFactionIdOf, finishGuide, tileGuideSynthTile,
  applyTrackRiskFloor,
  evolveAfterReturn, cancelEvolution, pendingEvolution, evolutionCancelAllowed, firstEvolutionGated, evolutionWaitsForChapter,
  expireWanderer, meetWanderer, wandererHere,
  tutorialFinished, tutorialInProgress as tutorialRunning,
} from '../game';
import { skipTutorial } from '../tutorialSkip';
import { identityScreen, type IdentityMode } from './identityView';
import { registerCancelHook } from './bha/shortcuts';
import { fusionConfirmView, fusionFinalText, fusionPickView, fusionView, hogyokuView, resetHogyokuSel, transcendentDexView } from './hogyokuView';
import { rebirthConfirmView, rebirthFinalText, rebirthView } from './rebirthView';
import { beginTraining, trainingGate, trainingLevel, type TrainingGameId } from '../engine/training';
import { trainingPlayView, trainingResultView, trainingView } from './trainingView';
import { trainingHallView } from './trainingHallView';
import type { RankHolderDef } from '../data/ranks';
import { duelRuleOfHolder } from '../data/ranks/rules';
import { duelAllows, withDuelRule } from '../engine/combat/duelRule';
import { duelRuleView } from './duelRuleText';
import { ascensionResultView, rankLabel, rankLockedText, rankResultView, rankView } from './rankView';
import { holderEnemy, holderRA, rankUnlocked } from '../engine/rank';
import { getBoss } from '../data/bosses';
import { armEnterFx } from './bha/cosmeticFx';
import { photoView } from './photoView';
import { absorbView } from './absorbView';
import { battleView, type BattleViewOptions } from './battleView';
import { arenaSceneBg, groundSceneBg, specialSceneBg, towerSceneBg } from './bha/sceneBg';
import { applyTheme } from './bha/theme';
import { slotLine, speciesView, startView } from './startView';
import { enterFullscreenOnStart, watchFullscreen } from './fullscreen';
import { slotPickView, type SlotPickMode } from './slotView';
import { confirmDialog } from './confirmDialog';
import { signalHold } from './bha/hold';
import { IDLE, rotateStep, type RotateEvent, type RotateState } from './bha/rotateResume';
import { afterTutorials, blockInput, coverTutorials, getOverlayHost, registerLayer } from './bha/overlayHost';
import { button, el, mountApp, mountOffscreen, notice, panel, setMountHook } from './bha/dom';
import { BUILD_ID, setUpdateHost } from '../pwa';
import { CLOUD_BOOT_WAIT_MS, CLOUD_SWAP_KEY, CloudSync, type CloudBootResult, deviceLabel, firstGateNote, markLoginGateDone, needsLoginGate, type ActiveDevice } from '../cloudSave';
import { discardConfirmDialog, GATE_TEXT, loginGateDialog, otherDeviceDialog, type CloudUi } from './cloudView';
import { isStandalone } from '../pwaInstall';
import { measureClockSkew } from '../netClock';
import { openLocalStore } from './localStore';
import { allSlotSummaries, archiveOldSaves, SAVE_RESET_TEXT, saveResetNoticeActive, collectSlotChunks, deleteSlot, lastPlayedSlot, markTutorialDoneHere, slotKey, stashSlot, touchSlot, tutorialDoneHere, writeSlotSave } from '../saveSlots';
import { monoNow } from './bha/expClock';
import { forgetConfirmedChunks, isChunkStorageKey } from '../saveCodec';
import { backupFileName, exportRawSlot, needsMigration, recoverFromBackup } from '../saveBackup';
import { bgm, setBgm } from './bgm';
import { installAppAway, onAppAway } from './bha/appAway';
import { setSfxSuspended } from './fx';
import type { BgmTrack } from '../data/audio/bgm';
import { BALANCE } from '../config/balance';
import { idleCounts } from '../engine/idle';
import { breakthroughView } from './breakthroughView';
import { abortSummaryLine, resultView, type ResultAuto, type ResultWanderer } from './resultView';
import { evChipRow, evGains } from './bha/evChips';
import { expeditionView, setSpeed } from './expeditionView';
import { lowDepartHp } from './planView';
import { bookView } from './bookView';
import { dexArtUrls } from './dexView';
import { preDecodeIdle, preDecodeIdleLazy, preDecodeMemory, preDecodeNow, whenIdle } from './bha/preDecode';
import { bootSaveArt, loadAllFonts, runBootLoad } from './bootArt';
import { bootLoadingView } from './bootView';
import { anyWindowOpen } from './bha/windowState';
import { artBoxesSettled, precomputeArtBoxes } from './bha/artBox';
import { skinPreviewUrls } from './bha/skinPick';
import { deviceCardUrls } from './bha/deviceCards';
import { showTitleToasts } from './titleDexView';
import { formName } from '../data/evolution';
import { evolutionView, gainExtra, type EvolveCutHooks } from './evolutionPanel';
import { roomView } from './roomView';
import { careView, chestView, openChestAtConsumables, openChestAtGear, skinArtUrls } from './lcdScreens';
import { rewardGrid } from './bha/rewardGrid';
import { expeditionRewardSpecs, rewardItemsOf, towerRewardSpecs, type RewardSpec } from './rewardItems';
import { createDevice } from './bha/device';
import { installMouseDragScroll } from './bha/dragScroll';
import { ScreenStack } from './bha/select';
import { ScreenKeep, screenSig } from './bha/screenKeep';
import { endScreen } from './bha/screenScope';
import { marketOf, roomOf, worldMapOf } from '../engine/faction';
import { marketView } from './marketView';
import { worldMapCancelWalk, worldMapView } from './worldMapView';
import { getGround, openGrounds } from '../data/grounds';
import { applySettingsNow, settingsView } from './settingsView';
import { parseSlotSettings, setSlotSettingsHost } from './settingsScope';
import { backupView } from './backupView';
import { helpOverlay, type HelpScreenId } from './helpView';
import { guidePending, markGuideDone, markTutorialSeen, queueGuide, shouldAutoShowTutorial, type GuideId, type TextGuideId } from '../engine/tutorial';
import { playBirth } from './birthFx';
import { pickFaction } from '../data/schema';
import { playWarning } from './warningView';
import { warningKind } from './warningLogic';
import { showGuide, tutorialAbsorbView, tutorialWoundView } from './guideView';
import { heroArtOf } from './bha/battle';
import { evolvedArtOf } from './evolvedArt';
import type { ArtUrls } from '../data/art/manifest';
import { showDexToasts, showTutorialToasts, tutorialGoalsView } from './tutorialGoalsView';
import { showToast } from './bha/nest';
import { wandererChip, wandererResultLine, type WandererChip } from './bha/wandererChip';
import { cornerKindOf, placeCorner, specialCornerKind } from './bha/corner';
import { wandererRemainingMs } from '../engine/wanderer';
import { gearToastWanted } from '../config/notify';
import { isGearGrade } from '../data/gear';
import { FEATURE_IDS, featureName, featureUnlocked, UNLOCK_GUIDES, unlockLockText } from '../engine/unlocks';
import { applyGearToParams, gearFull } from '../engine/gear';
import { smithView } from './smithView';
import { smithOpen } from '../smith';
import { loadoutCarry } from '../weapon';
import { autoRunPanel } from './autoAbsorbView';
import { applyPetsToParams, carriedPet } from '../engine/pet';
import { departSortie } from '../sortie';
import { battleItemEffectOf, consumableName, departFillBattleSlot, fillBattleSlot, lapItemLine, gearDropText, gearNoticeOf, HEAL_ITEM_IDS, lapItemLock, LAP_ITEM_USED, ownedBattleItems, petNoticeOf, setLapItem, spendBattleItem, spendLapItem, useSlotItemOnWalk } from '../inventory';
import { healBag } from './bha/healBag';
import { toward } from './bha/nestLogic';
import { shopPicker, shopView } from './shopView';
import { characterPickerDialog } from './characterPicker';
import { idleBadge, refreshIdleBadge, showAbsenceReturn, showIdlePanel, showIdleReturn } from './idleView';
import { ownedTileList } from '../tilePresets';
import { applyCosmetics } from './bha/cosmetics';
import { initTamago } from './bha/tamago';
import { accruePlay } from './bha/tamagoLogic';
import type { WearState } from '../game';
import { openSkinUnlocks } from './bha/skinPick';
import { combatEvolutionOf } from '../engine/evolution';

/** 트랙의 종족 설정 (GDD 12-4 v6.050): 초월자 데이터가 리스크 게이지 이름을 덮으면(아이젠 '붕옥 감응도' v6.052) 그 이름으로 — 기반·종족과 상관없음 */
function trackFaction(save: Pick<SaveData, 'factionId' | 'transcendentId'>): FactionConfig {
  return withKitRiskName(getFaction(save.factionId), save.transcendentId);
}

/** 전투 화면 기반 표시 (GDD 12-4 v6.037, C.436): 블록·계열·해방 이름 = 고른 전투 기반의 종족 설정, 해방 컷인 진화체 = 기반 진화체 */
function battleBasis(save: SaveData): { combatFaction: FactionConfig; formId: string | null } {
  return { combatFaction: getFaction(combatFactionIdOf(save)), formId: combatEvolutionOf(save.evolution).formId };
}
import { battleItemBrief, battleItemText } from '../shop';
import { withKitRiskName } from '../engine/transcendKit';
import { pickDialog } from './pickDialog';
import { applyTestArenaParams, applyTestExpeditionForce, clearTestSlot, newTestSave, openTestHogyoku, testArenaEnemy, testEvolveTo, testPrepareEvolve, testRefillSpecial, testStorage, type FullStorage, type TestArenaChoice, type TestBattleChoice } from '../engine/testMode';
import { arenaDialog, practiceArenaSource, testArenaSlot, testArenaSource, type ArenaSource } from './testModeArena';
import { PRACTICE_DUMMY_ID, practiceArenaEnemy, practiceFlagsOf, practiceFoes } from '../engine/practiceArena';
import { frontierStage, isDiffOpen, isStageOpen, rememberDepart, rememberedTiles } from '../engine/adventure';
import { pickableTile } from './tilePickView';
import { clampEndlessLevel, endlessJadeOf, endlessRecommend, endlessUnlocked, isEndlessClear } from '../engine/endless';
import { chapterMapView, DIFF_NAMES, ENDLESS_NAME, type EndlessDepartOpts, type StageDepartOpts } from './chapterMapView';
import { chapterOfStage, GIVE_UP_TEXT } from '../data/adventure';
import { giveUpPenaltyContent } from './bha/expedition';
import type { StageDiff } from '../engine/difficulty';
import { initTestMode, isTestMode, keyringTestTap, testSpeed } from './testMode';
import { testPanelView, type TestTab } from './testModePanel';
import { shownName } from './displayName';
/** 방이 뜬 뒤 그림 미리 디코드를 시작하기까지 (ms) — 방 그림·대기 보상 창을 먼저 (C.883) */
const ROOM_PREDECODE_DELAY_MS = 1500;

/** 칭호 id → 종족별 표기 이름 */
function titleLabel(id: string, factionId: string): string {
  const t = TITLES.find((x) => x.id === id);
  return t ? titleName(t, factionId) : id;
}

/** 자동 진행 종료 사유 한 줄 (GDD 6-17 자동 ④, C.864 — 문구 provisional) */
const AUTO_STOP_TEXT: Record<AutoRunStop, string> = {
  defeated: '쓰러짐',
  'bag-full': '가방이 가득 참',
  evolve: '진화 조건 충족',
};
const AUTO_STOP_CARE = '둥지 돌봄 필요';

export function startApp(host: HTMLElement): void {
  // 테스트 모드 (GDD 38장): 켜져 있으면 세이브 키를 모두 테스트 칸(bha-save-test…)으로 바꿔 끼운 저장소를 쓴다 — 진짜 세이브는 읽지도 쓰지도 않는다
  const testOn = initTestMode();
  const local = openLocalStore();
  const store: FullStorage = testOn ? testStorage(local.store) : local.store;
  if (local.blocked) setTimeout(() => showToast({ eyebrow: '저장 공간', title: '저장이 막혀 있어 진행이 남지 않습니다', meta: '브라우저 설정에서 이 사이트의 데이터 저장을 허용하세요.' }, 0, 8000), 1500);
  if (testOn) setSpeed(testSpeed());
  // 세이브 슬롯 (Q-3): 시작 화면에서 슬롯을 고르기 전에는 세이브가 없다. slot = 지금 플레이 중인 슬롯(1~3), 0 = 시작 화면
  let save: SaveData | null = null;
  let slot = 0;
  // 덮어쓴 슬롯·지운 백업만 가리키던 압축 덩어리 정리 (C.72). 저장소가 막힌 환경이면 건너뛴다
  try {
    collectSlotChunks(store);
  } catch {
    /* 저장소 없음 */
  }
  // C.139: 다른 창이 저장소를 바꾸면(잠금 이전 버전 창 등) 확인해 둔 덩어리 해시를 잊는다 — 다음 저장이 덩어리 존재를 다시 본다
  window.addEventListener('storage', (e) => {
    if (isChunkStorageKey(e.key)) forgetConfirmedChunks(store);
  });
  /** 지금 진행 중인 원정 (처음 화면으로 돌아갈 때 중간 저장하려고 들고 있는다) */
  let activeExp: ExpeditionState | null = null;
  let confirmingTitle = false;

  // 기기 틀(GDD 16장): 모든 화면은 LCD 창(dev.view) 안에 그린다. 뒤로 = 열린 창·레이어 닫기(device) → 화면 스택 한 단계 뒤로 → 더 갈 곳이 없는 홈(방)이면 처음 화면 확인(GDD 124장 1, C.198).
  // 잠긴 화면(전투·원정)이나 다른 화면에서는 처음 화면으로 가지 않는다 (104장 7 버그 — 홈 표시(home)가 있는 화면 하나뿐일 때만)
  const nav = new ScreenStack({ save: () => dev.focusMark(), restore: (m) => dev.restoreFocus(m) }); // 뒤로 돌아오면 들어갔던 칸으로 초점 (GDD 176장 8)
  nav.onChange = (ids) => { document.documentElement.dataset.bhaNav = ids.join('>'); }; // 뒤로 검수 표지 (C.666)
  installMouseDragScroll(); // PC: 넘치는 칸은 어디를 잡고 끌어도 넘어간다 (GDD 14절 '스크롤')
  const dev = createDevice(host, {
    onCancel: () => {
      const r = nav.cancel();
      if (r === 'home') askReturnToTitle();
      if (r !== 'none') return true;
      lockedBack();
      return true;
    },
    // C.202 (GDD 128장 4): 뒤로는 어느 화면에서도 무언가 한다 — 버튼을 끄지 않는다
    canCancel: () => true,
    onRotate: (rotated) => rotateEvent(rotated ? 'portrait' : 'landscape'),
  });
  const root = dev.view;
  /**
   * 잠긴 화면·맨 처음 화면의 뒤로 (GDD 128장 4, C.202): 화면 스스로 처리기(onScreenBack — 걷기 일시정지·흡수 넘어가기 확인 등)가 없으면
   * 화면이 '뒤로 = 이 버튼'으로 표시한 버튼([data-back], 결과 [확인]·연출 [계속] 등)을 누르고, 그것도 없으면 안내 한 줄. 뒤로가 아무 반응 없는 화면은 없다
   */
  function lockedBack(): void {
    const b = [...root.querySelectorAll<HTMLElement>('[data-back]')].find((e) => e.getClientRects().length > 0 && !(e as HTMLButtonElement).disabled);
    if (b) return b.click();
    showToast(nav.top?.id === 'title' ? { eyebrow: '뒤로', title: '처음 화면입니다' } : { eyebrow: '뒤로', title: '지금은 ✓ 로 진행합니다' });
  }
  // 다마고치 모드 (GDD 27장): 기기 둘레 몸체·키링·뒷면. 꾸밈을 걸 때마다 지금 캐릭터를 알려 준다
  const tama = initTamago(dev, { persist: () => persist(), onKeyringTap: () => keyringTestTap() });
  const dress = (wear: WearState | null) => {
    applyCosmetics(wear);
    tama.setContext(wear && save ? trackFaction(save) : null, wear ? save : null);
  };
  // 놀던 시간 (세이브 machine 기록, 화면에는 안 나옴): 슬롯을 열고 화면이 보이는 동안만 센다. 저장은 평소 저장 때 같이 된다
  let playTick = monoNow(); // C.139: 경과 시간은 단조 시계
  const tickPlay = () => {
    const now = monoNow();
    if (save && slot !== 0 && !document.hidden) save.machine.playMs = accruePlay(save.machine.playMs, playTick, now);
    playTick = now;
  };
  window.setInterval(tickPlay, 15_000);
  // 대기 보상 상시 (GDD 95장 B1): 켜 둔 동안(방·원정·전투) 1분마다 흐른 시간을 받을 보상에 쌓고, 방이면 아이콘 배지를 고친다. 저장은 평소 저장 때 같이 된다
  window.setInterval(() => {
    if (!save || slot === 0) return;
    const alive = !save.nest.dead;
    tickIdle(save);
    refreshIdleBadge(root, save);
    // 빈사 시간이 켜 둔 동안 다 됐다 (GDD 102장 수정): 저장하고 방이면 사망 화면으로
    if (alive && save.nest.dead) {
      persist();
      if (nav.top?.id === 'room') nestScreen();
    }
  }, 60_000);
  watchFullscreen();
  document.addEventListener('visibilitychange', tickPlay);
  // 앱 이탈 (GDD 119장 2): 노래·효과음 멈춤 → 돌아오면 노래 다시(설정에서 끈 소리는 그대로). 전투·원정은 각 화면이 듣는다
  onAppAway((away) => {
    setSfxSuspended(away);
    try { bgm().setSuspended(away); } catch { /* 소리는 부가 */ }
  });
  // 원정 중 앱 이탈 (GDD 192장 1, C.311): 떠난 시각을 중간 저장에 적어 둔다(이어 하기 시한의 기준). 시한(30분)을 넘겨 돌아오면 이어 하지 않고 다시 열어
  // readActiveExpedition 이 모험 실패로 정산하게 한다(전투 일시정지·걷기 시계가 멈춰 있던 상태를 억지로 걷지 않는다). 시한 안에 돌아오면 떠난 시각을 지운다
  let awayAt = 0;
  onAppAway((away) => {
    if (!save || slot === 0 || !activeExp || activeExp.phase === 'ended') { awayAt = 0; return; }
    const snap = save.activeExpedition;
    if (away) {
      awayAt = Date.now();
      if (snap) { markExpeditionLeft(snap, awayAt); persist(); }
      return;
    }
    const expired = awayAt > 0 && Date.now() - awayAt > resumeWindowMs();
    awayAt = 0;
    if (expired) { window.location.reload(); return; }
    if (snap?.leftAtMs !== undefined) { markExpeditionBack(snap); persist(); }
  });
  installAppAway();
  /** 화면 하나를 스택에 쌓고 그린다 (그릴 때마다 창 스크롤을 맨 위로). 배경 음악(GDD 24-4): 둥지 메뉴 화면은 nest, 잠긴 흐름(전투·원정·연출)은 그 화면이 정한다(null) */
  const open = (id: string, render: () => void, locked = false, track: BgmTrack | null = locked ? null : 'nest') =>
    nav.push({ id, locked, render: () => { if (track) setBgm(track); render(); tickCorner(); root.scrollTop = 0; } }); // 재화 칩을 스타일 계산 전에 붙인다 — 아래 scrollTop 이 화면 전체 스타일·레이아웃을 한 번 계산하므로 그 뒤에 붙이면 두 번 계산 (C.881)

  // ── 화면 보관 (C.885 — 창 열 때 끊김 4차, GDD 17절): 상태·책장은 한 번 만든 화면을 들고 있다가, 세이브 내용이 글자 하나까지 같을 때만 다시 붙인다(만들기 JS 생략).
  //    서명 = 종족 + 세이브 전체 직렬화 — 무엇이든 바뀌면 새로 그린다(오래된 값 표시 없음). 세이브 객체가 바뀌면(슬롯 다시 읽기) 전부 버린다 ──
  const kept = new ScreenKeep<Element>({ current: () => root.firstElementChild, attach: (n) => { endScreen(root); for (const e of n.querySelectorAll('.bha-sel')) e.classList.remove('bha-sel'); root.replaceChildren(n); } }); // 옛 기기 초점 표시는 지운다
  (window as unknown as { __bhaKeep?: unknown }).__bhaKeep = kept.stats; // 점검용 (scripts/perf/open-windows.cjs 가 다시 붙임·새로 그림 횟수를 읽는다)
  let keptFor: SaveData | null = null;
  /** 미리 만들 때 쓰는 화면 밖 칸 */
  const prebuildBox = document.createElement('div');
  /** 보관 서명. live = 시간에 따라 바뀌는 글이 있는 상태(빈사 남은 시간)면 true → 보관하지 않는다. nest = 둥지 수치를 읽는 화면인가(책장은 읽지 않는다) */
  const keepSig = (s: SaveData, faction: FactionConfig, live = false, nest = true): string | null => {
    if (keptFor !== s) { kept.drop(); keptFor = s; }
    if (live) return null;
    return nest
      ? screenSig(faction.id, s, [Math.round(fullnessOfNest(s.nest)), Math.round(s.nest.condition), Math.round(s.nest.risk), Math.round(s.nest.bond)])
      : screenSig(faction.id, s, [], ['nest']);
  };
  const openKept = (id: string, sig: () => string | null, render: () => void): void => open(id, () => void kept.open(id, sig(), render));

  // ── 우라하라 남은 시간 칩 (GDD 5-5, C.549): 와 있는 동안 방·월드맵·시장·모험 준비 화면 머리 줄 오른쪽(누르면 시장 우라하라 창), 우라하라 창·모험 걷기·전투는 표시만.
  //    1초마다 남은 시간을 고치고, 15분이 지나면 떠나보낸다(런 로그 leave) — 앱을 껐다 켜도 실제 시각 기준. 화면이 바뀌면 바로 다시 붙인다 ──
  const WCHIP_TAP = new Set(['room', 'worldmap', 'market', 'expedition-plan']);
  const WCHIP_SHOW = new Set([...WCHIP_TAP, 'wanderer', 'expedition']);
  let wchip: WandererChip | null = null;
  let wchipTap = false;
  const tickWandererChip = (): void => {
    const s = save;
    const now = Date.now();
    if (s && slot !== 0 && expireWanderer(s, now)) {
      persist();
      const top = nav.top?.id;
      if (top === 'wanderer') nav.back(); // 열려 있던 우라하라 창 → 시장(우라하라 없이 다시 그림)
      else if (top === 'room' || top === 'worldmap' || top === 'market') nav.top!.render();
    }
    tickCorner();
    // 자리: 걷기 = 오른쪽 위 버튼 줄 앞, 전투 = 위 오른쪽 시간·버튼 줄 앞 (겹치지 않게 그 줄 안에), 그 밖 = 오른쪽 위 재화 칸 안 왼쪽 (GDD 14-4 v6.242, C.561 — 옛 '우라하라 창 = 재화 줄 앞'도 이 칸)
    const corner = root.querySelector<HTMLElement>('.bha-corner');
    const inline = root.querySelector<HTMLElement>('.bha-exp__cornerrow, .bha-v2bar') ?? corner;
    const host = inline ?? root.querySelector<HTMLElement>(':scope > .bha-stage > .bha-app');
    const id = nav.top?.id ?? '';
    // 모험 결산 화면은 제 한 줄(C.558 wandererResultLine)이 남은 시간을 보이니 칩은 뺀다 (같은 시계 두 개 방지)
    const resultLine = !!root.querySelector('[data-wanderer-result]');
    if (!s || slot === 0 || !host || !WCHIP_SHOW.has(id) || !wandererHere(s, now) || resultLine) {
      wchip?.el.remove();
      wchip = null;
      return;
    }
    const tap = WCHIP_TAP.has(id);
    if (!wchip || wchip.el.parentElement !== host || tap !== wchipTap) {
      wchip?.el.remove();
      const faction = trackFaction(s);
      wchip = wandererChip(marketOf(faction).props.wanderer, wandererRemainingMs(s.shared.wanderer, now), tap ? () => goWanderer(faction, s) : undefined);
      wchipTap = tap;
      if (inline) host.prepend(wchip.el);
      else host.append(wchip.el);
    }
    wchip.set(wandererRemainingMs(s.shared.wanderer, now));
  };
  // ── 오른쪽 위 재화 칩 (GDD 14-4 v6.242, C.561): 모험 밖 모든 화면 = 골드·영옥, 수련장 화면들 = 수련권(지금 트랙). 화면이 바뀔 때·1초마다·저장할 때 고친다 ──
  const tickCorner = (): void => {
    const app = root.querySelector<HTMLElement>(':scope > .bha-stage > .bha-app');
    // 도감 다시 보기(C.570, data-screen 'replay') = 연출 화면이라 칩 없음
    const base = save && slot !== 0 && app?.dataset.screen !== 'replay' ? cornerKindOf(nav.top?.id) : null;
    // 특수던전 요일던전·보스전 탭 = 그 탭 입장권 장수 (C.564, GDD 6-16 v6.248 — 화면 id 는 'tower' 하나라 app 의 data-screen 으로 가른다)
    const sp = base && app ? specialCornerKind(app.dataset.screen) : null;
    const kind = sp ?? base;
    if (!app || !kind) return void root.querySelector('.bha-corner')?.remove();
    placeCorner(app, kind, save!, sp ? specialDungeonLabels(getFaction(save!.factionId)).tickets[sp.slice('special-'.length) as 'daily' | 'boss' | 'raid'] : undefined);
  };
  // 창 열 때 끊김 (C.881): 재화 칩을 그 화면의 첫 스타일 계산 전에 붙인다 — 나중에(변화 감시 뒤) 붙이면 화면 전체 스타일을 한 번 더 계산했다(상태 화면 약 +34ms, CPU 6배 느림).
  // ① 화면을 붙이는 순간(mountApp — 화면 코드가 그리는 도중 크기를 재기 전) ② 화면을 다 그린 뒤(data-screen 으로 칩 종류가 갈리는 특수던전 탭)
  setMountHook((_app, mounted) => { if (mounted === root) tickCorner(); });
  nav.onRendered = () => tickCorner();
  /** 칩을 누름: 시장의 우라하라 창으로 (시장에 있으면 창만 연다) */
  const goWanderer = (faction: FactionConfig, s: SaveData): void => {
    if (!wandererHere(s)) return;
    if (nav.top?.id !== 'market') openMarket(faction, s);
    open('wanderer', () => shopView(dev, faction, s, { persist, mode: 'wanderer' }));
  };
  window.setInterval(tickWandererChip, 1000);
  new MutationObserver(() => tickWandererChip()).observe(root, { childList: true });

  // ── 튜토리얼 건너뛰기 (GDD 13-1 v6.334 — 사용자 2026-12-02 "한 계정에서, 첫 튜토 끝내면, 그 이후로 새 슬롯으로 만들어도 튜토리얼 건너뛸 수 있게 해. 튜토리얼 건너뛰기 버튼 만들어서,
  //    건너뛰기 누르면 정말 건너뛰겠습니까? 하고, 튜토에서 얻는 보상은 그대로 주셈.", C.623): 이 기기에서 튜토리얼을 한 번 마쳤으면(슬롯 공용 기록) 새 슬롯의 튜토리얼 동안
  //    방·월드맵·온천 화면 왼쪽 아래에 [튜토리얼 건너뛰기]. 첫 모험(원정·각본 전투) 동안은 없다 — 돌아온 회복 안내 때 다시 보인다. 종족·이름·성별(세이브가 생기기 전)엔 없음
  const TUTORIAL_SKIP_SCREENS = new Set(['room', 'worldmap', 'spa']);
  let tutSkipBtn: HTMLButtonElement | null = null;
  const canSkipTutorial = (): boolean => !!save && slot !== 0 && !activeExp && !save.activeExpedition && tutorialRunning(save) && !tutorialFinished(save) && tutorialDoneHere(store); // 마친 세이브에 남은 옛 안내 차례로는 안 뜬다 (C.631)
  const askSkipTutorial = (): void => void confirmDialog({
    title: '튜토리얼 건너뛰기',
    body: '정말 건너뛰겠습니까? 튜토리얼에서 얻는 것(능력치 +3·구급상자·치료제·식량 등)은 그대로 받습니다.',
    yes: '건너뛰기', no: '취소',
    onNo: () => { if (tutSkipBtn) tutSkipBtn.hidden = false; },
    onYes: () => {
      if (!save || !canSkipTutorial()) return;
      skipTutorial(save, Date.now());
      persist();
      // 떠 있던 튜토리얼 카드·강조를 치우고(가드도 같이 풀린다) 끝까지 한 방으로 다시 연다
      dismissAllTutorials(); // 기기 등록·입력 막기까지 같이 푼다 (C.682 — 옛: 카드만 문서에서 지워 뒤로가 새로 고침 전까지 막혔다)
      for (const n of document.querySelectorAll('.bha-tut')) n.remove(); // 다른 길로 그린 안내 카드(남은 것)
      for (const n of document.querySelectorAll('.bha-tut-shape')) n.classList.remove('bha-tut-shape');
      enterSlot(slot);
      showToast({ eyebrow: '튜토리얼', title: '튜토리얼을 건너뛰었습니다', meta: '튜토리얼에서 얻는 것은 모두 받았습니다.' }, 0, 3200);
    },
  });
  // 버튼은 튜토리얼 카드 레이어와 같은 곳(덮개 칸)에 그 위로 — 카드 레이어가 화면 전체를 덮어 방 안에 두면 눌리지 않는다. 확인 창이 떠 있는 동안은 숨긴다
  const tickTutorialSkip = (): void => {
    const host = getOverlayHost();
    if (!root.querySelector(':scope > .bha-stage > .bha-app') || !TUTORIAL_SKIP_SCREENS.has(nav.top?.id ?? '') || !canSkipTutorial()) {
      tutSkipBtn?.remove();
      tutSkipBtn = null;
      return;
    }
    if (tutSkipBtn && tutSkipBtn.parentElement === host) {
      host.append(tutSkipBtn); // 새로 뜬 안내 카드 레이어보다 뒤(위)에
      return;
    }
    tutSkipBtn?.remove();
    tutSkipBtn = button({ label: '튜토리얼 건너뛰기', icon: 'i-chevron-right', size: 'small', onClick: () => {
      if (tutSkipBtn) tutSkipBtn.hidden = true;
      askSkipTutorial();
    } });
    tutSkipBtn.classList.add('bha-tutskip');
    tutSkipBtn.dataset.tutSkip = ''; // 튜토리얼 입력 막기에서 빠진다 (tutorialOverlay tutorialAllows)
    host.append(tutSkipBtn);
  };
  new MutationObserver(() => tickTutorialSkip()).observe(root, { childList: true, subtree: false });
  // 안내 카드 레이어가 새로 붙으면 버튼을 그 위로 (덮개 칸 = 기기 LCD 창 또는 body)
  new MutationObserver((recs) => { if (tutSkipBtn && recs.some((r) => [...r.addedNodes].some((n) => n !== tutSkipBtn && n instanceof HTMLElement && n.classList.contains('bha-tut')))) tickTutorialSkip(); }).observe(document.body, { childList: true, subtree: true });

  // 클라우드 세이브 (GDD 196장, C.323): 로그인은 선택. Firebase 층(cloudFirebase.ts + SDK)은 로그인 버튼을 누르거나 이미 로그인된 기기에서만 동적 import.
  // 테스트 모드(가짜 저장소)에서는 아예 없다. 저장할 때마다 schedule(묶어서 올림), 연결되면 onOnline, 앱이 숨겨지면 flush
  const cloudFake = import.meta.env.DEV && new URLSearchParams(location.search).has('cloudfake');
  const cloud: CloudSync | null = testOn ? null : new CloudSync({
    storage: store,
    // 점검용 가짜(`?cloudfake`, dev 서버만 — 배포 빌드에서는 이 분기가 빠진다): 실제 Google 로그인 없이 설정 줄·고르기 창을 찍는다 (scripts/c323-proof.cjs)
    loadBackend: () => (cloudFake
      ? import('../cloudFake').then((m) => m.loadFakeBackend())
      : import('../cloudFirebase').then((m) => m.loadFirebaseBackend())),
    build: BUILD_ID,
    current: () => ({ slot, save }),
    // ③ '이 기기의 진행은 사라진다' (GDD 16-4 v6.336, C.616)
    confirmDiscard: (o) => discardConfirmDialog(o),
    // 이 기기 세이브가 통째로 바뀌었다(계정 데이터로·로그아웃) → 열어 둔 슬롯을 닫고 처음 화면. 로그아웃이면 처음 로그인 창
    onReplaced: () => onCloudReplaced(),
    notify: (title, meta) => showToast({ eyebrow: '클라우드', title, meta }, 0, 4600),
    deviceName: deviceLabel(navigator.userAgent, isStandalone()),
    onBlocked: (by) => onCloudBlocked(by),
    onUnblocked: () => onCloudUnblocked(),
    online: () => navigator.onLine !== false,
    clockSkew: () => measureClockSkew(),
  });
  const cloudUi: CloudUi | undefined = cloud ? {
    state: () => cloud.state(),
    signIn: (o) => cloud.signIn(o),
    signInGuest: (o) => cloud.signInGuest(o),
    signOut: (o) => cloud.signOut(o),
    switchAccount: (kind, email, password) => cloud.switchAccount(kind, email, password),
    email: (kind, email, password) => cloud.emailAction(kind, email, password),
    link: (kind, email, password) => cloud.linkAccount(kind, email, password),
    reclaim: () => cloud.reclaim(),
    warm: () => cloud.warm(),
    retry: () => cloud.retryNow(),
    notify: (title, meta) => showToast({ eyebrow: '클라우드', title, meta }, 0, 4600),
    onChange: (cb) => cloud.onChange(cb),
  } : undefined;
  /** 계정 데이터로 이 기기 세이브가 바뀌었다 (GDD 16-4 v6.336, C.616): 열어 둔 슬롯을 닫고(옛 세이브를 더 저장하지 않게 save = null) 처음 화면. 로그인이 풀렸으면(로그아웃) 처음 로그인 창 */
  function onCloudReplaced(): void {
    titleScreen();
    if (cloud && !cloud.state().user) showLoginGate();
  }
  // 한 기기만 (GDD 199장 4, C.325): 잠긴 화면(전투·원정·연출)에서 막히면 원정 떠남 시각을 적고 저장한 뒤 표시를 남기고 다시 켠다 — 켜지면 처음 화면 + 막기 창(차지하지 않음).
  // 안 잠긴 화면이면 저장하고 처음 화면으로 돌아가 막기 창. 표시는 sessionStorage(같은 탭의 다시 켜기까지만 — 앱을 껐다 켜는 것은 '켜짐'이라 다시 차지한다)
  const CLOUD_BLOCKED_SESSION_KEY = 'bha-cloud-blocked';
  function readBlockedFlag(): ActiveDevice | null {
    try {
      const raw = JSON.parse(sessionStorage.getItem(CLOUD_BLOCKED_SESSION_KEY) ?? 'null') as ActiveDevice | null;
      return raw && typeof raw.device === 'string' && typeof raw.at === 'number' ? raw : null;
    } catch {
      return null;
    }
  }
  function writeBlockedFlag(by: ActiveDevice | null): void {
    try {
      if (by) sessionStorage.setItem(CLOUD_BLOCKED_SESSION_KEY, JSON.stringify(by));
      else sessionStorage.removeItem(CLOUD_BLOCKED_SESSION_KEY);
    } catch {
      /* 저장소가 막혀 있으면 이번 실행만 */
    }
  }
  let closeBlocked: (() => void) | null = null;
  let closeGate: (() => void) | null = null;
  function onCloudBlocked(by: ActiveDevice): void {
    if (!cloudUi) return;
    writeBlockedFlag(by);
    if (closeBlocked) return; // 이미 막기 창이 떠 있다(저쪽이 다시 차지했다) — 그대로
    if (nav.top?.locked) {
      // 전투·원정·연출: 앱 이탈과 같은 처리(GDD 192장 1) — 떠난 시각을 적고 저장한 뒤 다시 켠다(이어 하기 시한 안이면 그 지점부터)
      if (save && slot !== 0) {
        if (activeExp && activeExp.phase !== 'ended' && save.activeExpedition) markExpeditionLeft(save.activeExpedition, Date.now());
        persist();
      }
      window.location.reload();
      return;
    }
    if (save && slot !== 0) persist();
    closeGate?.();
    titleScreen();
    closeBlocked = otherDeviceDialog(cloudUi, by);
  }
  function onCloudUnblocked(): void {
    writeBlockedFlag(null);
    const was = closeBlocked;
    closeBlocked = null;
    was?.();
    if (!was || !cloud) return;
    if (cloud.state().user) showToast({ eyebrow: '클라우드', title: '이 기기에서 이어 합니다' }, 0, 3200);
    else showLoginGate(); // 막기 창에서 로그아웃했다 → 다시 고른다
  }
  /** 처음 로그인 창 (GDD 199장 2): 처음 화면 위에. 로그인하면 기억해 다음부터 안 띄운다. 뒤로(로그인 없이)는 기억하지 않는다 — 다음에 다시 묻는다 */
  function showLoginGate(): void {
    if (!cloudUi || !cloud || closeGate || closeBlocked) return;
    closeGate = loginGateDialog(cloudUi, (how, why) => {
      closeGate = null;
      // GDD 222장 2: 로그인·[로그인 없이 하기]·게스트 실패는 기억해 다시 안 띄운다(뒤로만 다음에 다시 묻는다). 게스트 실패는 쉬운 말로 알리고 로그인 없이 계속
      if (how !== 'skipped') markLoginGateDone(store);
      if (how === 'guest-failed') showToast({ eyebrow: '클라우드', title: `${(why ?? '게스트로 시작하지 못했습니다.').replace(/\.$/, '')} — 로그인 없이 하기로 계속합니다`, meta: GATE_TEXT.guestFailed }, 0, 4600);
      else if (how !== 'signed-in' && firstGateNote(store)) showToast({ eyebrow: '클라우드', title: '로그인 없이 시작합니다', meta: GATE_TEXT.skipped }, 0, 3200); // 처음 한 번만
      });
  }
  if (cloud) {
    cloud.start({ blocked: readBlockedFlag() });
    window.addEventListener('online', () => cloud.onOnline());
    window.addEventListener('storage', (e) => { if (e.key === CLOUD_SWAP_KEY) cloud.replacedElsewhere(); }); // 다른 탭이 계정을 바꿨다 (C.933)
    window.addEventListener('pagehide', () => void cloud.flush());
    document.addEventListener('visibilitychange', () => { if (document.hidden) void cloud.flush(); else cloud.onVisible(); });
    window.addEventListener('pageshow', () => { if (!document.hidden) cloud.onVisible(); });
  }

  const persist = () => {
    if (!save || slot === 0) return;
    if (cloud?.replacedElsewhere()) return; // 다른 탭이 계정을 바꿨다 — 옛 진행으로 그 계정 슬롯을 덮지 않는다 (C.933)
    applyTrackRiskFloor(save); // 리스크 최솟값 (GDD 12-4 v6.054 아이젠 붕옥 감응도 20) — 둥지 행동·먹이 등 어떤 감소 뒤에도
    // 튜토리얼 보상 (GDD 23-3): 저장할 때마다 새로 이룬 목표를 판정해 바로 지급하고 토스트. 기존 세이브는 처음 저장 때 한꺼번에
    showTutorialToasts(claimTutorialGoals(save), trackFaction(save));
    // 튜토리얼 '한 번 마침' 슬롯 공용 기록 (GDD 13-1 v6.334, C.623): 끝까지 마친(또는 클라우드에서 받은 마친) 세이브면 켠다 — 그 뒤 새 슬롯에서 [튜토리얼 건너뛰기]
    if (tutorialFinished(save)) markTutorialDoneHere(store);
    // [튜토리얼 건너뛰기]도 저장마다 다시 판정 (C.925 — 사용자 "튜토 끝나고 튜토리얼 건너뛰기 안사라짐": 마지막 안내('다음 할 일')를 닫아도 방 화면 그대로라 버튼을 다시 재지 않았다)
    if (tutSkipBtn && !canSkipTutorial()) tickTutorialSkip();
    // 도감 보상 (GDD 24-3): 같은 틀·같은 토스트. 기존 세이브는 처음 저장 때 이미 닿은 이정표를 한꺼번에
    showDexToasts(claimDexRewards(save), trackFaction(save));
    tickIdle(save); // 켜 둔 동안 대기 보상(95장 B1)을 쌓고 마지막 접속(정산) 시각을 지금으로 (GDD 24-1)
    // 마지막 화면 키 (GDD 19-3): 원정 흐름(배치 후 출발 ~ 결과 전) 안이면 원정, 아니면 방
    save.lastScreen = activeExp !== null && activeExp.phase !== 'ended' ? 'expedition' : 'room';
    // 저장 공간 부족 (C.70): 백업을 지워 썼거나 그래도 못 썼으면 한 번씩 알린다 (예전에는 말없이 진행이 사라졌다)
    const w = writeSlotSave(store, save, slot);
    if (w !== 'ok' && !storageWarned.has(w)) {
      storageWarned.add(w);
      showToast(w === 'freed'
        ? { eyebrow: '저장 공간', title: '공간이 부족해 백업을 지웠습니다', meta: '진행은 저장됐습니다. 설정 > 백업에서 내보내기를 해 두면 안전합니다.' }
        : { eyebrow: '저장 공간', title: '저장 공간이 가득 차 저장하지 못했습니다', meta: '설정 > 백업에서 내보내기를 하고 쓰지 않는 슬롯을 비우면 됩니다.' }, 0, 5200);
    }
    touchSlot(store, slot);
    cloud?.schedule(); // 로그인 중이면 클라우드에도 (묶어서, GDD 196장 3)
    tickCorner(); // 오른쪽 위 재화 칩 값 (GDD 14-4 v6.242, C.561)
  };
  const storageWarned = new Set<string>();
  // 새 버전 (GDD 184장 3, C.283): 처음 화면(게임 시작 전 — 슬롯·종족 고르기)이면 자동 다시 시작. 다시 시작 직전 저장은
  // 잠긴 흐름(전투·원정·연출) 밖에서만 — 그 안은 마지막 중간 저장에서 이어한다(저장 꼬임 방지)
  setUpdateHost({
    isPreGame: () => nav.top?.id === 'title' || nav.top?.id === 'species',
    saveNow: () => { if (nav.top && !nav.top.locked) persist(); },
  });
  /** 이어 하지 못한 모험 안내 한 줄 (GDD 192장 1, C.311 — text-style: 한 줄·'~다'): 시한 초과·새 버전이면 실패로 정산했다, 첫 모험 튜토리얼은 처음부터, 손상은 기록만 */
  const abandonNote = (r: { reason: AbandonReason; settled: boolean }): string => {
    if (r.reason === 'corrupt') return r.settled ? '저장된 모험이 손상돼 실패로 끝났습니다.' : '저장된 모험이 손상돼 이어 가지 못했습니다.';
    const why = r.reason === 'stale' ? `${BALANCE.provisional.expedition.resumeWindowMinutes}분 넘게 비워` : '새 버전이 나와';
    return r.settled ? `${why} 모험이 실패로 끝났습니다.` : `${why} 첫 모험을 처음부터 다시 합니다.`;
  };
  /** 이어 하지 못한 모험 알림 (C.709, 마스터AW 2026-12-08 — 사용자 "여기다가 알람 띄우지마. 그리고 저거 한 2~3초만 보여주면 되지"): 다른 알림과 같은 자리 토스트 2.5초.
   *  옛 방 오른쪽 위 한 줄(resumeNote — 재화 칩과 겹치고 계속 남음)·[확인] 창은 없앴다 */
  const ABANDON_TOAST_MS = 2500;
  const showAbandonCard = (r: { reason: AbandonReason; settled: boolean; exp: ExpeditionState | null }, _faction: FactionConfig): void => {
    const title = r.settled ? '모험 실패' : r.reason === 'corrupt' ? '모험 손상' : '첫 모험 다시';
    showToast({ eyebrow: title, title: abandonNote(r) }, 0, ABANDON_TOAST_MS);
  };
  /** 이어 하지 못한 모험 안내 한 줄. 다음 원정을 시작하면 지운다 */
  let resumeNote = '';
  /** 꺼 둔 동안 배고파졌으면 방에 처음 들어갈 때 한 번 말한다 (GDD 24-1) */
  let hungryGreet = false;
  /** 다시 열 때 꺼 둔 동안 (GDD 102-7): 방이 그려진 뒤 알림 띠 한 번 */
  let absence: AbsenceReport | null = null;
  /** 테스트 모드 적 설정 창의 지난 값 (C.457, 이 실행 동안) */
  /** 수련장 훈련 인형 창의 지난 고르기 (C.471 — 화면 상태만, 저장 안 함) */
  let lastPractice: TestArenaChoice | null = null;
  let lastArena: TestArenaChoice = { foeId: '', star: 1, streak: 0, floor: null, hpAttacks: null, attackAttacks: null, attackSeconds: null, attacks: true, immortal: false };
  /** 대기 모드 결과 (GDD 85장 6번): 다시 열 때 정산한 요약 — 방을 그린 뒤 한 번 보여 주고 비운다 */
  let idleReport: IdleAccrual | null = null;
  /** 방 안내(GDD 64·67장)를 잠시 미룬다: 귀환 결과 다음에 진화 연출이 뜰 차례면 연출이 끝나고 방으로 돌아올 때 띄운다 */
  let holdRoomGuides = false;
  /** 속성 스킨 획득 창 차례 (GDD 15절 '속성 스킨', C.850): 홈에 와서 받은 스킨 id — 방 안내 순서에서 하나씩 띄운다 */
  let skinUnlockQueue: string[] = [];
  let skinUnlockOpen = false;
  /** 안내 오버레이가 떠 있다 (방을 다시 그려도 겹쳐 띄우지 않는다) */
  let guideOpen = false;

  /** 튜토리얼 보상 노란 알림이 떠 있는 시간 — 그동안 다음 안내 카드를 미룬다 (GDD 13-5 v6.335, C.624) */
  const TUTORIAL_REWARD_TOAST_MS = 2600;
  /** 튜토리얼 회복 안내가 진행 중이다 (GDD 123장 5 수정 v5.280, C.199) */
  let recoverOpen = false;
  /** 회복 안내 먹이 카드: 먹인 순간 각본 값(배부름·체력 가득)을 넣는다 (방 onFed, GDD 132장 3) */
  let recoverFedHook: (() => void) | null = null;

  /** 튜토리얼 보상 노란 알림 (GDD 13-5 v6.335 사용자 "그 노란 창으로 띄우고 음식 줘" — 획득 알림 규칙의 예외): 알림이 뜨는 순간 가방에 넣는다. 줄 차례가 아니면 아무것도 안 함 */
  //  다음 안내 카드는 알림이 사라진 뒤에 띄운다(TUTORIAL_REWARD_TOAST_MS) — 맨 위 가운데 알림을 다음 카드가 덮지 않게. 띄웠으면 true
  function cureRewardToast(s: SaveData): boolean {
    if (!grantCureReward(s)) return false;
    persist();
    showToast({ eyebrow: '빈사 치료 보상', title: cureRewardText(), center: true }, 0, TUTORIAL_REWARD_TOAST_MS);
    return true;
  }
  function firstMealToast(s: SaveData, faction: FactionConfig): boolean {
    const got = grantFirstMealReward(s);
    if (!got) return false;
    persist();
    const each = BALANCE.provisional.tutorialRecover.rewardEach;
    showToast({ eyebrow: '첫 식사 보상', title: `모든 일반 ${faction.nestActionsShort?.feed ?? faction.foodGroupName} +${each}`, meta: got.map(([f]) => faction.foodNames[f]).join(' · '), center: true }, 0, TUTORIAL_REWARD_TOAST_MS);
    return true;
  }

  /**
   * 튜토리얼 원정 뒤 회복 안내 (GDD 123장 5 수정 v5.280, C.199 · 129-2 2, C.206 · 144장 4, C.223): 카드 4장(GDD 193장 8, C.304 — 옛 7장)을 순서대로. 건너뛰기 없음.
   * 카드는 눌러야 할 버튼을 가리키기만 하고, 사용자가 원래 조작으로 해야 [다음]이 켜진다(행동을 대신 해 주는 버튼 없음).
   * 빈사 설명·가방 열기(구급상자 지급) → 구급상자 [사용] → 방 → (월드맵 물건 → 월드맵 →) 온천 들어가기(80%, 튜토리얼 온천 10초 — GDD 145장 1) → 방 → 먹이 주기 → '다음 할 일'.
   * 껐다 켜면 세이브 값에서 이어 간다(recoverStep). 띄웠으면 true
   */
  function runRecover(faction: FactionConfig): boolean {
    if (!save || recoverOpen || guideOpen) return false;
    const s = save;
    const start = recoverStep(s);
    if (!start) return false;
    cureRewardToast(s); // 빈사를 고친 뒤 '빈사가 풀렸다' 카드를 닫기 전에 껐다 켰으면 여기서 치료제 보상 알림 (GDD 245장 9 · 13-5 v6.335)
    recoverOpen = true;
    const props = roomOf(faction).props;
    const wm = worldMapOf(faction); // 온천 = 월드맵 장소 (GDD 153장 1)
    const HH = BALANCE.provisional.nest.homeHp;
    const TR = BALANCE.provisional.tutorialRecover;
    const pct = (x: number) => String(Math.round(x * 100));
    const vars = {
      chestName: props.chest, spaName: wm.places.spa, worldMapName: wm.name, dyingPct: pct(BALANCE.provisional.nest.care.dying.hpFraction), spaToPct: pct(TR.spaTo),
      spaHpPct: pct(HH.tutorialSpa.hpPerSecond), spaFullness: String(HH.tutorialSpa.fullnessPerSecond), spaCond: String(HH.tutorialSpa.conditionPerSecond), spaNormalSec: String(Math.round(1 / HH.spa.hpPerSecond)), // 튜토리얼 온천 10초 · 평소 약 20초 (GDD 164장 1)
      idleHpPct: pct(HH.idlePerMinute), // 옛 7/7 '회복 끝' 문구용(193장 8 에서 카드 삭제) — 주석 안에 묻혀 빠져 있어 카드가 빈 채 멈췄다 (GDD 155장 2)
      foodName: faction.foodNames[BALANCE.provisional.tutorialRecover.food], foodId: TR.food, nestName: faction.nestName, // '방' = 종족 이름 (GDD 176장 9)
      fullnessNow: '', // 배부름 카드 지금 값 — 카드를 띄울 때 채운다 (GDD 241-B 5)
    };
    const toRoom = () => {
      if (nav.top?.id !== 'room') nestScreen();
      else nav.top.render();
    };
    const onRoomRender = () => { if (nav.top?.id === 'room') nav.top.render(); }; // 지급한 먹이 개수가 독에 보이게
    const EPS = 1e-6;
    // 카드마다 (GDD 129-2 2): 카드는 눌러야 할 버튼만 가리킨다 — act = 원래 게임 조작으로 할 것(하기 전에는 [다음] 잠김), show = 카드가 뜰 때 지급, next = [다음] 뒤 할 일
    // 실제 조작: 가방 열기 → 구급상자 카드 눌러 [사용] → 월드맵 → 온천 → 먹이 주기. [다음]만으로 넘어가는 것은 설명 카드뿐
    const spaWay = '.bha-prop--outside, .bha-worldmap [data-place="spa"]'; // 방 → 월드맵 → 온천 (GDD 153장 1, 157장 4 단계 안내)
    // 썼으면 물건 창을 닫는다 (C.214): 시작 구급상자 3개(C.211)라 쓰고도 남아 창이 그대로 떠 있었고, 기기 초점이 창 안(닫기·흐린 [사용])에 갇혀 카드 [다음]으로 못 갔다
    const closeItemWhen = (done: boolean): boolean => {
      if (done) document.querySelector<HTMLButtonElement>('.bha-itemdialog .bha-itemmodal__close')?.click();
      return done;
    };
    let fedAt = s.nest.lastFedAt;
    let soaked = false;
    let inSpa = false;
    const steps: Record<string, { act?: TutorialAct; show?: () => void; next?: (go: () => void) => void; skip?: () => boolean }> = {
      // 빈사 설명 + 가방 열기를 한 카드로 (GDD 193장 8, C.304 — 옛 '빈사'·'치료' 2장)
      dying: {
        show: () => { recoverGrantBag(s); persist(); openChestAtConsumables(); }, // 가방을 열면 소모품 칸부터
        // 가방이 열리면 [다음] 없이 바로 다음 카드(가방 안 구급상자 옆 안내)로 — 가방 화면에 '열어 보자' 카드가 남아 목록을 덮지 않게 (GDD 182장 1)
        act: { selector: '.bha-prop--chest', autoFinish: true, done: () => nav.top?.id === 'chest' },
      },
      // 구급상자 다음은 방에서 온천 카드 (GDD 144장 4 — 방에서 포션 마시는 단계 삭제)
      // 빈사 치료 보상 (GDD 245장 9 · 13-5 v6.335): '빈사가 풀렸다!' 카드 [다음] 뒤 노란 알림 '빈사 치료 보상 — …' 이 뜰 때 치료제·회복 물건을 넣는다 (그 전엔 가방에 없음 · 옛 '가방에 회복 물건' 알림 대체)
      cure: { skip: () => !s.nest.collapsed, act: { selector: '[data-item="med-cure"]', done: () => {
        return closeItemWhen(!s.nest.collapsed); // 썼으면 물건 창을 닫는다 (C.214)
      } }, next: (go) => {
        toRoom();
        if (cureRewardToast(s)) holdInput(TUTORIAL_REWARD_TOAST_MS, go);
        else go();
      } },
      'to-spa': {
        // 온천에 들어가면(원래 조작, 방 → 월드맵 → 온천 단계 안내 — GDD 157장 4) 실제 시간으로 찬다 (GDD 139장 2 — 10초에 가득이라 시간을 흘리는 연출 없이 막대가 실시간으로 차오름).
        // 체력이 spaTo 에 닿으면 [다음]. 배부름이 먼저 바닥나 나왔으면 각본 값 spaTo 까지 채운다
        // GDD v6.005: 튜토리얼 온천은 가득 차는 순간 바로 나간다(머묾 0) — 카드 [다음] 없이 '체력이 가득 찼다!' 알림과 함께 걸어 나가 방으로
        act: { selector: `${spaWay}, .bha-spa__actor`, autoFinish: true, done: () => {
          if (soaked) return true;
          if (!s.nest.spa) {
            if (!inSpa) return false;
            if (homeHp(s).fraction < TR.spaTo - EPS) setHomeHpOf(s, TR.spaTo);
            persist();
            return (soaked = true);
          }
          if (nav.top?.id !== 'spa') return false;
          inSpa = true;
          return (soaked = previewHomeHp(s.nest, Date.now()).fraction >= TR.spaTo - EPS);
        } },
        // C.274 (GDD 180장 2 보충): 가득 차도 튜토리얼 온천은 저절로 나가지 않으므로, '온천' 카드 [다음] 에서 걸어 나가 방으로 (옛 '쉬기' 카드는 193장 8 에서 삭제)
        next: (go) => {
          showToast({ eyebrow: wm.places.spa, title: '체력이 가득 찼습니다!', center: true }, 0, 2000);
          const leave = () => { spaLeave(s); persist(); nestScreen(); go(); };
          if (!spaExitFx(leave)) leave();
        },
      },
      // 배부름 카드 (GDD 241-B 5): 지금 배부름 수치를 먼저 보여 준다 — 설명 카드([다음]), 펼친 먹이 줄 없이 방에서
      fullness: { show: () => toRoom() },
      feed: {
        // 먹인 순간(방 onFed) 각본 값을 넣어, 방 막대가 약 1초에 걸쳐 그 값까지 차는 걸 보여 준다 (GDD 132장 3)
        show: () => { grantRecoverFood(s); fedAt = s.nest.lastFedAt; recoverFedHook = () => recoverFeedDone(s, false); persist(); onRoomRender(); },
        // 먹는 연출(막대 차오름) 동안 창을 숨기고, 끝나면 같은 카드가 결과 '배가 든든해졌다.'로 바뀐다(GDD 13-5 ⑤ — 사용자 v6.335 "튜토창으로 설명하고") → [다음] 뒤 첫 식사 보상 알림.
        // 옛 결과 카드 '회복 끝'은 193장 8(C.304)에서 삭제 — '방에서 쉬어도 체력이 찬다'는 도움말 방 화면 요약으로
        act: { selector: `.bha-homedock__carebtn--feed, .bha-homedock__food[data-food="${TR.food}"]`, done: () => {
          if (s.nest.lastFedAt === fedAt) return false;
          if (recoverFedHook) recoverFeedDone(s, false); // 훅을 못 탔으면(다른 길로 먹임) 여기서 — 첫 식사 보상은 받을 차례로만
          recoverFedHook = null;
          persist();
          return true;
        } },
        // 끝나면: 펼친 먹이 줄이 남아 있으면 닫는다 — 옛 '회복 끝' 카드가 하던 일 (GDD 162장 2)
        next: (go) => {
          document.querySelector<HTMLButtonElement>('.bha-homedock__carebtn--feed[aria-expanded="true"]')?.click();
          // 첫 식사 보상 (GDD 241-B 5 · 13-5 v6.335): 노란 알림 '첫 식사 보상 — 모든 일반 먹이 +3' 이 뜰 때 일반 먹이 6종 각 rewardEach 개를 넣는다
          const shown = firstMealToast(s, faction);
          onRoomRender(); // 받은 먹이 개수가 독에 보이게
          if (shown) holdInput(TUTORIAL_REWARD_TOAST_MS, go);
          else go();
        },
      },
    };
    /** 투명한 막(recover-wait)으로 ms 동안 터치·기기 버튼을 받지 않다가 then */
    const holdInput = (ms: number, then: () => void): void => {
      const hold = el('div', 'bha-tut is-script is-nodim');
      hold.dataset.tutorial = 'recover-wait';
      getOverlayHost().append(hold);
      const offHold = registerLayer(hold, () => {});
      window.setTimeout(() => {
        offHold();
        hold.remove();
        then();
      }, ms);
    };
    const ids = RECOVER_SCENES.map((x) => x.id);
    // 이어 가기: 빈사 = 처음, 온천 = 방에서 온천 카드, 먹이 = 방에서 배부름 카드(GDD 241-B 5 — 먹이 카드 앞)
    const first = start === 'dying' ? 0 : start === 'spa' ? ids.indexOf('to-spa') : ids.indexOf('fullness');
    const show = (i: number): void => {
      const scene = RECOVER_SCENES[i];
      if (!scene) {
        recoverOpen = false;
        persist();
        runGuide('first-run-room', faction);
        return;
      }
      const st = steps[scene.id] ?? {};
      if (st.skip?.()) return show(i + 1);
      st.show?.();
      tutorialOverlay(faction, {
        scenes: [scene], name: 'recover', pauseLabel: null, finishLabel: '다음', vars: { ...vars, fullnessNow: String(Math.round(fullnessOfNest(s.nest))) }, // 배부름 카드는 지금 값 (GDD 241-B 5)
        script: { step: `회복 안내 ${i + 1} / ${RECOVER_SCENES.length}`, act: st.act },
        onFinish: (status) => {
          if (status !== 'completed') {
            recoverOpen = false;
            return;
          }
          // 화면이 바뀐 뒤 대상 위치를 잰다. 그 틈에도 투명한 막으로 누름을 막는다 — 틈에 다른 버튼(상점 등)을 누르면 다음 카드가 대상 없는 화면에 떠 갇혔다 (C.214)
          const go = () => holdInput(450, () => show(i + 1));
          if (st.next) st.next(go);
          else go();
        },
      });
    };
    {
      // 방은 이미 그려졌다. 앞선 알림(튜토리얼 달성 등)이 맨 위에서 다 사라진 뒤 첫 카드 (GDD 129장 3 — 알림이 카드를 가리지 않게, 최대 약 10초)
      // 기다리는 동안은 투명한 막이 방을 덮어 누름(터치·기기 ✓)을 받지 않는다 — 다른 화면으로 가 버리지 않게
      const hold = el('div', 'bha-tut is-script is-nodim');
      hold.dataset.tutorial = 'recover-wait';
      getOverlayHost().append(hold);
      const offHold = registerLayer(hold, () => {});
      let quiet = 0;
      let tries = 0;
      const wait = (): void => {
        quiet = document.querySelector('.bha-toast') ? 0 : quiet + 1;
        if (quiet < 2 && ++tries <= 40) return void window.setTimeout(wait, 250);
        offHold();
        hold.remove();
        show(first);
      };
      wait();
    }
    return true;
  }

  /** 처음 켰을 때 홈 안내가 떠 있다 (GDD 131장, C.207) */
  let homeIntroOpen = false;
  /** 첫 모험 강제 중 (GDD 131장 2): 방은 월드맵 물건(모험 문)만, 월드맵은 모험만 */
  let forceAdventure = false;
  const FORCE_HINT = { eyebrow: '튜토리얼', title: '먼저 모험을 떠나자', meta: '' };

  /** 홈 안내 카드 (GDD 131장 1): 첫 카드 + 방에 실제로 있는 물건·독 버튼(대상이 화면에 없으면 뺀다). 이름은 종족 설정에서 */
  function homeIntroScenes(faction: FactionConfig): { scenes: TutorialScene[]; vars: Record<string, string> } {
    const props = roomOf(faction).props;
    const mk = marketOf(faction);
    const wm = worldMapOf(faction);
    const care = (['feed', 'sleep'] as const).map((a) => faction.nestActionsShort?.[a] ?? faction.nestActions[a]).join('·'); // 교감 버튼 삭제 (C.914)
    const vars = {
      outsideName: props.outside, adventureName: wm.places.adventure, towerName: wm.places.tower, altarName: props.altar, bookName: props.book, chestName: props.chest, marketName: mk.name, worldName: wm.name, careNames: care,
    };
    const shown = (sc: TutorialScene) => sc.targets.some((t) => document.querySelector(t.slice(1)) !== null);
    const scenes: TutorialScene[] = [{ id: 'intro', ...HOME_INTRO.intro }, ...HOME_INTRO.items.filter(shown)]; // 3장 (GDD 193장 8): 방·상태·체력 → 돌보기 → 첫 모험
    return { scenes, vars };
  }

  /**
   * 처음 켰을 때 홈 안내 → 첫 모험 강제 (GDD 131장, C.207): 새 세이브(첫 원정 전)의 첫 방. 회색 덮개·건너뛰기 없음.
   * 카드마다 [다음] → 마지막 카드 = 월드맵 물건만 켜고 나머지 방 버튼 흐린 잠김, 월드맵은 모험만. 실제 버튼을 눌러 떠나면 끝(본 것으로 저장).
   * 뒤로 = 짧은 안내. 띄웠으면 true
   */
  function runHomeIntro(faction: FactionConfig): boolean {
    if (!save || homeIntroOpen || guideOpen || birthOpen || recoverOpen) return false;
    const s = save;
    if (!guidePending(s.help, 'home-intro') || !firstRunPending(s)) return false;
    homeIntroOpen = true;
    const intro = homeIntroScenes(faction);
    // 맨 앞 = 네루 환영 인사 (GDD 13-2, C.918): 새 세이브 첫 진입(홈 안내 차례)에만 — 다시 보기엔 없음. 대사 = lines.json welcome.*
    const scenes: TutorialScene[] = [{ id: 'welcome', ...HOME_INTRO.welcome }, ...intro.scenes];
    const vars = intro.vars;
    const total = scenes.length + 1;
    const show = (i: number): void => {
      const scene = scenes[i];
      if (scene) {
        tutorialOverlay(faction, {
          scenes: [scene], name: 'home-intro', pauseLabel: null, finishLabel: '다음', vars,
          script: { step: `홈 안내 ${i + 1} / ${total}`, onPrev: i > 0 ? () => show(i - 1) : undefined }, // [이전] (GDD 229장 1)
          onFinish: (st) => (st === 'completed' ? show(i + 1) : void (homeIntroOpen = false)),
        });
        return;
      }
      // 마지막: 첫 모험 강제 — 방을 잠금 모습으로 다시 그리고, 실제 버튼(월드맵 물건 → 모험)을 눌러 떠나야 끝난다
      forceAdventure = true;
      if (nav.top?.id === 'room') nav.top.render();
      const go = '.bha-prop--outside, .bha-worldmap [data-place="adventure"]';
      // 월드맵 물건 → 모험, 누를 때마다 카드·강조가 따라간다 (GDD 132장 1)
      const last = { ...HOME_INTRO.last, targets: go.split(', ').map((x) => `@${x}`) };
      window.setTimeout(() => tutorialOverlay(faction, {
        scenes: [last], name: 'home-intro', pauseLabel: null, finishLabel: '다음', vars,
        script: { step: `홈 안내 ${total} / ${total}`, act: { selector: go, autoFinish: true, done: () => nav.top !== undefined && nav.top.id !== 'room' && nav.top.id !== 'worldmap' } },
        onFinish: () => {
          forceAdventure = false;
          homeIntroOpen = false;
          markGuideDone(s.help, 'home-intro');
          persist();
        },
      }), 300); // 잠금 모습으로 다시 그린 뒤 대상 위치를 잰다
    };
    show(0);
    return true;
  }

  /** 해금 안내 카드 순서 = 해금 표 순서 (GDD 241-0) */
  const UNLOCK_GUIDE_ORDER: TextGuideId[] = ['hogyoku-appear', 'hogyoku-resonance', ...FEATURE_IDS.map((id) => UNLOCK_GUIDES[id])]; // 붕옥 등장 컷이 먼저 (GDD 243장 1)

  /** 한 번만 뜨는 안내 (C.120): 띄울 차례면 띄우고 본 것으로 저장. 띄웠으면 true */
  function runGuide(id: TextGuideId, faction: FactionConfig, o: { finishLabel?: string; pauseLabel?: string; onDone?: () => void } = {}): boolean {
    if (!save || guideOpen || !guidePending(save.help, id)) return false;
    guideOpen = true;
    showGuide(faction, id, { ...o, onDone: () => {
      guideOpen = false;
      finishGuide(save!, id); // 튜토리얼 끝(first-run-room)이면 그 직전까지 멈춘 시계로 정산한 뒤 끝낸다 (GDD 13-5 v6.200)
      persist();
      o.onDone?.();
    } });
    return true;
  }

  /** 해금 안내 카드 (GDD 241-0, C.394): 방에 돌아왔을 때 띄울 차례인 것을 표 순서대로 하나씩 이어서 — 장비 → 타일 → 출정품 → 본능 수련 → 번호 쟁탈전 → 펫 */
  function runUnlockGuides(faction: FactionConfig): boolean {
    for (const id of UNLOCK_GUIDE_ORDER) {
      if (id === 'unlock-gear') {
        if (runGearGuide(faction)) return true;
        continue;
      }
      if (runActedGuide(id, faction)) return true;
    }
    return false;
  }

  /**
   * 해금·타일 안내 = 따라 하기 (GDD 13-6 v6.568, C.854 — 사용자 2026-12-14 "합성이랑 이런거 초반 튜토처럼 직접 유도하고"):
   * 실제 버튼(가방 → 탭 → 합성 …)을 강조하고 직접 눌러 넘어간다 (actGuide.ts, 길은 guides.json stages). 타일 합성 장이 뜰 때 같은 타일 3장이 없으면 1번만 준다(tileGuideSynthTile, provisional)
   */
  function runActedGuide(id: TextGuideId, faction: FactionConfig): boolean {
    if (!save || guideOpen || !guidePending(save.help, id)) return false;
    const s = save;
    guideOpen = true;
    const feature = FEATURE_IDS.find((f) => UNLOCK_GUIDES[f] === id);
    runActGuide(faction, id, {
      label: feature === 'tiles' ? '타일 안내' : feature ? `${featureName(faction, feature)} 안내` : id.startsWith('hogyoku') ? '붕옥 안내' : '안내',
      onShow: (sceneId): Record<string, string> | void => {
        if (id === 'tile-intro' && sceneId === 'synth') {
          const t = tileGuideSynthTile(s);
          persist();
          return t ? { synthTile: t } : {};
        }
        if (id === 'tile-intro' && sceneId === 'result') {
          const made = document.querySelector<HTMLElement>('.bha-tsynth[data-synthed]')?.dataset.synthed;
          return made ? { synthMade: made } : {};
        }
      },
      onDone: () => {
        guideOpen = false;
        finishGuide(s, id);
        persist();
        window.setTimeout(() => { if (nav.top?.id === 'room') runUnlockGuides(faction); }, 250);
      },
    });
    return true;
  }

  /**
   * 우라하라 첫 마주침 안내 (GDD 5-5 v6.333, C.618 — 사용자 "처음 조우할 때 … 홈으로 돌아오면 우라하라 상점에 관한 설명 튜토리얼로 진행"): 처음 마주친 모험에서 돌아와 방에 오면 한 번.
   * 카드 1 = 실제 조작(단계: 방 월드맵 물건 → 월드맵 시장 → 시장 우라하라, 강조가 지금 화면 대상을 따라감) — 우라하라 창이 열리면 저절로 다음,
   * 카드 2 = 품목·첫 방문 반값·떠나는 시간 설명. 이미 떠났으면 안내 없이 본 것으로(첫 방문 품목도 그 방문과 함께 끝). 한 번만(help.guides 'wanderer-intro')
   */
  function runWandererGuide(faction: FactionConfig): boolean {
    if (!save || guideOpen || !guidePending(save.help, 'wanderer-intro')) return false;
    const s = save;
    const finish = (): void => {
      guideOpen = false;
      markGuideDone(s.help, 'wanderer-intro');
      persist();
    };
    if (!wandererHere(s)) {
      finish();
      return false;
    }
    guideOpen = true;
    const scenes = GUIDES['wanderer-intro'];
    const acts: Record<string, TutorialAct | undefined> = {
      go: { selector: '.bha-prop--outside, .bha-worldmap [data-place="market"], [data-spot="wanderer"]', autoFinish: true, done: () => nav.top?.id === 'wanderer' },
    };
    const show = (i: number): void => {
      const scene = scenes[i];
      if (!scene || !wandererHere(s)) return finish();
      if (scene.id === 'go' && nav.top?.id === 'wanderer') return show(i + 1);
      tutorialOverlay(faction, {
        scenes: [scene], name: 'wanderer-intro', pauseLabel: null, finishLabel: i === scenes.length - 1 ? '알겠어요' : '다음', vars: guideVars(faction),
        script: { step: `우라하라 안내 ${i + 1} / ${scenes.length}`, act: acts[scene.id] },
        onFinish: (status) => {
          if (status !== 'completed') return finish();
          window.setTimeout(() => show(i + 1), 500); // 우라하라 창이 다 그려진 뒤
        },
      });
    };
    show(0);
    return true;
  }

  /**
   * 장비 해금 안내 = 따라 하기 (GDD 243장 3): ① 가방을 눌러 장비 탭 열기 ② 받은 낡은 방어구를 [착용](방어구 칸이 차면 [다음] — 무기는 고유 무기, C.583) ③ 강화 설명.
   * 실제 조작 카드(TutorialAct) — 그동안 눌러도 되는 것은 가방·장비 카드·상세 창뿐. 낄 장비가 없는 종류는 기다리지 않는다(보관함이 가득이라 못 받은 옛 세이브)
   */
  function runGearGuide(faction: FactionConfig): boolean {
    if (!save || guideOpen || !guidePending(save.help, 'unlock-gear')) return false;
    const s = save;
    guideOpen = true;
    const scenes = GUIDES['unlock-gear'];
    const worn = (): boolean => (['armor'] as const).every((k) => s.shared.gear.equipped[k] !== null || !s.shared.gear.items.some((it) => it.kind === k));
    const acts: Record<string, TutorialAct | undefined> = {
      open: { selector: '.bha-prop--chest', autoFinish: true, done: () => document.querySelector('.bha-equip-page') !== null },
      wear: { selector: '.bha-equip-page .bha-eqright .bha-itemcard, .bha-equip-page .bha-eqslot[data-slot], .bha-itemdialog, .bha-prop--chest', done: worn }, // 가방을 닫아 버려도 다시 열 수 있게 가방도
    };
    const finish = (): void => {
      guideOpen = false;
      markGuideDone(s.help, 'unlock-gear');
      persist();
      window.setTimeout(() => { if (nav.top?.id === 'room') runUnlockGuides(faction); }, 250);
    };
    const show = (i: number): void => {
      const scene = scenes[i];
      if (!scene) return finish();
      // 이미 한 단계는 건너뛴다 (가방이 이미 열려 있음 · 이미 다 낌)
      if (scene.id === 'open' && document.querySelector('.bha-equip-page')) return show(i + 1);
      if (scene.id === 'wear' && worn() && i > 0) return show(i + 1);
      if (scene.id === 'open') openChestAtGear();
      tutorialOverlay(faction, {
        scenes: [scene], name: 'unlock-gear', pauseLabel: null, finishLabel: i === scenes.length - 1 ? '알겠어요' : '다음', vars: guideVars(faction),
        script: { step: `장비 안내 ${i + 1} / ${scenes.length}`, act: acts[scene.id], skip: true }, // C.928 (검수504 8번): 타일·전투 소모품 따라 하기처럼 [건너뛰기]
        onFinish: (status) => {
          if (status !== 'completed') return finish();
          window.setTimeout(() => show(i + 1), 300);
        },
      });
    };
    show(0);
    return true;
  }

  /** 첫 시작 탄생 연출이 재생 중이다 (GDD 74장, C.126) */
  let birthOpen = false;
  /** 새 세이브가 방에 처음 들어올 때 한 번: help.guides['birth'] 가 pending 이면 재생하고 본 것으로 저장. 연출이 없는 종족은 바로 본 것으로 */
  function runBirth(faction: FactionConfig): void {
    if (!save || birthOpen || !guidePending(save.help, 'birth')) return;
    const room = () => root.querySelector<HTMLElement>('.bha-room');
    const h = playBirth(faction, {
      onReveal: () => {
        const r = room();
        r?.classList.remove('is-birthing');
        r?.classList.add('is-born');
        window.setTimeout(() => room()?.classList.remove('is-born'), 800);
      },
      onDone: () => {
        birthOpen = false;
        // 연출 끝 → 홈 안내가 뜰 때까지 입력을 막는다 (GDD 176장 5: 틈에 ✓ 가 월드맵을 열던 문제). 안내 레이어는 runHomeIntro 안에서 바로 등록된다
        const release = blockInput();
        window.setTimeout(() => {
          try {
            if (nav.top?.id === 'room') runHomeIntro(faction); // 탄생 연출 뒤 홈 안내 (GDD 131장)
          } finally {
            release();
          }
        }, 300);
        if (!save) return;
        markGuideDone(save.help, 'birth');
        persist();
      },
    });
    if (!h) {
      markGuideDone(save.help, 'birth');
      persist();
      return;
    }
    birthOpen = true;
    room()?.classList.add('is-birthing');
  }

  /** 원정 중간 저장 (GDD 14-1). 끝난 원정은 저장하지 않는다 (recordExpedition 이 영역을 비운다) */
  const saveProgress = (exp: ExpeditionState) => {
    if (!save || exp.phase === 'ended') return;
    if (exp.raid) return; // 토벌전 (C.566): 중간 저장 없음 — 원정 이어하기로 정산되면 안 된다(정산은 특수던전)
    save.activeExpedition = serializeExpedition(exp, 1); // 배속은 C.118 에 삭제 — 늘 1 (GDD 62장, 세이브 형식은 그대로)
    persist();
  };

  /** 도움말에 쓸 종족: 세이브가 있으면 그 종족, 없으면(시작 화면) 등록된 첫 종족 */
  const helpFaction = (): FactionConfig => (save ? trackFaction(save) : FACTIONS[0]!);

  /** 첫 전투 직전 튜토리얼 (GDD 14-2): 아직 안 봤을 때만. 끝내거나 건너뛰면 본 것으로 저장한다 */
  const tutorialFor = () =>
    save && shouldAutoShowTutorial(save.help)
      ? { onDone: () => { markTutorialSeen(save!.help); persist(); } }
      : undefined;

  /** 도움말을 연다. 튜토리얼 다시 보기는 체험 전투(기록 없음)에서 튜토리얼을 다시 연다 */
  function openHelp(screen: HelpScreenId | undefined, canReplay: boolean, onClose: () => void = () => {}): void {
    const faction = helpFaction();
    // canReplay 가 false 면(원정 화면: 시간이 흐르는 화면 위에서 체험 전투로 갈아타지 않는다) 다시 보기는 숨긴다
    // 첫 걸음 목표 (GDD 100장 #80): ··· 메뉴의 '튜토리얼' 대신 도움말 머리 [목표] — 세이브가 있고 화면을 바꿔도 되는 곳에서만
    const s = save;
    // 목표 화면 뒤로 = 연 도움말로 다시 (C.666 — 옛: 도움말을 건너뛰고 그 밑 화면으로 두 단계 갔다)
    const onGoals = canReplay && s ? () => nav.push({ id: 'tutorials', beforeBack: () => queueMicrotask(() => openHelp(screen, canReplay, onClose)), render: () => { setBgm('nest'); tutorialGoalsView(root, trackFaction(s), s, () => tutorialDemo(trackFaction(s))); root.scrollTop = 0; } }) : undefined;
    helpOverlay(faction, { screen, onClose, onReplayTutorial: canReplay ? () => tutorialDemo(faction) : undefined, replays: canReplay ? guideReplays(faction) : undefined, onGoals });
  }

  /** 안내 다시 보기 (GDD 64장 3번·67장 4번): 첫 원정 안내(걷기·조우 → 흡수 4갈래 → 다음 할 일), 타일 안내(받은 타일 → 덱·배치·조합 → 뽑기)는 타일이 열린 뒤에만 */
  function guideReplays(faction: FactionConfig): { label: string; run: () => void }[] {
    const chain = (ids: (TextGuideId | SceneGuideId)[]) => () => {
      const next = (i: number): void => {
        if (i < ids.length) showGuide(faction, ids[i]!, { finishLabel: i === ids.length - 1 ? '닫기' : '다음 안내', replay: true, onDone: () => next(i + 1) });
      };
      next(0);
    };
    const out = [{ label: '첫 모험 안내', run: chain(['first-run', 'first-absorb', 'first-run-room']) }];
    // 홈 안내 다시 보기 (GDD 131장 3): 방에서 연 도움말일 때만(대상이 방 버튼) — 설명 카드만, 강제 없음
    if (nav.top?.id === 'room') out.unshift({ label: '홈 안내', run: () => {
      const { scenes, vars } = homeIntroScenes(faction);
      tutorialOverlay(faction, { scenes, name: 'home-intro', pauseLabel: null, finishLabel: '닫기', vars, replay: true, onFinish: () => undefined });
    } });
    if (faction.birthFx) out.push({ label: '탄생 연출', run: () => void playBirth(faction) });
    if (save && tilesUnlocked(save)) out.push({ label: '타일 안내', run: chain(['tile-intro', 'tile-draw']) }); // 'tile-plan'(길 배치판 안내)은 뺌 — 미로 모험엔 배치판이 없다 (C.720)
    // 해금 안내 다시 보기 (GDD 241-0): 열린 것만
    if (save) for (const id of FEATURE_IDS) {
      const g = UNLOCK_GUIDES[id];
      if (g !== 'tile-intro' && featureUnlocked(save, id)) out.push({ label: `${featureName(faction, id)} 안내`, run: chain([g]) });
    }
    return out;
  }

  /** 튜토리얼 다시 보기: 연습 상대 하나와의 체험 전투를 튜토리얼과 함께 연다. 결과는 기록하지 않는다 */
  function tutorialDemo(faction: FactionConfig): void {
    open('tutorial-demo', () => runTutorialDemo(faction), true);
  }

  function runTutorialDemo(faction: FactionConfig): void {
    // 체험 전투의 적 = 내 단계의 권장 난이도 ★ (GDD 32-1)
    const star = recommendedDifficulty(save?.evolution.tierIndex ?? 0);
    const enemy = enemyAtDifficulty(ENEMIES.find((e) => e.class === 'normal' && !e.testOnly) ?? ENEMIES[0]!, star);
    const params = save ? buildCombatParams(save.build, faction.id) : undefined;
    if (save && params) {
      applyEvolutionToParams(params, save.evolution, faction.id, statBonusOf(save).total, save.training.completed, hogyokuDamageOfSave(save));
      if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(save.nest, save.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
      applyDifficultyToParams(params, star);
      params.liberationStartGauge = liberationStartGaugeOf();
    }
    // 다시 보기도 첫 원정 첫 전투와 같은 각본 전투 (GDD 123장 5, C.199 — 옛 '직접 해 보기' 대체)
    const s = createCombat(Math.floor(Math.random() * 2 ** 32), { enemy, params, script: newCombatScript(faction.tutorial?.blockFamily) }); // 각본 블록 계열 = 종족 설정 (GDD 13절 v6.243, C.562)
    setBgm('battle');
    battleView(root, faction, s, {
      tierIndex: save ? artTierIndexOf(save) : undefined,
      ...(save ? battleBasis(save) : {}),
      skinId: save ? artSkinOf(save) : undefined,
      notice: '튜토리얼 체험 전투 (기록되지 않음)',
      tutorial: { onDone: () => { if (save) { markTutorialSeen(save.help); persist(); } } },
      onQuit: () => nav.pop(),
      onEnd: () => nav.pop(),
    });
  }

  // ── 시작 화면·슬롯 (Q-3) ──
  // C.178 (GDD 103장): 시작 화면·종족 고르기에서 연 설정은 공통만, 게임 안(방)에서 연 설정은 [공통]/[이 슬롯]. 저장 안 하고 뒤로면 설정 화면이 먼저 묻고 onBack
  /** [이름·성별 바꾸기]에서 돌아올 때 설정을 기타 탭으로 다시 연다 (C.326) — 한 번 쓰고 비운다 */
  let settingsReturnTab: 'etc' | null = null;
  const settingsOpener = (inGame: boolean) => () => {
    settingsReturnTab = null;
    open('settings', () => void settingsView(root, {
      tab: settingsReturnTab ?? undefined,
      onHelp: () => openHelp(undefined, true),
      onBackup: inGame && !testOn ? () => open('backup', () => backupView(root, save, persist, { slot, onApplied: reloadSlot })) : undefined,
      onIdentity: inGame && save ? editIdentity : undefined, // 설정 > 기타 [이름·성별 바꾸기] (GDD 199장 7)
      onBack: () => nav.pop(),
      commonOnly: !inGame,
      cloud: cloudUi, // 로그인·클라우드 세이브 줄 (GDD 196장) — 처음 화면 설정에서도 (새 기기에서 가져오기)
    }));
  };

  /** 슬롯 설정 (GDD 103장 5): 이 슬롯 세이브의 settings 를 설정 화면·실제 값에 건다. 슬롯을 열 때마다, 시작 화면이면 푼다 */
  function bindSlotSettings(): void {
    const n = slot;
    setSlotSettingsHost(save && n !== 0 ? {
      label: `슬롯 ${n}`,
      read: () => parseSlotSettings(save?.settings),
      write: (s) => {
        if (!save) return;
        save.settings = s as Record<string, boolean | number> | null;
        persist();
      },
      identity: { read: () => ({ name: save?.name ?? null, gender: save?.gender ?? DEFAULT_GENDER }) },
    } : null);
    setActiveGender(save?.gender);
    applySettingsNow();
  }

  /** 가져오기·되돌리기가 끝난 뒤: 그 슬롯을 저장소에서 다시 읽어 방으로 */
  function reloadSlot(): void {
    enterSlot(slot);
  }

  /** 시작 화면으로: 스택을 비우고 처음 화면 하나만 남긴다 */
  function titleScreen(note = ''): void {
    setBgm('nest');
    save = null;
    dress(null);
    slot = 0;
    bindSlotSettings();
    activeExp = null;
    rotate = IDLE;
    renderRotateCard();
    armBackTrap();
    nav.reset({ id: 'title', render: () => { renderTitle(note); root.scrollTop = 0; } });
  }

  function renderTitle(note = ''): void {
    // C.446 (GDD v6.055 8절): 옛 형식 세이브는 백업 키로 옮기고 새로 시작 — 안내 한 줄
    archiveOldSaves(store);
    const sums = allSlotSummaries(store);
    if (!note && saveResetNoticeActive(store, sums)) note = SAVE_RESET_TEXT;
    const last = lastPlayedSlot(sums);
    // 시작 화면의 테마: 가장 최근 슬롯의 종족, 없으면 등록된 첫 종족 (종족 id 로 분기하지 않는다)
    const lastSum = sums.find((x) => x.slot === last);
    applyTheme(lastSum && lastSum.state === 'ok' ? getFaction(lastSum.factionId) : FACTIONS[0]!);
    startView(root, sums, {
      onNew: () => {
        enterFullscreenOnStart(store);
        open('slot-new', () => renderSlotPick('new'));
      },
      // 이어하기 (GDD 19-3): 슬롯 선택 없이 가장 최근 슬롯을 마지막으로 보던 화면부터
      onContinue: () => {
        enterFullscreenOnStart(store);
        const n = lastPlayedSlot(allSlotSummaries(store));
        if (n !== null) enterSlot(n);
      },
      onSettings: settingsOpener(false),
      onImport: () => {
        enterFullscreenOnStart(store);
        open('slot-load', () => renderSlotPick('load'));
      },
      // 열 수 없는 형식 슬롯의 옛 세이브 내보내기 (GDD 61장): 원문 그대로 파일로 내려받는다(막히면 알림)
      onExportOld: (n) => exportOldSlot(n),
    }, note);
  }

  function exportOldSlot(n: number): void {
    const r = exportRawSlot(store, n);
    if (!r) return void showToast({ eyebrow: '내보내기', title: fixParticles(`슬롯 ${n}을(를) 내보낼 수 없습니다`), meta: '세이브가 비었거나 읽을 수 없습니다.' }, 0, 4200);
    const name = backupFileName({ meta: { format: r.format } as SaveData['meta'] });
    try {
      const url = URL.createObjectURL(new Blob([r.text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast({ eyebrow: '내보내기', title: `슬롯 ${n} 옛 세이브를 저장했습니다`, meta: name }, 0, 4200);
    } catch {
      showToast({ eyebrow: '내보내기', title: '파일 저장이 막혀 있습니다', meta: '브라우저 설정을 확인하세요.' }, 0, 4200);
    }
  }

  function renderSlotPick(mode: SlotPickMode, selected?: number | null): void {
    const sums = allSlotSummaries(store);
    slotPickView(root, mode, sums, FACTIONS, (sum) => {
      if (mode === 'load') {
        if (sum.state === 'ok' || (sum.state === 'broken' && sum.recoverable)) enterSlot(sum.slot);
      } else if (mode === 'new') {
        const begin = () => open('species', () => renderSpecies(sum.slot));
        if (sum.state === 'empty') begin();
        else confirmDialog({
          title: `슬롯 ${sum.slot} 덮어쓰기`,
          body: '이 슬롯의 기록이 새 세이브로 바뀝니다. 덮어쓰기 전의 세이브는 슬롯 백업에 한 번 보관됩니다.',
          yes: '덮어쓰기', no: '아니요', danger: true,
          onYes: begin,
        });
      } else {
        open('backup-import', () => backupView(root, null, () => {}, { slot: sum.slot, importOnly: true, onApplied: () => enterSlot(sum.slot) }));
      }
    }, {
      onImport: () => open('slot-import', () => renderSlotPick('import')),
      selected,
      onDelete: (sum) => confirmDialog({
        // GDD 241-A 4: '정말 삭제하시겠습니까?' + 입력칸 — '삭제' 를 쳐야 [확인]이 켜진다 (빨강 강조 없음, 시작 초점 = [취소] — 244장 1: 입력칸은 눌러야 자판)
        title: '정말 삭제하시겠습니까?',
        body: fixParticles(`${sum.state === 'ok' ? `슬롯 ${sum.slot} ${slotLine(sum, FACTIONS).main}` : `슬롯 ${sum.slot}`}을(를) 지웁니다. 지우기 전 세이브 하나는 백업으로 남습니다.`), // GDD 159장 15 · C.627: 지은 이름(없으면 단계 이름)
        typeToConfirm: { word: '삭제', hint: '삭제하려면 삭제 를 입력하세요' },
        yes: '확인', no: '취소',
        onYes: () => {
          const done = () => {
            cloud?.schedule(); // 계정 세이브 = 슬롯 전부 (GDD 16-4 v6.336) — 지운 슬롯도 계정에서 지운다
            renderSlotPick(mode, sum.slot);
          };
          if (deleteSlot(store, sum.slot)) return done();
          renderSlotPick(mode, sum.slot);
          // 공간이 없어 백업을 못 남긴다 (S10, C.936): 한 번 더 묻고 백업 없이
          noBackupDialog('백업 없이 지우기', () => {
            if (deleteSlot(store, sum.slot, { noBackup: true })) return done();
            showToast({ eyebrow: '슬롯', title: '지우지 못했습니다', meta: '저장소가 막혀 있습니다.' }, 0, 4200);
          });
        },
      }),
    });
  }

  /** 저장 공간이 모자라 슬롯 백업을 못 남길 때 (S10, C.936) — 고르지 않으면 아무것도 지우거나 덮지 않는다 */
  function noBackupDialog(yes: string, onYes: () => void): void {
    confirmDialog({ title: '백업을 남길 공간이 없습니다', body: '계속하면 이 슬롯의 기록을 되돌릴 수 없습니다. 먼저 내보내기를 해 두면 안전합니다.', yes, no: '취소', danger: true, onYes });
  }

  /** 종족 고르기: 새 슬롯에 새 세이브를 만든다. (C.63: 방에서 지금 세이브의 종족을 바로 바꾸던 옛 길은 지웠다 — 다른 종족은 5단계 도달 뒤 트랙 전환으로만, GDD 22-3·28장 7번) */
  function renderSpecies(newSlot: number): void {
    applyTheme(helpFaction());
    speciesView(root, FACTIONS, {
      // 종족 → 이름 → 성별 → 시작 (GDD 199장 6, C.326): 세이브는 성별까지 고른 뒤에 만든다 (도중에 뒤로 가면 슬롯은 그대로)
      onPick: (f) => open('identity', identityFlow(f, 'new', { name: '', gender: null }, (name, gender) => {
        const start = () => {
          slot = newSlot;
          save = testOn ? newTestSave(f.id) : newSaveData(f.id);
          setIdentity(save, name, gender, 'new');
          if (!testOn) {
            applyStartLook(save, f, Math.random());
            queueGuide(save.help, 'birth'); // 새 세이브의 첫 방에서 탄생 연출 한 번 (GDD 74장)
          }
          persist();
          bindSlotSettings();
          nestScreen();
        };
        if (stashSlot(store, newSlot)) start();
        else noBackupDialog('백업 없이 덮어쓰기', start);
      }, () => nav.pop())),
      onSettings: settingsOpener(false),
      onHelp: () => openHelp(undefined, true),
      confirm: (f, onYes, onNo) => confirmDialog({
        title: fixParticles(`${f.name}(으)로 시작하시겠습니까?`), // GDD 241-A 2: 설명 없이 묻기만 · 네/아니요
        yes: '네', no: '아니요',
        onYes, onNo,
      }),
    });
  }

  /**
   * 이름·성별 한 화면 (GDD 199장 6~8, C.326 → 241-A 3 한 화면). 뒤로 = onCancel (없으면 뒤로 없음 — 옛 세이브). 돌려주는 함수 = 그 칸의 render
   */
  function identityFlow(f: FactionConfig, mode: IdentityMode, init: { name: string; gender: Gender | null }, onDone: (name: string, gender: Gender) => void, onCancel?: () => void): () => void {
    return () => identityScreen(root, f, { mode, initialName: init.name, initialGender: init.gender, onDone, onBack: onCancel });
  }

  /** 설정 > 기타 [이름·성별 바꾸기] (GDD 199장 7): 같은 두 화면, 끝나면 설정으로 */
  function editIdentity(): void {
    const s = save;
    if (!s) return;
    settingsReturnTab = 'etc';
    open('identity', identityFlow(getFaction(s.factionId), 'edit', { name: s.name ?? '', gender: s.gender }, (name, gender) => {
      setIdentity(s, name, gender, 'settings');
      setActiveGender(s.gender);
      persist();
      nav.pop(); // '이름·성별을 바꿨다' 알림은 뺐다 (GDD 233장 5) — 이름표에 바로 보인다
    }, () => nav.pop()));
  }

  /** 슬롯을 열어 마지막으로 보던 화면으로 (GDD 19-3): 원정 중이었으면 원정 그 지점(전투 중이었으면 전투 직전), 아니면 방. 읽을 수 없으면 시작 화면에 알린다 */
  function enterSlot(n: number): void {
    // 세이브 형식 마이그레이션 직전 자동 백업 (GDD 24-5): 옛 형식이면 원문을 슬롯 백업에 보관한 뒤 올린다
    let raw: string | null = null;
    try {
      raw = store.getItem(slotKey(n));
    } catch {
      raw = null;
    }
    let loaded = loadSave(store, slotKey(n));
    const loadError = lastLoadSaveError(); // 못 연 이유 한 줄 (C.509)
    // 손상된 세이브 (C.70): 백업이 읽히면 맞바꿔 연다(손상본은 백업 자리에 남는다). 백업도 안 되면 시작 화면에 알린다
    const recovered = !loaded && recoverFromBackup(store, n);
    if (recovered) loaded = loadSave(store, slotKey(n));
    if (!loaded) return titleScreen(`슬롯 ${n}의 세이브를 읽을 수 없습니다.${loadError ? ` (${loadError})` : ''}`);
    if (recovered) window.setTimeout(() => showToast({ eyebrow: '세이브 복구', title: fixParticles(`슬롯 ${n}을(를) 백업에서 열었습니다`), meta: '세이브가 손상되어 마지막 백업으로 이어합니다.' }, 0, 5200), 600);
    else if (needsMigration(raw)) stashSlot(store, n, 'migration');
    save = loaded;
    if (testOn) openTestHogyoku(loaded); // 테스트 모드는 붕옥·두 번째 캐릭터를 켜 둔다 (C.434, GDD 17절 v6.036 — 테스트 칸에만)
    slot = n;
    bindSlotSettings();
    activeExp = null;
    dress(loaded.wear);
    playTick = Date.now();
    resumeNote = '';
    // 대기 모드 (GDD 85장 6번·92장): 꺼 둔 실제 시간을 받을 보상에 쌓는다(합계 최대 24시간, 지급은 [받기]) — 허기·접속 시각 갱신(applyAbsence)보다 먼저
    idleReport = slot !== 0 ? accrueIdle(loaded) : null;
    // 꺼 둔 동안 허기 (GDD 24-1): 원정 중간 저장이 있으면 오르지 않는다
    absence = absenceOf(loaded);
    hungryGreet = absence.flow.hunger >= BALANCE.provisional.nest.idleHungerNotice;
    armBackTrap();
    const active = resumeTarget(loaded) === 'expedition' ? readActiveExpedition(loaded) : null;
    if (active?.ok) {
      activeExp = active.exp;
      persist(); // 마지막 플레이 시각 기록(+ 로드 때 해금된 칭호 저장)
      // 원정 흐름은 취소로 빠지지 않는다(locked). 끝나면 nestScreen 이 방으로 스택을 다시 깐다
      nav.reset({ id: 'expedition', locked: true, render: () => { resumeExpedition(active.exp); root.scrollTop = 0; } });
      return;
    }
    // 이어 하지 못한 원정(시한 초과·새 버전·손상)은 readActiveExpedition 이 실패로 정산하고 비웠다 → 방에서 안내 한 줄 (GDD 192장 1, C.311)
    // C.709: 방 한 줄(resumeNote)은 쓰지 않는다 — 안내는 방에 들어간 뒤 토스트 2.5초(showAbandonCard)
    persist();
    const toRoom = () => {
      resumePendingEvolution(); // C.568: 진화 연출 도중 껐으면 방에서 연출을 다시 (방 안내는 연출 뒤)
      nestScreen();
      if (active && active.reason !== 'none') showAbandonCard(active, trackFaction(loaded));
    };
    // 옛 세이브(이름 없음): 방에 들어가기 전에 한 번 이름·성별 창 (GDD 199장 8) — 뒤로 없음. 원정을 이어 하는 중이면 다음에 방으로 들어올 때
    if (needsIdentity(loaded)) {
      nav.reset({ id: 'identity', locked: true, render: identityFlow(getFaction(loaded.factionId), 'old', { name: '', gender: loaded.gender }, (name, gender) => {
        setIdentity(loaded, name, gender, 'old');
        setActiveGender(loaded.gender);
        persist();
        toRoom();
      }) });
      return;
    }
    toRoom();
  }

  // ── 세로 전환 멈춤·가로 복귀 카운트다운 (Q-3): 전투·원정 중에 세로로 돌리면 멈추고, 가로로 돌아오면 3초 뒤 이어한다 ──
  let rotate: RotateState = IDLE;
  let rotateCard: { layer: HTMLElement; off: () => void; text: HTMLElement; actions: HTMLElement } | null = null;
  let rotateTimer: ReturnType<typeof setInterval> | undefined;

  function rotateEvent(ev: RotateEvent): void {
    if (confirmingTitle) return; // 처음 화면 확인창이 이미 게임을 멈추고 있다
    const inGame = !!root.querySelector('.bha-battle, .bha-exp');
    const r = rotateStep(rotate, ev, inGame);
    rotate = r.state;
    if (r.effect === 'hold') signalHold('hold');
    if (r.effect === 'release') signalHold('release');
    renderRotateCard();
  }

  function renderRotateCard(): void {
    clearInterval(rotateTimer);
    rotateTimer = undefined;
    if (rotate.phase === 'idle') {
      rotateCard?.off();
      rotateCard?.layer.remove();
      rotateCard = null;
      return;
    }
    if (!rotateCard) {
      const layer = el('div', 'bha-overlay bha-overlay--in-app bha-confirm');
      layer.setAttribute('role', 'alertdialog');
      layer.setAttribute('aria-modal', 'true');
      const modal = el('div', 'bha-modal');
      const text = el('p', 'bha-modal__body');
      const actions = el('div', 'bha-modal__actions');
      modal.append(el('h2', 'bha-modal__title', '일시정지'), text, actions);
      layer.append(modal);
      getOverlayHost().append(layer);
      const offLayer = registerLayer(layer, () => rotateEvent('cancel'));
      const uncover = coverTutorials(layer); // 튜토리얼 카드·강조 틀은 이 멈춤 창 동안 숨는다 (GDD 194장 3)
      rotateCard = { layer, off: () => { offLayer(); uncover(); }, text, actions };
    }
    const c = rotateCard;
    const resume = button({ label: rotate.phase === 'counting' ? '지금 계속' : '계속', variant: 'primary', onClick: () => rotateEvent('resume') });
    if (rotate.phase === 'counting') {
      c.text.textContent = `가로로 돌아왔습니다. ${rotate.left}초 뒤 이어서 합니다.`;
      c.actions.replaceChildren(button({ label: '취소', variant: 'ghost', onClick: () => rotateEvent('cancel') }), resume);
      rotateTimer = setInterval(() => rotateEvent('tick'), 1000);
    } else {
      c.text.textContent = rotate.phase === 'portrait' ? '세로로 돌려서 멈췄습니다. 가로로 돌리면 3초 뒤 이어합니다.' : '멈춰 있습니다. 준비되면 [계속]을 누르세요.';
      c.actions.replaceChildren(resume);
    }
  }

  // ── 처음 화면으로 돌아가기 (Q-3): 더보기 [처음 화면]·홈에서 뒤로(GDD 124장 1) → 확인 → 저장 → 시작 화면 ──
  function askReturnToTitle(): void {
    if (confirmingTitle || nav.top?.id === 'title') return;
    confirmingTitle = true;
    signalHold('hold'); // 전투·원정은 확인창이 떠 있는 동안 멈춘다
    const inExpedition = activeExp !== null && activeExp.phase !== 'ended';
    let uncover = (): void => undefined;
    confirmDialog({
      title: '처음 화면으로',
      body: inExpedition ? '싸우던 전투는 처음부터 다시 시작합니다.' : '', // 저장·이어하기 설명 삭제 (C.720 — 검수 1208 #9), 모험 중엔 잃는 것 한 줄만
      yes: '네', no: '아니요', focusNo: true, // 기본 선택 = 아니요 (GDD 124장 1)
      onYes: () => {
        confirmingTitle = false;
        uncover();
        signalHold('leave');
        if (activeExp && activeExp.phase !== 'ended' && activeExp.phase !== 'battle') saveProgress(activeExp); // 전투 직전 상태는 이미 저장돼 있다
        else persist();
        titleScreen();
      },
      onNo: () => {
        confirmingTitle = false;
        uncover();
        signalHold('release');
      },
    });
    // 튜토리얼 카드·강조 틀은 이 확인 창 동안 숨고 입력 막기도 쉰다 — 창 버튼이 눌리게 (GDD 194장 3)
    uncover = coverTutorials([...getOverlayHost().querySelectorAll('.bha-confirm')].pop() ?? null);
  }

  /**
   * 브라우저·폰 뒤로가기도 같은 취소로 받는다 (GDD 14-4): 기록 한 칸(덫)을 더 쌓아 두고, 뒤로로 덫이 빠지면 취소 처리 후 앞으로(forward) 덫에 되돌아간다.
   * C.666 (사용자 2026-12-06 "상태에서 뒤로가기가 안먹는다"): 크롬은 '사용자 조작 없이 쌓은 기록'을 뒤로가기에서 건너뛴다(기록 조작 방지).
   * 옛 코드는 켤 때·뒤로 처리 직후에 조작 없이 덫을 쌓아, 폰 뒤로가기가 덫을 건너뛰고 게임 밖으로 나가거나(이전 페이지 없으면) 아무 반응이 없었다.
   * 그래서 덫은 화면을 누르거나 키를 친 그 순간(사용자 조작 안)에만 쌓고, 뒤로 처리 뒤에는 새로 쌓지 않고 forward 로 같은 덫에 돌아간다.
   * 처음 화면에서는 그대로 앱 밖으로 나가게 둔다(덫에 돌아가지 않음 — 다음 조작 때 다시 쌓는다)
   */
  let trapWanted = false;
  // 덫 표지 = 이번에 켠 문서만의 값: 새로 고침·앱 복귀로 옛 덫 기록의 state 를 물려받아도 '이미 쌓았다'로 속지 않게 (C.666 — 물려받은 덫 밑은 다른 문서라 뒤로가 페이지를 떠났다)
  const trapId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  function armBackTrap(): void {
    trapWanted = true;
    tryArmBackTrap();
  }
  function tryArmBackTrap(): void {
    if (!trapWanted) return;
    try {
      if (history.state?.bhaTrap === trapId) return;
      const ua = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
      if (ua && !ua.isActive) return; // 조작 없는 때 쌓으면 건너뛰는 기록이 된다 — 다음 누름·키 입력 때
      history.pushState({ bhaTrap: trapId }, '');
    } catch {
      // history 를 못 쓰는 환경은 버튼·Esc 로만 돌아간다
    }
  }
  for (const ev of ['pointerup', 'keydown', 'click'] as const) window.addEventListener(ev, tryArmBackTrap, true);
  window.addEventListener('popstate', () => {
    if (history.state?.bhaTrap === trapId) return; // forward 로 덫에 돌아온 것
    if (nav.top === undefined || nav.top.id === 'title') return;
    dev.cancel();
    try {
      history.forward();
    } catch {
      // 다음 조작 때 다시 쌓는다
    }
  });

  /** 홈(방)으로: 스택을 비우고 방 하나만 남긴다 */
  function nestScreen(): void {
    if (!save) return titleScreen();
    activeExp = null;
    nav.reset({ id: 'room', home: true, render: () => { renderRoom(); root.scrollTop = 0; } });
    // 온천에 있던 채로 껐다 켰으면 온천 화면으로 (GDD 123장 4: 앱을 꺼도 온천 유지)
    if (save.nest.spa && !save.nest.dead) openSpa(trackFaction(save), save, false);
  }

  /** 온천 (GDD 123장 4): enter = 방 물건을 눌러 들어감(못 들어가면 이유 알림), false = 이미 온천에 있는 세이브를 다시 염. 뒤로 = 나와서 방 */
  /** 온천 나가기 연출이 끝나 실제로 뒤로 가는 중 (interceptBack 이 다시 맡지 않게) */
  let spaLeaving = false;
  function openSpa(faction: FactionConfig, s: SaveData, enter = true): void {
    const name = worldMapOf(faction).places.spa;
    if (enter) {
      if (careBlocked(s)) return;
      const why = s.nest.spa ? null : spaEnter(s, Date.now(), true); // 걸어 들어가 다 앉은 뒤부터 찬다 (GDD 241-B 4)
      if (why) return void showToast({ eyebrow: name, title: SPA_BLOCK_TEXT[why], meta: '' }, 0, 2600);
      persist();
    }
    // 월드맵에서 들어왔으면 [돌아가기] = 월드맵 (GDD 153장 1 — 시장 안 칸은 C.227 에서 삭제). 껐다 켜서 방에서 바로 열린 온천은 옛 이름 그대로
    const backLabel = nav.top?.id === 'worldmap' ? '월드맵으로 돌아가기' : undefined;
    nav.push({
      id: 'spa',
      render: () => {
        setBgm('nest');
        spaView(root, faction, s, {
          backLabel,
          onBack: () => nav.back(),
          onAutoLeave: (e) => {
            tickIdle(s); // 실제로 흘려 온천에서 나오고 런 로그에 남긴다 — 이 뒤로는 회복·배부름 감소 없음 (GDD 180장 2: 알림 2초 동안 멈춤)
            persist();
            // 저절로 나오면 방으로 (GDD 127장 2: 장터에서 들어갔어도 방 — C.198 그대로)
            // GDD 241-E 1: 월드맵에서 들어왔으면(backLabel = '월드맵으로 돌아가기') 나가는 곳도 월드맵 — 방으로 보내지 않는다
            const toRoom = () => {
              if (nav.top?.id !== 'spa') return;
              if (!backLabel) return nestScreen();
              spaLeaving = true; // 이미 나온 뒤라 나가기 연출은 건너뛴다
              nav.back();
              spaLeaving = false;
            };
            // 튜토리얼 회복 안내 중 (GDD 180장 2 보충, C.274): 알림·자동 방 이동 없이 온천에 그대로 — 안내 카드('체력이 가득 찼다!')와 [다음] 흐름이 방 이동을 정한다
            if (recoverOpen && nav.top?.id === 'spa') return;
            // 옛 '가득 뒤 2초 머묾 알림'(C.273)은 GDD v6.005 에서 삭제 — 평소 온천은 가득 차도 저절로 나오지 않고, 저절로 나올 때는 바로 방으로
            toRoom(); // 온천 끝 결과 알림은 뺐다 (GDD 233장 4) — 방 체력·배부름 막대로 보인다
          },
        });
        root.scrollTop = 0;
      },
      // 나가기 연출 (GDD 132장 4): 뒤로·[돌아가기] = 계단을 거꾸로 올라와 걸어 나간 뒤 실제로 뒤로
      interceptBack: () => {
        if (spaLeaving) return false;
        return spaExitFx(() => {
          spaLeaving = true;
          if (nav.top?.id === 'spa') nav.back();
          spaLeaving = false;
        });
      },
      beforeBack: () => {
        tickIdle(s); // 나오기 전까지 흐른 몫을 먼저 반영
        spaLeave(s);
        persist();
      },
    });
  }

  /** 방에서 띄운 알림 띠를 방에서만 보이게 (C.430): 다른 화면으로 가면 사라지는 연출로 지운다 */
  function roomOnlyToast(t: HTMLElement): void {
    let shown = false;
    const timer = window.setInterval(() => {
      if (!t.isConnected) { if (shown) window.clearInterval(timer); return; } // 아직 줄 서 있으면 기다린다
      shown = true;
      if (nav.top?.id !== 'room') {
        t.classList.replace('is-in', 'is-out');
        window.clearInterval(timer);
      }
    }, 200);
    window.setTimeout(() => window.clearInterval(timer), 30_000);
  }

  /** 장터 (GDD 127장 2, C.201): 상점·온천·우라하라가 있는 따로 된 공간. 뒤로 = 방 */
  function openMarket(faction: FactionConfig, s: SaveData): void {
    open('market', () => marketView(dev, faction, s, {
      // 장비 상점 = 장비가 열린 뒤 (GDD 241-0: 2단계) — 그 전에는 자물쇠 + 여는 때 알림
      // 대장장이 = 해방 클리어 뒤 (C.663, GDD 10-2) — 그 전에는 자물쇠 + 여는 때 한 줄
      lockReasons: {
        ...(gearUnlocked(s) ? {} : { gearShop: unlockLockText(faction, 'gear') }),
        ...(smithOpen(s) ? {} : { smith: unlockLockText(faction, 'smith') }),
      },
      onLocked: (spot) => showToast({ eyebrow: marketOf(faction).props[spot], title: unlockLockText(faction, spot === 'smith' ? 'smith' : 'gear'), meta: '' /* 잠김 한 줄 통일 (C.675) */ }, 0, 2000),
      onShop: (kind) => open('shop', () => shopView(dev, faction, s, { persist, kind, onWear: () => dress(s.wear), onClose: () => nav.back() })),
      onWanderer: () => open('wanderer', () => shopView(dev, faction, s, { persist, mode: 'wanderer' })),
      // 대장장이 (C.663, GDD 9-2 v6.390): 전설 제작·소모품 제작
      onSmith: () => open('smith', () => smithView(dev, faction, s, { persist })),
      // 시장의 월드맵 물건·뒤로 = 월드맵(스택 아래) (GDD 130장 3·158장 3)
      onBack: () => nav.back(),
    }));
  }

  /** 월드맵에서 캐릭터가 서 있는 곳 = 마지막으로 있던 장소 (GDD 132장 2) */
  let worldAt: WorldPlace = 'home';
  /** 월드맵 (GDD 130장 2, C.204): 방 [월드맵] → 홈·시장·수련장·모험·탑·온천. 고르면 걸어가서 페이드 전환 (137장 3). 홈 = 방, 시장 = 시장 화면(뒤로 = 월드맵), 모험 = 출발 준비 화면(뒤로 = 월드맵). 뒤로 = 방 */
  function openWorldMap(faction: FactionConfig, s: SaveData): void {
    worldAt = 'home'; // 방에서 나왔다 (GDD 132장 2)
    // 걷는 중 뒤로 = 취소하고 제자리 (GDD 137장 3)
    nav.push({ id: 'worldmap', interceptBack: worldMapCancelWalk, render: () => { setBgm('nest'); renderWorldMap(faction, s); root.scrollTop = 0; } });
  }
  function renderWorldMap(faction: FactionConfig, s: SaveData): void {
    worldMapView(dev, faction, s, {
      // 캐릭터·처음 초점 = 지금 있던 곳 (시장·모험 준비에서 뒤로 돌아오면 그 장소 위). 첫 모험 강제 중 초점은 모험
      at: worldAt,
      focus: forceAdventure ? 'adventure' : worldAt,
      onHome: () => nestScreen(),
      onMarket: () => { worldAt = 'market'; openMarket(faction, s); },
      // 번호 쟁탈전·진급 시험 (GDD 241-C 3·241-E 3, C.394): 옛 수련장 자리. 뒤로 = 월드맵. 사망이면 막힘. 4단계 전이면 잠김(lockReasons)
      onRank: () => { if (careBlocked(s) || !trackRulesOf(s).rank) return; worldAt = 'rank'; open('rank', () => rankScreen(faction)); },
      onAdventure: () => { worldAt = 'adventure'; departFromHome(faction, s); },
      // 탑 (GDD 139장 1): 모험 화면 탭에서 월드맵 장소로. 사망이면 막힘 안내
      onTower: () => { if (careBlocked(s)) return; worldAt = 'tower'; towerScreen(faction); },
      // 온천 (GDD 153장 1): 시장 안 칸 → 월드맵 장소. 뒤로 = 월드맵, 저절로 나오면 방(그대로)
      onSpa: () => { openSpa(faction, s); if (nav.top?.id === 'spa') worldAt = 'spa'; }, // 못 들어갔으면(막힘 알림) 제자리
      // 첫 모험 강제 (GDD 131장 2): 홈·시장·수련장·탑·온천 잠김. 탑 해금 전(36장)이면 탑은 이유 한 줄과 함께 잠김
      locked: forceAdventure ? ['home', 'market', 'rank', 'tower', 'spa'] : undefined,
      lockReasons: {
        ...(towerOpen(s.adventure, s.tower.best) ? {} : { tower: towerLabels(faction).locked }),
        ...(rankUnlocked(s.evolution.tierIndex) ? {} : { rank: rankLockedText(faction) }), // 번호 쟁탈전 = 4단계부터 (GDD 241-0)
        ...(trackRulesOf(s).rank ? {} : { rank: trackLockedText(s) }), // 등급전 없는 트랙 (초월자, GDD 12-4 v6.028) — 자물쇠 + 이유
      },
      onLocked: (p) => showToast(forceAdventure ? FORCE_HINT
        : p === 'tower' ? { eyebrow: specialDungeonLabels(faction).name, title: towerLabels(faction).locked, meta: '' }
        : p === 'rank' ? { eyebrow: faction.rankBattleName, title: trackRulesOf(s).rank ? rankLockedText(faction) : trackLockedText(s), meta: '' } : FORCE_HINT, 0, 1800),
    });
  }

  /** 모험 떠나기: 사망이면 막힘, 빈사면 확인 창, 새 세이브의 첫 원정은 고정 길 튜토리얼 (옛 방 문 = 월드맵 모험이 같이 쓴다) */
  function departFromHome(faction: FactionConfig, s: SaveData): void {
    if (careBlocked(s)) return;
    askDying(s, () => {
      if (firstRunPending(s)) return startTutorialRun(faction);
      // 모험 기억: 마지막 출발이 무한 모험이면 챕터 맵 위에 무한 모험 창을 바로 연다 (C.792 → C.845 창 틀)
      chapterMapScreen(faction, s.adventure.memory.mode === 'endless' && endlessUnlocked(s.rebirth.count));
      // 모험 기억 (GDD 6-2 v6.516, C.792 — 사용자 "마지막에 무한모드 돌았으면, 모험 다시 켰을 때 무한모험으로 켜지게"): 챕터 맵 위에 무한 모험 준비를 바로 연다(뒤로 = 챕터 맵)
    });
  }

  function renderRoom(): void {
    if (!save) return titleScreen();
    const faction = trackFaction(save);
    applyTheme(faction);
    const s = save;
    dress(s.wear); // 꾸밈 착용 (GDD 25-9): 지금 트랙 것
    showTitleToasts(s, faction, persist);
    const active = readActiveExpedition(s);
    if (!active.ok && active.reason !== 'none') {
      persist(); // 정산·비운 것을 저장 (GDD 192장 1, C.311)
      showAbandonCard(active, faction); // C.709: 토스트 2.5초만 (방 한 줄 없음)
    }
    // 속성 스킨 (GDD 15절 '속성 스킨', C.850): 숨은 조건을 채운 스킨은 홈에 올 때 받는다(보유·런 로그) — 창은 방 안내 차례에서 한 번
    const unlocked = claimSkinUnlocks(s, Date.now());
    if (unlocked.length > 0) {
      skinUnlockQueue.push(...unlocked);
      persist();
    }
    const props = roomOf(faction).props;
    setBgm('nest');
    // 새 세이브의 첫 방: 탄생 연출 (GDD 74장). 방이 그려진 직후에 덮는다
    if (guidePending(s.help, 'birth')) window.setTimeout(() => { if (nav.top?.id === 'room') runBirth(faction); }, 30);
    // 첫 원정 뒤 "다음 할 일", 첫 진화 뒤 "타일 3장" 안내 (GDD 67장 4번·64장 3번): 방을 그린 다음, 진화 연출이 남아 있으면 그 뒤에
    if (!holdRoomGuides) window.setTimeout(() => {
      if (nav.top?.id !== 'room' || holdRoomGuides || recoverOpen) return;
      if (runRecover(faction)) return; // 튜토리얼 원정 뒤 회복 안내가 먼저 (GDD 123장 5 수정)
      // 첫 끼니를 먹고 결과 카드를 닫기 전에 껐다 켰으면 여기서 첫 식사 보상 알림 (GDD 13-5 v6.335) — 알림이 사라지면 방을 다시 그려 다음 안내
      if (firstMealToast(s, faction)) return void window.setTimeout(() => { if (nav.top?.id === 'room') nav.top.render(); }, TUTORIAL_REWARD_TOAST_MS);
      if (runHomeIntro(faction)) return; // 처음 켰을 때 홈 안내 → 첫 모험 강제 (GDD 131장). 탄생 연출 중이면 연출이 끝난 뒤
      if (homeIntroOpen) return;
      if (skinUnlockOpen) return;
      if (skinUnlockQueue.length > 0) {
        const ids = skinUnlockQueue;
        skinUnlockQueue = [];
        skinUnlockOpen = true;
        openSkinUnlocks(faction, s, ids, () => { persist(); if (nav.top?.id === 'room') nav.top.render(); }, () => { skinUnlockOpen = false; });
        return;
      }
      if (!runGuide('first-run-room', faction) && !runWandererGuide(faction)) runUnlockGuides(faction); // 우라하라 첫 안내가 먼저 — 15분 뒤 떠나므로 (GDD 5-5 v6.333)
    }, 400);
    const greet = hungryGreet;
    hungryGreet = false;
    // 비운 동안 줄어든 것 (GDD 237장): 옛 복귀 알림 띠(102-7·233장 1)는 지우고, 같은 내용을 대기 보상 창(또는 같은 모양 창) 안에 — 복귀 때 한 번
    const away = absence;
    absence = null;
    const loss = away && away.hours * 60 >= BALANCE.provisional.idle.minMinutes ? absenceLossLines(away, faction) : [];
    // 투트랙 개방·붕옥 탭 개방 알림 (GDD 22-3): 한 번만. 저장 때 뜨는 튜토리얼·도감 토스트와 겹치지 않게 조금 뒤에
    const notes: { eyebrow: string; title: string; meta: string }[] = [];
    // 붕옥 등장 컷(안내 카드 hogyoku-appear)이 두 번째 트랙까지 알리므로 그때는 알림을 띄우지 않는다 (GDD 243장 1)
    const appearCut = guidePending(s.help, 'hogyoku-appear');
    if (s.trackNotice && appearCut) s.trackNotice = null;
    if (s.trackNotice) {
      const notice = s.trackNotice;
      const t = allTracks(s).find((x) => trackIdOf(x) === notice);
      if (t?.transcendentId) {
        // 합체 직후 초월자 방 (GDD 12-4 v6.028): 지금 트랙 = 새 초월자
        const kind = trackRulesOf(t).label;
        notes.push({ eyebrow: `새 ${kind}`, title: `${trackNameOf(t)}의 방`, meta: `두 캐릭터가 키운 것을 그대로 이어받았습니다. 진화·${faction.rankBattleName}·${faction.rebirth.name} 없이 빌드를 깎습니다. 시간이 지나도 수치가 닳지 않습니다. 캐릭터는 ··· 더보기에서 바꿉니다.` });
      } else if (t) {
        const opened = getFaction(t.factionId);
        notes.push({ eyebrow: '새 트랙', title: `${opened.name} 트랙이 열렸습니다`, meta: `같은 슬롯에서 새 ${opened.name} 캐릭터를 1단계부터 키웁니다. 이름표 옆 [${toward(opened.name)}] 버튼으로 바꿉니다.` });
      }
      s.trackNotice = null;
    }
    if (s.hogyoku.tabNotice) {
      if (!appearCut) notes.push({ eyebrow: '붕옥', title: '붕옥이 나타났습니다', meta: '방의 붕옥을 누르면 붕옥 화면이 열립니다.' });
      s.hogyoku.tabNotice = false;
    }
    // 우라하라 도착 노란 알림(옛 GDD 85장 5번·127장 3)은 C.549 에 없앴다 — 모험 중 마주침 확인 창 + 머리 줄 남은 시간 칩(GDD 5-5)이 대신한다
    if (notes.length > 0) {
      persist();
      // 방 알림 띠는 방에서만 (C.430: 상태 화면 등 다른 창을 열면 숨긴다 — 내용을 가리지 않게). 그 사이 방을 떠났으면 띄우지 않는다
      window.setTimeout(() => { if (nav.top?.id === 'room') notes.forEach((n, i) => roomOnlyToast(showToast(n, i, 5200))); }, 2600);
    }
    // 대기 모드 복귀 창 (GDD 92장 2번): 방이 그려진 뒤 한 번 — [나중에]로 닫으면 보상은 방 '대기 보상' 아이콘에 남는다
    const claim = () => {
      const r = claimIdle(s);
      if (r) {
        persist();
        nav.top?.render();
      }
      return r;
    };
    const idle = idleReport;
    idleReport = null;
    // 가방 (GDD 109장 4번): 장비는 가방 첫 탭. 상태 화면 장비 바로가기는 가방 장비 탭으로 연다
    // 상태·책장 = 보관하는 화면 (C.885): 그리기·서명을 이름 붙여 두고, 방이 한가할 때 화면 밖에서 미리 만든다(아래 prebuildWindows)
    const bookSig = (): string | null => keepSig(s, faction, false, false);
    const drawBook = (): void => bookView(root, faction, s, 'dex', persist);
    const openBook = (): void => openKept('dex', bookSig, drawBook);
    const careSig = (): string | null => keepSig(s, faction, s.nest.collapsed && !s.nest.dead);
    const drawCare = (): void => void careView(dev, faction, s, '상태', persist, { onDex: openBook, onHelp: () => openHelp('evolution', true), onRebirth: () => open('rebirth', () => renderRebirth(faction, s)), onGear: openEquip });
    const openChest = () => open('chest', () => chestView(dev, faction, s, props.chest, persist, () => dress(s.wear)));
    const openEquip = () => {
      openChestAtGear();
      openChest();
    };
    // 복귀 창은 이번에 minMinutes 이상 꺼 두었고 받을 만큼 쌓였을 때만 — 켜 둔 동안 쌓인 것은 아이콘으로 (95장 B1)
    // GDD 222장 1: 튜토리얼 안내 카드가 떠 있으면 카드가 끝난 뒤에 띄운다(겹쳐서 입력이 막히지 않게). 그사이 방을 떠났으면 띄우지 않는다 — 보상은 아이콘에 남는다.
    // 222장 3: 한 바퀴도 못 돌았으면(받을 것 0) 복귀 창을 띄우지 않는다
    if (idle && idleCounts(idle.awayHours) && idleClaimable(s) && (idlePendingYield(s)?.laps ?? 0) > 0) {
      afterTutorials(() => showIdleReturn(idle, s, faction, claim, loss), () => save === s && nav.top?.id === 'room');
    } else if (away && loss.length > 0 && lossOnlyReturnShown(away.hours)) {
      // 대기 보상 창이 안 뜨는 복귀 (237장 3): 같은 창 모양으로 줄어든 것만 + [확인]. 줄어든 것도 없으면 아무것도 안 띄움.
      // GDD 243장 8: 보상 없이 줄어든 것만이면 lossOnlyMinMinutes(1시간) 이상 비웠을 때만 — 10분마다 '배부름 −1' 창이 뜨지 않게
      afterTutorials(() => showAbsenceReturn(away.hours, loss), () => save === s && nav.top?.id === 'room');
    }
    /** 캐릭터 전환 (GDD 12-1): 지금 캐릭터를 쉬게 하고 그 캐릭터로 — 방이 그 캐릭터로 바뀐다 */
    const switchTo = (fid: string): void => {
      if (!canSwitchFaction(s) || !switchTrack(s, fid)) return;
      persist();
      nestScreen(); // 트랙 전환 알림은 뺐다 (GDD 233장 5) — 방이 그 트랙으로 바뀐다
    };
    roomView(dev, faction, s, {
      greet: greet ? 'hungry' : null,
      resume: active.ok
        ? { info: active.exp.branch ? `미로 · 탐색한 방 ${active.exp.branch.visited.length - 1}개` : `${active.exp.lap}바퀴 · ${active.exp.pos}번 칸`, onResume: () => open('expedition', () => resumeExpedition(active.exp), true) }
        : null,
      resumeNote,
      idle: { badge: idleBadge(s), onOpen: () => showIdlePanel(s, faction, claim) },
      persist,
      // 부활 (GDD 102-3): 되돌릴 수 없어 자동 백업 후
      onRevive: () => {
        persist();
        stashSlot(store, slot, 'revive');
        const r = performRevive(s);
        if (!r.ok) return;
        persist();
        nestScreen();
        showToast({ eyebrow: '부활', title: `${faction.tierNames[0]}(으)로 다시 시작합니다`, meta: `노력치 −${Math.round(r.evLoss * 100)}% · 진화 초기화` }, 0, 4200);
      },
      onBook: openBook,
      onChest: openChest,
      // 수련장 물건 (GDD 241-C 2·3, C.394): 책장 아래(옛 진급 시험 자리)
      // 수련장 화면 = 특수던전식 목록 (GDD 8-9 v6.205, C.542): 왼쪽 훈련 인형·수련, 오른쪽 그림·설명·[시작]. 처음 = 훈련 인형 골라짐
      // (옛 C.498 '누르면 바로 전투 + 설정 창'·머리 제목 토글을 대체 — 훈련 인형 [시작] 뒤 흐름은 그대로)
      onTraining: () => { if (careBlocked(s)) return; askDying(s, () => open('practice', () => practiceScreen(faction))); },
      onStatus: () => openKept('care', careSig, drawCare),
      onSwitchTrack: canSwitchFaction(s) ? switchTo : null,
      // 더보기 [캐릭터 변경] → 캐릭터 카드 창 (GDD 12-1 v6.129, C.498): 카드를 누르면 아래 전환 흐름 그대로
      onCharacters: () => characterPickerDialog(s, switchTo),
      onHogyoku: s.hogyoku.tabOpen ? () => { resetHogyokuSel(); open('hogyoku', () => renderHogyoku(s)); } : null,
      onSettings: settingsOpener(true),
      onHelp: () => openHelp('nest', true),
      // 상점 (GDD 25-9·150장 2): 4곳 고르는 작은 창 → 그 상점
      onShop: () => shopPicker(faction, (kind) => open('shop', () => shopView(dev, faction, s, { persist, kind, onWear: () => dress(s.wear), onClose: () => nav.back() }))),
      onOutside: () => openWorldMap(faction, s), // 월드맵 물건 (GDD 130장 1·137장 3·158장 2)
      forceOutside: forceAdventure, // 첫 모험 강제 (GDD 131장 2)
      onFed: () => {
        const f = recoverFedHook;
        recoverFedHook = null;
        f?.();
      },
      onPhoto: () => open('photo', () => photoView(dev, faction, s)),
      onTamago: () => tama.toggle(), // 다시 누르면 끈다 (GDD 176장 10)
      // 백업 화면은 진짜 저장소를 직접 다루므로 테스트 모드에서는 숨긴다 (38-2)
      onBackup: testOn ? null : () => open('backup', () => backupView(root, save, persist, { slot, onApplied: reloadSlot })),
      onTest: testOn ? () => open('test', () => renderTest(faction, s)) : null,
      onTitle: askReturnToTitle,
    });
    // 책장 카드·가방 스킨 그림 미리 디코드 (C.883 — 창 열 때 끊김 4차): 방이 뜬 뒤 한가할 때 몇 장씩. 이미 푼 주소는 건너뛴다
    window.setTimeout(() => {
      // 주소 목록 만들기도 한가할 때로, 같은 열쇠는 한 번만 (C.885 — 방이 뜬 1.5초 뒤 누른 창 열기와 겹치던 10~22ms@6배)
      const still = (): boolean => save === s && nav.top?.id === 'room';
      if (still()) preDecodeIdleLazy(`${faction.id}|${s.evolution.formId ?? ''}|${s.formDex.length}|${s.lookDex?.length ?? 0}`, () => {
        const urls = [...dexArtUrls(faction, s), ...skinArtUrls(faction, s)];
        // 카드 그림의 보이는 부분 상자를 화면 스레드 밖(Worker)에서 미리 잰다 (C.886 — 옛 = 그림이 처음 보일 때 화면 스레드에서 전체 픽셀 훑기). 기기 그림은 커서 디코드해 들고 있지는 않는다
        precomputeArtBoxes([...urls, ...skinPreviewUrls(faction, s, testOn), ...deviceCardUrls(s, faction)]);
        return urls;
      }, still);
      // 자주 여는 창 미리 만들기 (C.885): 한가할 때 한 번에 하나씩 화면 밖에서 만들어 보관 — 열 때 세이브가 그대로면 만들기 없이 붙인다(처음 열기도 다시 열기처럼)
      const prebuildOne = (id: string, sig: () => string | null, draw: () => void, next?: () => void): void => whenIdle(() => {
        if (!still() || anyWindowOpen()) return;
        kept.prebuild(id, sig(), () => mountOffscreen(prebuildBox, draw));
        next?.();
      });
      if (still()) prebuildOne('care', careSig, drawCare, () => prebuildOne('dex', bookSig, drawBook));
    }, ROOM_PREDECODE_DELAY_MS);
  }

  // ── 붕옥 (GDD 22-3 → 244장, C.414): 붕옥 개발 → 합체 미리보기(확인 1) → 최종 확인(확인 2) → 자동 백업 'fusion' → 합체 → 연출 → 새 1단계 방 ──
  function renderHogyoku(s: SaveData): void {
    hogyokuView(dev, s, {
      onDevelop: (track) => {
        // 붕옥 강화 1강 (GDD 12-3): 고른 트랙 재료만 바치고 그 트랙 +1강 — 붕옥 창이 제자리에서 다시 그린다(팝업 열린 채, C.826)
        const ok = developHogyoku(s, track) !== null;
        if (ok) persist();
        return ok;
      },
      onDevelopTo: (track, target) => {
        // 일괄 강화 (GDD 12-3 v6.544, C.826): 일괄 강화 창에서 고른 목표 강까지 그 트랙만 한 번에
        const r = developHogyokuTo(s, track, target);
        if (r.ok) persist();
        return r;
      },
      // 오른쪽 위 탭 2개 (C.425): 붕옥이 안 보이는 별도 창 — 뒤로 = 붕옥 창
      onFusion: () => open('hogyoku-fusion', () => fusionPickView(dev, s, { onPreview: () => open('fusion-confirm', () => renderFusionConfirm(s)) })),
      onDex: () => open('hogyoku-dex', () => transcendentDexView(dev, s)),
    });
  }

  function renderFusionConfirm(s: SaveData): void {
    fusionConfirmView(dev, s, {
      onNext: (def) => {
        const t = fusionFinalText(def);
        confirmDialog({ title: t.title, body: t.body, yes: '합체', no: '그만두기', danger: true, onYes: () => doFusion(s) });
      },
    });
  }

  function doFusion(s: SaveData): void {
    // 되돌릴 수 없는 일 직전 자동 백업 (GDD 24-5): 지금 상태를 저장하고 슬롯 백업에 보관한 뒤 합체한다
    persist();
    stashSlot(store, slot, 'fusion');
    const r = performFusion(s);
    if (!r.ok) return void nav.pop();
    persist();
    const faction = trackFaction(s);
    nav.reset({ id: 'fusion-scene', locked: true, render: () => { setBgm('nest'); fusionView(root, faction, r.record, s, nestScreen); root.scrollTop = 0; } });
  }

  // ── 해방 수련 (GDD 22-4·22-5, C.54) ──
  function renderTraining(faction: FactionConfig, s: SaveData): void {
    trainingView(dev, faction, s, roomOf(faction).props.altar, {
      onPlay: (game) => playTraining(faction, s, game, false),
      // 옛 onAscend(이 화면 아란칼화 칸)는 수련장 카드 화면 아란칼화 카드 → askAscension (GDD 8-9 v6.242, C.561)
    });
  }

  // 옛 머리 제목 토글(switchTraining·trainingHead, C.163·C.394)은 수련장 목록 화면(C.542)으로 대체 — 수련 화면 뒤로 = 목록
  /** 본능 수련이 이번 생에 아직 잠겼나 (4단계 전, GDD 241-0) */
  const trainLocked = (s: SaveData): boolean => s.evolution.tierIndex < BALANCE.provisional.liberation.minTierIndex;

  /** 한 판: 수련권을 먼저 쓰고(저장) 미니게임 → 결과. 흐름은 잠겨 있어 취소로 빠지지 않는다. again = 결과 화면의 [한 판 더](자리를 바꿔 끼운다) */
  function playTraining(faction: FactionConfig, s: SaveData, game: TrainingGameId, again: boolean): void {
    if (careBlocked(s)) return;
    if (!trainingGate(s.training, s.evolution.tierIndex, s.nest.condition).ok || !beginTraining(s.training)) return;
    persist();
    const level = trainingLevel(s.training, game);
    const seed = Math.floor(Math.random() * 2 ** 32);
    const e = {
      id: 'training-play', locked: true,
      render: () => {
        setBgm('battle');
        trainingPlayView(root, faction, game, level, seed, {
          onDone: (won) => {
            const out = recordTraining(s, game, won);
            persist();
            showTitleToasts(s, faction, persist);
            nav.replace({
              id: 'training-result', locked: true,
              render: () => {
                setBgm('nest');
                trainingResultView(dev, faction, s, out, {
                  onBack: () => nav.pop(),
                  onAgain: trainingGate(s.training, s.evolution.tierIndex, s.nest.condition).ok ? () => playTraining(faction, s, game, true) : null,
                });
                root.scrollTop = 0;
              },
            });
          },
        });
        root.scrollTop = 0;
      },
    };
    if (again) nav.replace(e);
    else nav.push(e);
  }

  // ── 환생 (GDD 22-1·22-7, C.56): 확인 1(목록·다음 생) → 확인 2(최종) → 자동 백업 → 환생 → 연출 → 1단계 방 ──
  function renderRebirth(faction: FactionConfig, s: SaveData): void {
    rebirthConfirmView(dev, faction, s, {
      onNext: () => {
        const t = rebirthFinalText(faction);
        confirmDialog({ title: t.title, body: t.body, yes: faction.rebirth.name, no: '그만두기', danger: true, onYes: () => doRebirth(faction, s) });
      },
    });
  }

  function doRebirth(faction: FactionConfig, s: SaveData): void {
    // 되돌릴 수 없는 일 직전 자동 백업 (GDD 24-5): 지금 상태를 저장하고 슬롯 백업에 보관한 뒤 환생한다
    persist();
    stashSlot(store, slot, 'rebirth');
    const r = performRebirth(s);
    if (!r.ok) return void nav.pop();
    persist();
    nav.reset({ id: 'rebirth-scene', locked: true, render: () => { setBgm('nest'); rebirthView(root, faction, r.record, r, nestScreen, evolvedArtOf(roomOf(faction), s)); root.scrollTop = 0; } });
  }

  /** 빈사로 모험 나가기 전 확인 창 (GDD 102장 수정 v5.228 5번): 기본 선택 = 아니요. 빈사가 아니면 바로 go */
  function askDying(s: SaveData, go: () => void): void {
    if (!s.nest.collapsed || s.nest.dead) return go();
    const k = BALANCE.provisional.nest.care.dying;
    confirmDialog({
      title: '빈사 상태로 나가기',
      body: `빈사 — 체력 ${Math.round(k.hpFraction * 100)}% · 공격·블록 속도와 보상 절반, 지면 사망합니다.`,
      yes: '나가기', no: '아니요', danger: true, onYes: go,
    });
  }

  /** 출발 체력이 문턱 아래면 확인 창 (GDD 193장 2, 자유 모험 [출발]과 같은 창 — planView). 빈사는 askDying 이 먼저 물었다 */
  function askLowHp(s: SaveData, go: () => void): void {
    const hp = departHpOf(s);
    if (s.nest.collapsed || !lowDepartHp(hp)) return go();
    confirmDialog({
      title: '체력이 낮습니다',
      body: `체력이 ${Math.round(hp * 100)}%입니다. 지면 이번에 얻은 것을 잃습니다. 그래도 나갑니다.`,
      yes: '출발', no: '그만', danger: true, onYes: go,
    });
  }

  /** 사망이면 원정·훈련·탑·쟁탈전을 막고 안내 띠 (GDD 102-3). 막았으면 true */
  function careBlocked(s: SaveData): boolean {
    const b = careBlock(s);
    if (!b) return false;
    showToast(careBlockText(b), 0, 4200);
    return true;
  }

  // ── 원정 ──
  /** 일반 모험 챕터 맵 (GDD 6-2, C.692 — C안): 월드맵 '모험' → 챕터 맵 → 노드 → 스테이지 창 [타일 배치][자동 진행][출발] → 원정 (C.839 — 옛 모험 준비 화면 단계 없음). 뒤로 = 월드맵 */
  function chapterMapScreen(faction: FactionConfig, endlessOpen = false): void {
    if (!save) return;
    let openE = endlessOpen; // 처음 그릴 때만 (뒤로 돌아와 다시 그릴 땐 안 연다)
    nav.push({
      id: 'chapter-map', locked: false,
      render: () => {
        const autoE = openE;
        openE = false;
        setBgm('expedition');
        chapterMapView(root, faction, save!, {
          onWorld: () => nav.back(),
          // 스테이지 창 아래 출발 줄 (GDD 6-2 v6.554, C.839 — 사용자 "출발준비 누르면 아예 새 창으로 넘기지 말고, 그 출발준비 누르는 창에다가 정보랑 설정할 수 있는 것들을 띄워"):
          // [닫기][타일 배치 n/5][자동 진행][출발] — 옛 [출발 준비] → 모험 준비 화면 단계 없음. 가져갈 타일 = 모험 기억(C.792)으로 미리 골라 둔 것, 창을 닫았다 열어도 유지
          depart: storyDepartOpts(faction, save!),
          onChange: () => persist(),
          // [무한 모험] (GDD 6-18, C.738): 환생 1회부터 — 잠기면 자물쇠 + '환생 1회', 눌러도 안 열림
          // C.845 (사용자 "무한모험도 맞춰"): 스테이지 창과 같은 틀의 무한 모험 창 — 처음 = 마지막에 출발한 난이도, 없으면 추천 (C.751 → C.792 모험 기억)
          endless: endlessDepartOpts(faction, save!),
          ...(autoE ? { endlessOpen: true } : {}),
          ...(!endlessUnlocked(save!.rebirth.count) ? { endlessLocked: `환생 ${BALANCE.provisional.endless.minRebirths}회` } : {}),
        });
        root.scrollTop = 0;
      },
    });
  }

  /** 무한 모험 추천 난이도 (C.751, GDD 6-18): 지금 능력치(종족값·노력치·초월자 보너스) 평균 × (1 + 붕옥 데미지) → endlessRecommend */
  function endlessRecOf(s: SaveData): number {
    return endlessRecommend({ stats: currentStats(s.evolution, s.factionId, statBonusOf(s).total), hogyokuDamage: hogyokuDamageOfSave(s) });
  }

  /** 원정 한 판 만들기 (스토리 스테이지 · endLevel = 무한 모험 난이도) — 출발 전 상태(저장 안 함) */
  function buildAdventure(faction: FactionConfig, stageSel: { id: string; diff: StageDiff }, endLevel: number | null): ExpeditionState {
    const s = save!;
    const exp = createExpedition({
      factionId: faction.id,
      seed: Math.floor(Math.random() * 2 ** 32),
      runId: nextRunId(s),
      hunger: s.nest.hunger,
      condition: s.nest.condition,
      bond: s.nest.bond,
      rebirths: s.rebirth.count,
      care: departCareOf(s), // 쇠약·피곤 (GDD 102-2)
      hpFraction: departHpOf(s), // 홈 체력 그대로 출발 (GDD 123장 2)
      deck: ownedTileList(s.tiles, faction.id),
      risk: s.nest.risk,
      build: s.build,
      evolution: s.evolution,
      groundId: lastGround(s),
      // 원정 난이도 ★ (GDD 32-1): 기본 = 내 단계(권장), 배치 단계에서 연 ★ 안에서 바꾼다
      difficulty: defaultDifficulty(s),
      streak: streakFor(s, defaultDifficulty(s)),
      // 일반 모험 스테이지 (C.680, GDD 6-1 v6.407): 챕터 맵 화면 전 임시 = 지금 도전할 스테이지(열린 것 중 가장 높은 곳)·노멀
      stage: endLevel !== null ? { ...stageSel, mode: 'endless', level: endLevel } : stageSel, // 끝방 보스 확률 = 이번 모험의 바퀴 (v6.463) · 무한 모험 = 난이도 (엔진이 챕터 스테이지로 바꾼다)
      liberationTrained: liberationAccess(s).trained,
      // 타일 변수 5종 (GDD 25-5): 드래프트·인접 시너지·이벤트 타일·바퀴 변이. 상인은 가진 골드로 산다
      tileVariants: true,
      gold: s.shared.tradeCoins,
      statBonus: statBonusOf(s).total,
      hogyokuDamage: hogyokuDamageOfSave(s),
      // 첫 진화 전에는 타일 잠김 (GDD 64장): 드래프트·이벤트 타일 없음
      tilesLocked: !tilesUnlocked(s),
      // 펫 (GDD 90장): 데리고 다니는 펫(친밀도까지) · 바퀴 끝 보상 펫
      pet: petsUnlocked(s) ? carriedPet(s.shared.pets) : null, // 펫 = 첫 환생 뒤 (GDD 241-0)
      pet2: carriedPetsOf(s).pet2, // 2번째 칸 펫 (GDD 8-7 1차 추성, C.506)
      petDrops: petsUnlocked(s),
      gear: loadoutCarry(s),
      gearDrops: gearUnlocked(s), // 장비 = 2단계부터 (GDD 241-0)
      gearArmorOnly: !featureUnlocked(s, 'accessory'), // 장신구 해금(해방 클리어) 전 = 방어구만 (C.915 — 못 끼는 장신구가 나오던 것)
      weaponDrops: weaponUnlocked(s), // 무기 아이템(각인석) = 무기 해금 뒤에만 (C.840, GDD 10-2)
      // 미로 (GDD 6-17 — C.597 갈래 지도 → C.609 사각 미로): 일반 모험 = 바퀴 대신 사각 미로 한 판. 자동 모드는 갈림길 카드 창·걷기 지도의 [자동]
      branch: true,
    });
    // 모험 기억 (GDD 6-2 v6.516, C.792): 지난번 가져간 타일 구성을 미리 골라 둔다 — 지금 가진 것만(종류마다 가진 장수까지), 미로에 못 가져가는 타일은 뺀다
    if (tilesUnlocked(s)) {
      const mem = rememberedTiles(s.adventure.memory.tiles, exp.deck).filter(pickableTile);
      if (mem.length) pickBranchTiles(exp, mem);
    }
    // 테스트 패널 [불러오기] 원정 예약 (GDD 112장 2): 이벤트 타일은 첫 빈 칸, 변이는 1바퀴에
    if (testOn) {
      const f = applyTestExpeditionForce(exp);
      const what = [f.eventTile ? tileName(f.eventTile, faction.id) : null, f.mutation ? mutationName(f.mutation, faction.id) : null].filter(Boolean).join(' · ');
      if (what) showToast({ eyebrow: '테스트', title: '불러온 것을 놓았습니다', meta: what }, 0, 2400);
    }
    return exp;
  }

  /** 원정 출발 (옛 모험 준비 [출발] 몸통 — 스토리 스테이지 창 출발 줄·무한 모험 준비 화면이 같이 쓴다). replace = 준비 화면을 원정으로 바꾼다 */
  function launchAdventure(faction: FactionConfig, exp: ExpeditionState, replace: boolean): void {
    const s = save!;
    s.difficulty.last = exp.difficulty;
    if (exp.stage && exp.stage.mode !== 'endless') s.adventure.last = { stage: exp.stage.id, diff: exp.stage.diff };
    if (battleItemUnlocked(s)) departFillBattleSlot(s); // 출발 때 빈 소모품 칸이면 자동으로 (GDD 212장 4) — 칸이 열린 뒤에만 (241-0)
    const sortieUsed = departSortie(s, exp); // 출정품: 칸마다 1개 소모 → 이 원정 효과 (GDD 241-D 5)
    rememberDepart(s.adventure, { mode: exp.stage?.mode === 'endless' ? 'endless' : 'story', level: exp.stage?.level ?? null, tiles: exp.branch?.picked ?? [] }); // 모험 기억 (C.792): 다음에 모험을 열면 이 모드·난이도·타일로
    setBranchAutoBlocks(exp, s.autoBlocks); // 자동 블록 켜기/끄기 (GDD 6-17 자동 ②, C.731): 자동 진행 설정 창의 트랙 설정을 이 원정에
    spendBranchTiles(s, exp); // 미로 타일 = 소모품 (GDD 6-17 v6.314, C.611): 골라 가져간 타일은 출발하는 순간 가방에서 사라진다(이벤트 칸을 밟았는지·자동 모드와 무관)
    if (sortieUsed.length) showToast({ eyebrow: '출정품', title: sortieUsed.map((id) => consumableName(id)).join(' · '), meta: '이번 모험 동안 효과' }, 0, 2400);
    activeExp = exp;
    saveProgress(exp); // 이어하던 원정이 있었다면 여기서 덮어쓴다 = 패배 처리 없이 버려진다
    // 원정 흐름(지도·전투·흡수·결과)은 한 덩어리라 취소로 빠져나가지 않는다(locked). 끝나면 홈으로
    const entry = { id: 'expedition', locked: true, render: () => { armEnterFx(); showExpedition(faction, exp, '출발!'); root.scrollTop = 0; } };
    if (replace) nav.replace(entry);
    else nav.push(entry);
  }

  /** 무한 모험 창 설정 (GDD 6-18 v6.560, C.845): 처음 난이도 = 모험 기억 · 없으면 추천, 추천·내 전투력, 첫 깸 영옥. [출발] = 바로 원정 (스토리 창과 같은 순서) */
  function endlessDepartOpts(faction: FactionConfig, s: SaveData): EndlessDepartOpts {
    const rec = endlessRecOf(s);
    return {
      level: s.adventure.memory.level ?? rec,
      recommended: rec,
      myPower: combatPowerOfSave(s),
      jade: (d) => ({ n: endlessJadeOf(d), taken: isEndlessClear(s.endless.levels[String(d)]) }),
      onGo: (level, picked, auto) => {
        if (!save || careBlocked(save) || !endlessUnlocked(save.rebirth.count)) return;
        const a = save.adventure;
        const st = isStageOpen(a, a.last.stage, a.last.diff) ? { id: a.last.stage, diff: isDiffOpen(a, a.last.stage, a.last.diff) ? a.last.diff : 'normal' as const } : { id: frontierStage(a).id, diff: 'normal' as const };
        const exp = buildAdventure(faction, st, clampEndlessLevel(level)); // 엔진이 난이도 챕터 스테이지로 바꾼다
        resumeNote = '';
        beginPlanning(exp);
        if (exp.branch) pickBranchTiles(exp, picked);
        setBranchAuto(exp, auto);
        finishPlanning(exp);
        launchAdventure(faction, exp, false);
      },
    };
  }

  /** 기능 해금 조건 → '…후 해금' 문구 (C.896, 자동 진행 칸 '환생 n회 후 해금'과 같은 꼴) */
  function featureUnlockText(c: { tierIndex: number } | { ascended: true } | { rebirths: number }): string {
    if ('tierIndex' in c) return `${c.tierIndex + 1}단계 도달 후 해금`;
    if ('rebirths' in c) return `환생 ${c.rebirths}회 후 해금`;
    return '해방 클리어 후 해금';
  }

  /** 스토리 모험 스테이지 창 출발 줄 설정 (GDD 6-2 v6.554, C.839): 가진 타일·모험 기억 타일·자동 진행 잠김·출발 체력 */
  function storyDepartOpts(faction: FactionConfig, s: SaveData): StageDepartOpts {
    const deck = ownedTileList(s.tiles, faction.id);
    const tiles = tilesUnlocked(s);
    const autoLocked = !autoRunUnlocked(s.rebirth.count);
    return {
      deck,
      picked: tiles ? rememberedTiles(s.adventure.memory.tiles, deck).filter(pickableTile) : [],
      tilesLocked: !tiles,
      ...(tiles ? {} : { tilesLockText: featureUnlockText(BALANCE.provisional.unlocks.tiles) }), // 타일 잠김 바 (C.896): 해금 조건을 그대로 읽어 '…후 해금'
      autoPanel: () => autoRunPanel(faction, s, persist, autoLocked ? `환생 ${BALANCE.provisional.autoRun.minRebirths}회 후 해금` : undefined), // 자동 진행 설정 칸 (C.844): 바꾸는 즉시 저장 — [자동 진행] = 바로 출발 · 잠김 = 네모 판 + 자물쇠 + '환생 1회 후 해금'(C.847)
      ...(autoLocked ? { autoLocked: `환생 ${BALANCE.provisional.autoRun.minRebirths}회` } : {}),
      hpFraction: departHpOf(s),
      ...(s.nest.collapsed ? { hpNoWarn: true } : {}),
      onGo: (id, diff, picked, auto) => {
        if (!save || careBlocked(save)) return;
        const exp = buildAdventure(faction, { id, diff }, null);
        resumeNote = '';
        // 모험 준비 화면 [출발] 과 같은 순서: 배치 단계 열기 → 가져갈 타일 → 자동 여부 → 배치 끝
        beginPlanning(exp);
        if (exp.branch) pickBranchTiles(exp, picked);
        setBranchAuto(exp, auto);
        finishPlanning(exp);
        launchAdventure(faction, exp, false);
      },
    };
  }

  // ── 특수던전 (GDD 6-16 v6.017 → v6.246, C.427·C.564 — 옛 도전의 탑 36장 → 139장 1): 월드맵 장소. 위 탭 [탑][요일던전][보스전], 처음 = 탑. 뒤로 = 월드맵.
  //    탑 = 한 층 = 전투 한 판(체력 가득, 흡수 없음, 리스크·허기·컨디션 그대로). 요일던전·보스전도 같은 전투 엔진·같은 규칙(리스크·배부름 변화 없음) ──
  let specialTab: SpecialTab = 'tower';
  // C.805 (사용자 2026-12-10 "특수던전도 수련장처럼 종류들 블록형태로 띄워."): 월드맵에서 들어오면 처음 = 종류 카드 4장(specialHubView).
  //   카드를 누르면 그 종류 화면(옛 탭 화면 그대로 — 위 탭으로 서로 오감), 뒤로 = 카드 화면 → 월드맵
  function towerScreen(faction: FactionConfig): void {
    if (!save) return;
    const onHelp = (): void => openHelp('expedition', false);
    const renderTab = (): void => {
      setBgm('expedition');
      const hd = { onTab: (t: SpecialTab) => { specialTab = t; renderTab(); }, onHelp };
      if (specialTab === 'tower') {
        towerView(root, faction, save!, { onChallenge: (f) => towerBattle(faction, f), onHelp: hd.onHelp }, specialHead(faction, 'tower', hd));
      } else {
        specialState(save!); // 주·날이 바뀌었으면 횟수 비움
        if (testOn) testRefillSpecial(save!); // 테스트 칸: 이미 다 쓴 옛 테스트 칸도 다시 열린다 (C.457)
        specialDungeonView(root, faction, save!, specialTab, {
          ...hd,
          onDaily: (id, star, practice) => startSpecialRun(faction, { mode: 'daily', target: id, star, practice }),
          onBoss: (e, star, practice) => startSpecialRun(faction, { mode: 'boss', target: e.id, star, entry: e, practice }),
          onRaid: (e, star, practice) => startRaid(faction, e, star, practice),
        });
      }
      root.scrollTop = 0;
    };
    const renderHub = (): void => {
      setBgm('expedition');
      specialState(save!);
      if (testOn) testRefillSpecial(save!);
      specialHubView(root, faction, save!, { onPick: (t) => { specialTab = t; nav.push({ id: 'tower', locked: false, render: renderTab }); }, onHelp });
      root.scrollTop = 0;
    };
    nav.push({ id: 'tower', locked: false, render: renderHub });
  }

  // ── 토벌전 (C.566, GDD 6-16 v6.246 '보스전의 모험판'): 모험 엔진 고정 길 1바퀴(expedition raid 옵션) — 걷기·전투 화면은 모험 그대로, 정산은 특수던전 ──
  const raidRuns = new WeakMap<ExpeditionState, { entry: RaidEntry; star: number; practice: boolean; battles: CombatState[] }>();
  const raidCaption = (faction: FactionConfig, exp: ExpeditionState): string => {
    const rr = raidRuns.get(exp)!;
    return `${specialDungeonLabels(faction).tabs.raid}${rr.practice ? ' 연습' : ''} · ${raidName(faction, rr.entry)} · ${difficultyText(faction, rr.star)}`;
  };

  /** 토벌전 한 입장: 토벌전 입장권 1장(연습은 없이) → 고정 길 걷기·전투(체력 이어감, 흡수·전리품·타일 없음) → 보스를 이기면 끝 → 특수던전 정산·결과 */
  function startRaid(faction: FactionConfig, e: RaidEntry, star: number, practice: boolean): void {
    if (!save || careBlocked(save)) return;
    const s0 = save;
    if (!practice && !enterSpecial(s0, 'raid', e.id)) {
      const L = specialDungeonLabels(faction);
      showToast({ eyebrow: L.name, title: fixParticles(`${L.tickets.raid}이(가) 없습니다`), meta: '월요일 05:00 에 채움 · 상점 기타 탭' }, 0, 1800);
      return;
    }
    if (testOn) testRefillSpecial(s0);
    persist();
    const exp = createExpedition({
      factionId: faction.id,
      seed: Math.floor(Math.random() * 2 ** 32),
      hunger: s0.nest.hunger,
      condition: s0.nest.condition,
      bond: s0.nest.bond,
      rebirths: s0.rebirth.count,
      deck: [],
      risk: s0.nest.risk,
      build: s0.build,
      evolution: s0.evolution,
      liberationTrained: liberationAccess(s0).trained,
      statBonus: statBonusOf(s0).total,
      hogyokuDamage: hogyokuDamageOfSave(s0),
      groundId: e.def.ground,
      difficulty: contentStar(raidDiffRA(e, star).R), // ★ 별칭 (바퀴 공격 배율·특수 적 문턱) — 세기는 raid.ra (코딩 F)
      gear: loadoutCarry(s0),
      pet: petsUnlocked(s0) ? carriedPet(s0.shared.pets) : null,
      pet2: carriedPetsOf(s0).pet2,
      hpFraction: 1, // 특수던전 = 체력 가득으로 시작 (판끼리는 이어 간다)
      raid: { road: e.def.road, bossId: e.boss.id, ra: raidDiffRA(e, star) },
    });
    raidRuns.set(exp, { entry: e, star, practice, battles: [] });
    activeExp = exp;
    nav.push({
      id: 'expedition', locked: true,
      render: () => {
        armEnterFx();
        showExpedition(faction, exp, `${raidName(faction, e)} 개시!`);
        root.scrollTop = 0;
      },
    });
  }

  /** 토벌전 끝 정산 (recordExpedition 대신 특수던전 정산 — 모험 보상·흡수·걸음·배부름은 남기지 않는다) → 결과 화면 함수 */
  function prepareRaidEnd(faction: FactionConfig, exp: ExpeditionState): () => void {
    activeExp = null;
    const rr = raidRuns.get(exp)!;
    const s0 = save!;
    const total = Object.keys(rr.entry.def.road).length + 1;
    const res = settleSpecialRun(s0, { mode: 'raid', target: rr.entry.id, bossId: rr.entry.boss.id, star: rr.star, battles: rr.battles, total, quit: exp.endReason === 'abort', practice: rr.practice });
    persist();
    return () => {
      nav.replace({
        id: 'special-result', locked: true,
        render: () => {
          specialResultView(root, faction, s0, { mode: 'raid', practice: rr.practice, target: rr.entry.id, name: raidName(faction, rr.entry), star: rr.star, total, battles: rr.battles }, res, { onBack: () => nav.pop() });
          root.scrollTop = 0;
        },
      });
      if (!rr.practice) showTitleToasts(s0, faction, persist);
    };
  }

  /** 특수던전 요일던전·보스전 한 입장: 입장권 1장 차감(실패·나가기도 차감) → 전투 n판(체력 이어감) → 정산 → 결과.
   *  연습(C.564, GDD 6-16 v6.248) = 입장권 없이 같은 적·같은 ★, 판 기록·도감·보상·빈사 사망 없음(런 로그에 연습 표시만) */
  function startSpecialRun(faction: FactionConfig, run: { mode: SpecialMode; target: string; star: number; entry?: BossRushEntry; practice?: boolean }): void {
    if (!save || careBlocked(save)) return;
    const s0 = save;
    const practice = !!run.practice;
    if (!practice && !enterSpecial(s0, run.mode, run.target)) {
      const L = specialDungeonLabels(faction);
      showToast({ eyebrow: L.name, title: fixParticles(`${L.tickets[run.mode]}이(가) 없습니다`), meta: run.mode === 'daily' ? '매일 05:00 에 채움 · 상점 기타 탭' : '월요일 05:00 에 채움 · 상점 기타 탭' }, 0, 1800);
      return;
    }
    if (testOn) testRefillSpecial(s0); // 테스트 칸은 입장권을 쓰지 않는다 (C.457: 깨고 나오면 [이번 주 끝]으로 잠겨 진행이 막혔다)
    persist();
    const enemies = run.mode === 'daily' ? dailyEnemies(run.target as DailyDungeonId, run.star, dayStartOf(Date.now())) : [bossRushEnemy(run.entry!, run.star)];
    const runR = run.mode === 'daily' ? dailyRA(run.star).R : bossRushDiffRA(run.entry!, run.star).R;
    const bossId = run.mode === 'boss' ? run.entry!.bossId : undefined;
    const name = run.mode === 'daily' ? dailyName(faction, run.target as DailyDungeonId) : bossRushName(faction, run.entry!);
    const done: CombatState[] = [];
    let settled = false;
    const settle = (quit: boolean) => {
      if (settled) return null;
      settled = true;
      const res = settleSpecialRun(s0, { mode: run.mode, target: run.target, bossId, star: run.star, battles: done, total: enemies.length, quit, practice });
      persist();
      return res;
    };
    const fight = (i: number, hp: number, first: boolean): void => {
      const e = {
        id: 'special-battle', locked: true,
        render: () => {
          const params = sideBattleParams(s0, !!bossId || enemies[i]!.class === 'elite');
          const enemy = enemies[i]!; // C.565: 탑의 주인 다시 싸우기 삭제 — 보스 이름 = 보스전 데이터
          const s = createSpecialCombat(enemy, runR, params, Math.floor(Math.random() * 2 ** 32), hp, bossId); // 적 기준 능력치 = 단계·난이도 R (코딩 F)
          setBgm(bossId ? 'boss' : enemy.class === 'elite' ? 'elite' : 'battle');
          const bgKey = run.mode === 'daily' ? specialDungeonLabels(faction).daily[run.target]?.art : specialDungeonLabels(faction).bossArt[run.target];
          battleView(root, faction, s, {
            ...(practice ? {} : battleItemOpts(s0, s)), // 연습은 소모품을 쓰지 않는다 (끝나면 원래 상태 그대로)
            tierIndex: artTierIndexOf(s0),
            ...battleBasis(s0),
            skinId: artSkinOf(s0),
            banner: `${specialDungeonLabels(faction).name}${practice ? ' 연습' : ''} · ${name} · ${difficultyText(faction, run.star)}${enemies.length > 1 ? ` · ${i + 1}/${enemies.length}판` : ''}`,
            ...(bossId ? { boss: { eyebrow: '보스' }, enter: true } : {}),
            bg: specialSceneBg(bgKey ?? faction.arenaBg),
            onQuit: () => { settle(true); nav.pop(); },
            onEnd: (st) => {
              if (!practice) recordSpecialBattle(s0, st); // 연습은 판 기록·적 도감 없음
              done.push(st);
              if (st.status === 'won' && i < enemies.length - 1) {
                persist();
                fight(i + 1, hpFractionAfter(st), false);
                return;
              }
              const res = settle(false)!;
              nav.replace({
                id: 'special-result', locked: true,
                render: () => {
                  specialResultView(root, faction, s0, { mode: run.mode, practice, target: run.target, name, star: run.star, total: enemies.length, battles: done }, res, {
                    onBack: () => nav.pop(),
                  });
                  root.scrollTop = 0;
                },
              });
              showTitleToasts(s0, faction, persist);
            },
          });
          root.scrollTop = 0;
        },
      };
      if (first) nav.push(e);
      else nav.replace(e);
    };
    fight(0, 1, true);
  }

  /** 원정 밖 전투(탑·특수던전) 공통 전투 파라미터: 빌드·진화·해방 시작 게이지·장비(strong = 강적·보스 피해)·펫·빈사 */
  function sideBattleParams(s0: SaveData, strong: boolean): Partial<CombatParams> {
    const params = buildCombatParams(s0.build, s0.factionId);
    applyEvolutionToParams(params, s0.evolution, s0.factionId, statBonusOf(s0).total, s0.training.completed, hogyokuDamageOfSave(s0));
    if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(s0.nest, s0.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
    params.liberationStartGauge = liberationStartGaugeOf();
    applyGearToParams(params, loadoutCarry(s0), strong);
    applyPetsToParams(params, carriedPet(s0.shared.pets), carriedPetsOf(s0).pet2); // 펫 공격·고유 버프·공통 특성 (GDD 9-4 v6.377, C.650) · 2번째 칸 펫 (C.506)
    applyCareToParams(params, battleCareOf(s0)); // 빈사: 체력 10%·속도 절반 (GDD 102장 수정)
    return params;
  }

  /** 전투 [소모품] (GDD 108장 3번·105장 수정 3): 장비 화면 소모품 칸에 든 것을 이 전투에 싣고, 쓰면 보관 개수 −1 후 저장. 칸이 비었거나 0개면 버튼 비활성 */
  function armBattleItem(sv: SaveData, st: CombatState): BattleViewOptions['battleItem'] {
    const it = battleItemUnlocked(sv) ? battleItemEffectOf(sv) : null; // 전투 소모품 칸 = 2단계부터 (GDD 10-2, C.518)
    st.params.battleItem = it;
    if (!it) return undefined;
    return { count: sv.shared.items[it.id] ?? 0, onUse: () => { spendBattleItem(sv, it.id); persist(); } };
  }

  /** 전투 화면 소모품 옵션 (GDD 108장 3번 · 193장 6): 실은 소모품 + 칸이 비었을 때 [소모품]으로 고르기(고르면 칸에 넣고 저장, 이 전투에 싣는다) */
  function battleItemOpts(sv: SaveData, st: CombatState): Pick<BattleViewOptions, 'battleItem' | 'pickBattleItem'> {
    return {
      battleItem: armBattleItem(sv, st),
      pickBattleItem: {
        options: () => (battleItemUnlocked(sv) ? ownedBattleItems(sv) : []).map((id) => ({ id, label: `${consumableName(id)} ×${sv.shared.items[id] ?? 0} · ${battleItemBrief(id)}` })),
        pick: (id) => {
          if (!battleItemUnlocked(sv) || !fillBattleSlot(sv, id)) return undefined;
          persist();
          return armBattleItem(sv, st);
        },
      },
    };
  }

  /** 모험(원정) 전투 소모품 (GDD 212장 1·2): 소모품 칸에 끼운 것만, 걷기·전투 어디서든 바퀴당 1번. 이번 바퀴에 이미 썼으면 싣지 않고 버튼 흐림('씀'),
   *  쓰면 1개 줄이고 바퀴 사용을 남긴 뒤 저장. 빈 칸 고르기 창은 없음(193장 6 의 전투 중 고르기 — 212장 4 가 우선, 바꾸기는 바퀴 끝 창) */
  function expBattleItemOpts(sv: SaveData, exp: ExpeditionState, st: CombatState): Pick<BattleViewOptions, 'battleItem' | 'lapItem'> {
    const spent = lapItemLock(sv, exp) === LAP_ITEM_USED;
    const it = spent || !battleItemUnlocked(sv) ? null : battleItemEffectOf(sv);
    st.params.battleItem = it;
    const lapItem = { spentId: spent ? sv.shared.battleItem : null, ...(hasLaps(exp) ? {} : { noLaps: true }) };
    if (!it) return { battleItem: undefined, lapItem };
    // 222장 6: 쓰면 세이브만 저장 — 원정 중간 저장은 전투 직전 그대로(다시 켜면 battleEntry 로 되돌림), 바퀴 사용 기록은 전투가 끝날 때 저장
    return { battleItem: { count: sv.shared.items[it.id] ?? 0, onUse: () => { spendLapItem(sv, exp, it.id); persist(); } }, lapItem };
  }

  /** 탑 전투 화면 (결과에서 [다음 층]·[다시 도전]으로 올 때는 같은 자리를 바꿔 끼운다) */
  function towerBattle(faction: FactionConfig, f: TowerFloor, again = false): void {
    if (save && careBlocked(save)) return;
    const e = { id: 'tower-battle', locked: true, render: () => { runTower(faction, f); root.scrollTop = 0; } };
    if (again) nav.replace(e);
    else nav.push(e);
  }

  function runTower(faction: FactionConfig, f: TowerFloor): void {
    if (!save) return;
    const s0 = save;
    const params = sideBattleParams(s0, f.kind === 'elite' || !!f.bossId); // 장비 (GDD 91장): 강적·보스 층이면 강적 피해도
    // 꼭대기 보스 이름은 종족 설정 (적 정의의 이름을 그 문구로 바꿔 끼운다)
    const floor = f.final ? { ...f, enemy: { ...f.enemy, name: { '*': towerLabels(faction).finalBossName } } } : f;
    const s = createTowerCombat(floor, params, Math.floor(Math.random() * 2 ** 32));
    setBgm(f.bossId ? 'boss' : f.kind === 'elite' ? 'elite' : 'battle');
    battleView(root, faction, s, {
      ...battleItemOpts(s0, s),
      tierIndex: artTierIndexOf(s0),
      ...battleBasis(s0),
      skinId: artSkinOf(s0),
      banner: `${towerLabels(faction).name} · ${towerFloorText(faction, f.floor)} · ${powerText(f.ra.R)}`,
      ...(f.bossId ? { boss: { eyebrow: '보스' }, enter: true } : {}),
      ...(towerTicketDrop(f, s.seed) ? { winRewards: rewardItemsOf(faction, save, [{ kind: 'ticket', n: 1 }]) } : {}), // 강적·보스 층 수련권 (GDD 216장 1) — recordTowerBattle 과 같은 굴림
      bg: towerSceneBg(faction, f),
      onQuit: () => nav.pop(),
      onEnd: (done) => {
        const ev0 = { ...s0.evolution.ev }; // 결과 노력치 칩 (GDD 217장 3) — 탑은 지금 노력치를 주지 않아 보통 칩 없음
        const res = recordTowerBattle(s0, f, done);
        const evRow = { start: ev0, end: { ...s0.evolution.ev } };
        persist();
        nav.replace({
          id: 'tower-result', locked: true,
          render: () => {
            towerResultView(root, faction, f, done, res, {
              onNext: res.won && res.next !== null ? () => towerBattle(faction, towerFloor(res.next!), true) : null,
              onAgain: () => towerBattle(faction, f, true),
              onBack: () => nav.pop(),
            }, evRow, rewardItemsOf(faction, save, towerRewardSpecs(res))); // 획득 보상 바둑판 (GDD 6-12 v6.350)
            root.scrollTop = 0;
          },
        });
        showTitleToasts(s0, faction, persist);
      },
    });
  }

  /** 첫 원정 튜토리얼 (GDD 67장): 고정 짧은 길(배치 단계·탭 없음) → 걷기·조우 안내 → 약한 적 1마리 → 튜토리얼 흡수 → 귀환 */
  function startTutorialRun(faction: FactionConfig): void {
    if (!save || careBlocked(save)) return;
    const exp = createExpedition({
      factionId: faction.id,
      seed: Math.floor(Math.random() * 2 ** 32),
      runId: nextRunId(save),
      hunger: save.nest.hunger,
      condition: save.nest.condition,
      bond: save.nest.bond,
      rebirths: save.rebirth.count,
      care: departCareOf(save), // 쇠약·피곤 (GDD 102-2)
      hpFraction: departHpOf(save), // 홈 체력 그대로 출발 (GDD 123장 2)
      deck: [],
      risk: save.nest.risk,
      build: save.build,
      evolution: save.evolution,
      gold: save.shared.tradeCoins,
      statBonus: statBonusOf(save).total,
      hogyokuDamage: hogyokuDamageOfSave(save),
      tutorial: true,
      // 튜토리얼 미로 (GDD 13-2 v6.313, C.611): 갈림길 카드 2장(힌트 없음) → 어느 쪽이든 보급 칸(구급상자·첫 끼니) → 각본 전투
      branch: { dungeon: 'tutorial' },
    });
    resumeNote = '';
    activeExp = exp;
    saveProgress(exp);
    let opened = false;
    nav.replace({
      id: 'expedition', locked: true,
      render: () => {
        armEnterFx();
        showExpedition(faction, exp, '첫 모험 출발!');
        root.scrollTop = 0;
        if (opened) return;
        opened = true;
        // 걷기·조우 안내 동안 원정 시간이 멈춘다
        signalHold('hold');
        showGuide(faction, 'first-run', { finishLabel: '걷기 시작', pauseLabel: '안내 중 — 모험 멈춤', onDone: () => {
          signalHold('release');
          // 회복 물건 안내 노란 알림은 뺐다 (GDD 161장 1번: 소모품은 알리지 않는다). 쓰는 법은 모험 안내·도움말에 있다
        } });
      },
    });
  }

  /** 사냥터 기본 선택 (GDD 24-2): 마지막 원정의 사냥터가 아직 열려 있으면 그것, 아니면 기본 사냥터 */
  function lastGround(s: SaveData): string | undefined {
    const last = s.runLog.runs[s.runLog.runs.length - 1]?.groundId;
    return openGrounds(s.evolution.tierIndex).some((g) => g.id === last) ? last : undefined;
  }

  /** 저장된 원정으로 돌아간다: 저장된 시점의 화면(전투 직전·흡수·둥지 칸 귀환 선택·이동 중)으로 복원 */
  function resumeExpedition(exp: ExpeditionState): void {
    const faction = withKitRiskName(getFaction(exp.factionId), exp.evolution.kit?.id);
    activeExp = exp;
    // 저장된 배속 값은 무시한다 (C.118, GDD 62장: 1배 고정)
    if (exp.phase === 'battle') {
      // 전투 재시작 (GDD 222장 6): 전투 중간 상태는 저장하지 않는다 — 들어가기 직전 상태(체력·블록 바·소모품)로 그 전투를 처음부터. 런 로그 battleRestarts
      if (save && restartBattleOnResume(save, exp)) {
        persist();
        showToast({ eyebrow: '전투 재시작', title: '싸우던 전투를 처음부터 다시 합니다', meta: '들어가기 직전 상태(체력·소모품)로 되돌렸습니다' }, 0, 3200);
      }
      runBattle(faction, exp);
    } else if (exp.phase === 'absorb') afterBattle(faction, exp);
    else if (drainEvents(exp).length > 0) breakthroughScreen(faction, exp, () => showExpedition(faction, exp, '모험을 이어갑니다'));
    else showExpedition(faction, exp, '모험을 이어갑니다');
  }

  /** 전투 직전 강적·보스 WARNING 경고가 떠 있다 (GDD 76장, C.128) */
  let warnOpen = false;

  function runBattle(faction: FactionConfig, exp: ExpeditionState): void {
    activeExp = exp;
    const p = exp.pending!;
    // 강적·보스·포식자 둥지 사냥꾼: 전투 시작 전 약 1.5초 경고 (누르면 건너뜀). 엔진·밸런스 변경 없음
    const kind = warningKind(p, Boolean(exp.tutorial));
    if (kind && !warnOpen) {
      warnOpen = true;
      playWarning({ kind, name: shownName(pickFaction(p.enemy.name, faction.id)), elementId: p.enemy.element, factionId: faction.id, onDone: () => { warnOpen = false; beginBattle(faction, exp); } });
      return;
    }
    beginBattle(faction, exp);
  }

  function beginBattle(faction: FactionConfig, exp: ExpeditionState): void {
    activeExp = exp;
    const p = exp.pending!;
    if (save && markBattleEntry(save, exp)) saveProgress(exp); // 222장 6: 전투 직전 소모품을 중간 저장에 (다시 켜면 이 값으로 되돌림)
    const s = startBattle(exp);
    /** 이 전투 결과 정산 (한 번만): finishBattle → 승리면 원정 중간 저장(흡수 대기 상태째), 패배면 원정 끝 정산(recordExpedition·저장) */
    let finds = -1;
    const settle = (done: CombatState) => {
      if (finds >= 0) return;
      finds = exp.gearFinds?.length ?? 0;
      const rr = raidRuns.get(exp);
      if (rr) { // 토벌전 (C.566): 판마다 결과를 모은다 — 연습이 아니면 판 기록·적 도감
        rr.battles.push(done);
        if (!rr.practice && save) recordSpecialBattle(save, done);
      }
      finishBattle(exp, done);
      if (exp.phase === 'ended') settleExpeditionEnd(faction, exp);
      else saveProgress(exp); // 전투가 끝날 때마다 저장 (흡수 대기 중이면 그 상태째)
    };
    const where = `${exp.branch ? `미로 · 탐색한 방 ${exp.branch.visited.length - 1}개` : `${exp.lap}바퀴 · ${p.cell}번 칸`}${p.tileId ? ` · ${tileName(p.tileId, faction.id)}` : ''}${p.combo ? ' · 조합!' : ''}${p.synergy ? ` · ${synergyName(p.synergy, faction.id)}${p.second ? ' 2연전' : ''}` : ''}${p.trap ? ' · 함정' : ''}${exp.mutation ? ` · ${mutationName(exp.mutation, faction.id)}` : ''}`;
    // 보스전 (GDD 25-3): 음악 boss, 등장 이름 띠
    setBgm(p.boss ? 'boss' : p.enemy.class === 'elite' ? 'elite' : 'battle');
    const timeFail = battleTimeFailOf(exp); // 전투 시간 초과 = 모험 실패 (C.767, GDD 6-18 — 무한 모험)
    battleView(root, faction, s, {
      ...(timeFail ? { timeFail: { warnSeconds: timeFail.warnSeconds } } : {}),
      ...(save ? expBattleItemOpts(save, exp, s) : {}),
      tierIndex: save ? artTierIndexOf(save) : undefined,
      ...(save ? battleBasis(save) : {}),
      skinId: save ? artSkinOf(save) : undefined,
      banner: raidRuns.has(exp) ? raidCaption(faction, exp) : where,
      ...(p.boss ? { boss: { eyebrow: exp.raid ? '보스' : '보스 · 스토리 모험' } } : {}),
      // 배경 (GDD 34-1): 보스전은 무대(없으면 사냥터), 그 밖은 사냥터
      bg: (p.boss ? arenaSceneBg(faction) : null) ?? groundSceneBg(faction, exp.groundId),
      frenzy: inFrenzy(exp) ? faction.frenzyName : undefined,
      risk: exp.risk,
      absorb: !exp.raid, // 이기면 흡수 화면 (원정 전투만, C.457 — 토벌전은 흡수 없음 C.566)
      tutorial: tutorialFor(),
      // 수련권 드롭 (GDD 216장 1): 이 전투를 이기면 나올지 시드로 미리 안다 → 승리 창 보상 칸
      ...(ticketDropOf(exp) ? { winRewards: rewardItemsOf(faction, save, [{ kind: 'ticket', n: 1 }]) } : {}),
      // 원정 전투 일시정지 [귀환] (GDD 100장 v5.220, C.172): 패배로 치지 않고 걷기 중간 귀환과 같은 처리(짧은 결과 카드 · 방)
      // C.856·C.862 (GDD 6-17): 도중 귀환이 없는 모험(스토리·튜토리얼 — 모험 종류 데이터)은 [귀환] 대신 [포기], 무한·토벌전 등은 [귀환] 그대로
      ...(canReturnMidway(exp)
        ? { onReturn: () => {
          abortExpedition(exp);
          endExpedition(faction, exp);
        } }
        : { onGiveUp: () => {
          // [포기] (C.862, 모험 종류 데이터 canGiveUp): 정산 = 옛 중간 귀환과 같음(사망 없음, 클리어 아님, 튜토리얼 완료 아님) + 컨디션 패널티(C.878, 튜토리얼 없음)
          abortExpedition(exp);
          endExpedition(faction, exp);
        }, giveUpCondition: giveUpConditionLoss(exp) }),
      // 전투가 끝나는 순간 결과 저장 (GDD 6-11 v6.147, C.510 — 점검C 2번): 승리·패배 판정 때 바로 finishBattle + 저장. [결과 보기]를 누르기 전에 다시 켜도
      // 그 결과로 이어진다 — 승리 = 흡수 화면(같은 후보·보상, 다시 굴리기 없음), 패배 = 원정 정산(빈사·빈사 중 패배면 사망). 전투를 처음부터 다시 하지 않는다
      onDecided: (done) => settle(done),
      // 자동 진행 전투 (GDD 6-17 자동 ②, C.731): 막기·소모품·장비·해방 = 밸런스 봇 규칙, 자동 블록 켜짐이면 블록도(내 블록 = 3체인만, 나머지 = 바로). [중지]로 자동이 꺼지면 그 틱부터 사람 손
      ...(exp.branch?.auto ? { autoPilot: autoPilotOf(exp, s) } : {}),
      // 자동 진행 중 전투 (GDD 6-17 자동, C.732): 입력 잠금 + [중지] — 누르면 자동 진행을 끄고 이 전투부터 손으로
      // C.864: 창 안 '자동 블록' 켬/끔 = 원정 칸 + 트랙 설정, 다음 틱부터 (autoPilotOf 가 매 틱 읽는다)
      ...(exp.branch?.auto ? { autoRun: { onStop: () => { setBranchAuto(exp, false); saveProgress(exp); }, blocks: () => branchAutoBlocksOn(exp), onBlocks: (on: boolean) => setAutoBlocksLive(exp, on) } } : {}),
      onEnd: (done) => {
        settle(done);
        // 장비 드롭 알림 (GDD 91장 2번): 이 전투에서 나온 장비 — 보관함에는 귀환 때 들어간다. 161장: 알림 최소 등급(NOTIFY) 이상만
        for (const f of (exp.gearFinds?.slice(finds) ?? []).filter((f) => gearToastWanted(f.roll.grade))) showToast({ eyebrow: f.from === 'boss' ? '보스 드롭' : f.from === 'elite' ? '강적 드롭' : '장비 드롭', title: `장비 발견: ${gearDropText(f.roll, faction)}`, meta: `★${f.roll.star} · 귀환하면 가방 장비 탭으로` }, 0, 3600);
        afterBattle(faction, exp);
      },
    });
  }

  /** 자동 진행 전투 조종 (C.731): 내 블록 = 진화체 속성·분류(진화 데이터) 또는 가장 강화된 블록(빌드 강화 단계) — 엔진 myBlockRuleOf */
  function autoPilotOf(exp: ExpeditionState, s: CombatState): (s: CombatState) => ReturnType<ReturnType<typeof createAutoPilot>> {
    const form = save?.evolution.formId ? tryGetForm(save.evolution.formId) : undefined;
    const rule = myBlockRuleOf(s.params, { enhance: exp.build.enhance, formCategory: form && save ? formCategoryOf(form, save.factionId) ?? null : null });
    const pilot = createAutoPilot({ get blocks() { return branchAutoBlocksOn(exp); }, rule }); // 자동 블록 켬/끔을 틱마다 읽는다 (C.864 — 자동 진행 중 바꾸면 바로)
    return (cs) => (exp.branch?.auto ? pilot(cs) : null);
  }

  /** 자동 진행 중 '자동 블록' 켬/끔 (GDD 6-17 자동, C.864): 이 원정 + 트랙 설정(다음 출발도 같게) — 바로 저장 */
  function setAutoBlocksLive(exp: ExpeditionState, on: boolean): void {
    setBranchAutoBlocks(exp, on);
    if (save) save.autoBlocks = on;
    saveProgress(exp);
  }

  /** 승리 후 흡수 가능하면 흡수 화면 → 폭주(호로화) 연출 → 원정으로 돌아간다 */
  function afterBattle(faction: FactionConfig, exp: ExpeditionState): void {
    activeExp = exp;
    const proceed = () => {
      saveProgress(exp);
      const next = () => {
        // 튜토리얼 원정 흡수 직후 (GDD 134장 2, C.211): 치명상 장면(비틀거림·체력 막대 붉게 깜빡 + 각본 카드) 뒤 귀환 → 방에서 빈사 설명부터 회복 안내
        if (exp.phase === 'ended' && exp.tutorial) {
          const art = heroArtOf(roomOf(faction), faction.id, save ? artTierIndexOf(save) : 0, save ? artSkinOf(save) : undefined);
          return tutorialWoundView(root, faction, art, hpFractionOf(exp), BALANCE.provisional.nest.care.dying.hpFraction, () => endExpedition(faction, exp));
        }
        // 스토리 모험 보스 처치 = 걷기로 돌아가지 않고 바로 클리어 결과 (C.864 — 사용자 "보스 잡으면 걸음 화면으로 넘어가지 말고 모험 1-1 클리어")
        settleStageClear(exp);
        if (exp.phase === 'ended') return endExpedition(faction, exp);
        showExpedition(faction, exp, '전투 승리!');
      };
      if (drainEvents(exp).length > 0) breakthroughScreen(faction, exp, next);
      else next();
    };
    // 첫 원정 튜토리얼의 흡수 화면 (GDD 67장 2·3번): 4갈래 설명 + 시스템상 흡수가 아닌 '모든 능력치 +n'
    if (exp.phase === 'absorb' && exp.tutorial) return tutorialAbsorbView(root, faction, exp, proceed);
    // 갈래 지도 자동 모드 = 자동 흡수 (GDD 6-17 자동 ③, C.601): 트랙의 자동 흡수 옵션(코딩363 C.600 autoAbsorb — 고른 속성·능력치 → 둘 다/속성만/능력치만/놓아주기)으로
    //   흡수 화면 없이 바로 처리한다. 엔진이 못 하면(튜토리얼 등) 흡수 화면을 사람이 고른다. 자동이 꺼진 지도·바퀴 원정은 흡수 화면 그대로
    if (exp.phase === 'absorb' && exp.branch?.auto && save && autoAbsorb(exp, save.autoAbsorb).ok) return proceed();
    if (exp.phase === 'absorb') absorbView(root, faction, exp, proceed);
    else proceed();
  }

  function showExpedition(faction: FactionConfig, exp: ExpeditionState, msg = ''): void {
    activeExp = exp;
    setBgm('expedition');
    expeditionView(root, faction, exp, {
      tierIndex: save ? artTierIndexOf(save) : undefined,
      // 첫 진화 관문 (C.848): 관문에 걸린 몸이면 진화 임박 말풍선 대신 이 안내
      evolveGate: save && firstEvolutionGated(save) ? evolveGateHint(BALANCE.provisional.evolution.firstGateChapter) : undefined,
      skinId: save ? artSkinOf(save) : undefined,
      onBattle: () => runBattle(faction, exp),
      onSave: () => saveProgress(exp),
      onAutoBlocks: (on) => { if (save) save.autoBlocks = on; }, // 자동 진행 중 창 스위치 (C.864): 트랙 설정도 같이 — 저장은 onSave
      rewardItems: (specs: RewardSpec[]) => rewardItemsOf(faction, save, specs), // 보물 상자 결과 칸 = 공용 획득 보상 바둑판 (GDD 6-12 v6.350 · 6-17 v6.347)
      // 바퀴 끝 창 소모품 칸 (GDD 212장 3): 가진 전투 소모품으로 바꿔 끼우기 · 빼기 — 바꾸면 바로 저장
      ...(save && battleItemUnlocked(save) ? { lapItem: { // 전투 소모품 칸이 열린 뒤에만 (GDD 241-0)
        line: () => (save ? lapItemLine(save, { lap: exp.lap + 1, lapItems: exp.lapItems }, '다음 바퀴') : ''), // 바퀴 끝 창 = 다음 바퀴 기준
        short: () => { const id = save?.shared.battleItem; return id ? `${consumableName(id)} ×${save?.shared.items[id] ?? 0}` : '소모품 비었음'; },
        filled: () => !!save?.shared.battleItem,
        canChange: () => !!save, // 0개여도 누르면 고르기 창(안에 '없음') — C.823 '소모품 없다고 … 없애지마'
        change: (after: () => void) => {
          const sv = save;
          if (!sv) return;
          const cur = sv.shared.battleItem;
          const opts = ownedBattleItems(sv).filter((id) => id !== cur).map((id) => ({ key: id, label: `${consumableName(id)} ×${sv.shared.items[id] ?? 0} · ${battleItemBrief(id)}`, onPick: () => { if (setLapItem(sv, exp, id)) { saveProgress(exp); after(); } } }));
          if (cur) opts.push({ key: 'none', label: `빼기 (${consumableName(cur)})`, onPick: () => { if (setLapItem(sv, exp, null)) { saveProgress(exp); after(); } } });
          pickDialog({ title: '다음 바퀴 소모품', body: opts.length === 0 ? '넣을 전투 소모품이 없습니다.' : '소모품 칸에 끼운 1개만 모험 중에 씁니다(걷기·전투 어디서든 바퀴당 1번).', options: opts, cls: opts.length > 3 ? 'bha-shoppick--two' : undefined });
        },
      } } : {}),
      onEnded: () => endExpedition(faction, exp),
      onBreakthrough: (resume) => breakthroughScreen(faction, exp, resume),
      // 우라하라 마주침 (GDD 5-5, C.549): 걷기 화면이 칸마다 굴릴 재료(와 있나)를 묻고, 마주치면 방문을 세우고 바로 저장
      wanderer: save && !exp.raid ? { // 토벌전은 우라하라를 만나지 않는다 (C.566)
        name: marketOf(faction).props.wanderer,
        ctx: () => ({ at: Date.now(), here: !!save && wandererHere(save) }),
        onMeet: (m) => { if (save) { meetWanderer(save, exp, m); saveProgress(exp); } },
      } : undefined,
      openHelp: (onClose) => openHelp('expedition', false, onClose),
      // 걷기 중 가방 (GDD 144장 3 + 212장 1·2): 회복 물건은 다 보이지만 쓰는 것은 소모품 칸에 끼운 1개만, 바퀴당 1번(전투에서 썼어도) — 쓰면 원정 체력이 차고 바로 저장
      openBag: (onClose) => {
        const sv = save;
        if (!sv) return onClose();
        // 전투 소모품 칸이 열리기 전 (GDD 241-0: 3단계): 여는 때만 알린다
        if (!battleItemUnlocked(sv)) {
          showToast({ eyebrow: featureName(faction, 'battleItem'), title: unlockLockText(faction, 'battleItem'), meta: '' }, 0, 2200);
          return onClose();
        }
        healBag({
          items: () => {
            const slotId = sv.shared.battleItem;
            const ids = slotId && !HEAL_ITEM_IDS.includes(slotId) ? [slotId, ...HEAL_ITEM_IDS] : HEAL_ITEM_IDS;
            const lock = lapItemLock(sv, exp);
            return ids.map((id) => ({
              id, name: consumableName(id), count: sv.shared.items[id] ?? 0, detail: battleItemText(id),
              slotted: id === slotId,
              lock: id !== slotId ? (hasLaps(exp) ? '소모품 칸에 끼운 것만 씁니다 — 바퀴 끝 창에서 바꿉니다' : '소모품 칸에 끼운 것만 씁니다') : lock ?? (HEAL_ITEM_IDS.includes(id) ? null : '전투 중에만 씁니다'),
            }));
          },
          status: () => lapItemLine(sv, exp),
          hp: () => hpFractionOf(exp),
          hpCap: () => hpShownOf(exp).cap, // 빈사 = 지금 / 원래 최대 (GDD 3절 v6.320, C.610)
          use: (id) => {
            const r = useSlotItemOnWalk(sv, exp, id);
            if (r.ok) saveProgress(exp);
            return r;
          },
          onClose,
        });
      },
    }, msg);
  }

  /** 폭주(호로화) 연출 (텍스트 수준). 정식 결과(폭주·진화 정체·가면 분기)는 미정이라 임시 페널티만 있다 */
  function breakthroughScreen(faction: FactionConfig, exp: ExpeditionState, resume: () => void): void {
    breakthroughView(root, faction, exp.risk, resume, exp.branch?.auto ? 2000 : undefined); // 자동 진행이면 2초 뒤 저절로 [계속] (C.732)
  }

  /** 귀환 펫 알림 (GDD 90장): 칭호 알림 뒤에 차례로 */
  let petNotes: { eyebrow: string; title: string; meta?: string }[] = [];
  function showPetNotes(): void {
    const notes = petNotes;
    petNotes = [];
    notes.forEach((n, i) => window.setTimeout(() => showToast(n, i, 4200), 900 + i * 300));
  }

  /** 진화 연출 (GDD 8-5): fromTier = 진화 전 단계. 연출이 끝나 방으로 돌아오면 onDone.
   *  hooks (C.568, GDD 8-5 v6.254): commit = 연출(애니)이 끝나 결과로 넘어가는 순간(진짜 진화) · cancel = 3번 터치 → [취소한다](없으면 터치 취소 없음) */
  function playEvolveCut(faction: FactionConfig, s: SaveData, fromTier: number, r: Extract<EvolveResult, { ok: true }>, onDone: () => void, fromArt?: ArtUrls, hooks: EvolveCutHooks = {}, statsBefore?: Record<StatId, StatDisplay>): void {
    // 진화 전 → 후 실제 능력치 (사용자 2026-12-09): 부른 쪽이 진화 직전 상태 화면 값을 넘기고, 후 = 진화한 세이브(s)의 같은 값
    const extra = { ...(statsBefore ? { statsBefore, statsAfter: evolutionStatSnapshot(s) } : {}), elements: playerElementsOf(s.evolution), ability: s.evolution.ability, ev: { ...s.evolution.ev }, failLine: isFailLine(s.evolution), look: s.evolution.look ?? null, stats: baseStatsOf(s.evolution, faction.id), ...gainExtra(s.evolution, r.abilityGain, r.abilitySlotsAdded), art: evolvedArtOf(roomOf(faction), s), fromArt }; // 새 진화체 그림 (GDD 241-B 7·246장 1: 바뀐 뒤 모습) · 진화 전 그림(도트 진화 연출이 이 모습으로 시작)
    open('evolve-cutscene', () => evolutionView(root, faction, fromTier, s.evolution.tierIndex, r.form, () => {
      nav.pop(); // 연출이 끝나 방으로 돌아오면 첫 진화 타일 안내 (GDD 64장)
      onDone();
    }, s.build.slots.length, extra, {
      onCommit: hooks.onCommit,
      onCancel: hooks.onCancel && (() => {
        hooks.onCancel!();
        nav.pop(); // 진화하지 않고 방으로 — 그 단계에 머문다
        if (nav.top?.id === 'room') renderRoom();
        onDone();
      }),
    }), true);
  }

  /** 귀환 뒤 진화 연출 (GDD 8-5 v6.254, C.568 — 옛 [진화] [미루기] 창 폐지): 묻지 않고 곧바로 연출. 연출 차례(evolution.pending)가 세이브에 있어 연출 도중 껐다 켜도
   *  방에서 다시 튼다. 결과는 세이브 사본으로 미리 판정해 연출·결과 화면을 그리고(같은 시드라 같은 결과), 애니가 끝나는 순간 진짜 세이브를 진화시킨다.
   *  3번 터치 → [취소한다] 면 진화하지 않고 그 순간 후보를 배제(cancelEvolution). 강제 진화(취소 뒤 원정 7번)·튜토리얼 중엔 터치 취소 없음. 차례가 없으면 onDone 만 */
  function playPendingEvolution(faction: FactionConfig, s: SaveData, onDone: () => void): void {
    const pending = pendingEvolution(s);
    if (!pending) return onDone();
    const fromTier = s.evolution.tierIndex;
    const fromArt = evolvedArtOf(roomOf(faction), s); // 바뀌기 전 모습 (도트 진화 연출)
    const statsBefore = evolutionStatSnapshot(s); // 진화 직전 실제 능력치
    const preview = structuredClone(s);
    const pr = evolveAfterReturn(preview, pending);
    if (!pr.ok) return onDone();
    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      evolveAfterReturn(s, pending);
      persist();
    };
    const cancel = evolutionCancelAllowed(s, pending) ? () => {
      cancelEvolution(s);
      persist();
    } : undefined;
    // 연출 끝 = 방으로 돌아올 때 혹시 commit 이 안 됐으면(애니 단계 없이 끝남) 여기서
    playEvolveCut(faction, preview, fromTier, pr, () => { commit(); onDone(); }, fromArt, { onCommit: commit, onCancel: cancel }, statsBefore);
  }

  /** 방에 들어올 때 연출 차례가 남아 있으면 진화 연출을 다시 튼다 (C.568 — 옛 C.508 묻다 만 창 자리): 결과 화면·연출 도중 껐다 켠 경우. 틀었으면 true(방 안내는 연출 뒤) */
  function resumePendingEvolution(): boolean {
    if (!save || !pendingEvolution(save)) return false;
    const s = save;
    holdRoomGuides = true;
    window.setTimeout(() => playPendingEvolution(trackFaction(s), s, () => {
      holdRoomGuides = false;
      if (nav.top?.id === 'room') renderRoom(); // 미뤄 둔 방 안내(회복·다음 할 일)를 이제
    }), 60);
    return true;
  }

  /** 전투가 끝나는 순간 미리 정산한 원정 (GDD 6-11 v6.147, C.510): 패배 판정 때 recordExpedition·저장까지 해 두고, [결과 보기] 뒤 endExpedition 이 결과 화면만 띄운다 */
  const settledEnds = new WeakMap<ExpeditionState, () => void>();

  /** 원정 끝 정산만 지금 한다(결과 화면은 아직) — 패배 판정 순간. 결과 화면에서 다시 켜도 패배(빈사·사망)가 그대로 남아 전투를 다시 하지 않는다(패배 무르기 없음) */
  function settleExpeditionEnd(faction: FactionConfig, exp: ExpeditionState): void {
    if (!settledEnds.has(exp)) settledEnds.set(exp, raidRuns.has(exp) ? prepareRaidEnd(faction, exp) : prepareExpeditionEnd(faction, exp));
  }

  function endExpedition(faction: FactionConfig, exp: ExpeditionState): void {
    const show = settledEnds.get(exp) ?? (raidRuns.has(exp) ? prepareRaidEnd(faction, exp) : prepareExpeditionEnd(faction, exp));
    settledEnds.delete(exp);
    show();
  }

  /** 자동 진행 모험이 끝난 뒤 (GDD 6-17 자동 ④, C.864 → C.879): 종료 사유가 있으면 결과 화면에 한 줄(자동 진행 끝).
   *  다시 자동 출발은 없다(C.879 사용자 2026-12-15 "자동진행 ㄴㄴ" — 옛 C.864 2.5초 뒤 같은 모험 재출발 삭제): 자동 진행 모험도 결과 화면에서 멈춘다.
   *  도중 귀환·튜토리얼·토벌전·[중지]로 끈 모험은 해당 없음 */
  function autoRunAfter(exp: ExpeditionState, evolve: boolean): ResultAuto | undefined {
    if (!save || !exp.branch?.auto || !exp.stage || exp.tutorial || exp.raid || exp.endReason === 'abort') return undefined;
    const s = save;
    const why = autoRunStopReason({
      defeated: exp.outcome === 'defeated' || s.nest.dead === true,
      bagFull: gearFull(s.shared.gear), // 가방(장비 보관함) 가득 — 칸 상한이 있는 가방
      evolve,
    });
    if (why) return { stop: AUTO_STOP_TEXT[why] };
    if (careBlock(s)) return { stop: AUTO_STOP_CARE };
    return undefined;
  }

  /** 원정 끝 정산(recordExpedition·저장·알림 준비)을 하고, 결과 화면을 띄우는 함수를 돌려준다 */
  function prepareExpeditionEnd(faction: FactionConfig, exp: ExpeditionState): () => void {
    activeExp = null;
    let growth: GrowthInput | undefined;
    let afterResult: (() => void) | null = null;
    /** 진화 연출이 끝난 뒤 띄울 알림 (GDD 193장 18: 칭호·펫·장비 알림이 연출 위에 겹쳤다) */
    let afterEvolve: (() => void) | null = null;
    // 우라하라 결산 한 줄 (GDD 5-5 v6.239, C.558): 이번 모험에서 마주쳤거나 지금 와 있으면 — 남은 시간은 화면이 1초마다 실제 시각으로 다시 잰다
    const ws = save;
    const resultWanderer: ResultWanderer | undefined = ws && ((exp.wandererMeets?.length ?? 0) > 0 || wandererHere(ws))
      ? { name: marketOf(faction).props.wanderer, remainingMs: () => wandererRemainingMs(ws.shared.wanderer, Date.now()) }
      : undefined;
    if (save) {
      const had = new Set(save.titles.map((t) => t.titleId));
      const fromTier = save.evolution.tierIndex;
      const fromArt = evolvedArtOf(roomOf(faction), save); // 바뀌기 전 모습 (도트 진화 연출)
      const statsBefore = evolutionStatSnapshot(save); // 진화 직전 실제 능력치 (결과 화면 '능력치' 줄)
      // 걸음 수가 진화 타이밍에 닿았으면 귀환한 그 순간 자동 진화 (GDD 20-5 v4.1). 결과 화면 다음에 진화 연출을 보여 준다
      const petLog0 = save.runLog.pets.length;
      const gearLog0 = save.runLog.gear.length;
      // 진화 연출 (GDD 8-5 v6.254, C.568): 진화 기준에 닿았으면 결과 화면 뒤 묻지 않고 곧바로 연출(3번 터치 취소) — 튜토리얼 중이면 바로 진화(evo, 터치 취소 없음)
      const evo = recordExpedition(save, exp, Date.now(), { holdEvolution: true });
      const askEvolve = evo === null && pendingEvolution(save) !== null;
      persist();
      // 펫 알림 (GDD 90장): 이번 귀환에서 얻은 펫·친밀도 오름·골드로 바뀐 펫 (첫 진화 선물 포함)
      petNotes = save.runLog.pets.slice(petLog0).map((r) => petNoticeOf(r, faction)).filter((n): n is NonNullable<typeof n> => n !== null);
      // 장비 알림 (GDD 91장): 귀환 때 보관함에 들어간 드롭 장비(넷 넘으면 한 줄로)·가득 차서 판 장비
      // 161장: 새 장비는 알림 최소 등급(NOTIFY) 이상만, '가득 차서 판매'는 경고라 남긴다
      const gearNotes = save.runLog.gear.slice(gearLog0).filter((r) => r.kind !== 'get' || (isGearGrade(r.grade) && gearToastWanted(r.grade))).map((r) => gearNoticeOf(r, faction)).filter((n): n is NonNullable<typeof n> => n !== null);
      petNotes.push(...(gearNotes.length > 4 ? [{ eyebrow: '장비', title: `장비 ${gearNotes.length}개를 가지고 돌아왔습니다`, meta: '가방 장비 탭에서 착용' }] : gearNotes));
      growth = {
        newTraits: summarize(exp).keptTraits.length,
        evolvedTo: evo?.ok ? shownName(formDisplayName(save.evolution, faction.id)) : askEvolve ? EVOLVE_HINT : null,
        evolveGate: evolutionWaitsForChapter(save) ? evolveGateHint(BALANCE.provisional.evolution.firstGateChapter) : null,
        newTitles: save.titles.filter((t) => !had.has(t.titleId)).map((t) => titleLabel(t.titleId, faction.id)),
        died: save.nest.dead === true, // 빈사 중 패배·탈진 사망 → 결과 문구 (C.511, GDD 3-6)
      };
      const s = save;
      /** 진화(또는 취소)가 끝나 방으로 돌아온 뒤: 첫 진화 타일 안내(GDD 64장)를 풀고 미뤄 둔 알림을 띄운다 */
      const afterEvolveDone = () => {
        holdRoomGuides = false;
        const later = afterEvolve;
        afterEvolve = null;
        later?.();
      };
      if (evo?.ok) afterResult = () => playEvolveCut(faction, s, fromTier, evo, afterEvolveDone, fromArt, {}, statsBefore);
      else if (askEvolve) afterResult = () => playPendingEvolution(faction, s, afterEvolveDone);
    }
    const autoResult = autoRunAfter(exp, afterResult !== null);
    const showResult = () => {
      setBgm('expedition'); // 결과 화면은 원정 음악
      resultView(root, faction, exp, () => {
        if (afterResult) holdRoomGuides = true;
        nestScreen();
        const next = afterResult;
        afterResult = null;
        // [둥지로] = 둥지 (C.720 — 옛 C.692 스테이지 귀환 → 챕터 맵은 글자와 가는 곳이 달라 뺌, GDD 6-2 ⑤)
        next?.();
      }, growth, resultWanderer, rewardItemsOf(faction, save, expeditionRewardSpecs(exp, faction)), autoResult); // 획득 보상 바둑판 (GDD 6-12 v6.350) · 자동 진행 줄 (C.864)
      notices();
    };
    /** 칭호·펫·장비 알림: 진화가 걸렸으면 연출이 끝난 뒤 (GDD 193장 18), 아니면 바로 */
    const notices = () => {
      const show = () => {
        if (save) showTitleToasts(save, faction, persist);
        showPetNotes();
      };
      if (afterResult) afterEvolve = show;
      else show();
    };
    return () => {
    // 원정 도중 [귀환하기] (GDD 81장): 결과 화면 대신 방 위에 짧은 결과 카드 1장 [확인] (C.170, GDD 100장 #32). 진화가 걸렸으면 그 연출은 그대로
    if (exp.endReason === 'abort') {
      if (afterResult) holdRoomGuides = true;
      nestScreen();
      // 오른 노력치 칩 (GDD 217장 3) — 결과 화면 대신인 짧은 카드에도 같은 칩
      const evRow = evChipRow(faction.id, evGains(exp.evStart, exp.evolution.ev, exp.evBlocked));
      // 우라하라 한 줄 (C.558): 짧은 결과 카드에도 노력치 칩 아래
      const wline = resultWanderer ? wandererResultLine(resultWanderer.name, resultWanderer.remainingMs) : null;
      // 얻은 것 = 공용 획득 보상 바둑판 (GDD 6-12 v6.350, C.633 — 옛 '골드 +n · 먹이 n · 타일 n장' 글)
      const got = rewardItemsOf(faction, save, expeditionRewardSpecs(exp, faction));
      const parts = [...(got.length ? [rewardGrid(got)] : []), ...(evRow ? [evRow] : []), ...(wline ? [wline] : [])];
      let content: HTMLElement | null = parts[0] ?? null;
      if (parts.length > 1) {
        content = el('div', 'bha-stack bha-stack--tight');
        content.append(...parts);
      }
      // [포기]로 끝냈으면 (C.878) 제목 = 데이터 giveUp.json resultTitle + 받은 컨디션 패널티 칩(튜토리얼 없음)
      const penalty = exp.gaveUp ? giveUpPenaltyContent(giveUpConditionLoss(exp)).content : undefined;
      if (penalty) {
        const box = el('div', 'bha-stack bha-stack--tight');
        box.append(penalty, ...(content ? [content] : []));
        content = box;
      }
      if (!afterResult) confirmDialog({ title: exp.gaveUp ? GIVE_UP_TEXT.resultTitle : '귀환했습니다', body: abortSummaryLine(exp, faction), ...(content ? { content } : {}), yes: '확인', single: true, onYes: () => {} });
      notices();
      afterResult?.();
      return;
    }
    showResult();
    };
  }

  // ── 테스트 패널 (GDD 38-4): 테스트 모드에서만. 값은 테스트 칸에만 저장된다 ──
  function renderTest(faction: FactionConfig, s: SaveData, tab?: TestTab): void {
    testPanelView(root, faction, s, {
      persist,
      onBattle: (c) => testBattle(faction, c),
      onNewFaction: (fid) => confirmDialog({
        title: `새 테스트 칸 — ${getFaction(fid).name}`,
        body: '지금 테스트 칸은 지워지고 전체 해금 상태로 새로 시작합니다. 진짜 세이브는 그대로 남습니다.',
        yes: '새로 만들기', no: '아니요',
        onYes: () => {
          save = newTestSave(fid);
          persist();
          nestScreen();
        },
      }),
      onReset: () => confirmDialog({
        title: '테스트 칸 초기화',
        body: '테스트 칸(슬롯·백업 포함)을 모두 지우고 처음 화면으로 갑니다. 진짜 세이브는 그대로 남습니다.',
        yes: '초기화', no: '아니요', danger: true,
        onYes: () => {
          clearTestSlot(local.store);
          titleScreen('테스트 칸을 비웠습니다. [새로 시작]으로 전체 해금 테스트 칸을 만듭니다.');
        },
      }),
      onBodyChanged: () => {
        dress(s.wear);
        nav.top?.render();
      },
      // 초월자 얻기·트랙 전환 (C.434): 지금 트랙이 바뀌었다 — 방을 그 트랙으로 다시 (종족·초월자 그림·방 키)
      onTrackChanged: () => {
        persist();
        nestScreen();
      },
      // 시간 앞당기기 (GDD 102-7·109장 7): 패널이 셈한 결과로 방 복귀 알림
      onTimeAdvanced: (rep) => {
        absence = rep;
        hungryGreet = absence.flow.hunger >= BALANCE.provisional.nest.idleHungerNotice;
        persist();
        nestScreen();
      },
      // 고른 진화체로 진화 (GDD 17절 v6.313, C.607): 귀환 진화와 같은 연출(playEvolveCut — 해방 동작·특수 연출·3번 터치 취소 창) → 끝나면 테스트 패널로.
      //   귀환 진화(playPendingEvolution)처럼 세이브 사본으로 미리 진화해 연출을 그리고, 애니가 끝나는 순간 진짜 테스트 칸을 진화시킨다. [취소한다] = 진화 안 함(테스트라 배제 목록은 남기지 않음)
      onEvolveTo: (formId) => {
        const preview = structuredClone(s);
        if (!testPrepareEvolve(preview, formId)) return;
        const fromTier = preview.evolution.tierIndex;
        const fromArt = evolvedArtOf(roomOf(faction), preview); // 진화 전 모습 (두 단계 위면 바로 아래 단계로 바꾼 몸)
        const statsBefore = evolutionStatSnapshot(preview);
        const pr = testEvolveTo(preview, formId);
        if (!pr.ok) return showToast({ eyebrow: '테스트', title: '진화 못 함', meta: pr.reason }, 0, 1600);
        let done = false;
        const commit = () => {
          if (done) return;
          done = true;
          testEvolveTo(s, formId);
          persist();
        };
        dress(s.wear);
        playEvolveCut(faction, preview, fromTier, pr, commit, fromArt, { onCommit: commit, onCancel: () => { done = true; } }, statsBefore);
      },
    }, tab);
  }

  /** 바로 전투 = 적 설정 창 (GDD 17-4 v6.083, C.457): 적 없이 들어가 창에서 적·수치를 정하면 등장, 쓰러뜨리면 다시 창 — 전투(내 체력)는 이어진다.
   *  지면 체력을 채워 다시 창. 기록은 테스트 칸 런 로그에만. c = 패널의 지난 고르기(창의 처음 값) */
  function testBattle(faction: FactionConfig, c: TestBattleChoice): void {
    if (!save) return;
    // 패널에서 적·★·연속·탑 층을 바꿨으면 창의 수치는 그 적의 기본값부터 (C.457)
    const same = lastArena.foeId === c.foeId && lastArena.star === c.star && lastArena.streak === c.streak && (lastArena.floor ?? null) === (c.floor ?? null);
    arenaBattle(faction, {
      navId: 'test-battle',
      pick: { ...lastArena, ...c, ...(same ? {} : { hpAttacks: null, attackAttacks: null, attackSeconds: null }) },
      source: (pick) => testArenaSource(faction, pick),
      enemyOf: (pick) => testArenaEnemy(pick),
      onPicked: (pick) => { lastArena = pick; },
      onRoundEnd: () => undefined,
    });
  }

  /** 적 설정 창 전투 (테스트 전투 C.457 · 수련장 훈련 인형 C.471 공용, GDD 17-4·8-9): 빈 적 자리 + 창 → [확인] = 그 적 등장 → 끝나면 결과 창 없이 다시 창.
   *  이기면 내 체력 비율 이어감, 지면 가득. [창 닫기](뒤로·Esc) = 빈 자리 [적 설정], [나가기]·그만두기 = 나온 곳(nav.pop). 보상 없음 */
  function arenaBattle(faction: FactionConfig, run: {
    navId: string;
    pick: TestArenaChoice;
    source: (pick: TestArenaChoice) => ArenaSource;
    enemyOf: (pick: TestArenaChoice) => { enemy: EnemyDef; star: number; bossId: string | null } | null;
    onPicked: (pick: TestArenaChoice) => void;
    /** 한 판이 끝날 때 (전투 기록 다음, 저장 전) — 수련장 = 이번 생 훈련 인형 전투 수 */
    onRoundEnd: (s0: SaveData, done: CombatState) => void;
    tutorial?: boolean;
    /** 수련장 훈련 인형 (GDD 8-9 v6.194, C.534 사용자 2026-11-24 "그만두기하면 훈련 설정으로 돌아가고 거기서 뒤로가면 홈으로가게 해"):
     *  [그만두기] = 훈련 설정 창(빈 적 자리 + 창)으로, 설정 창·빈 적 자리에서 뒤로 = 방. 없으면(테스트 모드) 그만두기 = 나가기, 뒤로 = 창 닫기·일시정지 그대로 */
    practice?: boolean;
  }): void {
    let pick = run.pick;
    let hpFrac = 1;
    let kills = 0;
    let note = '적을 정하고 [확인]을 누르면 나옵니다. 쓰러뜨리면 이 창이 다시 뜹니다.';
    /** 수련장 뒤로 = 방 (C.534): 밑에 깐 수련장 화면을 그리지 않고 홈까지 뺀다 */
    const leaveHome = (): void => { if (!nav.popToHome()) nav.pop(); };
    /** 빈 적 자리(창) 또는 고른 적과의 전투 한 판을 그린다 */
    const round = (foe: TestArenaChoice | null): void => {
      const e = { id: run.navId, locked: true, render: () => { arenaRound(foe); root.scrollTop = 0; } };
      if (nav.top?.id === run.navId) nav.replace(e);
      else nav.push(e);
    };
    const arenaRound = (foe: TestArenaChoice | null): void => {
      const s0 = save!;
      const enemyPick = run.enemyOf(foe ?? pick);
      if (!enemyPick) return void nav.pop();
      const params = buildCombatParams(s0.build, faction.id);
      applyEvolutionToParams(params, s0.evolution, faction.id, statBonusOf(s0).total, s0.training.completed, hogyokuDamageOfSave(s0));
      if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(s0.nest, s0.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
      applyDifficultyToParams(params, enemyPick.star);
      params.liberationStartGauge = liberationStartGaugeOf();
      applyGearToParams(params, loadoutCarry(s0), enemyPick.enemy.class === 'elite' || enemyPick.bossId !== null); // 장비 (GDD 91장): 연습도 낀 장비 그대로
      applyPetsToParams(params, carriedPet(s0.shared.pets), carriedPetsOf(s0).pet2); // 펫 공격·고유 버프·공통 특성 (GDD 9-4 v6.377, C.650) · 2번째 칸 펫 (C.506)
      applyCareToParams(params, battleCareOf(s0)); // 빈사 (GDD 102장 수정) — 져도 잃는 것이 없어 사망은 없다
      if (params.kit?.riskRelease) params.riskStart = s0.nest.risk; // 붕옥 감응도 = 리스크 (GDD 12-4 v6.054): 지금 값으로 시작(둥지 값은 안 바뀜)
      params.playerStartHpFraction = hpFrac;
      applyTestArenaParams(params, foe ?? pick);
      const s = createCombat(Math.floor(Math.random() * 2 ** 32), { enemy: enemyPick.enemy, params, ...(enemyPick.bossId ? { boss: bossSetupOf(enemyPick.bossId) } : {}) });
      s.params.timeLimitSeconds = params.timeLimitSeconds!; // 보스 시간 제한도 덮는다 (연속 전투가 시간으로 끝나지 않게)
      const hold = { on: foe === null };
      let closeDialog: (() => void) | null = null;
      const openDialog = (): void => {
        hold.on = true;
        closeDialog = arenaDialog(run.source(pick), pick, note, {
          onPick: (ch) => { pick = ch; run.onPicked(ch); round(ch); },
          onClose: () => { closeDialog = null; },
          onExit: () => nav.pop(),
          ...(run.practice ? { onBack: leaveHome } : {}),
        });
      };
      setBgm(enemyPick.enemy.class === 'elite' ? 'elite' : 'battle');
      const tutorial = run.tutorial && foe ? tutorialFor() : undefined;
      battleView(root, faction, s, {
        ...battleItemOpts(s0, s),
        tierIndex: artTierIndexOf(s0),
        ...battleBasis(s0),
        skinId: artSkinOf(s0),
        notice: foe ? `★${enemyPick.star}${foe.attacks ? '' : ' · 공격 안 함'}${foe.immortal ? ' · 무적' : ''} · 처치 ${kills}` : `적 설정 · 처치 ${kills}`,
        ...(foe ? {} : { emptyFoe: { slot: testArenaSlot(openDialog), ...(run.practice ? { back: leaveHome } : {}) } }),
        ...(tutorial ? { tutorial } : {}),
        hold,
        autoEnd: true,
        onQuit: () => { closeDialog?.(); if (run.practice) round(null); else nav.pop(); },
        onEnd: (done) => {
          recordBattle(s0, buildBattleRecord(done, { factionId: faction.id, tierIndex: s0.evolution.tierIndex }));
          run.onRoundEnd(s0, done);
          settleLiberationRisk(s0, done);
          persist();
          if (done.status === 'won') {
            kills++;
            hpFrac = Math.max(0.01, done.player.hp / done.player.maxHp);
            note = `쓰러뜨렸습니다 (${Math.round(elapsedSeconds(done))}초). 내 체력 ${Math.round(hpFrac * 100)}% 그대로 이어집니다.`;
          } else {
            hpFrac = 1;
            note = '졌습니다 — 내 체력을 채워 다시 시작합니다.';
          }
          round(null);
        },
      });
      if (!foe) openDialog();
    };
    round(null);
  }

  // ── 수련장 화면 (GDD 8-9 v6.242, C.561 — 옛 C.542 특수던전식 목록 대체): 카드 3장 — 본능 수련 = 종목 목록 화면, 아란칼화 = 도전 확인 창 → 보스전(임시),
  //    훈련 인형 = 적 설정 창 전투(테스트 전투와 같은 흐름, C.471). 설정 창 [나가기] = 이 화면(nav.pop), 이 화면 뒤로 = 방.
  //    설정 창·빈 적 자리 뒤로 = 방, [그만두기] = 설정 창 (v6.194 C.534 그대로) ──
  function practiceScreen(faction: FactionConfig): void {
    if (!save) return;
    const s = save;
    const access = ascensionAccess(s);
    trainingHallView(root, faction, {
      altarName: roomOf(faction).props.altar, trainLocked: trainLocked(s),
      points: s.training.points, pointsMax: BALANCE.provisional.training.pointsToComplete, practiceCount: s.evolution.practices ?? 0,
      ascend: access.ok ? 'open' : access.reason,
    }, {
      onTrain: () => { if (!trainLocked(s) && !careBlocked(s)) open('training', () => renderTraining(faction, s)); },
      onAscend: () => askAscension(faction, s),
      onPractice: () => practiceArena(faction),
    });
  }

  /** 아란칼화(구상화) 도전 확인 창 (GDD 8-9 v6.242 '아란칼화 카드 → 도전 확인 흐름', 지금 내용은 8-5 임시 보스전): 설명 + 상대·져도 잃는 것 없음 → [도전] */
  function askAscension(faction: FactionConfig, s: SaveData): void {
    if (careBlocked(s) || !ascensionAccess(s).ok) return;
    const A = faction.ascension;
    confirmDialog({
      title: `${A.name}에 도전`, body: `${A.desc} 상대: ${A.foe} · 져도 잃는 것이 없습니다.`, yes: '도전', no: '그만두기',
      onYes: () => { if (!careBlocked(s)) open('ascension-battle', () => runAscensionBattle(faction), true); },
    });
  }

  /** 훈련 인형 적 설정 창 전투: 적 = 기본 훈련 인형 + 적 도감에서 본 적, ★ = 연 난이도까지(처음 = 권장 ★). 한 판 끝날 때마다 이번 생 훈련 인형 전투 수 +1 (각성형 조건) */
  function practiceArena(faction: FactionConfig): void {
    if (!save || careBlocked(save)) return;
    const s0 = save;
    const maxStar = s0.difficulty.unlocked;
    const star = lastPractice?.star ?? recommendedDifficulty(s0.evolution.tierIndex);
    arenaBattle(faction, {
      navId: 'practice-battle',
      pick: lastPractice ? { ...lastPractice, star: Math.min(maxStar, lastPractice.star) } : { foeId: PRACTICE_DUMMY_ID, star: Math.min(maxStar, star), streak: 0, floor: null, hpAttacks: null, attackAttacks: null, attackSeconds: null, ...practiceFlagsOf(PRACTICE_DUMMY_ID) }, // 처음 = 기본 훈련 인형 · 공격 안 함 · 무적 (GDD 8-9 v6.316, C.605)
      source: () => practiceArenaSource(faction, s0.enemyDex, maxStar, isTestMode()),
      enemyOf: (pick) => practiceArenaEnemy(practiceFoes(s0.enemyDex, isTestMode()), pick, maxStar),
      onPicked: (pick) => { lastPractice = pick; },
      onRoundEnd: (sv) => recordEvolutionPractice(sv.evolution), // 각성형 조건 (GDD 126장 협의 답, C.220): 이번 생 훈련 인형 전투 수 = 한 판(적 하나와 싸움)마다 1
      tutorial: true,
      practice: true, // 그만두기 = 설정 창, 설정 창·빈 자리 뒤로 = 방 (GDD 8-9 v6.194, C.534)
    });
  }

  // ── 등급전 (GDD 21장, C.49): 둥지 빌드 그대로 일반 블록 전투. 결과는 세이브(사다리·등급 이력·런 로그·영혼 결정)에 바로 반영 ──
  // 들어오는 곳 = 방 책장 아래 물건 (GDD 174장 2, C.257): 머리 제목 = 종족 설정 rankBattleName, 뒤로 = 방
  /** 이 트랙에서 막힌 메뉴의 이유 한 줄 (트랙 종류 설정 lockedReason — 초월자, GDD 12-4 v6.028) */
  function trackLockedText(s: SaveData): string {
    const r = trackRulesOf(s);
    return r.lockedReason ?? `${r.label}은(는) 할 수 없습니다`;
  }

  function rankScreen(faction: FactionConfig): void {
    if (!save) return;
    rankView(root, faction, save, { onChallenge: (holder) => !careBlocked(save!) && open('rank-battle', () => runRankBattle(faction, holder), true) });
  }

  function runRankBattle(faction: FactionConfig, holder: RankHolderDef): void {
    if (!save) return;
    const s0 = save;
    const c = rankChallenge(s0);
    if (!c.ok || c.opponentId !== holder.id) return void nav.pop(); // 그사이 상황이 바뀌었으면(다른 탭 등) 목록으로
    // 되돌릴 수 없는 일 직전 자동 백업 (GDD 24-5): 지금 상태를 저장하고 슬롯 백업에 보관한 뒤 싸운다
    persist();
    stashSlot(store, slot, 'rank');
    setBgm('rank');
    const params = buildCombatParams(s0.build, faction.id);
    applyEvolutionToParams(params, s0.evolution, faction.id, statBonusOf(s0).total, s0.training.completed, hogyokuDamageOfSave(s0));
    if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(s0.nest, s0.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
    // 보유자마다 정해진 세기 R·A (GDD 11-2 v6.445, 코딩 F: No.10 R200 → No.1 R575 · A 2.0)
    params.refStat = holderRA(holder).R;
    params.liberationStartGauge = liberationStartGaugeOf();
    // 장비 (GDD 91장): 등급전 상대는 강적으로 본다
    applyGearToParams(params, loadoutCarry(s0), true);
    // 상대 규칙 (GDD 11-2): 막힌 펫·소모품은 싣지 않고, 나머지는 withDuelRule 이 전투 재료에 입힌다
    const rule = duelRuleOfHolder(holder.id);
    const allow = duelAllows(rule);
    if (allow.pet) applyPetsToParams(params, carriedPet(s0.shared.pets), carriedPetsOf(s0).pet2); // 펫 공격·고유 버프·공통 특성 (GDD 9-4 v6.377, C.650) · 2번째 칸 펫 (C.506)
    applyCareToParams(params, battleCareOf(s0)); // 빈사 (GDD 102장 수정): 지면 사망
    const s = createCombat(Math.floor(Math.random() * 2 ** 32), withDuelRule({ enemy: holderEnemy(holder), params }, rule));
    battleView(root, faction, s, {
      ...(allow.item ? battleItemOpts(s0, s) : {}),
      rule: duelRuleView(rule, faction),
      tierIndex: artTierIndexOf(s0),
      ...battleBasis(s0),
      skinId: artSkinOf(s0),
      banner: `${faction.rankBattleName} · ${rankLabel(faction, c.targetRank)}`,
      enter: true,
      bg: arenaSceneBg(faction),
      // C.826 (GDD 7절 v6.544 '모든 전투에 복귀', provisional): 번호 쟁탈전 [그만두기] = 패배와 같게(도전 소모 유지 — 재도전은 모험 한 번 뒤) → 같은 결과 화면
      onQuit: () => { forfeitCombat(s); onRankEnd(s, true); },
      onEnd: (done) => onRankEnd(done, false),
    });
    function onRankEnd(done: CombatState, quit: boolean): void {
      {
        const res = recordRankBattle(s0, done, Date.now(), quit); // 그만두기 = 사망 판정 없음
        settleLiberationRisk(s0, done);
        persist();
        // 결과 화면은 전투 자리를 바꿔 끼운다: 돌아가면 등급표(다시 그려 새 번호를 보인다)
        nav.replace({ id: 'rank-result', locked: true, render: () => { rankResultView(root, faction, holder, done, res, { onBack: () => nav.pop() }); root.scrollTop = 0; } });
        showTitleToasts(s0, faction, persist);
      }
    }
  }

  // ── 아란칼화 / 만해 구상화 (GDD 126장 3, C.220): 지금은 보스전 임시 — 둥지 빌드 그대로, 이기면 레스렉시온/만해 해금 ──
  function runAscensionBattle(faction: FactionConfig): void {
    if (!save) return;
    const s0 = save;
    if (!ascensionAccess(s0).ok) return void nav.pop();
    persist();
    stashSlot(store, slot, 'ascension');
    setBgm('elite');
    const AX = BALANCE.provisional.ascension;
    const boss = getBoss(AX.bossId);
    const params = buildCombatParams(s0.build, faction.id);
    applyEvolutionToParams(params, s0.evolution, faction.id, statBonusOf(s0).total, s0.training.completed, hogyokuDamageOfSave(s0));
    if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(s0.nest, s0.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
    applyDifficultyToParams(params, AX.difficulty);
    params.liberationStartGauge = liberationStartGaugeOf();
    applyGearToParams(params, loadoutCarry(s0), true);
    applyPetsToParams(params, carriedPet(s0.shared.pets), carriedPetsOf(s0).pet2); // 펫 공격·고유 버프·공통 특성 (GDD 9-4 v6.377, C.650) · 2번째 칸 펫 (C.506)
    applyCareToParams(params, battleCareOf(s0));
    const s = createCombat(Math.floor(Math.random() * 2 ** 32), { enemy: { ...bossAtDifficulty(boss.enemy, AX.difficulty), name: { '*': faction.ascension.foe } }, params, boss: bossSetupOf(boss.id) });
    battleView(root, faction, s, {
      ...battleItemOpts(s0, s),
      tierIndex: artTierIndexOf(s0),
      ...battleBasis(s0),
      skinId: artSkinOf(s0),
      banner: `${faction.ascension.name} · ${faction.ascension.foe}`,
      enter: true,
      bg: arenaSceneBg(faction),
      // C.826 (GDD 7절 v6.544 '모든 전투에 복귀', provisional): 아란칼화·구상화 [그만두기] = 패배와 같게(잃는 것 없음 · 다시 도전 가능) → 같은 결과 화면
      onQuit: () => { forfeitCombat(s); onAscensionEnd(s, true); },
      onEnd: (done) => onAscensionEnd(done, false),
    });
    function onAscensionEnd(done: CombatState, quit: boolean): void {
      {
        const res = recordAscension(s0, done, Date.now(), quit); // 그만두기 = 사망 판정 없음
        settleLiberationRisk(s0, done);
        persist();
        const lines = res.won ? [...faction.ascension.completeText] : [`${faction.ascension.foe}에게 졌습니다. 잃은 것은 없습니다 — 다시 도전할 수 있습니다.`];
        nav.replace({ id: 'ascension-result', locked: true, render: () => { ascensionResultView(root, faction, res.won, lines, { onBack: () => nav.pop() }, s0.evolution.formId, res.won ? evolvedArtOf(roomOf(faction), s0) : undefined /* 깬 뒤 모습 — 아란칼화 = 아란칼 모델 (GDD 246장 1) */); root.scrollTop = 0; } });
        showTitleToasts(s0, faction, persist);
      }
    }
  }

  // 켤 때 로딩 (GDD 16-4 v6.579, C.865): 로그인 기억이 있으면 로그인 확인·계정 판 맞추기까지 로딩 화면에서 기다린 뒤 처음 화면 — [이어하기] 뒤에 계정 판이 늦게 덮는 일을 막는다.
  // 기억이 없으면 바로(SDK 안 받음). 오프라인·시간 초과(provisional 8초 = 로딩 상한, C.905)면 로컬 세이브로 처음 화면 + 작은 안내
  const bootTitle = (): void => {
    titleScreen();
    afterBoot();
  };
  // 켤 때 로딩 하나 (C.902, GDD 16-4·17절): '로딩 중...' + 진행 막대 — 로그인 복원·계정 판 맞추기(위 C.865, 문구 없음)·글꼴·필수 그림 받기+디코드·카드 상자 재기를 같은 로딩 동안.
  // 최대 BOOT_PRELOAD_MAX_MS(provisional 8초)를 넘으면 남은 것은 뒤에서 이어 받고 처음 화면. 나머지 그림(적·장면 …)은 처음 화면 뒤 한가할 때
  const bootView = bootLoadingView(root);
  let bootCards = new Set<string>();
  void runBootLoad({
    cloud: cloud?.booting() ? cloud.ready(CLOUD_BOOT_WAIT_MS) : Promise.resolve<CloudBootResult>('none'),
    cloudPending: !!cloud?.booting(),
    saveArt: () => {
      const n = lastPlayedSlot(allSlotSummaries(store));
      const s = n === null ? null : loadSave(store, slotKey(n));
      const r = s ? bootSaveArt(s, trackFaction(s), testOn) : null;
      if (r) bootCards = new Set(r.cards);
      return r;
    },
    onProgress: (d, t) => bootView.set(d, t),
    deps: { decode: preDecodeNow, idle: preDecodeIdle, boxes: precomputeArtBoxes, boxesSettled: artBoxesSettled, fonts: loadAllFonts, now: () => performance.now(), wait: (ms) => new Promise((r) => window.setTimeout(r, ms)) },
  }).then((res) => {
    // 측정 도구용 (scripts/perf/boot-load.cjs): 들고 있는 디코드 메모리 — 전체 · 그중 책장/스킨 카드(옛 C.883 방 미리 디코드와 같은 묶음)
    (window as unknown as { __bhaBoot?: unknown }).__bhaBoot = { ...res, mem: preDecodeMemory(), memCards: preDecodeMemory((u) => bootCards.has(u)) };
    bootTitle();
    const r = res.cloud;
    if (r === 'timeout' || r === 'offline') showToast({ eyebrow: '클라우드', title: r === 'offline' ? '연결이 없어 이 기기 세이브로 시작합니다' : '로그인 확인이 늦어 이 기기 세이브로 시작합니다', meta: '연결되면 이어서 맞춥니다.' }, 0, 3600);
  });
  /** 처음 화면을 그린 직후 한 번 — 켠 직후 (GDD 199장 2·4, C.325): 막힌 채 다시 켰으면 막기 창, 로그인 안 된 채(한 번도 고르지 않음·온라인)면 처음 로그인 창 */
  function afterBoot(): void {
    if (!cloudUi) return;
    const blocked = readBlockedFlag();
    if (blocked) {
      if (!closeBlocked) closeBlocked = otherDeviceDialog(cloudUi, blocked); // 로딩 중 이미 막혀 떴으면 그대로
    }
    // dev 서버(점검 스크립트 84개가 저장소를 비우고 처음 화면 버튼을 누른다)에서는 가짜 클라우드(`?cloudfake`)일 때만 — 배포 빌드에서는 늘
    else if (needsLoginGate(store, navigator.onLine !== false) && (!import.meta.env.DEV || cloudFake)) showLoginGate();
  }
}
