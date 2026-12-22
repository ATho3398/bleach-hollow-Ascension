# 큰 파일 나누기 설계 (2026-12-22, 코딩513)

- 기준 커밋 `3f2f167`(C.931). 줄 번호는 이 커밋 기준이라 밀릴 수 있다 — **심볼 이름으로 찾는다**.
- 마스터 지시로 도중에 멈췄다(코딩515·516 이 실제로 나눔). 파일마다 "시험함 / 설계만 / 미확인"을 그대로 적었다. 미확인 단계는 그대로 믿지 말고 `npx tsc --noEmit` 과 관련 테스트로 확인한다.
- 한눈에:

| 원본 | 단계 | 새 파일 | 가장 큰 새 파일 | 시험 | 아직 안 본 것 |
|---|---|---|---|---|---|
| src/game.ts | 준비 1 + 이동 8 | 25 | migrations.ts 525줄 | 8단계 모두 옮김, 단계마다 tsc 오류 0 | 옮긴 뒤 테스트·세이브 전후 비교·빌드 |
| combat.ts | 준비 1 + 이동 8 | 23 | paramTypes 515줄 | 이동 안 함(설계만). 전투 해시 기준값은 두 번 같음 | 이동 전부 |
| app.ts·battleView.ts | 준비 1 + 전투 10 + 앱 12 + 마무리 1 | 24 | battle/react.ts 488줄 | 최종 상태만 tsc 오류 0 | 단계별 중간 상태·테스트·화면 |
| config/balance.ts | 2(+주석 정리·규칙 문구 2) | 11 | nest.ts 301줄 | 2단계까지 tsc·값 해시 같음·관련 테스트 43파일 통과 | 전체 테스트·balance:check |
| scripts/balance.ts | 1 | 10 | — | 옮김, tsc 오류 1건 남음 | 새 출력 비교·테스트 |

- **공통으로 제일 위험한 것**: 소스 파일을 글자로 읽는 테스트가 많다(game.ts 14개 · combat.ts 13개 · 화면 100개 넘음). 그냥 옮기면 깨지거나, `not.toContain` 은 빈 글을 보고 거짓으로 통과한다. **옮기기 전에 '나눈 파일을 합쳐 읽는 도우미'로 먼저 바꾼다.**
- 도구 원문은 끝 부록에 있다. 임시 폴더에서 쓰던 것이라(저장소에 없는 파일은 못 받는다 — 세이브 표본 corpus.jsonl 은 크기 때문에 뺐고 capsetup.ts 로 다시 모은다) 경로(`<도구>`)는 자기 폴더로 바꿔 쓴다.


---

# [game] src/game.ts

## src/game.ts 나누기 설계 (3f2f167, C.931 기준)

### 0. 한눈에
- 8단계(+ 준비 0단계), 새 파일 25개, 가장 큰 새 파일 `migrations.ts` 525줄. 끝나면 `src/game.ts` 는 27줄 배럴.
- 시험: worktree `wt-game` 에서 1~8단계를 스크립트로 옮김. 타입체크 결과는 6절. **시험(vitest)·세이브 전후 비교·본문 동일성 비교·빌드는 옮긴 뒤 트리에서 아직 안 돌렸다(미확인).**
- 먼저 할 일은 0단계(`src/game.ts` 를 글자로 읽는 테스트 14개 파일). 안 하면 실패하거나, 더 나쁘게는 **검사할 글이 없어진 채 통과**한다.

### 1. 지금 구조
- 4934줄·378KB. 1~88줄 import, 90~150줄은 형식 이력 주석(34KB), 나머지는 최상위 선언. 클래스 없음.
- 큰 덩어리: `SAVE_MIGRATIONS` 478줄 · `migrateSave` 349줄 · `recordExpedition` 141줄.
- 이 경로를 import 하는(이름에 /game 이 든) 파일: src 63 · tests 281 · scripts 273 (grep, 동적 import 포함). 그래서 배럴을 유지한다.
- 파일 안 가변 상태:
  - `migrateRejectDetail` (let): `migrateSave` 가 쓰고 `saveRejectReason` 이 비우고 읽는다 → 둘과 같이 `load.ts`.
  - `lastLoadError` (let): `loadSave` 가 쓰고 `lastLoadSaveError` 가 읽는다 → 같이 `load.ts`.
  - `saveFormatGate` (const 객체, `min` 을 테스트 `tests/helpers/legacyGate.ts` 가 바꾼다): 복사하지 말고 같은 객체를 re-export. `cloudSave`·`saveSlots`·`saveBackup` 도 읽는다.
- 로드할 때 실행되는 것: `PET_POOL_VISIBLE`(FACTIONS 를 읽어 Set 생성), `saveFormatGate`(MIN_LOADABLE_SAVE_FORMAT 읽음), 나머지는 상수·화살표 함수. 저장소 접근·이벤트 등록 같은 부작용은 못 찾았다.

### 2. 나눈 뒤 파일 표 (심볼 전부, `~` = 원래 export 아님)
빠짐·겹침 없음은 `check-plan.cjs` 로 확인. 줄 수는 worktree 실측.

**1단계 `src/game/util.ts`** (10줄) — 안쪽 도우미(값 검사·반올림·복사)
~nonNegInt ~r2 ~jsonClone ~isRec

**1단계 `src/game/format.ts`** (78줄) — 저장 형식 번호·이력 주석·문턱
SAVE_FORMAT_VERSION MIN_LOADABLE_SAVE_FORMAT LEGACY_MIGRATION_FLOOR saveFormatGate SaveFormatStatus saveFormatStatus

**1단계 `src/game/types.ts`** (290줄) — 세이브 구조 타입 전부 + 트랙 칸 이름(TRACK_KEYS)·SAVE_KEY
ScreenKey SCREEN_KEYS SaveMeta SlotSettingsData SaveData DifficultyState TowerState MachineRecord WearState TRACK_KEYS MazeMemory TrackKey TrackData HogyokuState TranscendentEntry BossDexEntry TutorialClaim SharedState ShopDaily TileStock IdlePending SAVE_KEY StorageLike

**2단계 `src/game/tracks.ts`** (167줄) — 트랙 읽기·전환 없는 도우미, 트랙 규칙, 난이도 칸
rememberMaze maxTierReached sanitizeDifficulty streakFor settleStreak unlockDifficultyFor defaultDifficulty activeTrackOf ~putActiveTrack allTracks forEachTrack TRANSCENDENT_TRACK_PREFIX trackIdOf trackRulesOf characterTracks trackNameOf noEvolutionLabel chapterBossCleared trackIsTopRank ~cloneBuildOf syncTrackFormMain combatFactionIdOf runsCompleted nextRunId failLineageOf

**2단계 `src/game/newSave.ts`** (76줄) — 새 세이브·새 트랙·새 슬롯 공유 칸 만들기
newSaveMeta emptyHogyokuTracks newHogyokuState freeCosmeticIds defaultWear newSharedState newTileStock newSaveData newTrack

**2단계 `src/game/unlocks.ts`** (138줄) — 기능 해금·해금 선물·펫 칸
isTutorialAbort firstRunPending tilesUnlocked grantStarterTiles unlockProgressOf checkUnlocks ~giftStarterGear ~giftFirstPet petsUnlocked petSlotsOf carriedPetsOf syncPetSlots gearUnlocked weaponUnlocked battleItemUnlocked

**3단계 `src/game/looks.ts`** (65줄) — 스킨·시작 외형·방 그림 키
artSkinOf roomKeyOf equipSkin pickStartLook applyStartLook artTierIndexOf

**3단계 `src/game/tiles.ts`** (119줄) — 타일 합성·점검용 덱
referenceTileStock SynthResult synthesizeTile ~synthMaterialOk synthRandomPool SynthPreview synthPreview synthesizeTiles tileGuideSynthTile canSynthesize sanitizeDeck

**3단계 `src/game/care.ts`** (249줄) — 돌보기·방치·부활·회복 기록
foodReactionFor feedNest isFullyFed tutorialInProgress ~TUTORIAL_FLOW_GUIDES tutorialFinished careClockOf tickCare careNest touchCharacter ~holdTutorialDying absenceOf applyAbsence logHomeHeal logSpaEnd departHpOf ~logVital careBlock departCareOf battleCareOf ~dieIfDyingLost cureNest deathReasonOf ReviveResult performRevive markSeen applyTrackRiskFloor settleLiberationRisk

**3단계 `src/game/hogyoku.ts`** (147줄) — 붕옥 진행·개발·드롭·칭호 판정(능력치 몫)
hogyokuPercent rollHogyokuDrops statBonusOf hogyokuDamageOfSave DevelopBlock developGate developHogyoku developReach DevelopToResult developHogyokuTo developAll checkTitles

**3단계 `src/game/goals.ts`** (100줄) — 튜토리얼 목표·도감 보상·스킨 해금 받기·이름 정하기
TutorialGrant claimTutorialGoals DexGrant dexCounts claimDexRewards claimSkinUnlocks setIdentity needsIdentity

**4단계 `src/game/trackSwitch.ts`** (77줄) — 두 번째 트랙 열림·종족 전환·공명
~trackOpenChapter checkTrackOpen canSwitchFaction switchTrack checkResonance

**4단계 `src/game/fusion.ts`** (274줄) — 합체·초월자 트랙·전투 기반·전투 모드
fusionInputOf FusionBlock fusionGate fusionPreview FusionResult ~summaryOf performFusion inheritTranscendentTrack ~basisBuildOf ~combatBasisFor basisChoices BasisSwitchResult switchCombatBasis kitModeChoices switchKitMode upgradeTranscendentBlock

**4단계 `src/game/evolve.ts`** (132줄) — 진화 판정·대기·취소·진화 실행
~judgeContextOf firstEvolutionGated evolutionWaitsForChapter evolutionReady evolutionCancelAllowed pendingEvolution evolveAfterReturn cancelEvolution ~applySpecialLook performEvolution

**4단계 `src/game/idle.ts`** (216줄) — 대기 보상 쌓기·받기, 켜져 있을 때 시간 흐름
~petLaps ~splitEv IdleAccrual accrueIdle tickIdle finishGuide fastForward ~idleTimeClaimable ~idleHeldClaimable idleClaimable idleStarOf idlePendingYield idleGearOutlook ~grantIdleGear claimIdle settleIdle

**4단계 `src/game/rankAscend.ts`** (161줄) — 번호 쟁탈전·승급·환생·해방 수련·전투 기록
rankChallenge recordRankBattle ~rankRecordRA ascensionAccess recordAscension liberationAccess recordTraining RebirthResult performRebirth recordBattle

**4단계 `src/game/towerSpecial.ts`** (293줄) — 도전의 탑·특별 던전 정산
towerTicketDrop TowerOutcome ~grantTowerAccessory recordTowerBattle specialState specialKeyOf dailyAvailable enterSpecial recordSpecialBattle SpecialOutcome ~grantStageGear ~grantSpecialGear ~grantSpecialEvBook specialRunRA settleSpecialRun

**5단계 `src/game/expeditionSettle.ts`** (347줄) — 원정 귀환 정산·우라하라 마주침
RecordExpeditionOptions spendBranchTiles grantMazeSupplies recordExpedition ~settleTrainingTickets ~settleWanderer wandererHere expireWanderer meetWanderer ~settlePets ~settleSortieFinds ~settleEngraves ~settleGear settleFreeBoss

**5단계 `src/game/resume.ts`** (102줄) — 원정 중간 저장 읽기·이어하기
ActiveExpeditionRead resumeWindowMs markBattleEntry restoreBattleEntry restartBattleOnResume readActiveExpedition ~logCorruptExpedition resumeTarget

**6단계 `src/game/sanitizeShared.ts`** (171줄) — 슬롯 공유·기기·붕옥 등 슬롯 칸 보정
sanitizeBossDex sanitizeShared ~sanitizeShopDaily ~sanitizeEngraveStock ~sanitizeItems ~sanitizeClaims earliestStamp sanitizeMachine sanitizeIdlePending ~sanitizeIdentities sanitizeSlotSettings sanitizeHogyoku sanitizeTranscendentDex

**6단계 `src/game/sanitizeTrack.ts`** (357줄) — 트랙 칸 보정·뼈대와 값 검사
sanitizeTower sanitizeMazeMemory ~repairRunLog ~repairCore ~stripStability ~sanitizeCare ~sanitizeTrackFields ~sanitizeEvolutionExtras ~sanitizeLoadout ~sanitizeTranscendentTraits ~sanitizeKitState ~sanitizeCombatBasis ~sanitizeTranscendentId ~isTrackShape ~trackShapeProblem ~coreValuesProblem sanitizeWear

**7단계 `src/game/migrateItems.ts`** (413줄) — 형식 변환 함수 — 장비·무기·각인·펫·먹이·원정
~replaceRemovedFood migrateWeaponDrops migratePetUps migrateEngraveTrack migrateGearRework migrateEngraveEffects migrateRemovedReroll settleOldBranchExpedition migrateWeaponParts migrateUniqueWeapon migrateLegendGear migrateRemovedPets migrateSplitCrowButterfly ~PET_POOL_VISIBLE migrateDailyDungeon migrateWandererStay

**7단계 `src/game/migrateGrowth.ts`** (371줄) — 형식 변환 함수 — 진화·블록·스킨·초월자·능력치
remapSpecialVastoId ~migrateTierLooks ~migrateFormLooks ~migrateSpecialVasto migrateSkinUnlocks migrateRetiredKindBlocks migrateEvolutionCancel migrateSpecialPathCounters migrateMergedBlocks migrateEnemyOnlyBlocks migrateLookDex ~renameSpeedStat migrateCombatBasis migrateTranscendentTracks ~raiseFromFusionRecord migrateEvFree

**8단계 `src/game/migrations.ts`** (525줄) — 형식 n → n+1 변환 표 SAVE_MIGRATIONS 와 실행기
SAVE_MIGRATIONS ~runSaveMigrations

**8단계 `src/game/load.ts`** (452줄) — migrateSave·불러오기·저장·거절 까닭
~migrateRejectDetail migrateSave ~lastLoadError lastLoadSaveError saveRejectReason loadSave writeSave

**남는 `src/game.ts`** (27줄): 위 파일들의 `export { … } from './game/…'` + 원래 있던 `export { gainHogyokuMaterial, materialHave } from './engine/hogyokuMaterials'`.
- 폴더 `src/game/` 와 파일 `src/game.ts` 가 같이 있어도 `'./game'` 은 파일로 풀린다(tsc 로 확인, vite 빌드는 미확인).
- 파일끼리 쓰려고 새로 export 한 안쪽 심볼은 **배럴에 넣지 않는다**(스크립트가 그렇게 만든다): isRec nonNegInt r2 jsonClone putActiveTrack cloneBuildOf logVital holdTutorialDying dieIfDyingLost grantStageGear petLaps stripStability isTrackShape repairRunLog repairCore trackShapeProblem sanitizeTranscendentId sanitizeIdentities sanitizeTrackFields renameSpeedStat replaceRemovedFood migrateSpecialVasto migrateTierLooks migrateFormLooks runSaveMigrations.
- 배럴 걷기: 지금은 걷지 않는다. 8단계가 배포되고 문제가 없으면 src 쪽 파일을 손댈 때마다 직접 경로로 바꾸고, tests·scripts 는 배럴을 계속 써도 된다. `src/game/` 안 파일은 `'../game'`(배럴)을 import 하지 않는다 — 순환이 생긴다.

### 3. 단계 (한 단계 = 커밋 하나)
공통: `node split-game.cjs <저장소 루트> plan.json <단계>` → `npx tsc --noEmit` → 관련 테스트 → 커밋. 되돌리기 = 그 커밋 revert(뒤 단계부터 역순). `--dry` 는 크기만 보여 준다.
스크립트는 심볼 이름으로 찾으므로 줄이 밀려도 된다. 새 심볼이 생겼으면 game.ts 에 그대로 남으니 plan 에 더한다. 심볼이 없어졌거나 앞 단계가 빠졌으면 멈추고 이름을 알려 준다.

0. **글자 읽는 테스트 준비** (설계만). `tests/helpers/gameSource.ts` 에 두 함수: `gameSource()` = game.ts + src/game/*.ts 를 이어 붙인 글, `gameFn(name)` = 그 선언 하나의 글(없으면 throw). 고칠 곳:
   - 자르기(순서가 바뀌면 빈 글로 통과): `c198`(recordTowerBattle~liberationAccess, recordRankBattle~TowerOutcome), `c537`(careClockOf~finishGuide) → `gameFn` 으로.
   - 있어야 함: `c400` `c403-unlocks` `c414` `c734` `c330`(168) `c709-abandon-toast` `c117` → `gameSource()`.
   - 없어야 함(그냥 두면 헛통과): `c406` `c429` `c607` `c99` `c330`(169) `c414` `c734`, `combat.test.ts` 724(파일 목록에 `walk('src/game')` 추가) → `gameSource()` 또는 폴더 훑기.
   - `combat.test.ts` 의 종족 id 문자열 검사는 옮긴 파일에도 그대로 적용돼야 한다.
1. util·format·types — 타입과 상수뿐, 위험 가장 낮음.
2. tracks·newSave·unlocks.
3. looks·tiles·care·hogyoku·goals.
4. trackSwitch·fusion·evolve·idle·rankAscend·towerSpecial.
5. expeditionSettle·resume.
6. sanitizeShared·sanitizeTrack — 여기부터 세이브 읽기. 세이브 비교(5절) 필수.
7. migrateItems·migrateGrowth — 세이브 비교 필수.
8. migrations·load — 세이브 비교 필수. let 두 개가 여기서 움직인다.
- 8단계 뒤 문서: `CLAUDE.md` 와 `docs/automation.md` 의 "`src/game.ts` 의 SAVE_FORMAT_VERSION" 을 `src/game/format.ts` 로, 변환 추가 위치를 `src/game/migrations.ts` 로.
- 하지 않은 것: `migrateSave` 안의 형식 1~36 구간을 함수로 빼면 더 줄지만 본문이 바뀐다. 이번 이동에 섞지 말고 따로.

### 4. 순환·초기화 순서
- 새 파일끼리 **값 import 순환 없음**: `check-plan.cjs` 가 심볼 의존을 파일로 묶어 "뒤 파일을 부르는 것"을 찾는데 0건(2절 순서 = 의존 순서). 타입 의존은 `types.ts` 가 1단계라 역방향이 없고, 스크립트도 아직 안 옮긴 심볼을 쓰면 멈춘다.
- 순환을 피하려고 자리를 정한 것: `tickIdle`·`finishGuide`·`fastForward` 는 돌보기처럼 보여도 `accrueIdle` 을 쓰므로 `idle.ts`. `checkTitles` 는 `statBonusOf` 때문에 `hogyoku.ts`. `petLaps` 는 `claimIdle`·`settlePets` 둘 다 써서 `idle.ts`. `applyTrackRiskFloor` 는 `care.ts`. 옮기지 말 것.
- 바깥 파일이 game 을 다시 부르는 곳: `engine/testMode`(값) · `engine/hogyokuMaterials`·`shop`·`smith`·`sell`(타입만). game 은 `shop`·`smith`·`hogyokuMaterials` 를 값으로 부른다. testMode 를 game 이 직접 부르지는 않는다. **src 전체의 간접 순환은 계산하지 않았다(미확인)** — `split/import-cycles.cjs` 가 있으니 나눈 뒤 전후로 비교.
- TDZ 가 날 수 있는 심볼(로드 때 읽음): `PET_POOL_VISIBLE` ← `FACTIONS`(data/factions), `saveFormatGate` ← `MIN_LOADABLE_SAVE_FORMAT`(같은 `format.ts` 에 두어 해결). `SAVE_MIGRATIONS` 는 값이 전부 화살표 함수라 부를 때 읽는다.
- `SAVE_MIGRATIONS` 는 숫자 키라 적힌 순서(133번이 맨 끝)와 상관없이 형식 번호로 돈다. 표를 쪼개거나 정렬하지 않는다.
- `migrateSave` 의 보정 순서(repairCore → syncTrackFormMain → 트랙 정리 → sanitizeShared → sanitizeTrackFields → checkUnlocks)는 함수 하나를 통째로 옮기므로 안 바뀐다. 이 순서를 건드리지 않는다.

### 5. 검증 방법
1. `npx tsc --noEmit` (혼자 약 21초, 여럿이 돌리면 더).
2. 세이브 전후 비교 — `split/game-tools/save-compare.ts`:
   - 전/후 트리 루트에서 각각 `npx vite-node <경로>/save-compare.ts <경로>/corpus.jsonl <out>.json` → `cmp` 가 같아야 한다.
   - 시각·난수를 고정하고 migrateSave·saveRejectReason·loadSave·lastLoadSaveError·writeSave·다시 loadSave 결과를 해시로 적는다(키 순서까지). export 이름 목록도 비교.
   - 입력: 기존 테스트가 migrateSave 에 넣은 세이브 73개를 모은 `corpus.jsonl` + 형식 번호를 85~143 으로 바꾼 것 + 칸을 깨뜨린 것.
   - 한계: 73개는 테스트가 만든 세이브지 실제 플레이 세이브가 아니다. 원래 모양 그대로 모인 형식은 87~142 중 일부이고, 나머지 형식은 번호만 바꾼 합성이다.
   - 나누기 전 결과는 `out-base.json` 에 있다(3f2f167 기준 — 그 뒤 코드가 바뀌었으면 다시 만든다).
3. 본문 동일성(설계만): 전후의 최상위 선언을 이름으로 짝지어 앞의 `export ` 만 빼고 글자 비교. `graph.cjs <파일> json` 이 선언별 줄 범위를 준다.
4. 관련 테스트: 형식 변환을 다루는 45개 파일은 `grep -rlE "meta\.format ?= ?(8[7-9]|9[0-9]|1[0-9][0-9])|SAVE_MIGRATIONS\[(8[7-9]|9[0-9]|1[0-9][0-9])" tests` 로 나온다(약 72초). 여기에 0단계의 14개 파일, `save-codec` `expedition-save` `rank` `titles` `absorb`.

### 6. 실제 시험 결과
- 1~8단계를 차례로 실제로 옮겼고 **단계마다 `tsc --noEmit` 오류 0**. 막힌 단계 없음.
- 세이브 비교 도구는 **나누기 전 트리에서만** 돌았다: 6240가지(열림 5803·거절 384·예외 53, 형식 87~142 전부 번호로는 한 번 이상 열림, 약 11초). 예외 53은 일부러 깨뜨린 입력을 포함한 나누기 전 동작이고 원인은 안 봤다 — 전후 비교에선 예외 글도 같은지 본다.
- 나누기 전 트리: 형식 관련 45파일 584개 통과(세이브를 모으려고 migrateSave 첫 줄에 기록 한 줄을 넣은 복사본).
- **미확인**: 옮긴 뒤 vitest · 세이브 비교의 '후' 쪽 · 본문 동일성 · `npm run build` · balance:check. 0단계도 만들지 않았으므로 지금 wt-game 에서 위 14개 파일 중 일부는 실패할 것으로 본다.
- worktree `wt-game` 은 8단계까지 옮긴 상태로 둔다(커밋 없음). 단계별 모습은 `gametool/s1`~`s8`.

### 7. 스크립트 (`split/game-tools/`)
- `split-game.cjs` 이동(import 는 타입체커로 계산, 앞 주석은 선언과 같이 이동) · `plan.json` 단계별 심볼 · `check-plan.cjs` 빠짐·역방향 검사(그 폴더에서 `node check-plan.cjs <game.ts>`, 나누기 전 파일용) · `graph.cjs` 선언 목록 · `save-compare.ts` · `corpus.jsonl` · `capsetup.ts`+`vitest.config.ts` 세이브 모으기.
- 알아 둘 것: import 줄은 새로 쓴다(이름 가나다순, 안 쓰는 이름 제거, 타입만이면 `type`). `import * as`·기본 import 가 생기면 스크립트가 멈춘다.


---

# [combat] src/engine/combat/combat.ts

## combat.ts 나누기 설계 (기준 3f2f167, C.931)

**상태: 설계만. 실제 이동은 한 단계도 안 했다.** 범위가 바뀌어 시험 전에 멈췄다. `wt-combat` 의 combat.ts 는 원본 그대로이고, 추가된 것은 `scripts/combat-hash.ts` 하나다(커밋 안 됨).

| 한 것 / 안 한 것 | 상태 |
|---|---|
| 최상위 심볼 목록·심볼끼리의 의존(타입스크립트 구문 분석) | 돌려서 확인 |
| 계획에 심볼 310개와 registerEvoApi 호출문이 빠짐·중복 없이 들어감, 새 파일끼리 값 순환 0 | 돌려서 확인 (정적 계산) |
| 지금 있는 import 순환 (src 전체) | 돌려서 확인 |
| 전투 해시 스크립트: 원본에서 여러 번 돌려 같은 값 | 돌려서 확인 |
| 해시 음성 대조(일부러 난수 하나 더 쓰면 달라지나) | **미확인** |
| 0단계(테스트 도우미·setter), 이동 스크립트 `combat-move.cjs`, 1~8단계 | **미확인 — 한 번도 안 돌림** |
| 관련 테스트·이동 뒤 `tsc` | **미확인** |

딸린 파일(모두 `<도구>/`): `combat-plan.json`(이동 계획) · `combat-syms.cjs`(심볼 목록) · `import-cycles.cjs`(순환) · `combat-hash.ts`(전투 해시) · `.before.json`(원본 해시) · `combat-move.cjs`(이동, 안 돌려 봄).

### 1. 지금 구조
- 4586줄, 최상위 심볼 310개, export 174개. 함수 251개. 타입 약 1000줄.
- 밖에서는 대부분 `engine/combat`(index.ts 배럴)로 가져온다. `combat/combat` 직접 import: `pet` `transcendKit` `testMode` `difficulty` `gear` `absorb/offer` `absorb/build` `evolution/evolution` `evolution/formAbilities`, 같은 폴더의 bot·script·record·autoBlocks·statusMarks·trait4·evoUnique, 테스트 몇 개, 옛 `scripts/*-proof.cjs`. 그래서 `combat.ts` 를 배럴로 남긴다.
- 파일 안 가변 전역은 **`let inputTickLead` 하나**. `step()` 이 입력을 적용하는 동안만 1(try/finally 로 0). 쓰는 곳은 step 뿐, 읽는 곳은 `strike` `queueBlockMotion` `basicAttack` `guardExecution`.
- 모듈 로드 부작용은 **`registerEvoApi({...})` 하나**(evoUnique 의 `let API` 에 넣는다). 안 불리면 진화체 능력이 '엔진 API 미등록' 오류를 던진다.
- 로드 때 계산되는 상수: `CX EL LB BP`(BALANCE 구역 참조), `BASIC_IDS`, `ELEMENT_DAMAGE_IDS`, `LIBERATION_GAUGE_MAX`, `PET_BUFF_STATS`, 난수 솔트 둘. 나머지 상태는 전부 `CombatState` 안에 있다(rng·critRng·abilityRng 포함).
- 함수 단위 상호 재귀는 `spawnTableOf` ↔ `kitSpawnTableOf` 한 쌍뿐이다(둘 다 spawnTable.ts).

### 2. 나눈 뒤 파일 (모두 `src/engine/combat/`, 새 파일 23개)
줄 수는 원본에서 옮길 줄의 합이다. import 줄은 더해야 한다. 가장 큰 것은 paramTypes 515줄. 200줄보다 작은 파일은 순환을 피하려고 나눈 것이다.

| 단계 | 파일 | 역할 | 줄 | 값으로 가져오는 새 파일 |
|---|---|---|---|---|
| 1 | `paramTypes.ts` | 전투 입력 쪽 타입: CombatParams·CombatSkill·장치(kit)·자세·몸동작·능력 효과 | 515 | (타입만) |
| 1 | `stateTypes.ts` | 전투 진행 쪽 타입: CombatState·사건(CombatEvent)·입력·보스·각본·예약 피해 | 473 | (타입만) |
| 2 | `consts.ts` | 전투 공용 상수·밸런스 구역 바로가기 (잎: balance·data 만 import) | 49 | 없음 |
| 2 | `stats.ts` | 능력치·상성·적 속성 계산 (순수 함수) | 79 | consts |
| 2 | `motion.ts` | 블록 몸동작 표·타격 지연 계산 (순수 함수) | 88 | 없음 |
| 3 | `params.ts` | 기본 CombatParams 와 params 만 보는 작은 계산 | 105 | consts |
| 3 | `spawnTable.ts` | 블록 출현표·생성원·체인 상한·블록 뽑기 | 334 | consts params |
| 3 | `speed.ts` | 속도 곡선·평타 간격·생성 간격 계산 (params 만 본다) | 85 | stats consts spawnTable |
| 4 | `kitQuery.ts` | 장치(kit)·자세·해방 상태 읽기 전용 조회 | 211 | consts speed |
| 4 | `stateQuery.ts` | 누를 수 있나·남은 시간·생성 간격·처형선 등 읽기 전용 조회 | 131 | speed kitQuery stats spawnTable consts params |
| 4 | `damage.ts` | 피해·치명 확률·특성 배율 계산 (상태를 안 바꾼다) | 297 | stats consts spawnTable kitQuery stateQuery |
| 5 | `hits.ts` | 피해가 들어가는 길: 사건·치명 굴림·strike·예약 피해·dealDamage·takeDamage·onHit | 410 | kitQuery damage consts stats spawnTable motion |
| 5 | `spawner.ts` | 바에 블록 넣기·콤보·체인 보너스 | 174 | consts stateQuery hits kitQuery spawnTable |
| 6 | `liberation.ts` | 해방 시작·끝, 장치 게이지 소모·숙련 | 224 | consts stateQuery kitQuery hits spawner |
| 6 | `stance.ts` | 자세 모드 동작 (교대·발도·잔상·등불·패링) | 193 | kitQuery consts liberation hits stateQuery spawner damage |
| 6 | `foe.ts` | 적 행동: 강공격·특수 행동·처형·보스 기믹 | 178 | consts hits damage motion stats stance kitQuery stateQuery |
| 7 | `basicAttack.ts` | 평타 한 번·펫 공격·펫 버프 | 157 | motion stateQuery damage consts liberation stance kitQuery hits spawnTable spawner |
| 7 | `useBlock.ts` | 블록 쓰기·장치 블록·물공 블록·블록 몸동작 줄 | 367 | motion hits stateQuery kitQuery spawnTable consts basicAttack damage spawner stance liberation |
| 7 | `input.ts` | 입력 적용: 막기·소모품·장비 버튼 | 105 | stateQuery kitQuery consts hits params damage liberation useBlock stance foe |
| 8 | `evoApi.ts` | evoUnique 에 엔진 안쪽 동작 등록 (모듈 로드 부작용 — create·step 이 import) | 61 | spawner basicAttack damage consts hits spawnTable motion |
| 8 | `create.ts` | createCombat | 80 | params consts stats speed spawnTable kitQuery spawner (+부작용 evoApi) |
| 8 | `step.ts` | 한 틱 진행·step·리플레이·포기 | 216 | hits consts liberation kitQuery stance input stateQuery spawner foe useBlock basicAttack stats damage create (+부작용 evoApi) |
| 8 | `scriptHooks.ts` | 각본 전투(script.ts)가 쓰는 엔진 손잡이 | 32 | hits spawner kitQuery consts foe |

`combat.ts` 에는 머리 주석, `import './evoApi'`, **원래 export 174개만 이름으로** 적은 re-export 가 남는다. `export *` 는 쓰지 않는다: 파일끼리 쓰려고 새로 export 한 안쪽 함수(`emit` `strike` `spawn` 등)가 index.ts 를 거쳐 밖으로 샌다.
배럴을 걷는 때: 8단계까지 배포되고 다른 세션의 전투 작업이 없을 때, 안쪽 파일(bot·script·record·autoBlocks·statusMarks)부터 새 경로로 바꾼다. 밖은 index.ts 를 계속 쓰면 되니 급하지 않다.

### 3. 옮길 심볼 전체
선언 앞 주석도 같이 옮긴다. 이름 기준이며, 같은 파일 안에서는 원본 순서를 지킨다.

#### 1단계
- **paramTypes.ts**: BlockPoolParams PoolEntry CombatSkill FoeExecuteParams FamilyCombat ComboRule CombatParams CombatKitBlock CombatKit CombatStance CombatStanceKit HitDelayParams MotionSpec MotionParams BattleItemEffect ActiveGearEffect PhysBlock AbilityEffects AbilityProc
- **stateTypes.ts**: KitCombatState KitFinisherCine ElemHit CombatInput CombatStatus LossReason Finisher HitCategory CombatEvent SwingHit PendingHit CombatState CombatScript LiberationState Dot CombatSetup BossSetup BossState

#### 2단계
- **consts.ts**: CX EL LB BP BASIC_SKILL_ID BASIC_GUARD_ID BASIC_HEAL_ID BASIC_IDS isBasicBlockId KIT_TRAIT_PREFIX ELEMENT_DAMAGE_IDS zeroElementDamage ticksOf LIBERATION_GAUGE_MAX PLAYER_BASIC_CATEGORY PLAYER_BLOCK_CATEGORY CRIT_SEED_SALT ABILITY_SEED_SALT shownCat
- **stats.ts**: foeHpBandMult elementDamageBonus gimmickEverySeconds uniformStats playerStatsOf enemyStatsOf offenseStat defenseStat statRatio matchupMultiplier hasEffect enemyElements enemyAttackSecondsOf liberationSpawnSpeedOf
- **motion.ts**: blockMotionTarget chainOfKey blockMotionOf MotionFit fitMotion motionSpecOf hitDelayTicks blockHitDelayOf blockHitKey

#### 3단계
- **params.ts**: defaultCombatParams withNormalHeavy liberationStartGaugeOf temperamentOf roleBoostOf itemUsesMaxOf
- **spawnTable.ts**: maxChain chainCapOf isFormBlockUse physBodyOn basicSources blockSources spawnSecondsOf basicShareOf basicSpawnSecondsOf basicTimerPoolOf physSpawnSecondsOf normalSlotSkillOf blockPoolOf spawnRatesOf drawBasic SpawnEntry spawnTableOf kitSpawnTableOf kitSkillOf kitSpawnCutOf drawSpawn spawnEntryElement drawSpawnEvo drawPhysFamily voidChanceOf comboOf sourceOf blockElementOf
- **speed.ts**: tieredSpeedFactor bodySpeedStatOf refSpawnSeconds statFactorMinOf spawnCurveOf speedSeconds speedFactorOf blockSpeedFactorOf baseSpawnSecondsOf speedConvertGainOf convertSpawnDivOf evoSpawnFactorOf playerAttackSecondsOf attackCurveOf

#### 4단계
- **kitQuery.ts**: kitBlockOf newKitState kitEvadeBuffOn kitEvadeBuffSecondsLeft kitBare kitRiskOf kitMasteryOn kitSecondOn kitNextReleaseIsSecond kitCounterOpen stanceOf kitStanceBlockOf kitStanceStackOf stanceReleaseOn canSwitchStance stanceSwitchWaitOf stanceSpeedBonusOf stanceFixedSecondsOf stanceHoldBonusOf stanceBasicPowerOf stanceCloneCountOf stanceDrawPreviewOf stanceBreakTakenOf stanceLitCountOf lanternTakenOf kitCineOn liberationActive scriptLocked uniqueActive freeAttackSeconds petBuffOn petBuffMul
- **stateQuery.ts**: canLiberate liberationUsedAt currentAttackSeconds attackSecondsNow elapsedSeconds timeLeftSeconds spawnIntervalOf spawnSecondsNow halted blockSealed blockMotionBusy canGuard canUseItem canUseGear SpawnGaugeView spawnGaugeOf executeWindowTicks foeExecuteLineOf foeExecuteRingOf
- **damage.ts**: unitDamage hogyokuAddOf skillMatchup isEffective playerHitMultiplier attackerStatsOf tierEffect blockEffect liberationHit plainHitMultiplier blockDamage kitDamageOf kitWillFinish kitMoveName stanceMultiplier critChanceOf blockCritChanceOf evoCritUpOf playerCritChanceOf rampBonus abilityPowerOf evoElementDamageParams stackedAttackBlocks basicPowerOf convertBlockPowerOf petElemBonus extraDamageRateOf evoBlockMultOf evoBasicUnitOf enemyMatchup enemyAttackCat heavyOrderOf enemyDamage guardReductionOf

#### 5단계
- **hits.ts**: emit proc rollCrit playerCrit playerHit applyThorns landHit extraHit petWard petEcho hitPlayer inputTickLead setInputTickLead swingsAtZero strike landDueHits drainCombatEvents dealDamage updateBossPhase onHit takeDamage addGauge evaded counterIfStance
- **spawner.ts**: spawn placeEvoBlock spawnEvoDraw spawnFromTable grantStartBlocks grantLiberationBlocks grantExtraBlocks shuffleTray evoSpawnMade syncPrismBlocks applyChainBonus updateCombos applyChainHaste

#### 6단계
- **liberation.ts**: kitSwapTray liberate endLiberation kitModeSpend kitAfterBasic kitDrainAfterBasic kitDrainSpend kitMasteryGain kitBasicShot
- **stance.ts**: stanceBasicShot addStanceStacks stanceHit stanceAfterBasic stanceClones stanceTick switchStance startDraw releaseDraw drawOverheld toggleLantern clearLanterns parrySuccess
- **foe.ts**: heavyWindup resolveHeavy startAction foeExecuteTick failExecution guardExecution bossGimmick bossSummon

#### 7단계
- **basicAttack.ts**: extraBasicAttack basicHitDelayOf basicAttack petAttack PET_BUFF_STATS petBuffStats petBuffTick
- **useBlock.ts**: useBlock useKitBlock applyPhysBlock startBlockMotion queueBlockMotion advanceBlockMotion useReserved useGroupOf blockHasMotion useWithMotion motionKeyOf
- **input.ts**: applyInput useGuard useItem useGear chargeButtons

#### 8단계
- **evoApi.ts**: `registerEvoApi({...})` 호출문(심볼 아님)
- **create.ts**: createCombat
- **step.ts**: advanceTick step replayCombat forfeitCombat
- **scriptHooks.ts**: scriptLandHit scriptSpawnBlock scriptFillLiberation scriptHeavyCast

`setInputTickLead` 는 원본에 없다. 0단계에서 만든다.

### 4. 단계 (한 단계 = 커밋 하나, 모두 설계만)
**0단계 준비 (이동 없음)**
1. combat.ts 의 글을 읽는 테스트 13개를 도우미로 바꾼다. 그대로 두면 `toContain` 검사(c659 `h.event.kind !== 'enemy-attack'`, c489 `(b.voidSlot!.base ?? 0) + ...`)는 깨지고, `not.toMatch` 검사는 아무것도 안 보면서 통과한다.
   - `readFileSync`/`read` 로 직접 읽음: c659 c551(2곳) c489 c646 c84 c672 c460 c552 c518
   - 경로 목록을 돎: c63 c89 evolution c650
   - 도우미 `tests/helpers/combatSource.ts`: `src/engine/combat/*.ts` 중 원래 따로 있던 10개(autoBlocks bot evoUnique index prd record script statusMarks trait4 tray)를 뺀 전부를 이어 붙여 돌려준다.
   - c646 은 `tieredSpeedFactor`~`spawnCurveOf` 사이, c672 는 `extraHit(` 뒤 600자를 잘라 본다. 앞의 둘은 speed.ts 에 원본 순서로 있어야 하고, extraHit 는 hits.ts 에서 뒤 함수 순서도 지켜야 한다.
2. `inputTickLead` 바로 아래에 `function setInputTickLead(n: number): void { inputTickLead = n; }` 를 만들고 `step()` 안의 대입 두 곳(`= 1`, finally 의 `= 0`)만 바꾼다. import 한 `let` 에는 대입할 수 없어서다. 읽는 쪽은 `export let` 의 살아 있는 값을 그대로 본다. **값을 지역 상수로 복사하면 안 된다.**

**1~8단계**: 위 표 순서. 앞 단계 파일만 가져다 쓰므로 남은 combat.ts 를 거꾸로 import 할 일이 없다.
- 1: 타입만. `import type` 만 생긴다. 위험이 가장 낮다.
- 2: 상수·순수 계산. **같은 커밋에서 trait4.ts 의 `import { defenseStat } from './combat'` 을 `'./stats'` 로 바꾼다**(5절).
- 3·4: 출현표·조회·피해 계산. 상태를 바꾸는 함수가 거의 없다.
- 5: 피해가 들어가는 길과 블록 넣기. `inputTickLead` 가 hits.ts 로 간다.
- 6·7: 해방·자세·적 행동, 평타·블록·입력. 함수 본문을 '정리'하지 말 것.
- 8: create·step·evoApi·scriptHooks. create.ts 와 step.ts 에 `import './evoApi';` 를 넣어, 배럴을 안 거쳐도 등록되게 한다.

단계마다: 옮김 → `npx tsc --noEmit` → 전투 해시 비교 → 관련 테스트 → `import-cycles.cjs combat`. 되돌리기는 그 커밋 하나를 `git revert`(뒤 단계부터 차례로).

`combat-move.cjs` 를 쓰려면 저장소 뿌리에서 `node <split>/combat-move.cjs <split>/combat-plan.json <n> dry` 로 줄 수부터 본다. 0단계가 먼저다(없는 심볼이 있으면 멈춘다). **안 돌려 본 스크립트라 1단계 결과를 눈으로 확인하고 쓴다.** 특히 지역 변수 이름이 최상위 심볼과 같으면 안 쓰는 import 가 생길 수 있다.
다른 세션이 combat.ts 에 심볼을 더했으면 계획에 없는 심볼은 combat.ts 에 남는다. `combat-syms.cjs` 로 다시 대조할 것.

### 5. 순환 참조와 초기화 순서
- **지금 있는 값 순환(확인함)**: `combat → evoUnique → trait4 → combat`, `combat → trait4 → combat`. 돌아오는 줄은 trait4.ts 의 `defenseStat` 하나다(함수 안에서만 씀). evoUnique 는 combat 을 `import type` 으로만 가져오므로 직접 되돌아오지 않는다.
- **2단계에서 trait4 를 `./stats` 로 바꾸면 끊긴다**(stats → consts → balance·data 뿐). 안 바꾸면 `hits → trait4 → combat(배럴) → hits` 처럼 새 파일 대부분이 한 순환에 묶인다.
- 그래서 속도 계산은 stats 가 아니라 speed.ts 다. speed → spawnTable → evoUnique → trait4 라서, 한 파일에 두면 trait4 → stats 가 다시 순환이 된다.
- **TDZ 위험 (코드로 읽은 것, 재현은 안 함)**: 지금도 evoUnique 나 trait4 를 combat 보다 **먼저** import 하면 `evoUnique(평가 중) → trait4 → combat` 에서 `registerEvoApi` 가 아직 초기화 안 된 `let API` 에 대입해 ReferenceError 가 날 수 있다. index.ts 는 combat 을 먼저 불러 괜찮다. 이동 중 import 순서가 바뀌면 드러날 수 있으니 2단계 수정을 미루지 말 것.
- `registerEvoApi({ addGauge, ticksOf, spawnDraw: spawnEvoDraw, ... })` 는 로드 때 값을 읽는다. 순환 안에 들어가면 undefined 가 등록될 수 있다. evoApi.ts 를 가져오는 곳은 create·step·combat 뿐이어야 한다.
- `CX` 등은 consts.ts 에서만 만든다. balance.ts 는 import 가 없는 잎이라 안전하다.
- `counterIfStance` 와 `evaded` 는 foe 가 아니라 hits 에 둔다. foe 에 두면 `stance(releaseDraw) → foe → stance(parrySuccess)` 순환이 생긴다(계산에서 실제로 걸려 옮김).

### 6. 검증: 전투 해시
난수 소비 순서나 틱 안 처리 순서가 바뀌었는지 보는 도구. 틱마다 입력 결과와 사건 전부, 25틱마다와 끝에 상태 전체(난수 위치 포함), 끝에 런 로그 기록을 sha256 에 넣는다.
```
cp <split>/combat-hash.ts scripts/                                   # 저장소의 scripts/ 안에 있어야 import 가 맞는다
npx vite-node scripts/combat-hash.ts -- /tmp/before.json             # 나누기 전 커밋에서 (230판 때 6초, 428판은 시간 안 잼)
npx vite-node scripts/combat-hash.ts -- /tmp/after.json /tmp/before.json   # 옮긴 뒤: '전부 같음' 이면 종료 코드 0, 다르면 판 이름과 1
```
- 3f2f167 결과: **판 428 · 틱 332,980 · 사건 종류 53 · 합계 c4d2139ee2f5531969761ef97ec12dc3**. 다시 돌려 '전부 같음'.
- **기준은 나누기 직전 커밋에서 새로 뜬다.** 밸런스·데이터·전투가 바뀌면 값도 바뀌므로 위 값(`.before.json`)은 3f2f167 에서만 쓴다.
- 판 구성: 진화체 고유 능력 전부 × 해방 전/뒤, 초월자 장치 × 모드, 4단계 특성, 보스, 모든 적 × 3, 각본, 리플레이. 입력은 봇과 무작위(자세·발도·처형 막기 포함).
- 안 지나가는 함수 19개(251개 중): foeHpBandMult kitEvadeBuffSecondsLeft kitSecondOn kitNextReleaseIsSecond basicTimerPoolOf spawnRatesOf blockSpeedFactorOf baseSpawnSecondsOf spawnSecondsNow **drawPhysFamily** attackSecondsNow timeLeftSeconds **liberationHit** drainCombatEvents **applyChainBonus** stanceSwitchWaitOf stanceDrawPreviewOf **parrySuccess** spawnGaugeOf. 굵은 것은 상태·난수·피해에 닿으므로 본문 비교와 테스트로 확인한다.
- 먼저 할 일: 난수를 하나 더 쓰는 줄을 잠깐 넣어 '다름' 이 나오는지 한 번 본다(음성 대조, 아직 안 함).

그 밖에
- 본문 동일성: `git diff --color-moved=dimmed-zebra --color-moved-ws=no` 로 옮긴 줄이 전부 '이동' 으로 나오는지. 달라도 되는 것은 import·re-export·`export` 붙임·0단계 setter 뿐이다.
- 관련 테스트: `npx vitest run tests/{combat,family,enemies,absorb,trait4pool,formBlock,chain-cap,evolution}.test.ts tests/c{63,84,89,444,454,460,476,489,514,515,518,524,531,536,551,552,562,603,610,641,643,646,650,655,659,672,731-auto-blocks,808-prism-block,874-form-block-audit}.test.ts`
  (parrySuccess = c460, 각본 = c562)
- 마지막 단계 뒤에는 CI 순서(typecheck → test → balance:check → build)를 한 번 돌린다.


---

# [ui] src/ui/app.ts · src/ui/battleView.ts

## ui 나누기 — src/ui/app.ts · src/ui/battleView.ts (기준 3f2f167, C.931)

줄 번호는 3f2f167 기준 참고용. 기준은 심볼 이름이다.

### 0. 한눈에 — 된 것과 안 된 것
| 항목 | 상태 |
|---|---|
| 두 파일 전체를 스크립트로 이동 (worktree `wt-ui`, 커밋 안 함) | 됨 — app.ts 3210 → 355줄, battleView.ts 2531 → 33줄 |
| 모든 이동을 합친 상태의 `npx tsc --noEmit` | 오류 0 |
| 단계별(`--upto N`) 중간 상태의 typecheck | **미확인** (전부 옮긴 최종 상태만 돌렸다) |
| vitest | **하나도 안 돌림**. 소스 글자를 읽는 시험이 많아 그대로면 깨질 것으로 본다 (6절) |
| 옮긴 본문 동일성 비교 · 모듈 평가 순서 비교 | **미확인** (방법만 적음) |
| dev 서버 + Playwright 연기 시험 · 빌드 | **미확인** (서버를 띄우지 않았다) |

범위가 중간에 줄어 여기서 멈췄다. typecheck 통과는 실행 동작이 같다는 증명이 아니다.

### 1. 지금 구조
**app.ts**: import 157줄 + 최상위 도우미 6개 + `startApp(host)` 클로저 하나(201~3210). export 는 `startApp` 뿐, 쓰는 곳은 `src/main.ts`.
**battleView.ts**: 최상위 도우미·타입 16개(95~400) + `battleView(root, faction, s, opts)` 클로저 하나(402~2531).
export = `ITEM_URGE_HP` `BattleViewBaseOptions` `BattleExit` `BattleViewOptions` `blockName` `blockAbbr` `battleView`. import 하는 곳은 src 에서 app.ts, 그 밖은 시험 파일.
- 두 파일 모두 최상위 가변 전역(let)은 없다. 상태는 전부 클로저 안 let.
- 모듈을 읽을 때의 자체 부작용은 없다(상수·함수 선언뿐). 대신 import 순서가 다른 모듈의 평가 순서를 정한다 (5절).
- app.ts 클로저는 함수 선언이 많아 끌어올림(hoisting)에 기댄다. battleView 클로저는 DOM 만들기·붙이기·이벤트 등록이 const 사이에 섞여 **문장 순서가 곧 동작**이다.

### 2. 방식 (두 파일이 다르다)
- `ctx` 객체 하나를 만들어 각 파일의 `installX(ctx)` 에 넘긴다. 타입은 `app/ctx.ts` 의 `AppCtx`(97항목), `battle/ctx.ts` 의 `BattleCtx`(146항목).
- 규칙: **둘 이상 파일이 쓰는 let 은 언제나 `ctx.이름`** 으로 읽고 쓴다. 지역 변수로 풀어 두면 옛 값이 남는다. 한 파일만 쓰는 let 은 그 파일의 지역 let 그대로.
- **app = 끌어올리기(hoist)**: 함수·전용 상태만 파일로 옮기고, 최상위 문장(타이머·이벤트 등록·부팅)은 app.ts 에 원래 순서로 남긴다. install 11개는 `const root = dev.view` 바로 뒤에서 부른다. 다른 파일의 함수는 부를 때 `ctx.fn()` 으로 찾으므로 서로 불러도 import 순환이 없다. `testOn store nav dev root` 만 앞에서 풀어 쓴다.
- **battle = 이어진 구간(inline)**: 클로저를 원래 순서 그대로 8토막 내어 차례로 실행한다. 앞 구간의 const·함수는 머리에서 풀어 쓰고(본문 그대로), 뒤 구간 것과 공유 let 만 `ctx.` 가 붙는다. 구간 순서를 바꾸면 안 된다.
- 배럴: `battleView.ts` 가 `battle/types`·`battle/text` 의 옛 export 를 re-export 한다. 호출부를 새 경로로 옮긴 뒤(시험 포함) 걷는다. app.ts 는 `startApp` 이 남아 배럴이 필요 없다.
- 새 파일은 `src/ui/app/`·`src/ui/battle/` 하위 폴더에 둔다. `tests/c826`·`c363`·`c602` 가 `src/ui` 바로 아래 .ts 만 훑으므로 그 목록에 새로 끼지 않는다(대신 새 파일은 그 검사에서 빠진다).

### 3. 나눈 뒤 파일 (실제 이동 결과 줄 수)
| 파일 | 줄 | | 파일 | 줄 |
|---|---|---|---|---|
| app.ts (뼈대) | 355 | | battleView.ts (뼈대+배럴) | 33 |
| app/ctx.ts (타입만) | 140 | | battle/ctx.ts (타입만) | 178 |
| app/labels.ts | 34 | | battle/types.ts | 79 |
| app/chrome.ts | 232 | | battle/text.ts | 249 |
| app/arena.ts | 360 | | battle/stage.ts | 279 |
| app/special.ts | 256 | | battle/panel.ts | 249 |
| app/growth.ts | 129 | | battle/script.ts | 245 |
| app/help.ts | 152 | | battle/pause.ts | 137 |
| app/title.ts | 296 | | battle/react.ts | 488 (가장 큼) |
| app/tutorial.ts | 464 | | battle/draw.ts | 433 |
| app/adventure.ts | 229 | | battle/input.ts | 189 |
| app/expedition.ts | 360 | | battle/loop.ts | 277 |
| app/expeditionEnd.ts | 243 | | | |
| app/room.ts | 391 | | | |

파일별 한 줄 역할은 plan JSON 의 `doc` (새 파일 첫 줄 주석으로도 들어간다).

### 4-A. app.ts — 옮길 심볼과 상태
상태 표는 **파일을 넘나드는 let 만**(= ctx 로 간다). 숫자는 그 파일에서 쓰는/읽는 선언 수. 파일 안 전용 let 은 `tools/facts.md`.

##### labels.ts
trackFaction, battleBasis, titleLabel, AUTO_STOP_TEXT, AUTO_STOP_CARE, ROOM_PREDECODE_DELAY_MS

##### chrome.ts (322~1469줄)
WCHIP_TAP, WCHIP_SHOW, wchip, wchipTap, tickWandererChip, tickCorner, goWanderer, TUTORIAL_SKIP_SCREENS, tutSkipBtn, canSkipTutorial, askSkipTutorial, tickTutorialSkip, rotate, rotateCard, rotateTimer, rotateEvent, renderRotateCard, askReturnToTitle, trapWanted, trapId, armBackTrap, tryArmBackTrap

##### arena.ts (592~3169줄)
lastPractice, lastArena, renderTest, testBattle, arenaBattle, practiceScreen, askAscension, practiceArena, trackLockedText, rankScreen, runRankBattle, runAscensionBattle

##### special.ts (2114~2385줄)
specialTab, towerScreen, raidRuns, raidCaption, startRaid, prepareRaidEnd, startSpecialRun, towerBattle, runTower

##### growth.ts (1808~1914줄)
renderHogyoku, renderFusionConfirm, doFusion, renderTraining, trainLocked, playTraining, renderRebirth, doRebirth

##### help.ts (1040~1158줄)
saveProgress, helpFaction, tutorialFor, openHelp, guideReplays, tutorialDemo, runTutorialDemo, settingsReturnTab, settingsOpener, bindSlotSettings, reloadSlot

##### title.ts (473~1364줄)
CLOUD_BLOCKED_SESSION_KEY, readBlockedFlag, writeBlockedFlag, closeBlocked, closeGate, onCloudBlocked, onCloudUnblocked, showLoginGate, titleScreen, renderTitle, exportOldSlot, renderSlotPick, renderSpecies, identityFlow, editIdentity, enterSlot

##### tutorial.ts (602~1037줄)
guideOpen, TUTORIAL_REWARD_TOAST_MS, recoverOpen, recoverFedHook, cureRewardToast, firstMealToast, runRecover, homeIntroOpen, forceAdventure, FORCE_HINT, homeIntroScenes, runHomeIntro, UNLOCK_GUIDE_ORDER, runGuide, runUnlockGuides, runActedGuide, runWandererGuide, runGearGuide, birthOpen, runBirth

##### adventure.ts (1917~2110줄)
askDying, askLowHp, careBlocked, chapterMapScreen, endlessRecOf, buildAdventure, launchAdventure, endlessDepartOpts, featureUnlockText, storyDepartOpts

##### expedition.ts (2294~2651줄)
sideBattleParams, armBattleItem, battleItemOpts, expBattleItemOpts, startTutorialRun, lastGround, resumeExpedition, warnOpen, runBattle, beginBattle, autoPilotOf, setAutoBlocksLive, afterBattle, showExpedition

##### expeditionEnd.ts (2654~2855줄)
breakthroughScreen, petNotes, showPetNotes, playEvolveCut, playPendingEvolution, resumePendingEvolution, settledEnds, settleExpeditionEnd, endExpedition, autoRunAfter, prepareExpeditionEnd

##### room.ts (585~1805줄)
resumeNote, hungryGreet, absence, idleReport, holdRoomGuides, skinUnlockQueue, skinUnlockOpen, nestScreen, spaLeaving, openSpa, roomOnlyToast, openMarket, worldAt, openWorldMap, renderWorldMap, departFromHome, renderRoom

##### 뼈대에 남음
testOn, store, save, slot, activeExp, confirmingTitle, nav, dev, root, lockedBack, tama, dress, playTick, tickPlay, awayAt, open, kept, keptFor, prebuildBox, keepSig, openKept, cloudFake, cloud, cloudUi, onCloudReplaced, persist, storageWarned, abandonNote, ABANDON_TOAST_MS, showAbandonCard, bootTitle, bootView, bootCards, afterBoot

| 상태(let) | 주인 | 쓰는 곳 | 읽는 곳 |
|---|---|---|---|
| **save** | 뼈대 | title×3 arena | 뼈대×6 chrome×4 title×3 tutorial×7 help×8 room×2 adventure×5 special×6 expedition×7 expeditionEnd×3 arena×7 |
| **slot** | 뼈대 | title×3 | 뼈대×5 chrome×4 title×2 help×3 room growth×2 arena×2 |
| **activeExp** | 뼈대 | title×2 room adventure special×2 expedition×6 expeditionEnd | 뼈대×2 chrome×2 title |
| **confirmingTitle** | 뼈대 | chrome | chrome×2 |
| **playTick** | 뼈대 | 뼈대 title | 뼈대 |
| **tutSkipBtn** | chrome | chrome | chrome×2 뼈대×2 |
| **closeBlocked** | title | title×2 뼈대 | title×3 뼈대 |
| **resumeNote** | room | title adventure×2 expedition | room |
| **hungryGreet** | room | title room arena | room |
| **absence** | room | title room arena | title room arena |
| **idleReport** | room | title room | room |
| **holdRoomGuides** | room | expeditionEnd×2 | room |
| **recoverOpen** | tutorial | tutorial | tutorial×2 room×2 |
| **recoverFedHook** | tutorial | tutorial room | tutorial room |
| **homeIntroOpen** | tutorial | tutorial | tutorial room |
| **forceAdventure** | tutorial | tutorial | room×2 |
| **settingsReturnTab** | help | help title | help |
| **rotate** | chrome | title chrome | chrome×2 |

모듈 사이 호출:
- 뼈대 → chrome, room, title
- chrome → 뼈대, room, title, help
- title → 뼈대, help, chrome, room, expedition, expeditionEnd
- tutorial → 뼈대, room
- help → 뼈대, tutorial, title
- room → title, adventure, 뼈대, arena, special, expedition, tutorial, help, growth, chrome
- growth → 뼈대, room, adventure
- adventure → 뼈대, expedition, help
- special → help, adventure, 뼈대, expedition
- expedition → 뼈대, adventure, help, expeditionEnd, special
- expeditionEnd → 뼈대, room, special
- arena → 뼈대, room, title, expeditionEnd, help, expedition, growth, adventure

이름 있는 것 말고 뼈대에는 최상위 문장(저장소 정리, storage/visibilitychange/popstate 등록, setInterval, onAppAway, runBootLoad)이 원래 순서로 남는다.

### 4-B. battleView.ts — 옮길 심볼과 상태
각 구간은 표의 첫 심볼부터 다음 구간 첫 심볼 앞까지 **문장까지 통째로**.
##### types.ts
ITEM_URGE_HP, BattleViewBaseOptions, BattleExit, BattleViewOptions

##### text.ts
AUTO_RESULT_MS, gearActiveText, blockName, blockAbbr, eventBlockLabel, elemText, LogLine, catWord, eventLine, safeStorage, statusChip, setMeterValue

##### stage.ts (404~648줄)
bf, labels, p, enemy, enemyName, top, capNow, overTierName, hardName, cap, fx, fillElementChip, elementChip, foeElDot, fillFoeElDot, foeName, foeTitle, foeHead, fieldTags, patternView, patternChipEl, phaseChip, phaseText, minionText, minionChip, castGauge, stanceGauge, sealGauge, guardGauge, weakenGauge, blockedUntil, blockedDamage, heads, foeHeads, meHeads, totals, foe, heroArt, hero, secondArtKey, secondArt, heroSecond, heroAnimBase, heroAnim, liveData, liveFlame, foeAnim, hpBar, enemyHp, shownMaxHp, playerHp, foeImmortal, drawEnemyHp, execLines, execShown, drawExecLines, meMarks, foeMarks, unit, execAcc, units, foeUnit, execRing, petId, petEl, pet2Id, pet2El, floats, log, arena, fxFlash, fxLayer, voidChip, meStatus

##### panel.ts (651~872줄)
tray, trayNote, libOn, auraEl, libBtn, libTime, hintFull, hintDuring, libChip, libChipValue, libChipName, libChipRoot, marks, stanceKit, stanceBtn, stanceShown, kitLine, cineCaption, cineCapTimer, libCut, libReadyNotice, libReadyRose, bankaiAura, guardShield, actBtn, guardBtn, guardNameEl, guardBar, guardFill, itemBtn, gearBtn, roles, legendRow, controls, paused, overlayOpen, armedItem, tutorialOpen, stopped, autoOn, autoResultTimer, releaseAutoLock, unhold, unaway, unflip, stop, halted, pauseBtn, helpBtn, timeNum, timeEl, bar, quitBtn, logBtn, riskChipValue, riskChipRoot, riskRel, kitRelBtn, riskDrn, riskChipName, riskChipExtra, flashVoid, flashHit, topRow, v2, app, quit

##### script.ts (875~1103줄)
overlayEl, showOverlay, hideOverlay, ovMark, tutorial, tutorialPractice, tutorialAuto, syncPausedLook, scripted, SCRIPT_ACT_DELAY_MS, scriptReady, scriptCard, scriptCardStage, scriptAckOpen, SCRIPT_CARDS, scriptHold, scriptPending, scriptResumed, scriptWants, pumpScriptInput, syncScript, evoOffNote, scriptVars, scriptStepOf, scriptAckNear, scriptBackFrom, scriptReview, startTutorial, openHelp, trayFlip, applyTrayFlip, onTrayFlip

##### pause.ts (1107~1223줄)
unregPause, setPaused, heldByApp, awayPause

##### react.ts (1225~1685줄)
lines, say, floatCount, petFloatCount, hurtCount, floatGroup, pool, probe, note, spawnFloat, nudgeFloatGroup, FLASH_CLASSES, flash, shake, cues, heroBodyKey, stagesOf, familyFx, bodySlot, foeRigLook, foePack, foeBodyKey, heavyPixel, attack, n0, myUnit, hurtUnit, blockFloats, kitClone, cloneSeq, cloneSeqTimer, stanceClone, heavyGuarded, heavyInFlight, heldBlock, react

##### draw.ts (1689~2098줄)
down, indexOfUid, blockEls, placedAt, seeded, startReveal, runSig, settleUntil, spawnMs, spawnDurMs, runEls, cutEls, noteKey, releaseArt, makeBlock, fireAway, drawTray, wrapNote, meterCache, placeLegend, setAttr, setTitle, drawHud

##### input.ts (2101~2272줄)
queue, slotOf, libDown, overLib, canAct, pressAct, pickItem, endPress, pressExecRing, EXEC_RING_START, drawExecRing, offToldAt, tellEvoOff, drawPtr, isDrawBlock, endDraw, offKeys

##### loop.ts (2275~2530줄)
ended, showResult, tickMs, acc, fxHalted, last, frame, encounter, stats, showElementBand, encounterOverlay, encounterDone, offEncounter, endEncounter

##### 뼈대에 남음
없음 (ctx 만들기 + install 8개)

| 상태(let) | 주인 | 쓰는 곳 | 읽는 곳 |
|---|---|---|---|
| **blockedUntil** | stage | react | draw |
| **blockedDamage** | stage | react | draw |
| **execAcc** | stage | loop | input |
| **stanceShown** | panel | draw | draw |
| **cineCaption** | panel | draw | draw |
| **cineCapTimer** | panel | draw | draw |
| **paused** | panel | pause | panel script pause×4 |
| **overlayOpen** | panel | script×3 pause input loop×3 | panel script pause×4 loop |
| **armedItem** | panel | input | draw loop |
| **tutorialOpen** | panel | script | script loop |
| **stopped** | panel | panel | panel script pause×3 input×7 loop |
| **autoOn** | panel | loop | loop×2 |
| **autoResultTimer** | panel | loop | loop×2 |
| **releaseAutoLock** | panel | loop | loop×2 |
| **unhold** | panel | pause | panel |
| **unaway** | panel | pause | panel pause |
| **unflip** | panel | script | panel script |
| **riskChipValue** | panel | panel | panel draw |
| **riskChipRoot** | panel | panel | draw |
| **overlayEl** | script | script×2 | script×2 loop×2 |
| **tutorial** | script | script pause | script pause react draw loop |
| **scriptReady** | script | loop | script |
| **scriptCard** | script | script×3 pause loop | script×2 pause loop |
| **scriptPending** | script | script | script×2 loop |
| **scriptResumed** | script | script loop | loop |
| **trayFlip** | script | script | script×2 input |
| **heavyInFlight** | react | react | loop |
| **down** | draw | input×2 | draw input×2 |
| **acc** | loop | loop | react loop×2 |

모듈 사이 호출:
- script → draw
- pause → panel, script
- react → stage
- draw → stage, script
- input → panel, draw, script
- loop → script, panel, react, stage, draw, input

뒤 구간을 앞에서 부르는 것(원래도 나중에 실행): script → draw 의 `drawHud`/`drawTray`, 해방·초월 버튼·script → input 의 `queue`, pause·script → react 의 `attack`. 모두 `ctx.` 로 늦게 찾는다.

### 5. 순환 · 초기화 순서
- 나눈 파일끼리의 import 는 `labels`/`types`/`text` 와 `import type ./ctx` 뿐이다(grep 확인). `app/*` → `app.ts`, `battle/*` → `battleView.ts` 로 되돌아가는 import 도 없다. 그래서 **나눈 파일들 안에는 새 실행 시 순환이 없다**. 저장소 전체 import 그래프의 기존 순환 계산은 하지 않았다(미확인).
- `app/arena·expedition·help·special` 은 `../battleView` 를 import 한다(한 방향).
- TDZ 가 "undefined 호출"로 바뀐다: 원래는 선언 전 접근이 ReferenceError, ctx 는 `undefined`. 타입도 못 잡는다(`as unknown as AppCtx`). install 위치·구간 순서를 바꿀 때 가장 위험하다.
- app: `installAfter: root` 를 앞당기면 안 된다 — prelude 가 `nav dev root` 를 바로 읽는다. `const nav`·`dev` 의 콜백은 `ctx.askReturnToTitle`·`ctx.rotateEvent` 를 나중에 부르므로 괜찮다. `tama`·`persist`·`open`·`cloud`·`cloudUi` 는 install 뒤에 생기므로 모듈에서 풀어 쓰지 말고 `ctx.` 로만.
- 초기값이 일찍 계산되는 것 3개(스크립트 경고): `WCHIP_SHOW`(같은 파일 `WCHIP_TAP` 만 읽음), `UNLOCK_GUIDE_ORDER`(import 상수), `trapId`(Date.now·Math.random — 실행 시점과 난수 호출 순서가 조금 앞당겨짐, 값은 표지용). 그 밖의 옮긴 let/const 초기값에는 걸린 것이 없다.
- battle: `Object.assign(ctx, …)` 가 구간 **끝**에 있다. 구간 안 문장이 앞 구간 함수를 바로 불러 그 함수가 이 구간 const 를 읽으면 undefined 다. 스크립트의 정적 검사는 0건. 콜백을 거친 동기 호출까지 보장하지는 않으니 브라우저 확인이 필요하다.
- app.ts 에서 import 가 빠져 새 파일로 가면 **다른 모듈의 평가 순서가 바뀐다**. CSS 는 거의 전부 main.ts 가 직접 import 해 영향이 작아 보이지만, 로드 시 등록을 하는 모듈이 있는지는 미확인.

### 6. 가장 큰 걸림돌 — 소스 글자를 읽는 시험
`tests/` 의 100개가 넘는 파일이 `src/ui/app.ts`·`src/ui/battleView.ts` 를 글자로 읽어 `toContain`·정규식·함수 잘라 보기로 검사한다. 코드가 다른 파일로 가고 `save` 가 `ctx.save` 가 되면 동작이 같아도 깨진다. 목록: `grep -lE "ui/(app|battleView)\.ts" -r tests`.
권장(**설계만, 안 해 봄**): 이동 전에 시험 도우미 하나를 둔다 — 두 경로를 읽으면 뼈대 + 나눈 파일을 원래 순서로 이어 붙이고 `ctx.` 를 지운 글자를 돌려준다(`이름: ctx.이름` → `이름` 도).
- 방법 1: 시험들의 읽기를 도우미로 바꾼다(정직하지만 100개 넘게 고침).
- 방법 2: vitest `setupFiles` 에서 `node:fs` 의 `readFileSync` 를 그 두 경로만 감싼다(시험 안 고침, 숨은 동작이라 주석 필수).
- "없어야 한다"(`not.toContain`) 시험은 이어 붙이지 않으면 **거짓 초록**이 된다. c826 은 app.ts·battleView.ts 말고 `src/ui` 바로 아래에서 battleView 를 여는지 보므로 `src/ui/app/` 도 보게 넓혀야 뜻이 산다.

### 7. 단계 (한 단계 = 커밋 하나)
| 단계 | 할 것 | 상태 |
|---|---|---|
| 0 | 6절 시험 도우미. src 는 안 바꾼다 | 설계만 |
| B1~B2 | battle `types`, `text` (순수, 가장 안전) | 최종 상태만 tsc 통과 |
| B3~B10 | `stage` → `panel` → `script` → `pause` → `react` → `draw` → `input` → `loop` | 최종 상태만 tsc 통과 |
| A1 | app `labels` (순수) | 최종 상태만 tsc 통과 |
| A2~A12 | `chrome` `arena` `special` `growth` `help` `title` `tutorial` `adventure` `expedition` `expeditionEnd` `room` | 최종 상태만 tsc 통과 |
| 끝 | CLAUDE.md 폴더 구조·"큰 파일" 목록 갱신, 배럴 걷기 | 설계만 |

- 순서는 plan JSON 의 modules 순서. `--upto N` 이 앞 N개만 옮긴 상태를 만든다. ctx 타입은 단계마다 다시 만들어진다.
- 단계마다: `npx tsc --noEmit` → 관련 시험(위 grep 목록, battle 은 `bha-battle`·`c103`·`family`) → 8절. 되돌리기 = 그 커밋 revert.
- battle 을 중간 N 에서 끊으면 남은 문장은 battleView.ts 뼈대에 있다. inline 의 중간 단계는 특히 안 돌려 봤으니 막히면 B3~B10 을 한 커밋으로 묶는다.

#### 스크립트
```
T=<도구>/tools
node $T/split-closure.cjs <저장소> $T/plan-battle.json [--upto N]
node $T/split-closure.cjs <저장소> $T/plan-app.json [--upto N]
node $T/closure.cjs <저장소> <파일> <함수> [state|uses]   # 분석 표만
```
- **원본은 언제나 `git show HEAD:파일`** 이다. 커밋하지 않은 수정은 버려지고, 한 단계를 커밋하면 HEAD 가 이미 나뉜 파일이라 다음 `--upto` 가 깨진다. 단계별 커밋을 하려면 스크립트의 `HEAD` 를 나누기 전 커밋으로 고정한다. 그 사이 다른 세션이 두 파일을 고치지 않아야 한다.
- 대상 폴더(`src/ui/app`, `src/ui/battle`)를 **지우고 다시 만든다**. 손으로 고친 것이 있으면 사라진다.
- 새 심볼이 생겼으면: app 은 plan 의 `이름..이름` 범위 안이면 따라가고 밖이면 뼈대에 남는다. battle 은 구간 경계 이름만 살아 있으면 된다.
- import 는 자동으로 갈라 붙이고 경로를 고친다(동적 import 포함). 빈 줄 3개 이상은 하나로 준다. scratchpad 는 지워질 수 있으니 쓸 거면 저장소로 옮긴다.

### 8. 동작이 같다는 확인 (모두 **아직 안 함**)
1. 본문 동일성: 새 파일들에서 `ctx.` 를 지우고 `이름: ctx.이름` 을 되돌린 뒤, 함수별 글자를 원본과 비교(import·install 머리·`const {…} = ctx`·`Object.assign` 줄 제외).
2. 평가 순서: main.ts 에서 import 를 깊이 우선으로 따라간 모듈 순서를 전후 비교하고, 순서가 바뀐 것 중 최상위 부작용이 있는 모듈만 본다.
3. 연기 시험: `npx vite --port 5192` + Playwright(Chromium 은 /opt/pw-browsers). 같은 세이브·고정 시계·고정 난수로 전후 두 번 — 둥지, 월드맵, 전투 한 판(조우 → 블록 누름 → 일시정지·계속 → 결과)에서 `#app` 의 DOM 을 떠 비교하고 콘솔 오류 0 확인. 전투는 프레임 시간에 따라 흔들리므로 구조·클래스 위주로 비교한다.
4. 손으로 볼 것: 전투 중 ◀(뒤로), 앱 전환 뒤 일시정지, 세로 회전 멈춤, 각본 전투 [이전], 자동 진행 [중지], 처음 화면 → 다른 슬롯(`ctx.save` 교체).
5. `npm run build`. 전투 매 프레임의 속성 읽기가 조금 는다 — 영향은 재지 않았다.

### 9. worktree 상태
`wt-ui` 에 두 파일을 끝까지 나눈 결과가 커밋 없이 남아 있다(`src/ui/app.ts`·`battleView.ts` 수정, `src/ui/app/`·`src/ui/battle/` 새 폴더). 실제 작업 세션은 이걸 참고본으로 보거나, 최신 HEAD 에 스크립트를 다시 돌리면 된다.


---

# [balance] src/config/balance.ts · scripts/balance.ts

## balance 나누기 — src/config/balance.ts · scripts/balance.ts

기준 = main 3f2f167 (C.931, 밸런스 290). 줄 번호는 참고만, 실제 이동은 심볼 이름 기준. 시험 worktree = `<임시>/wt-balance` (커밋 안 함).
도구는 모두 `<도구>/_balance/` (아래 `$T`). 저장소 루트에서 실행한다.

### 0. 상태 (사실대로)

| 단계 | 내용 | 상태 |
|---|---|---|
| 1 | BALANCE_VERSION 이력 주석 → `docs/balance-history.md` | **시험 통과** (값 해시·형·tsc 같음, c132·c198·c523 통과) |
| 2 | `provisional` 68키 → `src/config/balance/*.ts` 11개 | **시험 통과** (해시·형 동일·tsc·주석 줄 빠짐 0, 테스트 43파일 559 통과·1 skip) |
| 3 | `scripts/balance.ts` → `scripts/balance/*.ts` 10개 | **옮기기까지만.** tsc 오류 1건 남음, 전후 출력 비교·테스트 **미확인** |
| 4 | 긴 근거 주석 → `docs/balance-notes.md` | **설계만** |
| 5 | CLAUDE.md·기획서 규칙 문구 | **설계만** |

전체 테스트·balance:check 는 지시대로 안 돌렸다.
단계 1·2 와 3 은 서로 독립이라 순서를 바꿔도 된다.

### 1. 지금 구조

#### src/config/balance.ts — 2399줄, 405,165바이트
- export 4개: `FoeLeaning`·`TybwModeNumbers`(형), `BALANCE_VERSION`, `BALANCE`(객체 리터럴 하나, `as const`). 안 내보내는 상수 2개: `FIRE_BURN`·`EARTH_QUAKE`(evoUniques 만 씀).
- import 없음, 함수 없음, 가변 전역·로드 부작용 없음.
- 쓰는 곳: src·scripts·tests 에서 약 300파일. `FoeLeaning` 은 `src/engine/foeLeaning.ts` 만 import. `scripts/c*-proof.cjs` 몇 개는 브라우저에서 `import('/src/config/balance.ts')` 로 읽고 값을 바꾼다 → 경로 유지 필요.
- 바이트 몫: **주석 323,582 (80%)** = 버전 이력 약 128,900 (32%) + 나머지 주석 약 194,700 (48%). 코드는 약 81,600 (20%).
- 확정 키 6개(`expedition battle absorb elements rank shop`) 50줄, `provisional` 68키 2150줄.

#### scripts/balance.ts — 2051줄, 176,535바이트, export 없음
- 위에서 아래로 실행되는 스크립트. 구간 24개(`SECTIONS`) + `campaign`. 구간마다 `if (want('이름')) {…}`.
- 구간끼리 같이 쓰는 상태: `failures`·`lateHeld`·`lateKnown`(배열에 push), `absorbStats`, `humanElite`, `botDecks`(WeakMap), `botDraws`, `let campaignSaves/campaignFirstAt/campaignFinalRuns/campaignFinalDefeats`(캠페인 구간에서만 다시 대입).
- 로드 부작용: `process.argv` 읽기, `console.log` 덮어쓰기(구간 시간을 stderr 로), `--parallel`·`--combat` 의 `process.exit`.
- **--parallel 확인**: 부모가 `spawn('node_modules/.bin/vite-node', ['scripts/balance.ts','--', '--check'?, '--only=…'])` 로 **자기 파일 경로를 문자열로 박아** 자식을 띄운다(cwd 기준). `import.meta.url` 이 아니다. 따라서 진입 파일은 반드시 `scripts/balance.ts` 에 남긴다. 자식에게는 `--check`·`--only` 만 넘어간다. 캠페인이 필요한 구간은 자식마다 캠페인을 다시 만든다.

### 2. 나눈 뒤 파일 표

#### 설정 (단계 1·2 뒤 실제 크기)
| 파일 | 줄 | 바이트 | 옮긴 심볼 |
|---|---|---|---|
| `src/config/balance.ts` | 148 | 9,635 | 남음: `BALANCE_VERSION`, 확정 키 6개, `provisional` 조립(68키, 원래 순서), 형 re-export 2개 |
| `src/config/balance/combat.ts` | 280 | 36,466 | 형 `FoeLeaning`; specialEnemies foeExecute combatPower foeLeaning battleTimeFail boss blockPool combat |
| `src/config/balance/evoUniques.ts` | 203 | 33,179 | 비공개 `FIRE_BURN` `EARTH_QUAKE`; evoUniques |
| `src/config/balance/evolution.ts` | 256 | 26,068 | elements stats evItems ascension evoProfile evoAbilityCaps statConvert evoInvest evolution |
| `src/config/balance/traits.ts` | 216 | 19,769 | absorb abilitySlots abilityGain trait4 traitShop abilities physBlocks |
| `src/config/balance/transcend.ts` | 185 | 19,622 | 형 `TybwModeNumbers`; twoTrack hogyoku hogyokuDrops transcendentKits transcendentGrowth liberation |
| `src/config/balance/adventure.ts` | 217 | 33,467 | skinUnlock difficulty adventure autoRun unlocks sortie |
| `src/config/balance/expedition.ts` | 181 | 20,533 | risk expedition tileDraw tiles tileVariants tilePresets |
| `src/config/balance/contents.ts` | 134 | 11,935 | tower specialDungeon endless maze |
| `src/config/balance/nest.ts` | 301 | 31,979 | rebirth training food testMode tutorialRun tutorialScript tutorialRecover startItems nest idle pets |
| `src/config/balance/gear.ts` | 145 | 18,451 | gear blueprint smith weapon battleItems |
| `src/config/balance/economy.ts` | 140 | 15,821 | sell jadeShop gacha gold wanderer |

하위 파일은 `export const 키 = {…} as const;` 꼴, 들여쓰기 4칸 제거. 합계 68키.
`absorb`·`elements`·`expedition` 은 확정 구역(balance.ts)과 provisional 양쪽에 **같은 이름**으로 있다. 하위 파일 것은 모두 provisional 쪽이다.

배럴(`balance.ts`)은 **걷지 않는다**. 테스트·증명 스크립트가 `BALANCE.provisional.…` 값을 바꿔 시험하고 엔진이 같은 객체를 봐야 하므로, 하위 파일은 `balance.ts` 만 import 한다. 확인: `grep -rnE "config/balance/" src scripts tests` 에 import 가 나오면 안 된다.

#### 점검 스크립트 (단계 3, 도구가 만든 크기)
| 파일 | 줄 | 심볼·구간 함수 |
|---|---|---|
| `scripts/balance.ts` | 103 | `--parallel` 배분, 버전 줄, `T0` `origLog`(console.log 덮어쓰기), 실행 순서, 마지막 판정 |
| `scripts/balance/context.ts` | 99 | botDecks botDeck check HUMAN_CONTINUE_HP SECTIONS CAMPAIGN_SECONDS CAMPAIGN_USERS onlyArg ONLY want needCampaign failures LATE_HOLD LATE_TIER_INDEX lateHeld LATE_KNOWN lateKnown lateFail failAt CX N BALANCE_FACTION buildOf START M deck avg |
| `scripts/balance/combat.ts` | 174 | BuildDef builds TARGET BOTS POOL_ENEMIES KINDS KindStat measureKind pooled humanElite; runCombat |
| `scripts/balance/expedition.ts` | 292 | autoWin absorbStats mixedWanted POLICY_NAME; runExpedition runAbsorb runVariants runAbsorbRate |
| `scripts/balance/campaign.ts` | 273 | TRANSCENDENTS_COUNT CAMPAIGNS MAX_RUNS STAGE_TARGET CampaignStats botAscend botTutorialRun botDraws botBuyTiles campaign stageNames campaignSaves campaignFirstAt reachedAt reachedOr guardBodies campaignFinalRuns campaignFinalDefeats; runCampaign runRebirth runPolicy |
| `scripts/balance/bosses.ts` | 247 | runBoss1 runBoss23 runLiberation runBosses runHogyoku |
| `scripts/balance/forms.ts` | 294 | withFormBlockOf; runTree runEquiv runAbilities runPhys |
| `scripts/balance/evoTargets.ts` | 141 | runEvoUnique runEvoProfile runPeak |
| `scripts/balance/difficulty.ts` | 231 | runDifficulty runLaps |
| `scripts/balance/grounds.ts` | 165 | tableFood eliteSpecialShare; runBranch runGrounds |
| `scripts/balance/ladder.ts` | 268 | runLadder runLeanings |

구간 본문은 `if (want('이름')) {…}` 를 그대로 두고 함수로 감싸기만 한다. export 가 원래 없었으니 배럴은 필요 없다.

### 3. 단계 (한 단계 = 커밋 하나)

시작 전 공통: `cp src/config/balance.ts $T/old-config.ts; cp scripts/balance.ts $T/old-script.ts` — **그 시점 main 의 파일로 다시 뜬다**(지금 있는 것은 3f2f167 것).

#### 단계 1 — 버전 이력 옮기기 (위험 가장 낮음)
1. `node $T/split-history.cjs` → 156줄을 `docs/balance-history.md`(127KB)로. `BALANCE_VERSION` 줄과 그 줄 끝 최신 설명은 남는다. balance.ts 405KB → 278KB.
2. `node $T/proof.cjs $T/old-config.ts`
3. `npx vitest run tests/c132.test.ts tests/c198.test.ts tests/c523.test.ts` — 테스트 수정 없음.

#### 단계 2 — provisional 나누기
1. `node $T/split-config.cjs` (단계 1 뒤에 돌린다. `--history` 옵션은 쓰지 않는다 — 시험 안 함).
2. 테스트 2개를 같은 커밋에서 고친다(아래 3-1).
3. `node $T/proof.cjs $T/old-config.ts` → 해시 같음·tsc 통과·빠진 줄 0.
4. `npx vitest run tests/c132.test.ts tests/c198.test.ts $(grep -rlE "walk\(|readdirSync" tests)`
5. balance.ts 머리말 "이 파일만 고치면" 을 "수치는 이 파일과 balance/ 폴더에" 로 고친다(시험본에는 옛 문구 그대로).

새 키가 생겼으면 도구가 `배정 없는 새 키` 로 멈춘다 → `GROUPS` 에 한 단어 추가.

#### 3-1. 고쳐야 했던 테스트와 이유
"테스트를 안 고친다" 는 이 단계에서 못 지킨다. 두 파일은 값이 아니라 **소스 글자·파일 경로**를 검사하기 때문이다.
- `tests/c132.test.ts` 69행: `readFileSync('src/config/balance.ts')` 에 `basicShareBySlots: [1, 0.45, 0.25, 0.15]` 글자가 있는지 본다. 그 키(blockPool)가 옮겨져 실패 → 경로를 `src/config/balance/combat.ts` 로.
- `tests/c523.test.ts` 327행 `own()`: src 전체에서 `balanceProfiles`·곡선 이름이 나오면 실패시키되 `src/config/balance.ts` 만 예외다. 그 주석이 evolution.ts·evoUniques.ts 로 옮겨져 2건 실패 → 예외에 `|| q.startsWith('src/config/balance/')` 추가. 예외 대상 내용은 전과 같고 화면·엔진 검사는 그대로다.
- 고치기 전 실패 3건, 고친 뒤 통과. 단언의 기대값은 바꾸지 않았다.

#### 단계 3 — scripts/balance.ts (남은 일 있음)
1. `node $T/split-script.cjs`
2. **남은 tsc 오류**: `scripts/balance.ts(21,53) TS18047: 'ONLY' is possibly 'null'`. import 한 const 는 콜백 안에서 null 좁히기가 풀린다. `SECTIONS.filter((s) => ONLY.has(s.name))` → `SECTIONS.filter((s) => want(s.name))` 로 바꾸면 뜻이 같다(그 갈래는 ONLY 가 있을 때만 탄다). **아직 적용·확인 안 함.** import 에 `want` 추가.
3. 소스 글자를 보는 테스트 4개가 깨질 것으로 보인다(**안 돌려 봄**): `c150`(참고 — 그 단계 평균 장비), `c198`(2바퀴 25~80% 밖), `c520`, `c523`(`{ name: 'evoProfile'…`, `failures.push(f)` 등). `tests/helpers/` 에 balance.ts 와 `scripts/balance/*.ts` 를 이어 붙여 돌려주는 헬퍼를 두고 네 곳의 읽기만 바꾼다. **이어 붙이는 순서 주의**: c520 은 `if (want('phys'))` 부터 `if (want('difficulty'))` 까지 잘라 보므로 forms 가 difficulty 보다 앞이어야 한다(가나다순이면 빈 문자열). c198 의 `not.toContain` 은 모든 파일을 읽어야 뜻이 남는다.
4. 전후 출력 비교(5절).

#### 단계 4 — 긴 주석 (설계만)
단계 2 뒤 하위 11파일 267KB 중 주석이 193KB(72%). 200바이트 이상 주석이 364개다.
- 옮길 곳: `docs/balance-notes.md`, 제목 = 키 경로(`## combat.hpScale`). grep 으로 찾는다.
- 코드에는 한 줄만: 무엇·단위·`provisional` 여부 + `(근거: balance-notes combat.hpScale)`.
- 200바이트 이상을 160바이트로 줄이면 267KB → 약 176KB (계산값).
- 무엇을 남길지 판단이 필요해 자동으로 자르지 않는다. **파일 하나 = 커밋 하나**, combat(주석 30.5KB) → evoUniques(24.6) → nest(24.1) → adventure(21.5) 순. 사용자 인용·`provisional` 표시·"이 값을 바꾸면 ○○도" 같은 경고는 코드에 남긴다.
- 확인은 해시와 tsc. 주석 줄 비교는 이 단계에선 당연히 어긋난다.

#### 단계 5 — 규칙 문구 안 (CLAUDE.md, 사용자·주 세션이 확정)
지금 "밸런스 수치는 모두 `src/config/balance.ts` 에 둔다" →
> 밸런스 수치는 모두 `src/config/balance.ts`(확정값·`BALANCE_VERSION`·조립)와 `src/config/balance/` 폴더(임시값 `provisional`, 주제별)에만 둔다. 읽는 쪽은 항상 `src/config/balance` 의 `BALANCE` 로만 쓰고 `balance/` 하위 파일을 직접 import 하지 않는다. 새 키는 맞는 주제 파일에 `export const` 로 넣고 `balance.ts` 의 `provisional` 목록에 한 줄 더한다. 수치를 바꾸면 `BALANCE_VERSION` 을 올리고, 그 줄에는 이번 설명 한 줄만 남기고 옛 설명은 `docs/balance-history.md` 맨 위로 옮긴다.

폴더 구조 표에 `src/config/balance/`·`docs/balance-history.md`·`scripts/balance/` 추가. 파일 읽기 규칙에 "balance-history.md 는 grep 으로만" 추가. `docs/gdd/02-factions-structure.md` 26·30·32행도 같은 말이 있어 같이 고친다.

되돌리기: 어느 단계든 그 커밋 하나를 `git revert`. 단계 2 뒤 수치 커밋이 쌓였으면 revert 대신 앞으로 고친다.

### 4. 순환 참조·초기화 순서
- 설정: 지금 import 0개. 나눈 뒤 하위 11파일도 import 0개이고 balance.ts 만 그것들을 읽는다 → 순환 불가능. `FIRE_BURN`·`EARTH_QUAKE` 는 `evoUniques` 보다 위에 있어야 한다(TDZ, 도구가 그렇게 둔다). 하위 파일이 `BALANCE` 를 import 하는 순간 순환·TDZ 가 생기니 금지.
- 스크립트(도구가 계산한 폴더 안 의존): context ← 없음 / combat·expedition·campaign·evoTargets ← context / forms ← context·combat·campaign / difficulty·grounds·ladder ← context·campaign / bosses ← context·expedition·campaign·combat. 순환 없음. `src`·`scripts/lib` 쪽에서 `scripts/balance/` 를 import 하는 것은 없다. 저장소 전체 그래프는 이 작업에서 계산하지 않았다.
- `campaign*` 네 변수는 `export let` 의 살아 있는 연결로 읽는다. 다시 대입은 campaign.ts 안에서만 한다. 다른 파일의 **모듈 최상위**에서 읽으면 빈 값이다 → 구간 함수 안에서만 읽는다.
- `START` 는 `buildOf` 안에서 쓰이고 combat 의 `builds` 가 로드 때 `buildOf` 를 부른다. 둘 다 context 에 있어 먼저 초기화된다.

### 5. 검증
- 설정 — `proof.cjs`: 옛·새 export 를 키 순서까지 넣어 직렬화한 SHA-256, `typeof BALANCE`·두 형의 완전 동일(형 시험, 음성 대조 1개 포함), tsc, 옛 파일의 모든 줄이 새 파일에 있는지. 단계 1·2 결과: 양쪽 71,908자 `b9d319ba6caaad6ed9173d2cb2ea63e2c759dc348241dc2aebc4338b2d34ba77`, 빠진 줄 0. (단계 1 에서 첫 실행은 폴더가 없어 줄 비교 부분만 오류로 끝났다. 도구는 고쳤고 단계 1 단독의 줄 비교는 다시 안 돌렸다. 단계 2 비교가 이력 줄까지 포함한다.)
- 스크립트 — 옛 출력은 떠 놓았다(`$T/out/`):
  - `old-small`: `vite-node scripts/balance.ts -- --check --only=expedition,tree` → 종료 0, 44줄, 약 8초
  - `old-par`: 같은 것 + `--parallel --workers=2` → 종료 0, 72줄, 약 21초 (자식 실행 경로 확인용)
  - `old-bad`: `--only=zzz` → 종료 1
  - 새 출력과 stdout 비교. 걸린 초(`0.8초`, `병렬 전체 n초`, stderr 의 `[ns]`)와 워커 수 줄은 빼고 본다. **새 쪽은 아직 안 돌렸다.**
  - 이 두 구간은 캠페인을 안 탄다. 살아 있는 연결을 확인하려면 `--only=liberation,bosses,hogyoku`(캠페인 약 63초)도 전후로 떠야 한다. 나머지 구간은 CI 의 balance:check 가 본다.

### 6. 위험
1. **다른 세션과 충돌**: 두 파일은 거의 매 패치 바뀐다. 이동 커밋은 한 번에 만들어 바로 올린다. 충돌하면 손으로 합치지 말고 새 main 파일에 도구를 다시 돌린다.
2. 글자를 읽는 테스트(c132·c523 확인, c150·c198·c520·c523 의 스크립트 쪽 예상).
3. 하위 파일 직접 import 가 생기면 값 바꿔 끼우는 시험이 어긋난다.
4. 단계 3 은 tsc 도 아직 초록이 아니다. 실행 순서 줄(`runCombat()` … `runHogyoku()`)을 바꾸면 출력·실패 목록 순서가 바뀐다.
5. `scripts/balance.ts` 를 옮기거나 이름을 바꾸면 --parallel 자식이 못 뜬다(CI 가 쓰는 방식).
6. worktree 에는 단계 1·2(테스트 수정 포함)와 단계 3 의 미완성본이 같이 있다. 통째로 복사하지 말고 도구로 다시 만든다.


---

# 부록 — 도구 원문

<details><summary>combat-move.cjs (6KB)</summary>

```js
// 사용(저장소 뿌리에서): node combat-move.cjs <plan.json> <단계 n>   — plan 의 n 단계를 combat.ts 에서 새 파일로 줄 단위로 옮긴다.
//  선언 = 앞 주석까지 통째(줄 그대로). import 는 식별자로 다시 계산, 남이 쓰는 심볼만 export 를 붙인다. combat.ts 는 원래 export 목록만 이름으로 re-export.
const ts=require(process.cwd()+'/node_modules/typescript'),fs=require('fs');const DIR='src/engine/combat/',MAIN='combat';
const plan=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),N=+process.argv[3];const dry=process.argv[4]==='dry';
const parse=f=>{const src=fs.readFileSync(DIR+f+'.ts','utf8'),sf=ts.createSourceFile(f+'.ts',src,99,true),lines=src.split('\n');const L=p=>sf.getLineAndCharacterOfPosition(p).line;let from=0;const ds=[];
 for(const st of sf.statements){const b=L(st.end),names=st.name?[st.name.text]:st.declarationList?st.declarationList.declarations.map(d=>d.name.text):['<'+ts.SyntaxKind[st.kind]+'>'];
  ds.push({st,names,a:from,b,s:L(st.getStart()),text:lines.slice(from,b+1),imp:ts.isImportDeclaration(st)||(ts.isExportDeclaration(st)&&!!st.moduleSpecifier),exp:!!st.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword),type:ts.isInterfaceDeclaration(st)||ts.isTypeAliasDeclaration(st)});from=b+1}
 return{f,ds,tail:lines.slice(from)}};
const ids=st=>{const v=new Set(),t=new Set();(function w(n,ty){if(ts.isTypeNode(n)&&!ts.isExpressionWithTypeArguments(n)||ts.isInterfaceDeclaration(n)||ts.isTypeAliasDeclaration(n))ty=true;if(ts.isTypeQueryNode(n))ty=true;
 if(ts.isIdentifier(n)){const p=n.parent;const name=(ts.isPropertyAccessExpression(p)&&p.name===n)||(ts.isQualifiedName(p)&&p.right===n)||((ts.isPropertyAssignment(p)||ts.isPropertySignature(p)||ts.isMethodDeclaration(p)||ts.isMethodSignature(p)||ts.isParameter(p)||ts.isVariableDeclaration(p)||ts.isBindingElement(p)&&!p.propertyName||ts.isFunctionDeclaration(p)||ts.isInterfaceDeclaration(p)||ts.isTypeAliasDeclaration(p))&&p.name===n)||(ts.isBindingElement(p)&&p.propertyName===n);if(!name)(ty?t:v).add(n.text)}ts.forEachChild(n,c=>w(c,ty))})(st,false);return{v,t}};
const main=parse(MAIN);const step=plan.steps.find(s=>s.n===N);const dest={};for(const[f,l]of Object.entries(step.files))for(const n of l.split(' '))dest[n]=f;
// 외부 import 표: 이름 -> {mod,orig,type}
const ext={};const local={};const reexp=[];
for(const d of main.ds)if(d.imp&&ts.isImportDeclaration(d.st)){const mod=d.st.moduleSpecifier.text,ic=d.st.importClause;if(!ic)continue;for(const e of ic.namedBindings?.elements??[])ext[e.name.text]={mod,orig:(e.propertyName??e.name).text,type:ic.isTypeOnly||e.isTypeOnly}}
const body=main.ds.filter(d=>!d.imp);const missing=Object.keys(dest).filter(n=>!body.some(d=>d.names.includes(n)));if(missing.length)throw Error('combat.ts 에 없음: '+missing);
for(const d of body)for(const n of d.names)local[n]={f:dest[d.names[0]]??MAIN,type:d.type,d};
const groups={};for(const d of body)(groups[dest[d.names[0]]??MAIN]??=[]).push(d);
const need=new Set();const imps={};
for(const[f,ds]of Object.entries(groups)){const V={},T={};for(const d of ds){const{v,t}=ids(d.st);const add=(n,ty)=>{let mod,o=n;if(local[n]){if(local[n].f===f)return;mod='./'+local[n].f;need.add(n);ty=ty||local[n].type}else if(ext[n]){mod=ext[n].mod;o=ext[n].orig;ty=ty||ext[n].type}else return;(ty?T:V)[mod]??=new Set();(ty?T:V)[mod].add(o===n?n:o+' as '+n)};v.forEach(n=>add(n,false));t.forEach(n=>add(n,true))}
 const out=[];for(const m of [...new Set([...Object.keys(V),...Object.keys(T)])].sort((a,b)=>(a.startsWith('./')-b.startsWith('./'))||(a<b?-1:1))){const vs=[...(V[m]??[])].sort(),tt=[...(T[m]??[])].filter(x=>!V[m]?.has(x)).sort();
  out.push(vs.length?`import { ${[...vs,...tt.map(x=>'type '+x)].join(', ')} } from '${m}';`:`import type { ${tt.join(', ')} } from '${m}';`)}imps[f]=out}
const emitD=d=>{const t=[...d.text];if(!d.exp&&d.names.some(n=>need.has(n))){const i=d.s-d.a;t[i]=t[i].replace(/^(\s*)/,'$1export ')}return t};
const roles=plan.roles??{};let rep=[];
for(const f of Object.keys(step.files)){if(fs.existsSync(DIR+f+'.ts'))throw Error(f+' 이미 있음');const sd=(plan.side?.[f]??[]).map(x=>`import './${x}';`);const txt=[`// ${roles[f]??f} — combat.ts 에서 나눔(동작 그대로). 밖에서는 './combat'(또는 index) 로 가져온다`,...sd,...imps[f],'',...groups[f].flatMap(emitD),''].join('\n').replace(/\n{3,}/g,'\n\n');rep.push([f,txt.split('\n').length-1]);if(!dry)fs.writeFileSync(DIR+f+'.ts',txt)}
// combat.ts 다시 쓰기: 머리 주석 + 새 import + 이름 re-export + 부작용 import + 남은 본문
const head=main.ds[0].text.slice(0,main.ds[0].s-main.ds[0].a);const old=main.ds.filter(d=>d.imp&&ts.isExportDeclaration(d.st)).map(d=>d.st.getText());
const side=main.ds.filter(d=>d.imp&&ts.isImportDeclaration(d.st)&&!d.st.importClause).map(d=>d.st.getText());
for(const f of Object.keys(step.files)){const mv=groups[f].filter(d=>d.exp);const v=mv.filter(d=>!d.type).flatMap(d=>d.names),t=mv.filter(d=>d.type).flatMap(d=>d.names);if(v.length)reexp.push(`export { ${v.join(', ')} } from './${f}';`);if(t.length)reexp.push(`export type { ${t.join(', ')} } from './${f}';`);if(groups[f].some(d=>d.names[0].startsWith('<')))side.push(`import './${f}';`)}
const rest=groups[MAIN]??[];const m=[...head,...side,...(imps[MAIN]??[]),...old,...reexp,'',...rest.flatMap(emitD),''].join('\n').replace(/\n{3,}/g,'\n\n');rep.push([MAIN,m.split('\n').length-1]);if(!dry)fs.writeFileSync(DIR+MAIN+'.ts',m);
console.log(rep.map(r=>r.join(' ')).join('\n'));
```

</details>

<details><summary>combat-plan.json (7KB)</summary>

```json
{
 "steps": [
  {
   "n": 1,
   "files": {
    "paramTypes": "BlockPoolParams PoolEntry CombatSkill FoeExecuteParams FamilyCombat ComboRule CombatParams CombatKitBlock CombatKit CombatStance CombatStanceKit HitDelayParams MotionSpec MotionParams BattleItemEffect ActiveGearEffect PhysBlock AbilityEffects AbilityProc",
    "stateTypes": "KitCombatState KitFinisherCine ElemHit CombatInput CombatStatus LossReason Finisher HitCategory CombatEvent SwingHit PendingHit CombatState CombatScript LiberationState Dot CombatSetup BossSetup BossState"
   }
  },
  {
   "n": 2,
   "files": {
    "consts": "CX EL LB BP BASIC_SKILL_ID BASIC_GUARD_ID BASIC_HEAL_ID BASIC_IDS isBasicBlockId KIT_TRAIT_PREFIX ELEMENT_DAMAGE_IDS zeroElementDamage ticksOf LIBERATION_GAUGE_MAX PLAYER_BASIC_CATEGORY PLAYER_BLOCK_CATEGORY CRIT_SEED_SALT ABILITY_SEED_SALT shownCat",
    "stats": "foeHpBandMult elementDamageBonus gimmickEverySeconds uniformStats playerStatsOf enemyStatsOf offenseStat defenseStat statRatio matchupMultiplier hasEffect enemyElements enemyAttackSecondsOf liberationSpawnSpeedOf",
    "motion": "blockMotionTarget chainOfKey blockMotionOf MotionFit fitMotion motionSpecOf hitDelayTicks blockHitDelayOf blockHitKey"
   }
  },
  {
   "n": 3,
   "files": {
    "params": "defaultCombatParams withNormalHeavy liberationStartGaugeOf temperamentOf roleBoostOf itemUsesMaxOf",
    "spawnTable": "maxChain chainCapOf isFormBlockUse physBodyOn basicSources blockSources spawnSecondsOf basicShareOf basicSpawnSecondsOf basicTimerPoolOf physSpawnSecondsOf normalSlotSkillOf blockPoolOf spawnRatesOf drawBasic SpawnEntry spawnTableOf kitSpawnTableOf kitSkillOf kitSpawnCutOf drawSpawn spawnEntryElement drawSpawnEvo drawPhysFamily voidChanceOf comboOf sourceOf blockElementOf",
    "speed": "tieredSpeedFactor bodySpeedStatOf refSpawnSeconds statFactorMinOf spawnCurveOf speedSeconds speedFactorOf blockSpeedFactorOf baseSpawnSecondsOf speedConvertGainOf convertSpawnDivOf evoSpawnFactorOf playerAttackSecondsOf attackCurveOf"
   }
  },
  {
   "n": 4,
   "files": {
    "kitQuery": "kitBlockOf newKitState kitEvadeBuffOn kitEvadeBuffSecondsLeft kitBare kitRiskOf kitMasteryOn kitSecondOn kitNextReleaseIsSecond kitCounterOpen stanceOf kitStanceBlockOf kitStanceStackOf stanceReleaseOn canSwitchStance stanceSwitchWaitOf stanceSpeedBonusOf stanceFixedSecondsOf stanceHoldBonusOf stanceBasicPowerOf stanceCloneCountOf stanceDrawPreviewOf stanceBreakTakenOf stanceLitCountOf lanternTakenOf kitCineOn liberationActive scriptLocked uniqueActive freeAttackSeconds petBuffOn petBuffMul",
    "stateQuery": "canLiberate liberationUsedAt currentAttackSeconds attackSecondsNow elapsedSeconds timeLeftSeconds spawnIntervalOf spawnSecondsNow halted blockSealed blockMotionBusy canGuard canUseItem canUseGear SpawnGaugeView spawnGaugeOf executeWindowTicks foeExecuteLineOf foeExecuteRingOf",
    "damage": "unitDamage hogyokuAddOf skillMatchup isEffective playerHitMultiplier attackerStatsOf tierEffect blockEffect liberationHit plainHitMultiplier blockDamage kitDamageOf kitWillFinish kitMoveName stanceMultiplier critChanceOf blockCritChanceOf evoCritUpOf playerCritChanceOf rampBonus abilityPowerOf evoElementDamageParams stackedAttackBlocks basicPowerOf convertBlockPowerOf petElemBonus extraDamageRateOf evoBlockMultOf evoBasicUnitOf enemyMatchup enemyAttackCat heavyOrderOf enemyDamage guardReductionOf"
   }
  },
  {
   "n": 5,
   "files": {
    "hits": "emit proc rollCrit playerCrit playerHit applyThorns landHit extraHit petWard petEcho hitPlayer inputTickLead setInputTickLead swingsAtZero strike landDueHits drainCombatEvents dealDamage updateBossPhase onHit takeDamage addGauge evaded counterIfStance",
    "spawner": "spawn placeEvoBlock spawnEvoDraw spawnFromTable grantStartBlocks grantLiberationBlocks grantExtraBlocks shuffleTray evoSpawnMade syncPrismBlocks applyChainBonus updateCombos applyChainHaste"
   }
  },
  {
   "n": 6,
   "files": {
    "liberation": "kitSwapTray liberate endLiberation kitModeSpend kitAfterBasic kitDrainAfterBasic kitDrainSpend kitMasteryGain kitBasicShot",
    "stance": "stanceBasicShot addStanceStacks stanceHit stanceAfterBasic stanceClones stanceTick switchStance startDraw releaseDraw drawOverheld toggleLantern clearLanterns parrySuccess",
    "foe": "heavyWindup resolveHeavy startAction foeExecuteTick failExecution guardExecution bossGimmick bossSummon"
   }
  },
  {
   "n": 7,
   "files": {
    "basicAttack": "extraBasicAttack basicHitDelayOf basicAttack petAttack PET_BUFF_STATS petBuffStats petBuffTick",
    "useBlock": "useBlock useKitBlock applyPhysBlock startBlockMotion queueBlockMotion advanceBlockMotion useReserved useGroupOf blockHasMotion useWithMotion motionKeyOf",
    "input": "applyInput useGuard useItem useGear chargeButtons"
   }
  },
  {
   "n": 8,
   "files": {
    "evoApi": "<ExpressionStatement>",
    "create": "createCombat",
    "step": "advanceTick step replayCombat forfeitCombat",
    "scriptHooks": "scriptLandHit scriptSpawnBlock scriptFillLiberation scriptHeavyCast"
   }
  }
 ],
 "roles": {
  "paramTypes": "전투 입력 쪽 타입: CombatParams·CombatSkill·장치(kit)·자세·몸동작·능력 효과",
  "stateTypes": "전투 진행 쪽 타입: CombatState·사건(CombatEvent)·입력·보스·각본·예약 피해",
  "consts": "전투 공용 상수·밸런스 구역 바로가기 (잎: balance·data 만 import)",
  "stats": "능력치·상성·적 속성 계산 (순수 함수)",
  "motion": "블록 몸동작 표·타격 지연 계산 (순수 함수)",
  "params": "기본 CombatParams 와 params 만 보는 작은 계산",
  "spawnTable": "블록 출현표·생성원·체인 상한·블록 뽑기",
  "kitQuery": "장치(kit)·자세·해방 상태 읽기 전용 조회",
  "stateQuery": "누를 수 있나·남은 시간·생성 간격·처형선 등 읽기 전용 조회",
  "damage": "피해·치명 확률·특성 배율 계산 (상태를 안 바꾼다)",
  "hits": "피해가 들어가는 길: 사건·치명 굴림·strike·예약 피해·dealDamage·takeDamage·onHit",
  "spawner": "바에 블록 넣기·콤보·체인 보너스",
  "liberation": "해방 시작·끝, 장치 게이지 소모·숙련",
  "stance": "자세 모드 동작 (교대·발도·잔상·등불·패링)",
  "foe": "적 행동: 강공격·특수 행동·처형·보스 기믹",
  "basicAttack": "평타 한 번·펫 공격·펫 버프",
  "useBlock": "블록 쓰기·장치 블록·물공 블록·블록 몸동작 줄",
  "input": "입력 적용: 막기·소모품·장비 버튼",
  "evoApi": "evoUnique 에 엔진 안쪽 동작 등록 (모듈 로드 부작용 — create·step 이 import)",
  "create": "createCombat",
  "step": "한 틱 진행·step·리플레이·포기",
  "scriptHooks": "각본 전투(script.ts)가 쓰는 엔진 손잡이",
  "speed": "속도 곡선·평타 간격·생성 간격 계산 (params 만 본다)"
 },
 "side": {
  "create": [
   "evoApi"
  ],
  "step": [
   "evoApi"
  ]
 }
}
```

</details>

<details><summary>combat-hash.ts (9KB)</summary>

```ts
// 전투 동작 동일성 확인: 같은 시드 전투 수백 판의 사건·상태를 sha256 으로. 사용: npx vite-node scripts/combat-hash.ts -- <out.json> [비교할 before.json]
//  틱마다 사건 전부 + 25틱마다·끝에 상태 전체(JSON — rng·critRng·abilityRng 위치 포함) → 난수 소비·틱 안 순서가 하나라도 바뀌면 달라진다.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { ENEMIES, getEnemy } from '../src/data/enemies';
import { BOSSES } from '../src/data/bosses';
import { PETS } from '../src/data/pets';
import { TRANSCENDENTS } from '../src/data/transcendents';
import { FORM_TABLE } from '../src/data/evolution';
import { botInput, buildBattleRecord, createCombat, forfeitCombat, newCombatScript, replayCombat, scriptAck, scriptPrompt, scriptStep, step, withExecuteGuard, type BossSetup, type CombatInput, type CombatParams, type CombatScript, type CombatState } from '../src/engine/combat';
import { buildCombatParams, gainTrait, newBuild } from '../src/engine/absorb';
import { applyEvolutionToParams, newEvolution } from '../src/engine/evolution';
import { TRAIT_POOL_CELLS, T4_PREFIX, trait4ParamsOf } from '../src/engine/evolution/traitPool';
import { bossSetupOf } from '../src/engine/expedition';
import { petAttackOf, petBuffOf } from '../src/engine/pet';
import { combatKitOf, kitModesOf } from '../src/engine/transcendKit';
import { createRng, nextFloat, nextInt } from '../src/engine/rng';
import { evoBalParams, evoBalTargets } from './lib/evoUniqueBalance';

const args = process.argv.slice(2).filter((a) => a !== '--');
const cov = ((globalThis as Record<string, unknown>).__cov = new Set<string>());
const MAXT = 2400; // 판마다 상한 (틱)
const kinds: Record<string, number> = {};
const rows: Record<string, string> = {};
let ticks = 0;
type Setup = { enemy: ReturnType<typeof getEnemy>; params: Partial<CombatParams>; boss?: BossSetup; script?: CombatScript };
/** mode: bot = 0.5초마다 봇, fuzz = 무작위 입력(자세·발도·막기·소모품·장비·처형 막기까지, 못 쓰는 입력 포함) */
function play(name: string, seed: number, setup: Setup, mode: 'bot' | 'fuzz', forfeitAt = Infinity): CombatState {
  const h = createHash('sha256');
  const s = createCombat(seed, structuredClone(setup));
  const r = createRng((seed ^ 0x1234567) >>> 0);
  h.update(JSON.stringify(s));
  for (let i = 0; i < MAXT && s.status === 'playing'; i++) {
    let input: CombatInput | CombatInput[] | null = null;
    if (setup.script) {
      if (scriptPrompt(s)) scriptAck(s);
      input = i % 7 === 0 ? botInput(s) ?? { type: 'use', cell: 0 } : i % 7 === 3 ? { type: 'guard' } : i % 7 === 5 ? { type: 'liberate' } : null;
      h.update(JSON.stringify(scriptStep(s, input) ?? null));
    } else {
      if (mode === 'bot') input = withExecuteGuard(s, i % 10 === 0 ? botInput(s) : null);
      else if (i % 4 === 0) {
        const c = nextInt(r, Math.max(1, s.tray.length));
        const x = nextFloat(r);
        input = x < 0.45 ? { type: 'use', cell: c } : x < 0.55 ? { type: 'liberate' } : x < 0.63 ? { type: 'guard' } : x < 0.67 ? { type: 'item' } : x < 0.72 ? { type: 'gear' } : x < 0.78 ? { type: 'stance' } : x < 0.88 ? { type: 'draw', cell: c } : x < 0.96 ? { type: 'draw-release' } : { type: 'execute-guard' };
        if (x < 0.1) input = [input, { type: 'use', cell: 0 }];
      }
      h.update(JSON.stringify(step(s, input)));
    }
    if (s.tick >= forfeitAt) forfeitCombat(s);
    for (const e of s.events) kinds[e.kind] = (kinds[e.kind] ?? 0) + 1;
    h.update(JSON.stringify(s.events));
    s.events.length = 0;
    if (i % 25 === 0) h.update(JSON.stringify(s));
    ticks++;
  }
  h.update(JSON.stringify(s));
  h.update(JSON.stringify(buildBattleRecord(s, { factionId: 'x' })));
  rows[name] = h.digest('hex').slice(0, 24);
  return s;
}
const foes = ENEMIES.filter((e) => !e.id.startsWith('test-dummy'));
const fx = (p: Partial<CombatParams>, i: number): Partial<CombatParams> => {
  // 판마다 다른 곁가지: 펫 버프·소모품·장비·바 섞기·추가 피해·회피
  const pet = PETS[i % PETS.length]!;
  return { ...p, petAttack: petAttackOf({ id: pet.id, level: 5 }), petBuff: petBuffOf({ id: pet.id, level: 5 }), ...(i % 3 === 0 ? { trayShuffleSeconds: 6 } : {}), ...(i % 4 === 0 ? { evadeChance: 0.2, extraDamage: { basic: 0.2, block: 0.3 } } : {}), ...(i % 5 === 0 ? { enemyFirstStrike: true, startShieldFraction: 0.2 } : {}), battleItem: i % 2 ? { id: 'x', effect: 'heal', fraction: 0.3 } : { id: 'x', effect: 'haste', seconds: 5, spawnMult: 2 }, activeGear: i % 3 ? { id: 'x', effect: 'burst', powerInAttacks: 3 } : { id: 'x', effect: 'shield', seconds: 3, reduction: 0.5 } };
};
let n = 0;
// 1) 진화체 전부(고유 능력 켬) × 해방 전/뒤 — 봇·무작위 입력 번갈아
for (const t of evoBalTargets()) for (const asc of [false, true]) { n++; const enemy = foes[(n * 7) % foes.length]!; play(`evo:${t.formId}:${t.factionId}:${asc}`, 1000 + n, { enemy, params: n % 2 ? evoBalParams(t, true, asc) : fx(evoBalParams(t, true, asc), n) }, n % 3 === 0 ? 'fuzz' : 'bot'); }
// 2) 초월자 장치 × 모드
for (const tr of TRANSCENDENTS) for (const mode of [undefined, ...kitModesOf(tr.id).map((m) => m.id)]) for (let k = 0; k < 16; k++) {
  const kit = combatKitOf({ id: tr.id, levels: {}, ...(mode ? { mode } : {}) } as Parameters<typeof combatKitOf>[0]);
  if (!kit) continue;
  n++;
  play(`kit:${tr.id}:${mode ?? '-'}:${k}`, 5000 + n, { enemy: foes[(n * 5) % foes.length]!, params: { ...(k % 2 ? fx({}, n) : {}), kit, liberationStartGauge: 100, riskStart: 90, masteryStart: 95, hpScale: 6, playerHpScale: 4, liberationEnabled: true } }, k % 2 ? 'fuzz' : 'bot');
}
// 3) 4단계 특성 풀
[...new Set(TRAIT_POOL_CELLS.flatMap((c) => c.traits))].forEach((k, i) => { n++; play(`t4:${k}`, 7000 + n, { enemy: foes[(i * 3) % foes.length]!, params: { ...(i % 2 ? fx({}, i) : {}), trait4: trait4ParamsOf([T4_PREFIX + k]), hpScale: 3, playerHpScale: 1 + (i % 3), liberationStartGauge: 100 } }, i % 3 ? 'bot' : 'fuzz'); });
// 4) 보스 · 모든 적(기본 몸 + 물공 진화체 블록)
const phys = FORM_TABLE.filter((f) => f.tier === 4 && !f.retired);
BOSSES.forEach((b, i) => { for (const k of [0, 1]) { n++; const f = phys[(i * 5 + k) % phys.length]!; const p = buildCombatParams(newBuild(), 'hollow'); applyEvolutionToParams(p, { ...newEvolution(), tierIndex: 3, formId: f.id }, 'hollow'); p.evo = null; play(`boss:${b.id}:${k}`, 8000 + n, { enemy: b.enemy, params: fx({ ...p, hpScale: 2, playerHpScale: 3 }, n), boss: bossSetupOf(b.id) }, k ? 'fuzz' : 'bot'); } });
for (const v of [0, 1, 2]) foes.forEach((e, i) => { n++; const b = newBuild(); for (const id of ['t-fire-a', 't-water-b', 't-poison-a', 't-blood-c'].slice(i % 2)) gainTrait(b, id); play(`foe:${e.id}:${v}`, 9000 + n, { enemy: e, params: fx({ ...buildCombatParams(b, i % 2 ? 'hollow' : 'shinigami'), hpScale: 1 + v * 2, playerHpScale: 1 + v }, i + v) }, (i + v) % 2 ? 'fuzz' : 'bot', i % 9 === 0 ? 100 : Infinity); });
// 5) 각본 전투 · 리플레이
for (const fam of ['family-a', 'family-b', null]) play(`script:${fam}`, 42, { enemy: getEnemy('test-a'), params: {}, script: newCombatScript(fam) }, 'bot');
for (let k = 0; k < 6; k++) { const setup = { enemy: foes[k * 4]!, params: {} }; const s = play(`replay-src:${k}`, 300 + k, setup, 'fuzz'); if (s.status !== 'playing') rows[`replay:${k}`] = createHash('sha256').update(JSON.stringify(replayCombat(300 + k, setup, s.inputs))).digest('hex').slice(0, 24); }

const total = createHash('sha256').update(JSON.stringify(rows)).digest('hex');
console.log(`판 ${Object.keys(rows).length} · 틱 ${ticks} · 사건 종류 ${Object.keys(kinds).length} · 합계 ${total.slice(0, 32)}`);
if (args[0]) writeFileSync(args[0], JSON.stringify({ total, rows, kinds, cov: [...cov].sort() }, null, 1));
if (args[1]) { const b = JSON.parse(readFileSync(args[1], 'utf8')) as { total: string; rows: Record<string, string> }; const bad = [...new Set([...Object.keys(b.rows), ...Object.keys(rows)])].filter((k) => b.rows[k] !== rows[k]); console.log(bad.length ? `다름 ${bad.length}: ${bad.slice(0, 10).join(', ')}` : '전부 같음'); process.exitCode = bad.length ? 1 : 0; }
```

</details>

<details><summary>import-cycles.cjs (2KB)</summary>

```js
// 사용: node import-cycles.cjs [거를 문자열]  — src 전체 값 import(=실행 때 남는 import) 순환(SCC). type-only 는 뺀다
const ts=require(process.cwd()+'/node_modules/typescript'),fs=require('fs'),path=require('path');
const files=[];(function w(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);e.isDirectory()?w(p):/\.ts$/.test(p)&&!/\.d\.ts$/.test(p)&&files.push(p)}})('src');
const set=new Set(files),G={},T={};
const res=(f,s)=>{if(!s.startsWith('.'))return;const b=path.join(path.dirname(f),s.replace(/\?.*$/,''));return[b,b+'.ts',b+'/index.ts'].find(x=>set.has(x))};
for(const f of files){const sf=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),99,true);G[f]=new Set();T[f]=new Set();
 for(const st of sf.statements){if(!(ts.isImportDeclaration(st)||ts.isExportDeclaration(st))||!st.moduleSpecifier)continue;const t=res(f,st.moduleSpecifier.text);if(!t)continue;
  let ty=st.isTypeOnly||st.importClause?.isTypeOnly;const nb=st.importClause?.namedBindings??st.exportClause;
  if(!ty&&nb?.elements?.length&&!st.importClause?.name&&nb.elements.every(e=>e.isTypeOnly))ty=true;(ty?T:G)[f].add(t)}}
function scc(G){let i=0;const I={},L={},S=[],on=new Set(),out=[];const v=n=>{I[n]=L[n]=i++;S.push(n);on.add(n);for(const m of G[n])if(I[m]===undefined){v(m);L[n]=Math.min(L[n],L[m])}else if(on.has(m))L[n]=Math.min(L[n],I[m]);
 if(L[n]===I[n]){const c=[];let m;do{m=S.pop();on.delete(m);c.push(m)}while(m!==n);if(c.length>1||G[n].has(n))out.push(c)}};for(const n in G)if(I[n]===undefined)v(n);return out}
const q=process.argv[2]??'';for(const c of scc(G)){if(!c.some(x=>x.includes(q)))continue;console.log('SCC '+c.length+'개');for(const f of c.sort())console.log('  '+f+' -> '+[...G[f]].filter(x=>c.includes(x)).map(x=>path.relative('src/engine',x)).join(', '))}
module.exports={G,scc};
```

</details>

<details><summary>_balance/split-history.cjs (1KB)</summary>

```js
// 사용: 저장소 루트에서 node split-history.cjs — BALANCE_VERSION 아래의 이력 주석(연속한 '// ' 줄)만 docs/balance-history.md 로 옮긴다
const fs=require('fs');const F='src/config/balance.ts';const l=fs.readFileSync(F,'utf8').split('\n');
const v=l.findIndex(x=>x.startsWith('export const BALANCE_VERSION'));let e=v+1;while(l[e].startsWith('// '))e++;
const h=l.slice(v+1,e);if(!h.length)throw Error('이력 없음');
if(fs.existsSync('docs/balance-history.md'))throw Error('이미 있음');
fs.writeFileSync('docs/balance-history.md','# BALANCE_VERSION 이력 (최신이 위 — 통째로 읽지 않고 grep -n 으로만 본다)\n\n'+h.map(x=>'- '+x.slice(3)).join('\n')+'\n');
l.splice(v+1,h.length,'// 이전 버전 이력: docs/balance-history.md (버전을 올릴 때 위 줄의 옛 설명을 그 파일 맨 위로 옮긴다)');
fs.writeFileSync(F,l.join('\n'));console.log('옮긴 줄',h.length);
```

</details>

<details><summary>_balance/split-config.cjs (7KB)</summary>

```js
// 사용: 저장소 루트에서 node split-config.cjs [--history]   (심볼 이름 기준 — 줄 번호가 밀려도 된다)
// provisional 의 키를 src/config/balance/<파일>.ts 로 옮기고 balance.ts 는 원래 키 순서대로 조립만 한다.
const ts = require(process.cwd() + '/node_modules/typescript'); const fs = require('fs');
const F = 'src/config/balance.ts', D = 'src/config/balance'; const src = fs.readFileSync(F, 'utf8'); const lines = src.split('\n');
const GROUPS = {
  combat: ['전투 — 전투 틀·블록 풀·강적·보스·피해 성향·전투력 환산', 'specialEnemies foeExecute combatPower foeLeaning battleTimeFail boss blockPool combat'],
  evoUniques: ['진화체 고유 능력 수치와 속성 공통 값(불 화상·흙 지각 파열)', 'evoUniques'],
  evolution: ['진화 — 조건·판정·노력치 상한·능력치·진화체 성향 목표', 'elements stats evItems ascension evoProfile evoAbilityCaps statConvert evoInvest evolution'],
  traits: ['흡수·특성·블록 성격 — 흡수 갈래·4단계 특성·특성 상점·특성 능력·물리 블록', 'absorb abilitySlots abilityGain trait4 traitShop abilities physBlocks'],
  transcend: ['초월·붕옥·해방·투트랙', 'twoTrack hogyoku hogyokuDrops transcendentKits transcendentGrowth liberation'],
  adventure: ['모험 — 스테이지·사다리·난이도·출격·자동 반복·해금', 'skinUnlock difficulty adventure autoRun unlocks sortie'],
  expedition: ['원정 — 리스크·바퀴·타일·타일 변수·타일 뽑기', 'risk expedition tileDraw tiles tileVariants tilePresets'],
  contents: ['상시 콘텐츠 — 탑·특수 던전·무한·미궁', 'tower specialDungeon endless maze'],
  nest: ['둥지 — 돌봄·먹이·방치·펫·수련·환생·튜토리얼·시작 물건', 'rebirth training food testMode tutorialRun tutorialScript tutorialRecover startItems nest idle pets'],
  gear: ['장비 — 장비·도안·대장간·무기·전투 아이템', 'gear blueprint smith weapon battleItems'],
  economy: ['경제 — 팔기·영옥 상점·뽑기·골드·떠돌이 상인', 'sell jadeShop gacha gold wanderer'],
};
const sf = ts.createSourceFile(F, src, 99, true); const L = (p) => sf.getLineAndCharacterOfPosition(p).line; // 0부터
let bal; for (const s of sf.statements) if (s.declarationList) for (const d of s.declarationList.declarations) if (d.name.text === 'BALANCE') bal = d;
const obj = (n) => { while (!ts.isObjectLiteralExpression(n)) n = n.expression; return n; };
const pv = obj(obj(bal.initializer).properties.find((p) => p.name.text === 'provisional').initializer);
const want = new Map(); for (const [f, [, ks]] of Object.entries(GROUPS)) for (const k of ks.split(' ')) { if (want.has(k)) throw Error('중복 ' + k); want.set(k, f); }
const chunk = {}; const order = []; let prev = L(pv.getStart()); const end = L(pv.end);
pv.properties.forEach((p, i) => {
  if (!ts.isPropertyAssignment(p)) throw Error('속성 아님');
  const k = p.name.text; if (!want.has(k)) throw Error('배정 없는 새 키: ' + k + ' — GROUPS 에 넣을 것'); order.push(k);
  const s = L(p.getStart()), e = L(p.end); if (s <= prev) throw Error('한 줄에 키 둘: ' + k);
  const last = i === pv.properties.length - 1 ? end - 1 : e;
  let c = lines.slice(prev + 1, last + 1); // 앞 주석 포함
  const si = s - prev - 1, ei = e - prev - 1; const col = sf.getLineAndCharacterOfPosition(p.end).character;
  const init = p.initializer; const lit = ts.isObjectLiteralExpression(init) || ts.isArrayLiteralExpression(init);
  const tail = c[ei].slice(col); if (!tail.startsWith(',')) throw Error('쉼표 없음 ' + k);
  c[ei] = c[ei].slice(0, col) + (lit ? ' as const;' : ';') + tail.slice(1);
  if (!c[si].startsWith(`    ${k}: `)) throw Error('머리 모양 ' + k);
  c[si] = `    export const ${k} = ` + c[si].slice(4 + k.length + 2);
  chunk[k] = c.map((x) => x.replace(/^ {4}/, '')); prev = last;
});
for (const k of want.keys()) if (!chunk[k]) throw Error('사라진 키: ' + k);
if (/`/.test(ts.createPrinter({ removeComments: true }).printFile(sf))) throw Error('템플릿 문자열 — 들여쓰기 제거 확인 필요');
// 파일 앞쪽 형·공통 상수: 이름 → 갈 파일
const pre = { FoeLeaning: 'combat', TybwModeNumbers: 'transcend', FIRE_BURN: 'evoUniques', EARTH_QUAKE: 'evoUniques' }; const preTxt = {}; const drop = new Set();
for (const s of sf.statements) { const n = s.name?.text ?? s.declarationList?.declarations[0].name.text; if (!pre[n]) continue;
  const js = ts.getJSDocCommentsAndTags(s)[0]; const a = L(js ? js.pos : s.getStart()), b = L(s.end); preTxt[n] = lines.slice(a, b + 1).join('\n'); for (let i = a; i <= b; i++) drop.add(i); }
fs.mkdirSync(D, { recursive: true });
for (const [f, [desc]] of Object.entries(GROUPS)) {
  const ks = order.filter((k) => want.get(k) === f);
  const h = [`// 밸런스 수치: ${desc} (BALANCE.provisional.* 의 일부 — 조립은 ../balance.ts, 다른 파일은 여기를 직접 import 하지 않는다)`, ''];
  for (const [n, g] of Object.entries(pre)) if (g === f) h.push(preTxt[n], '');
  fs.writeFileSync(`${D}/${f}.ts`, h.join('\n') + '\n' + ks.map((k) => chunk[k].join('\n').replace(/^\n+/, '')).join('\n\n') + '\n');
}
// balance.ts 다시 쓰기
const pa = L(pv.getStart()); const out = []; const vStart = lines.findIndex((x) => x.startsWith('export const BALANCE_VERSION')); let hist = [];
for (let i = 0; i < lines.length; i++) {
  if (drop.has(i)) continue;
  if (process.argv.includes('--history') && i > vStart && i < L(bal.getStart()) && lines[i].startsWith('// ')) { hist.push(lines[i].slice(3)); continue; }
  if (i > pa && i < end) { if (i === pa + 1) out.push(...order.map((k) => `    ${k}, // balance/${want.get(k)}.ts`)); continue; }
  out.push(lines[i]);
}
const imp = Object.keys(GROUPS).map((f) => `import { ${order.filter((k) => want.get(k) === f).join(', ')} } from './balance/${f}';`);
const at = out.findIndex((x) => x.trim() === ''); out.splice(at + 1, 0, ...imp, '', "export type { FoeLeaning } from './balance/combat';", "export type { TybwModeNumbers } from './balance/transcend';", '');
fs.writeFileSync(F, out.join('\n').replace(/\n{3,}/g, '\n\n'));
if (hist.length) fs.writeFileSync('docs/balance-history.md', '# BALANCE_VERSION 이력 (최신이 위, 통째로 읽지 않고 grep -n 으로만 본다)\n\n' + hist.map((x) => '- ' + x).join('\n') + '\n');
```

</details>

<details><summary>_balance/split-script.cjs (8KB)</summary>

```js
// 사용: 저장소 루트에서 node split-script.cjs — scripts/balance.ts 를 scripts/balance/*.ts 로 나눈다(선언 이름·구간 이름 기준).
const ts=require(process.cwd()+'/node_modules/typescript');const fs=require('fs');
const F='scripts/balance.ts',D='scripts/balance';const src=fs.readFileSync(F,'utf8');const lines=src.split('\n');
const sf=ts.createSourceFile(F,src,99,true);const L=p=>sf.getLineAndCharacterOfPosition(p).line;
// 구간(want('이름')) → [파일, 함수]. 같은 구간이 떨어져 두 번 나오면 '이름#2'
const SEC={combat:['combat','runCombat'],expedition:['expedition','runExpedition'],absorb:['expedition','runAbsorb'],variants:['expedition','runVariants'],boss1:['bosses','runBoss1'],'absorb#2':['expedition','runAbsorbRate'],
 campaign:['campaign','runCampaign'],boss23:['bosses','runBoss23'],rebirth:['campaign','runRebirth'],policy:['campaign','runPolicy'],tree:['forms','runTree'],equiv:['forms','runEquiv'],abilities:['forms','runAbilities'],
 evoUnique:['evoTargets','runEvoUnique'],evoProfile:['evoTargets','runEvoProfile'],peak:['evoTargets','runPeak'],phys:['forms','runPhys'],difficulty:['difficulty','runDifficulty'],laps:['difficulty','runLaps'],branch:['grounds','runBranch'],
 grounds:['grounds','runGrounds'],liberation:['bosses','runLiberation'],bosses:['bosses','runBosses'],ladder:['ladder','runLadder'],leanings:['ladder','runLeanings'],hogyoku:['bosses','runHogyoku']};
// 여러 파일이 쓰거나 시작 처리에 드는 선언 → context. 그 밖의 선언은 바로 뒤 구간의 파일로 간다
const CTX=new Set('botDecks botDeck check HUMAN_CONTINUE_HP SECTIONS CAMPAIGN_SECONDS CAMPAIGN_USERS onlyArg ONLY want needCampaign failures LATE_HOLD LATE_TIER_INDEX lateHeld LATE_KNOWN lateKnown lateFail failAt CX N BALANCE_FACTION START buildOf M deck avg'.split(' '));
const DESC={context:'명령줄 인자·구간 목록·가드 실패 목록·여러 구간이 같이 쓰는 값',combat:'전투 구간(combat)',expedition:'원정·흡수·타일 변수 구간(expedition·absorb·variants)',campaign:'진화 봇 캠페인과 그것만 쓰는 구간(campaign·rebirth·policy)',bosses:'보스·해방·붕옥 구간(boss1·boss23·bosses·liberation·hogyoku)',forms:'진화 트리·진화체 동등성·특성 능력·물리 블록 구간(tree·equiv·abilities·phys)',evoTargets:'진화체 고유 능력·성향 목표·최고 난이도 구간(evoUnique·evoProfile·peak)',difficulty:'난이도·바퀴 곡선 구간(difficulty·laps)',grounds:'갈림길·사냥터 구간(branch·grounds)',ladder:'사다리·피해 성향 구간(ladder·leanings)'};
const imports=new Map(); // 지역 이름 → {from, spec, type}
const items=[];let prev=-1;const seen={};let lastSec=null;
for(const s of sf.statements){const e=L(s.end);const txt=lines.slice(prev+1,e+1);const st=L(s.getStart())-prev-1;if(L(s.getStart())<=prev)throw Error('한 줄에 문장 둘 '+(prev+1));prev=e;
 if(ts.isImportDeclaration(s)){const from=s.moduleSpecifier.text,c=s.importClause;if(c.name)imports.set(c.name.text,{from,def:true});for(const x of c.namedBindings?.elements??[])imports.set(x.name.text,{from,spec:x.getText().replace(/^type /,''),type:x.isTypeOnly||c.isTypeOnly});continue}
 const names=s.name?[s.name.text]:s.declarationList?s.declarationList.declarations.map(d=>d.name.text):[];
 items.push({s,txt,st,names});}
const head=items.findIndex(x=>x.names[0]==='N'); // 여기 앞 = 시작 처리, 뒤 = 구간
const tailAt=items.findIndex(x=>x.s.getText().startsWith('if (lateKnown.length'));
const entryNames=new Set(['T0','origLog']);const files={};const fnOrder=[];const entry=[];const into=(f,x)=>((files[f]??=[]).push(x));
const secOf=x=>{const m=/want\('(\w+)'\)|\((needCampaign)\)/.exec(x.s.getText().slice(0,60));return m?(m[1]??'campaign'):null};
for(let i=0;i<items.length;i++){const x=items[i];
 if(x.names.some(n=>CTX.has(n))){into('context',{decl:x});continue}
 if((i<head||i>=tailAt)&&!(i<head&&x.names.length&&!entryNames.has(x.names[0]))){entry.push(x);continue}
 let j=i;while(j<tailAt&&!secOf(items[j]))j++;let k=j<tailAt?secOf(items[j]):null;
 if(!x.names.length&&!secOf(x)&&x.s.getText().includes("'--combat'"))k='combat'; if(!k)throw Error('구간 없음 '+x.txt[x.st]);
 let key=k;if(!x.names.length){ if(lastSec!==k){seen[k]=(seen[k]??0)+1;lastSec=k} } const nth=x.names.length?(seen[k]??0)+(lastSec===k?0:1):seen[k];if(nth>1)key=`${k}#${nth}`;
 if(!SEC[key])throw Error('배정 없는 구간 '+key+' — SEC 에 넣을 것');const[f,fn]=SEC[key];
 if(x.names.length)into(f,{decl:x});else{let g=(files[f]??=[]).find(y=>y.fn===fn);if(!g){g={fn,body:[]};into(f,g);fnOrder.push([f,fn])}g.body.push(x)}
}
const ids=n=>{const r=new Set();(function w(m){if(ts.isIdentifier(m)){const p=m.parent;if(!(ts.isPropertyAccessExpression(p)&&p.name===m)&&!(ts.isPropertyAssignment(p)&&p.name===m)&&!(ts.isPropertySignature(p)&&p.name===m))r.add(m.text)}ts.forEachChild(m,w)})(n);return r};
const owner=new Map(),isType=new Set();for(const[f,a]of Object.entries(files))for(const y of a)if(y.decl)for(const n of y.decl.names){owner.set(n,f);if(ts.isTypeAliasDeclaration(y.decl.s))isType.add(n)}
const stm=a=>a.flatMap(y=>y.decl?[y.decl]:y.body);const need={};const exported=new Set();
const useOf=(f,xs)=>{const u=new Set();for(const x of xs)for(const n of ids(x.s))u.add(n);const local=new Set(xs.flatMap(x=>x.names));const by={};
 for(const n of u){if(local.has(n))continue;if(owner.has(n)&&owner.get(n)!==f){exported.add(n);(by[(f==='@'?'./balance/':'./')+owner.get(n)]??=[]).push((isType.has(n)?'type ':'')+n)}
  else if(imports.has(n)&&!owner.has(n)){const m=imports.get(n);const from=f==='@'||!m.from.startsWith('.')?m.from:(m.from.startsWith('./')?'../'+m.from.slice(2):'../'+m.from);(by[from]??=[]).push(m.def?'\0'+n:(m.type?'type ':'')+m.spec)}}return by};
const impText=by=>Object.entries(by).sort(([a],[b])=>(a.startsWith('./')-b.startsWith('./'))).map(([from,l])=>{const d=l.find(x=>x[0]==='\0');const r=l.filter(x=>x[0]!=='\0');return `import ${[d&&d.slice(1),r.length&&`{ ${r.join(', ')} }`].filter(Boolean).join(', ')} from '${from}';`}).join('\n');
for(const[f,a]of Object.entries(files))need[f]=useOf(f,stm(a));
const entryBy=useOf('@',entry);for(const[f,fn]of fnOrder)(entryBy['./balance/'+f]??=[]).push(fn);
fs.mkdirSync(D,{recursive:true});
const declText=x=>{const t=[...x.txt];if(x.names.some(n=>exported.has(n)))t[x.st]='export '+t[x.st];return t.join('\n').replace(/^\n+/,'')};
const ind=t=>t.split('\n').map(l=>l?'  '+l:l).join('\n');
for(const[f,a]of Object.entries(files))fs.writeFileSync(`${D}/${f}.ts`,`// 밸런스 점검: ${DESC[f]} — 실행은 ../balance.ts (npm run balance)\n${impText(need[f])}\n\n`+a.map(y=>y.decl?declText(y.decl):`export function ${y.fn}(): void {\n${ind(y.body.map(x=>x.txt.join('\n')).join('\n').replace(/^\n+/,''))}\n}`).join('\n\n')+'\n');
const cut=entry.findIndex(x=>x.s.getText().startsWith('if (lateKnown.length'));
fs.writeFileSync(F,lines.slice(0,2).join('\n')+'\n// 구간 본문은 scripts/balance/*.ts, 여기는 병렬 배분·실행 순서·마지막 판정만. 자식 실행이 이 파일 경로(scripts/balance.ts)를 쓰므로 옮기지 않는다\n'+impText(entryBy)+'\n\n'+entry.slice(0,cut).map(x=>x.txt.join('\n').replace(/^\n+/,'')).join('\n')+'\n\n// ── 실행 순서 = 출력 순서 = 실패 목록 순서 (바꾸지 않는다) ──\n'+fnOrder.map(([,fn])=>fn+'();').join('\n')+'\n'+entry.slice(cut).map(x=>x.txt.join('\n')).join('\n')+'\n');
// 보고: 심볼·교차 참조·순환
for(const[f,a]of Object.entries(files))console.log(f,fs.readFileSync(`${D}/${f}.ts`,'utf8').split('\n').length-1,'줄 |',a.map(y=>y.decl?y.decl.names.join():y.fn+'()').join(' '),'| ←',Object.entries(need[f]).filter(([k])=>k.startsWith('./')).map(([k,v])=>k+':'+v).join(' '));
```

</details>

<details><summary>_balance/proof.cjs (3KB)</summary>

```js
// 사용: node proof.cjs <옛 balance.ts>  — 저장소 루트. 값·키 순서·형·주석 줄을 비교한다
const fs=require('fs'),{execSync}=require('child_process');const old=process.argv[2];
fs.copyFileSync(old,'src/config/_old_balance.ts');
fs.writeFileSync('src/config/_proof.ts',`import * as N from './balance'; import * as O from './_old_balance'; import { createHash } from 'node:crypto';
const ser=(v:unknown):string=>{ if(Array.isArray(v)) return '['+v.map(ser).join(',')+']'; if(v&&typeof v==='object') return '{'+Reflect.ownKeys(v).map(k=>String(k)+':'+ser((v as Record<string,unknown>)[k as string])).join(',')+'}'; return typeof v+':'+(Object.is(v,-0)?'-0':String(v)); };
const h=(m:object)=>{const s=ser(Object.fromEntries(Object.entries(m).sort(([a],[b])=>a<b?-1:1)));return [Object.keys(m).sort().join(),s.length,createHash('sha256').update(s).digest('hex')].join(' ');};
console.log('old',h(O));console.log('new',h(N)); if(h(O)!==h(N)) process.exitCode=1;
`);
fs.writeFileSync('src/config/_type.ts',`import type * as N from './balance'; import type * as O from './_old_balance';
type Eq<A,B>=(<T>()=>T extends A?1:2) extends (<T>()=>T extends B?1:2)?true:false;
type P=keyof typeof O.BALANCE.provisional; type Bad={[K in P]:Eq<(typeof O.BALANCE.provisional)[K],(typeof N.BALANCE.provisional)[K]> extends true?never:K}[P];
export const a:Eq<typeof O.BALANCE,typeof N.BALANCE>=true; export const b:Eq<O.FoeLeaning,N.FoeLeaning>=true; export const c:Eq<O.TybwModeNumbers,N.TybwModeNumbers>=true; export const d:[Bad]extends[never]?true:Bad=true;
export const neg:Eq<{readonly a:1},{a:1}>=false;
`);
try{ console.log(execSync('node_modules/.bin/vite-node src/config/_proof.ts').toString());
 try{execSync('npx tsc --noEmit',{stdio:'pipe'});console.log('tsc(형 동일 포함) 통과')}catch(e){console.log(e.stdout.toString().slice(0,3000));process.exitCode=1}
}finally{for(const f of ['_old_balance','_proof','_type'])fs.rmSync('src/config/'+f+'.ts')}
// 주석 줄: 옛 파일의 주석 있는 줄이 새 파일들에 모두 있는가(들여쓰기·줄 끝 기호 무시)
const norm=x=>x.trim().replace(/^export /,'').replace(/^const (\w+) = (?=[{[])/,'$1: ').replace(/( as const)?;(?=\s*(\/\/|$))/,',');
const count=(t,m=new Map())=>{for(const l of t.split('\n')){const n=norm(l);if(n)m.set(n,(m.get(n)||0)+1)}return m};
const nm=new Map();for(const f of ['src/config/balance.ts',...(fs.existsSync('src/config/balance')?fs.readdirSync('src/config/balance'):[]).map(x=>'src/config/balance/'+x)])count(fs.readFileSync(f,'utf8'),nm);
if(fs.existsSync('docs/balance-history.md'))count(fs.readFileSync('docs/balance-history.md','utf8').replace(/^- /gm,'// '),nm);
let miss=0;for(const [l,n] of count(fs.readFileSync(old,'utf8')))if((nm.get(l)||0)<n){miss++;console.log('빠진 줄',l.slice(0,140))}console.log('빠진 줄 수',miss);
```

</details>

<details><summary>game-tools/split-game.cjs (7KB)</summary>

```js
// 사용: node split-game.cjs <저장소 루트> <plan.json> <단계 번호> [--dry]
// src/game.ts 의 최상위 선언을 plan 대로 src/game/<file>.ts 로 줄 단위로 옮긴다. import 는 타입체커로 계산. 한 단계씩 순서대로 실행.
const fs=require('fs'),path=require('path');
const [root,planF,stepS]=process.argv.slice(2),dry=process.argv.includes('--dry');
const ts=require(path.join(root,'node_modules/typescript'));
const plan=JSON.parse(fs.readFileSync(planF,'utf8')).filter(p=>p.step===+stepS).map(p=>({...p,syms:p.syms.split(/\s+/)}));
const G=path.join(root,'src/game.ts');
const cfg=ts.parseJsonConfigFileContent(ts.readConfigFile(path.join(root,'tsconfig.json'),ts.sys.readFile).config,ts.sys,root);
const prog=ts.createProgram([G],{...cfg.options,noEmit:true});
const ck=prog.getTypeChecker(),sf=prog.getSourceFile(G),lines=sf.text.split('\n');
const lineOf=p=>sf.getLineAndCharacterOfPosition(p).line;
const imports=new Map(),mods=[];const reexports=[];const blocks=[];let prevEnd=-1,header=null;
for(const s of sf.statements){
  const a=prevEnd+1,b=lineOf(s.getEnd());
  if(b<=prevEnd)throw Error('한 줄에 선언 둘: '+(b+1));
  prevEnd=b;
  if(ts.isImportDeclaration(s)){
    if(header===null)header=lines.slice(0,lineOf(s.getStart())).join('\n');
    const m=s.moduleSpecifier.text;if(!mods.includes(m))mods.push(m);
    const c=s.importClause;if(!c||!c.namedBindings||!ts.isNamedImports(c.namedBindings)||c.name)throw Error('모르는 import 꼴: '+s.getText());
    for(const e of c.namedBindings.elements)imports.set(e.name.text,{m,imp:(e.propertyName||e.name).text,decl:e});
    continue;}
  if(ts.isExportDeclaration(s)){reexports.push(lines.slice(a,b+1).join('\n'));continue;}
  const names=ts.isVariableStatement(s)?s.declarationList.declarations.map(d=>d.name.text):[s.name.text];
  const exp=!!s.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword);
  blocks.push({names,exp,a,b,s,decl:lineOf(s.getStart())});
}
const tail=lines.slice(prevEnd+1).join('\n');
const own=new Map();for(const bl of blocks)for(const n of bl.names)own.set(n,bl);
const dest=new Map();for(const p of plan)for(const n of p.syms){if(!own.has(n))throw Error('없는 심볼 '+n);if(dest.has(n))throw Error('겹친 심볼 '+n);dest.set(n,p.file);}
for(const bl of blocks){const d=new Set(bl.names.map(n=>dest.get(n)));if(d.size>1)throw Error('한 문장이 둘로: '+bl.names);bl.to=[...d][0]??null;}
const importByDecl=new Map([...imports].map(([n,i])=>[i.decl,n]));
const topDecl=new Map();for(const bl of blocks){if(ts.isVariableStatement(bl.s))for(const d of bl.s.declarationList.declarations)topDecl.set(d,d.name.text);else topDecl.set(bl.s,bl.names[0]);}
for(const bl of blocks){bl.use=new Map();
  (function w(n,ty){
    if(ts.isIdentifier(n)){
      let sy=ts.isShorthandPropertyAssignment(n.parent)&&n.parent.name===n?ck.getShorthandAssignmentValueSymbol(n.parent):ck.getSymbolAtLocation(n);
      for(const d of sy?.declarations??[]){const nm=importByDecl.get(d)??topDecl.get(d);
        if(nm&&!bl.names.includes(nm)&&nm===n.text&&!(ts.isPropertyAccessExpression(n.parent)&&n.parent.name===n))bl.use.set(nm,(bl.use.get(nm)??false)||!ty);}
    }
    const t=ty||ts.isTypeNode(n)&&!ts.isExpressionWithTypeArguments(n)||ts.isInterfaceDeclaration(n)||ts.isTypeAliasDeclaration(n);
    ts.forEachChild(n,c=>w(c,t));
  })(bl.s,false);}
const needExport=new Set(),errs=[];
for(const bl of blocks)for(const n of bl.use.keys())if(own.has(n)){const o=own.get(n);if(o.to!==bl.to){
  if(bl.to&&!o.to)errs.push(`${bl.to}:${bl.names[0]} → 아직 game.ts 에 있는 ${n}`);
  if(!o.exp)needExport.add(n);}}
if(errs.length){console.error('못 옮김(먼저 옮기거나 같이 옮길 것):\n'+[...new Set(errs)].join('\n'));process.exit(1);}
for(const bl of blocks)if(ts.isVariableStatement(bl.s)&&!(bl.s.declarationList.flags&ts.NodeFlags.Const))for(const n of bl.names)if(needExport.has(n))throw Error('let 을 파일 밖에서 쓴다(대입 불가): '+n);
const reb=m=>m.startsWith('./game/')?'./'+m.slice(7):m.startsWith('./')?'../'+m.slice(2):m;
function importBlock(file,bls){const use=new Map();for(const bl of bls)for(const [n,v] of bl.use)if(!(own.has(n)&&own.get(n).to===file))use.set(n,(use.get(n)??false)||v);
  const by=new Map();for(const [n,v] of use){const i=imports.get(n);const m=i?(file?reb(i.m):i.m):(file?'./':'./game/')+own.get(n).to;if(!by.has(m))by.set(m,[]);by.get(m).push({n,imp:i?i.imp:n,v});}
  const order=[...mods.map(m=>file?reb(m):m)];const ms=[...by.keys()].sort((x,y)=>{const i=order.indexOf(x),j=order.indexOf(y);return (i<0?1e6:i)-(j<0?1e6:j)||(x<y?-1:1)});
  return ms.map(m=>{const l=by.get(m).sort((x,y)=>x.n<y.n?-1:1),allT=l.every(x=>!x.v);
    return `import ${allT?'type ':''}{ ${l.map(x=>(!allT&&!x.v?'type ':'')+(x.imp===x.n?x.n:`${x.imp} as ${x.n}`)).join(', ')} } from '${m}';`}).join('\n');}
const text=bl=>{const l=lines.slice(bl.a,bl.b+1);if(!bl.exp&&bl.names.some(n=>needExport.has(n)))l[bl.decl-bl.a]='export '+l[bl.decl-bl.a];return l.join('\n')};
const out={};
for(const p of plan){const bls=blocks.filter(b=>b.to===p.file);const imp=importBlock(p.file,bls);out[path.join(root,'src/game',p.file+'.ts')]=`// ${p.role} (src/game.ts 에서 나눔 — 밖에서는 './game' 으로 import)\n\n${imp}${imp?'\n':''}${bls.map(text).join('\n').replace(/^\n*/,'\n')}\n`;}
const rest=blocks.filter(b=>!b.to);
const re=plan.map(p=>{const pub=blocks.filter(b=>b.to===p.file&&b.exp).flatMap(b=>b.names.map(n=>((ts.isInterfaceDeclaration(b.s)||ts.isTypeAliasDeclaration(b.s))?'type ':'')+n));return pub.length?`export { ${pub.join(', ')} } from './game/${p.file}';`:''}).filter(Boolean);
out[G]=[header.replace(/\n+$/,''),'',importBlock(null,rest),...reexports.map(x=>x.replace(/^\n+/,'')),...re,rest.map(text).join('\n'),].filter((x,i)=>x!==''||i===1).join('\n').replace(/\n*$/,'\n')+tail;
for(const [f,t] of Object.entries(out)){console.log(path.relative(root,f),t.split('\n').length-1,'줄',Buffer.byteLength(t),'B');if(!dry){fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,t);}}
console.log('새로 export 한 안쪽 심볼:',[...needExport].join(' ')||'없음');
```

</details>

<details><summary>game-tools/plan.json (8KB)</summary>

```json
[
{"step":1,"file":"util","role":"안쪽 도우미(값 검사·반올림·복사)","syms":"nonNegInt r2 jsonClone isRec"},
{"step":1,"file":"format","role":"저장 형식 번호·이력 주석·문턱","syms":"SAVE_FORMAT_VERSION MIN_LOADABLE_SAVE_FORMAT LEGACY_MIGRATION_FLOOR saveFormatGate SaveFormatStatus saveFormatStatus"},
{"step":1,"file":"types","role":"세이브 구조 타입 전부 + 트랙 칸 이름(TRACK_KEYS)·SAVE_KEY","syms":"ScreenKey SCREEN_KEYS SaveMeta SlotSettingsData SaveData DifficultyState TowerState MachineRecord WearState TRACK_KEYS MazeMemory TrackKey TrackData HogyokuState TranscendentEntry BossDexEntry TutorialClaim SharedState ShopDaily TileStock IdlePending SAVE_KEY StorageLike"},
{"step":2,"file":"tracks","role":"트랙 읽기·전환 없는 도우미, 트랙 규칙, 난이도 칸","syms":"rememberMaze maxTierReached sanitizeDifficulty streakFor settleStreak unlockDifficultyFor defaultDifficulty activeTrackOf putActiveTrack allTracks forEachTrack TRANSCENDENT_TRACK_PREFIX trackIdOf trackRulesOf characterTracks trackNameOf noEvolutionLabel chapterBossCleared trackIsTopRank cloneBuildOf syncTrackFormMain combatFactionIdOf runsCompleted nextRunId failLineageOf"},
{"step":2,"file":"newSave","role":"새 세이브·새 트랙·새 슬롯 공유 칸 만들기","syms":"newSaveMeta emptyHogyokuTracks newHogyokuState freeCosmeticIds defaultWear newSharedState newTileStock newSaveData newTrack"},
{"step":2,"file":"unlocks","role":"기능 해금·해금 선물·펫 칸","syms":"isTutorialAbort firstRunPending tilesUnlocked grantStarterTiles unlockProgressOf checkUnlocks giftStarterGear giftFirstPet petsUnlocked petSlotsOf carriedPetsOf syncPetSlots gearUnlocked weaponUnlocked battleItemUnlocked"},
{"step":3,"file":"looks","role":"스킨·시작 외형·방 그림 키","syms":"artSkinOf roomKeyOf equipSkin pickStartLook applyStartLook artTierIndexOf"},
{"step":3,"file":"tiles","role":"타일 합성·점검용 덱","syms":"referenceTileStock SynthResult synthesizeTile synthMaterialOk synthRandomPool SynthPreview synthPreview synthesizeTiles tileGuideSynthTile canSynthesize sanitizeDeck"},
{"step":3,"file":"care","role":"돌보기·방치·부활·회복 기록","syms":"foodReactionFor feedNest isFullyFed tutorialInProgress TUTORIAL_FLOW_GUIDES tutorialFinished careClockOf tickCare careNest touchCharacter holdTutorialDying absenceOf applyAbsence logHomeHeal logSpaEnd departHpOf logVital careBlock departCareOf battleCareOf dieIfDyingLost cureNest deathReasonOf ReviveResult performRevive markSeen applyTrackRiskFloor settleLiberationRisk"},
{"step":3,"file":"hogyoku","role":"붕옥 진행·개발·드롭·칭호 판정(능력치 몫)","syms":"hogyokuPercent rollHogyokuDrops statBonusOf hogyokuDamageOfSave DevelopBlock developGate developHogyoku developReach DevelopToResult developHogyokuTo developAll checkTitles"},
{"step":3,"file":"goals","role":"튜토리얼 목표·도감 보상·스킨 해금 받기·이름 정하기","syms":"TutorialGrant claimTutorialGoals DexGrant dexCounts claimDexRewards claimSkinUnlocks setIdentity needsIdentity"},
{"step":4,"file":"trackSwitch","role":"두 번째 트랙 열림·종족 전환·공명","syms":"trackOpenChapter checkTrackOpen canSwitchFaction switchTrack checkResonance"},
{"step":4,"file":"fusion","role":"합체·초월자 트랙·전투 기반·전투 모드","syms":"fusionInputOf FusionBlock fusionGate fusionPreview FusionResult summaryOf performFusion inheritTranscendentTrack basisBuildOf combatBasisFor basisChoices BasisSwitchResult switchCombatBasis kitModeChoices switchKitMode upgradeTranscendentBlock"},
{"step":4,"file":"evolve","role":"진화 판정·대기·취소·진화 실행","syms":"judgeContextOf firstEvolutionGated evolutionWaitsForChapter evolutionReady evolutionCancelAllowed pendingEvolution evolveAfterReturn cancelEvolution applySpecialLook performEvolution"},
{"step":4,"file":"idle","role":"대기 보상 쌓기·받기, 켜져 있을 때 시간 흐름","syms":"petLaps splitEv IdleAccrual accrueIdle tickIdle finishGuide fastForward idleTimeClaimable idleHeldClaimable idleClaimable idleStarOf idlePendingYield idleGearOutlook grantIdleGear claimIdle settleIdle"},
{"step":4,"file":"rankAscend","role":"번호 쟁탈전·승급·환생·해방 수련·전투 기록","syms":"rankChallenge recordRankBattle rankRecordRA ascensionAccess recordAscension liberationAccess recordTraining RebirthResult performRebirth recordBattle"},
{"step":4,"file":"towerSpecial","role":"도전의 탑·특별 던전 정산","syms":"towerTicketDrop TowerOutcome grantTowerAccessory recordTowerBattle specialState specialKeyOf dailyAvailable enterSpecial recordSpecialBattle SpecialOutcome grantStageGear grantSpecialGear grantSpecialEvBook specialRunRA settleSpecialRun"},
{"step":5,"file":"expeditionSettle","role":"원정 귀환 정산·우라하라 마주침","syms":"RecordExpeditionOptions spendBranchTiles grantMazeSupplies recordExpedition settleTrainingTickets settleWanderer wandererHere expireWanderer meetWanderer settlePets settleSortieFinds settleEngraves settleGear settleFreeBoss"},
{"step":5,"file":"resume","role":"원정 중간 저장 읽기·이어하기","syms":"ActiveExpeditionRead resumeWindowMs markBattleEntry restoreBattleEntry restartBattleOnResume readActiveExpedition logCorruptExpedition resumeTarget"},
{"step":6,"file":"sanitizeShared","role":"슬롯 공유·기기·붕옥 등 슬롯 칸 보정","syms":"sanitizeBossDex sanitizeShared sanitizeShopDaily sanitizeEngraveStock sanitizeItems sanitizeClaims earliestStamp sanitizeMachine sanitizeIdlePending sanitizeIdentities sanitizeSlotSettings sanitizeHogyoku sanitizeTranscendentDex"},
{"step":6,"file":"sanitizeTrack","role":"트랙 칸 보정·뼈대와 값 검사","syms":"sanitizeTower sanitizeMazeMemory repairRunLog repairCore stripStability sanitizeCare sanitizeTrackFields sanitizeEvolutionExtras sanitizeLoadout sanitizeTranscendentTraits sanitizeKitState sanitizeCombatBasis sanitizeTranscendentId isTrackShape trackShapeProblem coreValuesProblem sanitizeWear"},
{"step":7,"file":"migrateItems","role":"형식 변환 함수 — 장비·무기·각인·펫·먹이·원정","syms":"replaceRemovedFood migrateWeaponDrops migratePetUps migrateEngraveTrack migrateGearRework migrateEngraveEffects migrateRemovedReroll settleOldBranchExpedition migrateWeaponParts migrateUniqueWeapon migrateLegendGear migrateRemovedPets migrateSplitCrowButterfly PET_POOL_VISIBLE migrateDailyDungeon migrateWandererStay"},
{"step":7,"file":"migrateGrowth","role":"형식 변환 함수 — 진화·블록·스킨·초월자·능력치","syms":"remapSpecialVastoId migrateTierLooks migrateFormLooks migrateSpecialVasto migrateSkinUnlocks migrateRetiredKindBlocks migrateEvolutionCancel migrateSpecialPathCounters migrateMergedBlocks migrateEnemyOnlyBlocks migrateLookDex renameSpeedStat migrateCombatBasis migrateTranscendentTracks raiseFromFusionRecord migrateEvFree"},
{"step":8,"file":"migrations","role":"형식 n → n+1 변환 표 SAVE_MIGRATIONS 와 실행기","syms":"SAVE_MIGRATIONS runSaveMigrations"},
{"step":8,"file":"load","role":"migrateSave·불러오기·저장·거절 까닭","syms":"migrateRejectDetail migrateSave lastLoadError lastLoadSaveError saveRejectReason loadSave writeSave"}
]
```

</details>

<details><summary>game-tools/check-plan.cjs (1KB)</summary>

```js
const p=require('./plan.json'),{execFileSync:x}=require('child_process');const it=JSON.parse(x('node',['graph.cjs',process.argv[2],'json'],{maxBuffer:1e8}));
const d=new Map();p.forEach(q=>q.syms.split(/\s+/).forEach(s=>{if(d.has(s))console.log('dup',s);d.set(s,q)}));
const all=new Set(it.flatMap(i=>i.names));for(const n of all)if(!d.has(n))console.log('빠짐',n);for(const n of d.keys())if(!all.has(n))console.log('없음',n);
const E={};for(const i of it)for(const n of i.names)for(const v of i.v){const a=d.get(n)?.file,b=d.get(v)?.file;if(a&&b&&a!==b&&v!=='evolution')((E[a]??={})[b]??=[]).push(n+'>'+v);}
const ln={};for(const i of it)for(const n of i.names){const f=d.get(n)?.file;ln[f]=(ln[f]||0)+i.b-i.a+1}
const ord=p.map(q=>q.file);console.log(ln);
for(const a in E)for(const b in E[a])if(ord.indexOf(b)>ord.indexOf(a))console.log('뒤로',a,'->',b,E[a][b].join(' '));
```

</details>

<details><summary>game-tools/graph.cjs (2KB)</summary>

```js
// usage: node graph.cjs <file.ts> -> 최상위 선언, 줄, 내부 의존
const ts=require('/home/user/bleach-hollow-Ascension/node_modules/typescript');const fs=require('fs');
const f=process.argv[2];const src=fs.readFileSync(f,'utf8');const sf=ts.createSourceFile(f,src,99,true);
const L=p=>sf.getLineAndCharacterOfPosition(p).line+1;
const items=[];
for(const s of sf.statements){ if(ts.isImportDeclaration(s))continue;
 let names=[];let kind=ts.SyntaxKind[s.kind];
 if(ts.isVariableStatement(s)){names=s.declarationList.declarations.map(d=>d.name.getText());kind=(s.declarationList.flags&ts.NodeFlags.Const)?'const':'LET'}
 else if(s.name)names=[s.name.text]; 
 const exp=!!(s.modifiers&&s.modifiers.some(m=>m.kind===ts.SyntaxKind.ExportKeyword));
 items.push({names,kind:kind.replace('Declaration',''),exp,a:L(s.getFullStart()),b:L(s.getEnd()),s0:L(s.getStart()),node:s,text:names.length?'':s.getText().slice(0,150)});}
const by=new Map();items.forEach(i=>i.names.forEach(n=>by.set(n,i)));
for(const it of items){const v=new Set(),t=new Set(),eager=new Set();
 (function w(n,ty,lazy){ if(ts.isIdentifier(n)&&by.has(n.text)&&by.get(n.text)!==it){const p=n.parent;
   if(!((ts.isPropertyAccessExpression(p)&&p.name===n)||(ts.isPropertyAssignment(p)&&p.name===n)||(ts.isPropertySignature(p)&&p.name===n))) {(ty?t:v).add(n.text); if(!ty&&!lazy)eager.add(n.text);}}
   const nt=ty||ts.isTypeNode(n)||ts.isInterfaceDeclaration(n)||ts.isTypeAliasDeclaration(n);
   const nl=lazy||ts.isFunctionLike(n); ts.forEachChild(n,c=>w(c,nt,nl));})(it.node,false,false);
 it.v=[...v];it.t=[...t].filter(x=>!v.has(x));it.eager=[...eager];}
if(process.argv[3]==='json'){console.log(JSON.stringify(items.map(({node,...r})=>r)))}
else for(const i of items)console.log(`${i.s0}-${i.b} ${i.exp?'E':'-'} ${i.kind} ${i.names.join(',')||'<<'+i.text+'>>'}${i.v.length?' v:'+i.v.join(','):''}${i.eager.length?' EAGER:'+i.eager.join(','):''}`);
```

</details>

<details><summary>game-tools/save-compare.ts (4KB)</summary>

```ts
// 사용: (저장소 루트에서) npx vite-node save-compare.ts <corpus.jsonl> <out.json>  — 전/후 두 트리에서 돌려 out 을 cmp
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
const T0 = 1_797_900_000_000; Date.now = () => T0;
let rs = 1; const seed = () => { rs = 12345; }; Math.random = () => { rs = (rs * 48271) % 2147483647; return rs / 2147483647; };
console.warn = () => {};
const args = process.argv.slice(-2);
const g: any = await import(pathToFileURL(process.cwd() + '/src/game.ts').href);
const md = (x: unknown) => createHash('md5').update(typeof x === 'string' ? x : JSON.stringify(x) ?? 'undefined').digest('hex').slice(0, 12);
const raws = readFileSync(args[0]!, 'utf8').split('\n').filter(Boolean);
const store = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
const tryit = (f: () => unknown) => { seed(); try { return f(); } catch (e) { return 'THROW ' + String((e as Error).message).split('\n')[0]; } };
const out: Record<string, string> = {}; const stat = { ok: 0, reject: 0, threw: 0 }; const okBy: Record<string, number> = {}; const reasons: Record<string, number> = {};
function one(id: string, text: string, fmt: unknown) {
  const a = tryit(() => g.migrateSave(JSON.parse(text)));
  const why = tryit(() => g.saveRejectReason(JSON.parse(text)));
  const st = store(); st.m.set(g.SAVE_KEY, text);
  const l: any = tryit(() => g.loadSave(st)); const err = g.lastLoadSaveError();
  let again: unknown = null, disk: unknown = null;
  if (l && typeof l === 'object') { tryit(() => g.writeSave(st, l)); disk = [...st.m]; again = tryit(() => g.loadSave(st)); }
  if (typeof a === 'string') stat.threw++; else if (a) { stat.ok++; okBy[String(fmt)] = (okBy[String(fmt)] ?? 0) + 1; } else { stat.reject++; const w = String(why).replace(/\d+/g, 'N').slice(0, 40); reasons[w] = (reasons[w] ?? 0) + 1; }
  out[id] = [md(a), md(l), String(why), String(err), md(disk), md(again)].join('|'); // 키 순서까지 본다(JSON 문자열 해시)
}
const rich: string[] = [];
raws.forEach((t, i) => { const r = JSON.parse(t); one(`c${i}`, t, r.meta.format); if (r.meta.format === g.SAVE_FORMAT_VERSION && i % 1 === 0) rich.push(t); });
rich.sort((x, y) => y.length - x.length);
const pick = [...rich.slice(0, 6), ...raws.filter((_, i) => i % Math.ceil(raws.length / 12) === 0)];
pick.forEach((t, i) => { for (let f = 85; f <= g.SAVE_FORMAT_VERSION + 1; f++) { const r = JSON.parse(t); r.meta.format = f; one(`f${i}-${f}`, JSON.stringify(r), f); } });
// 깨진 값: 칸을 하나씩 지우거나 이상한 값으로 (보정·거절 경로)
pick.slice(0, 8).forEach((t, i) => { const top = Object.keys(JSON.parse(t)); for (const k of top) for (const bad of [undefined, null, 'x', -1, [], {}]) { const r = JSON.parse(t); r[k] = bad; one(`b${i}-${k}-${JSON.stringify(bad)}`, JSON.stringify(r), 'broken'); }
  for (const p of ['shared', 'evolution', 'nest', 'build', 'runLog']) for (const k of Object.keys(JSON.parse(t)[p] ?? {})) for (const bad of [undefined, 'x', -1, {}]) { const r = JSON.parse(t); r[p][k] = bad; one(`d${i}-${p}.${k}-${JSON.stringify(bad)}`, JSON.stringify(r), 'broken'); } });
const consts = Object.keys(g).sort().map((k) => `${k}:${typeof g[k] === 'function' ? 'fn' : md(typeof g[k] === 'object' ? Object.keys(g[k]) : String(g[k]))}`);
writeFileSync(args[1]!, JSON.stringify({ exports: consts, out }, null, 1));
console.log(JSON.stringify({ corpus: raws.length, cases: Object.keys(out).length, stat, formatsOk: Object.keys(okBy).filter((k) => +k).length, formats: Object.keys(okBy).filter((k) => +k).join(','), reasons }));
```

</details>

<details><summary>game-tools/capsetup.ts (1KB)</summary>

```ts
import { appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const seen = new Set<string>();
(globalThis as any).__cap = (raw: any) => {
  try {
    const f = raw?.meta?.format; if (!(f >= 87)) return;
    const s = JSON.stringify(raw); if (s.length > 400000) return;
    const h = createHash('md5').update(s).digest('hex'); if (seen.has(h)) return; seen.add(h);
    appendFileSync('<임시>/game-cap/cap-' + process.pid + '.jsonl', s + '\n');
  } catch {}
};
```

</details>

<details><summary>game-tools/vitest.config.ts (1KB)</summary>

```ts
import base from './vite.config';
import { defineConfig, mergeConfig } from 'vitest/config';
export default defineConfig(async (e) => mergeConfig(typeof base === 'function' ? await (base as any)(e) : base, { test: { setupFiles: ['./capsetup.ts'] } }) as any);
```

</details>

<details><summary>tools/closure.cjs (4KB)</summary>

```js
// 사용: node closure.cjs <worktree> <file> <closureFn> [json]
// 클로저 안 최상위 선언마다: 줄, 종류, 가변 여부, 쓰는 함수/읽는 함수, 의존
const path=require('path');const [,,wt,file,fn,mode]=process.argv;
const ts=require(path.join(wt,'node_modules/typescript'));
const cfg=ts.parseJsonConfigFileContent(ts.readConfigFile(path.join(wt,'tsconfig.json'),ts.sys.readFile).config,ts.sys,wt);
const prog=ts.createProgram([path.join(wt,file),...cfg.fileNames.filter(f=>f.endsWith('.d.ts'))],cfg.options);
const ck=prog.getTypeChecker();const sf=prog.getSourceFile(path.join(wt,file));
const line=p=>sf.getLineAndCharacterOfPosition(p).line+1;
let F;sf.forEachChild(n=>{if(ts.isFunctionDeclaration(n)&&n.name.text===fn)F=n});
const units=[];const sym2=new Map();
const names=(b,o=[])=>{if(ts.isIdentifier(b))o.push(b);else b.elements.forEach(e=>e.name&&names(e.name,o));return o};
F.body.statements.forEach((s,i)=>{const u={i,a:line(s.getStart()),b:line(s.end),names:[],kind:ts.SyntaxKind[s.kind],node:s,uses:new Set(),writes:new Set()};
 if(ts.isFunctionDeclaration(s)){u.names=[s.name.text];u.kind='fn';sym2.set(ck.getSymbolAtLocation(s.name),{u,n:s.name.text,k:'fn'})}
 else if(ts.isVariableStatement(s)){const c=s.declarationList.flags&ts.NodeFlags.Const;
  s.declarationList.declarations.forEach(d=>names(d.name).forEach(id=>{const f=d.initializer&&(ts.isArrowFunction(d.initializer)||ts.isFunctionExpression(d.initializer));const k=c?(f?'arrow':'const'):'let';u.names.push(id.text);u.kind=k;sym2.set(ck.getSymbolAtLocation(id),{u,n:id.text,k,t:ck.typeToString(ck.getTypeAtLocation(id)).slice(0,90)})}))}
 else if(ts.isInterfaceDeclaration(s)||ts.isTypeAliasDeclaration(s)){u.names=[s.name.text];u.kind='type';sym2.set(ck.getSymbolAtLocation(s.name),{u,n:s.name.text,k:'type'})}
 else u.names=['<stmt@'+u.a+'>'];units.push(u)});
F.parameters.forEach(p=>names(p.name).forEach(id=>sym2.set(ck.getSymbolAtLocation(id),{u:null,n:id.text,k:'param'})));
const isW=id=>{let n=id,p=id.parent;while((ts.isParenthesizedExpression(p))){n=p;p=p.parent}
 if(ts.isBinaryExpression(p)&&p.left===n&&p.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&p.operatorToken.kind<=ts.SyntaxKind.LastAssignment)return true;
 if((ts.isPrefixUnaryExpression(p)||ts.isPostfixUnaryExpression(p))&&(p.operator===ts.SyntaxKind.PlusPlusToken||p.operator===ts.SyntaxKind.MinusMinusToken))return true;return false};
const R=new Map(),W=new Map();const add=(m,k,v)=>{(m.get(k)||m.set(k,new Set()).get(k)).add(v)};
for(const u of units){const v=n=>{if(ts.isIdentifier(n)){let s=ck.getSymbolAtLocation(n);if(n.parent&&ts.isShorthandPropertyAssignment(n.parent))s=ck.getShorthandAssignmentValueSymbol(n.parent);
  const d=s&&sym2.get(s);if(d&&d.u!==u){u.uses.add(d.n);if(isW(n)){u.writes.add(d.n);add(W,d.n,u.names[0])}else add(R,d.n,u.names[0])}else if(d&&d.u===u&&isW(n))add(W,d.n,u.names[0]+'(self)')}
  ts.forEachChild(n,v)};v(u.node)}
module.exports={units,sym2,R,W,sf,ts,ck,line,F};
if(require.main===module){
if(mode==='state'){for(const d of sym2.values()){if(!['let','const','param'].includes(d.k))continue;console.log(`${d.k}\t${d.n}\tL${d.u?d.u.a:'-'}\t${d.t||''}\tW:${[...(W.get(d.n)||[])].join(',')}\tR:${[...(R.get(d.n)||[])].join(',')}`)}}
else for(const u of units)console.log(`${u.a}-${u.b}\t${u.b-u.a+1}\t${u.kind}\t${u.names.join(',')}${mode==='uses'?'\t'+[...u.uses].join(','):''}`)}
```

</details>

<details><summary>tools/split-closure.cjs (18KB)</summary>

```js
#!/usr/bin/env node
// 큰 클로저 나누기 — 심볼 이름 기준 줄 단위 이동 + 참조 고치기 (동작 불변)
// 사용: node split-closure.cjs <저장소> <plan.json> [--upto N]   (원본은 HEAD 의 파일에서 읽는다 → 몇 번 돌려도 같은 결과)
const path=require('path'),fs=require('fs'),cp=require('child_process');
const [,,wt,planFile,...rest]=process.argv;const ts=require(path.join(wt,'node_modules/typescript'));
const plan=JSON.parse(fs.readFileSync(planFile,'utf8'));const upto=rest[0]==='--upto'?+rest[1]:plan.modules.length;
const {file,fn,ctx:C,ctxType,dir,prelude=[]}=plan;const mods=plan.modules.slice(0,upto);
const abs=path.join(wt,file);const src=cp.execSync(`git -C ${wt} show HEAD:${file}`,{maxBuffer:1e8}).toString();
const cfg=ts.parseJsonConfigFileContent(ts.readConfigFile(path.join(wt,'tsconfig.json'),ts.sys.readFile).config,ts.sys,wt);
const host=ts.createCompilerHost(cfg.options);const rf=host.readFile,gs=host.getSourceFile;
host.readFile=f=>path.resolve(f)===abs?src:rf(f);
host.getSourceFile=(f,l,...r)=>path.resolve(f)===abs?ts.createSourceFile(f,src,l,true):gs(f,l,...r);
const prog=ts.createProgram([abs,...cfg.fileNames.filter(f=>f.endsWith('.d.ts'))],cfg.options,host);
const ck=prog.getTypeChecker(),sf=prog.getSourceFile(abs);const warn=m=>console.error('[경고]',m);
const eol=p=>{const i=src.indexOf('\n',p);return i<0?src.length:i+1};
const names=(b,o=[])=>{ts.isIdentifier(b)?o.push(b):b.elements.forEach(e=>e.name&&names(e.name,o));return o};
const isFn=n=>n&&(ts.isArrowFunction(n)||ts.isFunctionExpression(n));
// ── 단위(문장 + 앞 주석, 줄 통째) ──
const F=sf.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text===fn);
const mk=(list,open)=>{let at=open;return list.map((node,i)=>{const end=eol(node.end),u={i,node,start:at,end,names:[],kind:'stmt'};at=end;
  if(ts.isFunctionDeclaration(node)){u.names=[node.name.text];u.kind='fn'}
  else if(ts.isInterfaceDeclaration(node)||ts.isTypeAliasDeclaration(node)){u.names=[node.name.text];u.kind='type'}
  else if(ts.isVariableStatement(node)){const c=node.declarationList.flags&ts.NodeFlags.Const;u.kind=c?(node.declarationList.declarations.every(d=>isFn(d.initializer))?'arrow':'const'):'let';
    node.declarationList.declarations.forEach(d=>names(d.name).forEach(x=>u.names.push(x.text)))}
  return u})};
const units=mk([...F.body.statements],eol(F.body.getStart()));
const imps=sf.statements.filter(ts.isImportDeclaration);
const tops=sf.statements.filter(n=>!ts.isImportDeclaration(n)&&n!==F);
const topUnit=n=>{const p=sf.statements[sf.statements.indexOf(n)-1];const s=p?eol(p.end):0;return {node:n,start:s,end:eol(n.end),names:n.name?[n.name.text]:ts.isVariableStatement(n)?n.declarationList.declarations.map(d=>d.name.text):[]}};
const topU=tops.map(topUnit);
const nameSyms=new Map();const reg=(id,info)=>nameSyms.set(ck.getSymbolAtLocation(id),info);
for(const u of units){const n=u.node;if(ts.isVariableStatement(n))n.declarationList.declarations.forEach(d=>names(d.name).forEach(id=>reg(id,{n:id.text,u,d,k:u.kind,id})));else if(u.kind!=='stmt')reg(n.name,{n:n.name.text,u,d:n,k:u.kind,id:n.name})}
F.parameters.forEach(p=>names(p.name).forEach(id=>reg(id,{n:id.text,k:'param',u:{i:-1,owner:null},d:p,id})));
const topSyms=new Map();for(const u of topU){if(u.node.name)topSyms.set(ck.getSymbolAtLocation(u.node.name),{n:u.names[0],u});else if(ts.isVariableStatement(u.node))u.node.declarationList.declarations.forEach(d=>topSyms.set(ck.getSymbolAtLocation(d.name),{n:d.name.text,u}))}
// ── 소유 모듈 정하기 ──
const idx=n=>{const i=units.findIndex(u=>u.names.includes(n));if(i<0)throw Error('이름 없음: '+n);return i};
for(const u of units)u.owner=null;for(const u of topU)u.owner=null;
mods.forEach((m,mi)=>{m.units=[];m.idx=mi;
  if(m.mode==='pure'){for(const n of m.top){const u=topU.find(x=>x.names.includes(n));if(!u)throw Error('최상위 없음: '+n);u.owner=m;if(!m.units.includes(u))m.units.push(u)}m.units.sort((a,b)=>a.start-b.start);return}
  if(m.mode==='inline'){const a=idx(m.from),b=m.until?idx(m.until):units.length;for(let i=a;i<b;i++){units[i].owner=m;m.units.push(units[i])}return}
  for(const r of m.take){const [a,b]=r.split('..');for(let i=idx(a);i<=idx(b??a);i++)if(units[i].kind!=='stmt'&&!units[i].owner&&!(m.skip||[]).some(x=>units[i].names.includes(x))){units[i].owner=m;m.units.push(units[i])}}m.units.sort((x,y)=>x.i-y.i)});
// ── 참조 모으기 ──
const refs=[];const symOf=id=>{let s=ck.getSymbolAtLocation(id);if(id.parent&&ts.isShorthandPropertyAssignment(id.parent)&&id.parent.name===id)s=ck.getShorthandAssignmentValueSymbol(id.parent);return s};
const impSyms=new Map();for(const d of imps){const c=d.importClause;if(!c)continue;if(c.name)impSyms.set(ck.getSymbolAtLocation(c.name),{d,n:c.name.text,def:true});if(c.namedBindings){if(ts.isNamespaceImport(c.namedBindings))impSyms.set(ck.getSymbolAtLocation(c.namedBindings.name),{d,n:c.namedBindings.name.text,ns:true});else c.namedBindings.elements.forEach(e=>impSyms.set(ck.getSymbolAtLocation(e.name),{d,n:e.name.text,e}))}}
const scan=(u)=>{u.refs=[];u.imps=new Map();u.tops=new Map();u.dyn=[];const v=n=>{if(ts.isIdentifier(n)){const s=symOf(n);const isT=ts.isPartOfTypeNode(n)||(()=>{let p=n;while(p.parent&&ts.isQualifiedName(p.parent))p=p.parent;return ts.isTypeReferenceNode(p.parent)||ts.isExpressionWithTypeArguments(p.parent)&&ts.isInterfaceDeclaration(p.parent.parent.parent)||ts.isTypeQueryNode(p.parent)})();
   if(s&&nameSyms.has(s))u.refs.push({id:n,d:nameSyms.get(s)});else if(s&&impSyms.has(s)){const i=impSyms.get(s);u.imps.set(i,(u.imps.get(i)??true)&&isT)}else if(s&&topSyms.has(s)&&topSyms.get(s).u!==u){const t=topSyms.get(s);u.tops.set(t,(u.tops.get(t)??true)&&isT)}
   if(n.text===C&&s&&!nameSyms.has(s))warn(`${C} 와 같은 이름: 줄 ${sf.getLineAndCharacterOfPosition(n.pos).line+1}`)}
  if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword)u.dyn.push(n.arguments[0]);if(ts.isImportTypeNode(n))u.dyn.push(n.argument.literal);
  if(n.kind===ts.SyntaxKind.ThisKeyword)warn('this 사용');ts.forEachChild(n,v)};v(u.node)};
units.forEach(scan);topU.forEach(scan);
const users=new Map();for(const u of units)for(const r of u.refs)(users.get(r.d)??users.set(r.d,new Set()).get(r.d)).add(u.owner);
const all=[...nameSyms.values()];
for(const d of all){const o=d.u.owner;d.shared=[...(users.get(d)??[])].some(x=>x!==o);d.onCtx=d.shared;d.state=d.k==='let'&&d.shared;
  if(d.u.owner&&d.u.owner.mode==='hoist'&&(d.k==='let'||d.k==='const')&&d.d.initializer){const t=d.d.initializer;let call=false;const v=n=>{if(isFn(n))return;if(ts.isCallExpression(n)||ts.isNewExpression(n)&&!/^(Set|Map|WeakMap)$/.test(n.expression.getText())||(ts.isIdentifier(n)&&nameSyms.has(symOf(n))))call=true;ts.forEachChild(n,v)};v(t);if(call)warn(`${d.n}: 초기값이 순수하지 않다 — ${t.getText().slice(0,80)}`)}}
const inline=mods.filter(m=>m.mode==='inline');
// 미리 풀어 쓸 수 있는 상수: prelude(hoist) / 앞 구간의 const·함수(inline)
const pre=(m,d)=>{if(!m||m.mode==='pure'||d.k==='let')return false;if(d.k==='param')return true;if(m.mode==='hoist')return prelude.includes(d.n);
  const first=m.units[0].i;return d.u.i<first&&d.u.owner!==m};
// ── 구간 안에서 '끝에 한꺼번에 싣기' 가 늦는 심볼 찾기 (inline): 구간 문장이 바로 부르는 앞 구간 함수가 그 심볼을 읽는가 ──
const reach=u0=>{const seen=new Set(),st=[u0],out=new Set();while(st.length){const u=st.pop();for(const r of u.refs){out.add(r.d);if((r.d.k==='fn'||r.d.k==='arrow')&&!seen.has(r.d.u)){seen.add(r.d.u);st.push(r.d.u)}}}return {ds:out,fns:seen}};
const early=new Set();for(const m of inline)for(const u of m.units){if(u.kind==='fn'||u.kind==='arrow')continue;const {fns}=reach(u);for(const f of fns)if(f.owner!==m)for(const r of f.refs)if(r.d.u.owner===m&&r.d.k!=='let'&&r.d.u.i<u.i)early.add(r.d)}
// ── 글자 고치기 ──
const relUp=p=>p.startsWith('./')?path.posix.relative(dir,path.posix.join(path.posix.dirname(file),p)).replace(/^(?!\.)/,'./'):p.startsWith('../')?path.posix.relative(dir,path.posix.join(path.posix.dirname(file),p)):p;
const need=new Map(); // 모듈 → prelude 이름
const rewrite=(u,m)=>{const e=[];
  if(m)for(const a of u.dyn)e.push([a.getStart()+1,a.end-1,relUp(a.text)]);
  for(const {id,d} of u.refs){const decl=d.id===id;
    if(decl)continue;const same=d.u.owner===m;let use=null;
    if(d.state)use=`${C}.${d.n}`;else if(!same){if(pre(m,d)){(need.get(m)??need.set(m,new Set()).get(m)).add(d)}else if(!(m===null&&d.k==='param'))use=`${C}.${d.n}`}
    if(use)e.push([id.getStart(),id.end,ts.isShorthandPropertyAssignment(id.parent)?`${d.n}: ${use}`:use])}
  if(u.kind==='let'){const ds=u.node.declarationList.declarations;const st=ds.map(d=>nameSyms.get(ck.getSymbolAtLocation(d.name))?.state);if(st.some(Boolean)){if(ds.length>1)throw Error('한 줄 여러 let: '+u.names);const d=ds[0];e.push([u.node.getStart(),d.initializer?d.initializer.getStart():u.node.end,d.initializer?`${C}.${d.name.text} = `:`${C}.${d.name.text} = undefined;`])}}
  let t=src.slice(u.start,u.end);for(const [a,b,x] of e.sort((p,q)=>q[0]-p[0]))t=t.slice(0,a-u.start)+x+t.slice(b-u.start);
  const pub=u.names.map(n=>[...nameSyms.values()].find(d=>d.u===u&&d.n===n)).filter(d=>d&&d.onCtx&&d.k!=='let'&&d.k!=='type'&&(m===null?d.k!=='fn':early.has(d)));
  if(pub.length)t=t.replace(/\n?$/,'\n')+`  ${pub.map(d=>`${C}.${d.n} = ${d.n};`).join(' ')}\n`;
  return t};
const importText=(entries,mapPath)=>{const by=new Map();for(const [i,isT] of entries)(by.get(i.d)??by.set(i.d,[]).get(i.d)).push([i,isT]);
  return [...by].sort((a,b)=>a[0].pos-b[0].pos).map(([d,l])=>{const p=mapPath(d.moduleSpecifier.text);const allT=d.importClause.isTypeOnly||l.every(([i,t])=>t||i.e?.isTypeOnly);
    const ns=l.find(([i])=>i.ns||i.def);if(ns)return src.slice(d.getStart(),d.end).replace(d.moduleSpecifier.text,p);
    const order=d.importClause.namedBindings.elements;const s=order.filter(e=>l.some(([i])=>i.e===e)).map(e=>{const [,t]=l.find(([i])=>i.e===e);const raw=e.getText().replace(/^type /,'');return !allT&&(e.isTypeOnly||t)?'type '+raw:raw});
    return `import ${allT?'type ':''}{ ${s.join(', ')} } from '${p}';`}).join('\n')};
const gather=us=>{const I=new Map(),T=new Map();for(const u of us){for(const [i,t] of u.imps)I.set(i,(I.get(i)??true)&&t);for(const [i,t] of u.tops)T.set(i,(T.get(i)??true)&&t)}return{I,T}};
const topImports=(T,from,self)=>{const by=new Map();for(const [t,isT] of T){const o=t.u.owner;if(o===self)continue;if(!o){if(from!=='core')throw Error(`최상위 ${t.n} 을 먼저 pure 로 옮겨야 한다`);continue}(by.get(o)??by.set(o,[]).get(o)).push([t.n,isT||/Interface|TypeAlias/.test(ts.SyntaxKind[t.u.node.kind])])}
  return [...by].map(([o,l])=>{const allT=l.every(x=>x[1]);return `import ${allT?'type ':''}{ ${l.map(([n,t])=>t&&!allT?'type '+n:n).join(', ')} } from '${from==='core'?'./'+path.posix.relative(path.posix.dirname(file),dir)+'/':'./'}${o.name}';`}).join('\n')};
const outDir=path.join(wt,dir);fs.rmSync(outDir,{recursive:true,force:true});fs.mkdirSync(outDir,{recursive:true});
const stat=[];const write=(p,t)=>{t=t.replace(/\n{3,}/g,'\n\n');fs.writeFileSync(path.join(wt,p),t);stat.push([p,t.split('\n').length-1])};
const cap=s=>s[0].toUpperCase()+s.slice(1);
for(const m of mods){const {I,T}=gather(m.units);let body;
  if(m.mode==='pure'){body=m.units.map(u=>{let t=rewrite({...u,refs:[],kind:'x'},m);const k=u.node.getStart()-u.start;return /^export\b/.test(t.slice(k))?t:t.slice(0,k)+'export '+t.slice(k)}).join('');
    write(`${dir}/${m.name}.ts`,`// ${m.doc}\n${importText(I,relUp)}\n${topImports(T,'mod',m)}\n\n${body.replace(/^\n+/,'')}`);continue}
  const txt=m.units.map(u=>rewrite(u,m)).join('');const pub=all.filter(d=>d.u.owner===m&&d.onCtx&&d.k!=='let'&&d.k!=='type'&&!early.has(d)).map(d=>d.n);m.pub=pub;
  const nd=[...(need.get(m)??[])].map(d=>d.n);
  m.text=`${nd.length?`  const { ${nd.join(', ')} } = ${C};\n`:''}${txt.replace(/^\n+/,'')}${pub.length?`  Object.assign(${C}, { ${pub.join(', ')} } satisfies Partial<${ctxType}>);\n`:''}`;
  write(`${dir}/${m.name}.ts`,`// ${m.doc}\n${importText(I,relUp)}\n${topImports(T,'mod',m)}\nimport type { ${ctxType} } from './ctx';\n\nexport function install${cap(m.name)}(${C}: ${ctxType}): void {\n${m.text}}\n`)}
// ── ctx 타입 ──
const libName=new Set();for(const f of prog.getSourceFiles())if(f.fileName.includes('/typescript/lib/'))f.statements.forEach(n=>n.name&&libName.add(n.name.text));
const findDecl=x=>prog.getSourceFiles().filter(f=>!f.fileName.includes('node_modules')&&f.statements.some(n=>(ts.isInterfaceDeclaration(n)||ts.isTypeAliasDeclaration(n)||ts.isClassDeclaration(n)||ts.isEnumDeclaration(n))&&n.name?.text===x&&n.modifiers?.some(k=>k.kind===ts.SyntaxKind.ExportKeyword))).map(f=>f.fileName);
const live=mods.some(m=>m.mode!=='pure');
if(live){const fl=ts.TypeFormatFlags.NoTruncation|ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope|ts.TypeFormatFlags.WriteArrowStyleSignature;const I=new Map(),T=new Map(),extra=new Map();const rows=[];
  const byName=new Map([...impSyms.values()].map(i=>[i.n,i])),topBy=new Map([...topSyms.values()].map(t=>[t.n,t]));
  for(const d of all.filter(d=>d.onCtx||[...need.values()].some(s=>s.has(d)))){let t=d.d.type&&d.k!=='fn'?d.d.type.getText():ck.typeToString(d.k==='let'?ck.getWidenedType(ck.getTypeAtLocation(d.id)):ck.getTypeAtLocation(d.id),F,fl);
    t=t.replace(/import\("([^"]+)"\)\.(\w+)/g,(_,p,n)=>{let r=path.posix.relative(path.join(wt,dir),p);if(!r.startsWith('.'))r='./'+r;(extra.get(r)??extra.set(r,new Set()).get(r)).add(n);return n});
    const tf=ts.createSourceFile('t.ts',`type X=${t}`,ts.ScriptTarget.Latest,true);const v=n=>{const q=ts.isTypeReferenceNode(n)?n.typeName:ts.isTypeQueryNode(n)?n.exprName:null;if(q){let r=q;while(ts.isQualifiedName(r))r=r.left;const x=r.text;if(byName.has(x))I.set(byName.get(x),true);else if(topBy.has(x))T.set(topBy.get(x),true);else if(!libName.has(x)){const c=findDecl(x);if(c.length!==1)warn(`타입 ${x} 선언 ${c.length}곳`);if(c[0]){let r=path.posix.relative(path.join(wt,dir),c[0]).replace(/(\/index)?(\.d)?\.ts$/,'');if(!r.startsWith('.'))r='./'+r;(extra.get(r)??extra.set(r,new Set()).get(r)).add(x)}}}ts.forEachChild(n,v)};v(tf);
    rows.push([d,`  ${d.n}: ${t};`])}
  const groups=[...new Set(rows.map(r=>r[0].u.owner))];
  const body=groups.map(g=>`  // ── ${g?g.name+'.ts':path.basename(file)+' (뼈대)'} ──\n`+rows.filter(r=>r[0].u.owner===g).map(r=>r[1]).join('\n')).join('\n');
  write(`${dir}/ctx.ts`,`// ${plan.ctxDoc}\n${importText(I,relUp)}\n${topImports(T,'mod',{})}\n${[...extra].map(([p,s])=>`import type { ${[...s].join(', ')} } from '${p}';`).join('\n')}\n\nexport interface ${ctxType} {\n${body}\n}\n`)}
// ── 남은 뼈대 ──
const coreU=units.filter(u=>!u.owner);let out='';const inst=mods.filter(m=>m.mode==='hoist').map(m=>`  install${cap(m.name)}(${C});\n`).join('');
const params=F.parameters.flatMap(p=>names(p.name)).map(n=>n.text);
let coreBody=live?`  const ${C} = { ${params.join(', ')} } as unknown as ${ctxType}; // 나눈 파일들이 같이 쓰는 상태·함수 (${dir}/ctx.ts)\n`:'';
const done=new Set();if(inst&&!plan.installAfter)coreBody+=inst;
for(const u of units){if(u.owner){if(u.owner.mode==='inline'&&!done.has(u.owner)){done.add(u.owner);coreBody+=`  install${cap(u.owner.name)}(${C});\n`}continue}coreBody+=rewrite(u,null);if(inst&&u.names.includes(plan.installAfter))coreBody+=`  // 화면 묶음 붙이기 — 함수만 올려 두고 부르는 순서는 아래 그대로\n${inst}`}
const fnPub=all.filter(d=>!d.u.owner&&d.k==='fn'&&d.onCtx).map(d=>d.n);if(fnPub.length)coreBody=coreBody.replace('\n',`\n  Object.assign(${C}, { ${fnPub.join(', ')} } satisfies Partial<${ctxType}>);\n`);
const coreTop=topU.filter(u=>!u.owner);const {I,T}=gather([...coreU,...coreTop,{imps:new Map(),tops:new Map()}]);
F.parameters.forEach(p=>{const u={node:p};scan(u);u.imps.forEach((t,i)=>I.set(i,(I.get(i)??true)&&t));u.tops.forEach((t,i)=>T.set(i,(T.get(i)??true)&&t))});
const reexp=mods.filter(m=>m.mode==='pure').map(m=>{const ex=m.units.filter(u=>/^export\b/.test(src.slice(u.node.getStart(),u.node.end)));if(!ex.length)return '';const ty=ex.filter(u=>/Interface|TypeAlias/.test(ts.SyntaxKind[u.node.kind])).flatMap(u=>u.names),va=ex.filter(u=>!/Interface|TypeAlias/.test(ts.SyntaxKind[u.node.kind])).flatMap(u=>u.names);return `export { ${[...va,...ty.map(n=>'type '+n)].join(', ')} } from './${path.posix.relative(path.posix.dirname(file),dir)}/${m.name}';\n`}).join('');
const side=imps.filter(d=>!d.importClause).map(d=>d.getText()).join('\n');const base='./'+path.posix.relative(path.posix.dirname(file),dir)+'/';
const headC=src.slice(0,imps[0].getStart());
const fHead=src.slice(eol(sf.statements[sf.statements.indexOf(F)-1].end),eol(F.body.getStart()));
write(file,`${headC}${importText(I,p=>p)}\n${side?side+'\n':''}${topImports(T,'core',null)}\n${live?`import type { ${ctxType} } from '${base}ctx';\n`:''}${mods.filter(m=>m.mode!=='pure').map(m=>`import { install${cap(m.name)} } from '${base}${m.name}';\n`).join('')}\n${reexp}${coreTop.map(u=>src.slice(u.start,u.end)).join('')}${fHead}${coreBody}}\n${src.slice(eol(F.end))}`);
for(const [p,n] of stat)console.log(String(n).padStart(5),p);
console.log('ctx 항목',all.filter(d=>d.onCtx).length,'· 상태(let)',all.filter(d=>d.state).map(d=>d.n).join(' '));if(early.size)console.log('바로 싣는 심볼',[...early].map(d=>d.n).join(' '));
```

</details>

<details><summary>tools/plan-app.json (3KB)</summary>

```json
{"file":"src/ui/app.ts","fn":"startApp","ctx":"ctx","ctxType":"AppCtx","dir":"src/ui/app","installAfter":"root","prelude":["testOn","store","nav","dev","root"],
"ctxDoc":"앱 상태 묶음: startApp 이 만들어 화면 묶음 파일들에 넘긴다. 바뀌는 상태는 반드시 ctx.이름 으로 읽고 쓴다(값을 따로 들고 있지 않는다)",
"modules":[
{"name":"labels","mode":"pure","doc":"startApp 밖 도우미: 트랙 종족 설정 · 전투 기반 · 칭호 이름 · 자동 진행 멈춤 문구","top":["trackFaction","battleBasis","titleLabel","AUTO_STOP_TEXT","AUTO_STOP_CARE","ROOM_PREDECODE_DELAY_MS"]},
{"name":"chrome","mode":"hoist","doc":"화면 바깥 틀: 방랑 상인·모서리 칩, 튜토리얼 건너뛰기 버튼, 세로 회전 멈춤, 처음 화면 확인, 뒤로 가기 덫","take":["WCHIP_TAP..goWanderer","TUTORIAL_SKIP_SCREENS..tickTutorialSkip","rotate..tryArmBackTrap"]},
{"name":"arena","mode":"hoist","doc":"테스트 모드 · 수련장 전투 · 등급전 · 승급전","take":["lastPractice..lastArena","renderTest..runAscensionBattle"]},
{"name":"special","mode":"hoist","doc":"특수 던전: 탑 · 토벌(레이드) · 매일 던전 · 보스 러시","take":["specialTab..startSpecialRun","towerBattle..runTower"]},
{"name":"growth","mode":"hoist","doc":"성장 화면: 붕옥 · 융합 · 훈련 · 환생","take":["renderHogyoku..doRebirth"]},
{"name":"help","mode":"hoist","doc":"도움말 · 안내 다시 보기 · 설정 열기 · 슬롯 설정 묶기","take":["saveProgress..reloadSlot"]},
{"name":"title","mode":"hoist","doc":"처음 화면 · 슬롯 · 종족·이름 고르기 · 슬롯 들어가기 · 클라우드 막기/로그인 창","take":["CLOUD_BLOCKED_SESSION_KEY..showLoginGate","titleScreen..enterSlot"]},
{"name":"tutorial","mode":"hoist","doc":"둥지 안내 흐름: 회복 · 홈 안내 · 기능 해금 · 방랑 상인·장비 안내 · 탄생 연출","take":["guideOpen..runBirth"]},
{"name":"adventure","mode":"hoist","doc":"모험 출발: 빈사·체력 낮음 확인 · 챕터 맵 · 모험 준비 · 무한 모험","take":["askDying..storyDepartOpts"]},
{"name":"expedition","mode":"hoist","doc":"원정 진행: 전투 소모품 · 첫 튜토리얼 원정 · 이어 하기 · 원정 전투 · 걷기 화면","take":["sideBattleParams..expBattleItemOpts","startTutorialRun..showExpedition"]},
{"name":"expeditionEnd","mode":"hoist","doc":"원정 끝: 돌파 · 펫 알림 · 진화 컷 · 정산 · 자동 다시 출발 · 결과 화면","take":["breakthroughScreen..prepareExpeditionEnd"]},
{"name":"room","mode":"hoist","doc":"둥지 방 · 온천 · 시장 · 월드맵","take":["resumeNote..absence","idleReport..skinUnlockOpen","nestScreen..renderRoom"]}
]}
```

</details>

<details><summary>tools/plan-battle.json (2KB)</summary>

```json
{"file":"src/ui/battleView.ts","fn":"battleView","ctx":"ctx","ctxType":"BattleCtx","dir":"src/ui/battle",
"ctxDoc":"전투 화면 한 판의 묶음: battleView 가 만들어 구간 파일들에 순서대로 넘긴다. 바뀌는 상태와 뒤 구간 것은 ctx.이름 으로만 쓴다",
"modules":[
{"name":"types","mode":"pure","doc":"battleView 옵션 타입 · 소모품 재촉 기준","top":["ITEM_URGE_HP","BattleViewBaseOptions","BattleExit","BattleViewOptions"]},
{"name":"text","mode":"pure","doc":"전투 화면 글자: 블록 이름·줄임말, 사건 → 로그 줄, 수치 칩","top":["AUTO_RESULT_MS","gearActiveText","blockName","blockAbbr","eventBlockLabel","elemText","LogLine","catWord","eventLine","safeStorage","statusChip","setMeterValue"]},
{"name":"stage","mode":"inline","doc":"구간 1 — 무대: 적·나 몸, 체력 막대, 처형선, 펫, 로그·이펙트 층","from":"bf","until":"tray"},
{"name":"panel","mode":"inline","doc":"구간 2 — 스킬창·해방·막기·소모품 버튼, 위 막대, 화면 조립(app)","from":"tray","until":"overlayEl"},
{"name":"script","mode":"inline","doc":"구간 3 — 덮개 창 · 튜토리얼 · 각본 전투 · 블록 바 방향","from":"overlayEl","until":"unregPause"},
{"name":"pause","mode":"inline","doc":"구간 4 — 일시정지 창 · 뒤로 · 앱 이탈·회전 멈춤","from":"unregPause","until":"lines"},
{"name":"react","mode":"inline","doc":"구간 5 — 로그·피해 숫자·번쩍임·엔진 사건 → 연출(react)","from":"lines","until":"down"},
{"name":"draw","mode":"inline","doc":"구간 6 — 블록 바(drawTray)·수치(drawHud) 그리기","from":"down","until":"queue"},
{"name":"input","mode":"inline","doc":"구간 7 — 누름·끌기·키보드 입력 → 엔진 입력 줄(queue)","from":"queue","until":"ended"},
{"name":"loop","mode":"inline","doc":"구간 8 — 결과 창 · 프레임 루프 · 조우 연출 · 자동 진행 잠금","from":"ended"}
]}
```

</details>
