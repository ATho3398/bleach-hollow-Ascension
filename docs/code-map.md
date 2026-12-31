# 코드 지도 — 무엇을 고치려면 어느 파일

먼저 이 표에서 파일을 고르고 그 파일만 읽는다. 새 코드는 진입점이 아니라 아래 폴더의 맞는 파일에 넣는다(한 파일 600줄 이하).

## 화면 (`src/ui/`)

진입점(`app.ts`·`battleView.ts`·`attackFx.ts`·`expeditionView.ts`·`lcdScreens.ts`)은 얇다: 다른 파일은 계속 진입점에서 import 하고, 내용은 폴더 안에 있다.

### 화면 흐름 — `src/ui/app/` (진입점 `app.ts`)

| 고칠 것 | 파일 |
|---|---|
| 처음 화면·세이브 슬롯·종족·이름·설정 열기 | `title.ts` |
| 방·온천·시장·월드맵 | `home.ts` |
| 붕옥·융합·수련·환생·출발 전 확인 | `growth.ts` |
| 모험 카드 2장·챕터 맵·모험 배치·무한 모험 | `adventure.ts` (화면 = `src/ui/adventureHubView.ts` 카드 · `chapterMapView.ts` 챕터 맵 · `departWindow.ts` 출발 창 틀·무한 모험 창 · 카드 부품 `src/ui/bha/hubCard.ts`) |
| 탑·요일던전·보스전·레이드 | `special.ts` |
| 첫 모험·이어 하기·모험 중 전투 열기 | `battle.ts` |
| 모험 걷기 열기·진화 연출·결산 | `expedition.ts` |
| 승급전 | `rank.ts` |
| 아란칼화·만해 구상화 도전(설명 창·필드·전투·결과) | `ascension.ts` (규칙 = `src/engine/ascensionTrial.ts` · 세이브 = `src/game/ascensionTrial.ts` · 필드 화면 = `src/ui/ascensionTrialView.ts`·`src/ui/bha/trial.css` · 글·그림 = 종족 설정 `ascension.trial` · 세기 = balance `ascension.trial`) |
| 테스트 모드·수련장 훈련 인형 | `testArena.ts` |
| 미니게임 피하기 = 수련 강화 (확인·비용·승패 `trainingUpgrade.ts`, 규칙 `src/engine/minigame/dodge.ts` · 화면 `src/ui/dodgeGame.ts`·`bha/dodge.css` · 겉모습 `src/data/minigames/dodge.json`) | `trainingUpgrade.ts`·`testArena.ts` |
| 홈 도입·해금 안내·도움말 | `guides.ts` |
| 튜토리얼 회복 안내 / 건너뛰기 버튼 | `recover.ts` / `tutorialSkip.ts` |
| 저장·모험 중단 알림 / 클라우드·한 기기만 | `save.ts` / `cloud.ts` |
| 뒤로 버튼·화면 돌림 | `back.ts` |
| 화면 열기·재화 칩 / 놀던 시간·대기 보상 | `shell.ts` / `life.ts` |
| 저장소·화면 스택 / 켜는 순서 끝 | `core.ts` / `boot.ts` |
| 짧은 표기 | `labels.ts` |

### 전투 화면 — `src/ui/battle/` (진입점 `battleView.ts`)

| 고칠 것 | 파일 |
|---|---|
| 무대: 이름·상태 칩·체력 줄·몸 그림·펫 만들기 | `field.ts` |
| 아래 판·위 줄: 해방·막기·소모품·시간 만들기 | `panel.ts` |
| 체력·게이지·칩 값 그리기 | `hud.ts` |
| 블록 칸 그리기 | `tray.ts` |
| 누르기·끌기·단축키 | `input.ts` |
| 전투 사건 → 소리·숫자·연출 | `react.ts` |
| 숫자 띄우기·번쩍임 | `floats.ts` |
| 전투 튜토리얼 각본·안내 카드 | `script.ts` |
| 일시정지·앱 이탈 | `pause.ts` |
| 진행 고리·승패 창·조우 띠 | `loop.ts` |
| 블록 이름(고유 블록·크게 뜨는 이름 `ownBlockName`·`bigSkillName`)·기록 줄 글 / 옵션 타입 | `text.ts` / `options.ts` |

### 공격 연출 — `src/ui/attack/` (진입점 `attackFx.ts`)

| 고칠 것 | 파일 |
|---|---|
| 어떤 사건에 어떤 이펙트 | `cue.ts` |
| 타격 시각·동작 길이 | `timing.ts` |
| 돌진·맞음 계획 / 공격 줄 세우기 | `plan.ts` / `queue.ts` |
| 이펙트 하나 띄우기 / 공격 한 번 재생 | `spawn.ts` / `run.ts` |
| 크게 뜨는 이름을 두 몸 사이에 맞추기 (체인 수 아래 줄·글자 단계) | `nameFit.ts` |
| 이펙트가 '닿는 순간' 표·타격에 맞춰 미리 시작하기 (새 이펙트를 넣으면 여기 시각도) | `contact.ts` |
| 전투 화면이 부르는 조작 / 타입·도형 | `driver.ts` / `types.ts` |

### 모험 걷기 — `src/ui/expedition/` (진입점 `expeditionView.ts`)

| 고칠 것 | 파일 |
|---|---|
| 걷기 시계·멈춤·전투로 넘어감 | `clock.ts` |
| 한 칸 걷기·도착한 칸 처리 | `steps.ts` |
| 위 상태 줄·걷는 그림 / 상태 칩 | `hud.ts` / `statChip.ts` |
| 숫자·막대 다시 그리기·미로 지도 | `paint.ts` |
| 갈림길·바퀴 끝 창 / 보물 상자·사건 창 | `sheets.ts` / `chest.ts` |
| 특수 방(타일 `room-*`) 고르기 버튼 — 규칙은 `src/engine/expedition/featureRoom.ts` | `featureChoices.ts` |
| 일시정지 창·모험 중단·가방 버튼 | `pause.ts` |
| 뒤로·첫 그리기 / 옵션·빠르기 | `start.ts` / `options.ts` |

### 상태·가방 — `src/ui/lcd/` (진입점 `lcdScreens.ts`)

| 고칠 것 | 파일 |
|---|---|
| 상태 화면(능력치·둥지·초월자 판) | `care.ts` |
| 가방 탭·장비 칸 | `chest.ts` |
| 장비 비교 창 / 끼면 바뀌는 전투력 셈 / 자동 착용 조합 고르기 | `src/ui/gearCompare.ts` / `src/gearPower.ts` / `src/autoEquip.ts` |
| 착용 화면 공용 부품(칸·착용할 칸 고르기·바둑판·끌기·착용/해제/비교 버튼·비교 줄) / 비교 창 틀 | `src/ui/bha/wear.ts` / `src/ui/bha/compareBox.ts` |
| 각인석 착용 화면 / 펫 화면 / 펫 공통 특성 상세·비교 | `src/ui/engraveWear.ts` / `src/ui/petView.ts` / `src/ui/petTraitPick.ts` |
| 소모품·재료·입장권 목록 / 갈래·카드 설명 | `items.ts` / `bagGroups.ts` |
| 물건 창·쓰기 연출 | `openItem.ts` |
| 특성 칸·펫 스킨 카드 | `traitLines.ts` |

### 나눈 화면 코드의 규칙

- `ctx.ts` = 그 화면이 함께 쓰는 값·함수의 타입. 여러 파일이 쓰는 `let` 은 `ctx.이름` 으로 읽고 쓴다. 한 파일만 쓰면 그 파일 안에 둔다.
- `install*`(app) · `setup*`(그 밖) 을 부르는 순서는 진입점에 있다. 타이머·이벤트가 걸리는 순서이므로 바꾸지 않는다.
- `setup*` 본문이 도는 동안에는 뒤 파일이 채우는 `ctx` 값을 읽지 않는다(누른 뒤 도는 함수 안에서는 괜찮다).
- 소스 글자를 보는 테스트는 `tests/helpers/uiSource.ts` 의 `uiSource('app')`(전체 글)·`uiFiles('app')`(파일 목록)를 쓴다. 폴더에 새 파일을 만들면 저절로 들어간다.

## 엔진·밸런스·점검 도구 (C.946)

원래 경로(`src/game.ts`·`src/engine/combat/combat.ts`·`src/config/balance.ts`·`scripts/balance.ts`)는 **입구**로 남아 있다.

- 다른 파일은 입구에서 import 한다. 나눈 폴더 안 파일끼리는 서로 직접 import 하고, 입구를 import 하지 않는다(순환 방지).
- 새 함수를 밖에서 쓰려면 그 함수가 있는 파일에서 `export` 하고 입구의 목록에도 이름을 더한다.
- 소스를 글자로 읽는 테스트는 `tests/helpers/splitSource.ts` 의 `readSplit(입구 경로)` 를 쓴다(입구 + 나눈 파일 전부).
- 함수 이름을 알면 이 표 대신 `grep -rn "function 이름" src/game src/engine/combat/core` 가 빠르다.

## 게임 상태·세이브 — `src/game/` (입구 `src/game.ts`)

**세이브 형식을 올릴 때**: `types.ts` 구조 → `version.ts` 번호 → `migrations.ts` 표 맨 끝에 한 칸(변환이 길면 `migrateItems.ts`·`migrateTracks.ts` 에 함수) → 필요하면 `sanitize.ts`·`account.ts` 보정.

| 고칠 것 | 파일 | 대표 함수 |
|---|---|---|
| 계정 공용 상태(지갑·가방·치장·상점)와 도감·탑·미로 기억·붕옥 상태의 새 값과 읽을 때 보정 | `account.ts` | sanitizeTower · sanitizeMazeMemory · rememberMaze · emptyHogyokuTracks |
| 진행 중 원정 이어 하기 — 읽기·전투 되돌리기·깨진 저장 기록 | `activeExpedition.ts` | resumeWindowMs · markBattleEntry · restoreBattleEntry · restartBattleOnResume |
| 둥지 돌봄 — 먹이기·쓰다듬기·쇠약·빈사·사망·쉬는 동안 | `care.ts` | foodReactionFor · feedNest · isFullyFed · careClockOf |
| 새 세이브·새 트랙 만들기 | `create.ts` | newSaveMeta · newTileStock · referenceTileStock · newSaveData |
| 진화 — 판정·대기·취소·실행·숨은 모습 | `evolution.ts` | firstEvolutionGated · evolutionWaitsForChapter · evolutionReady · evolutionCancelAllowed |
| 원정이 끝났을 때 정산 — recordExpedition 과 드롭·펫·장비·보스 첫 처치 | `expedition.ts` | RecordExpeditionOptions · spendBranchTiles · grantMazeSupplies · recordExpedition |
| 합체(초월) — 조건·미리보기·실행·초월자 트랙 이어받기 | `fusion.ts` | trackIsTopRank · fusionInputOf · fusionGate · fusionPreview |
| 붕옥 — 등장·공명·드롭·개발(강화)·트랙 열기와 전환 | `hogyoku.ts` | checkTrackOpen · switchTrack · checkResonance · rollHogyokuDrops |
| 대기 보상 — 쌓기·받기·시간 넘기기·안내 끝내기 | `idle.ts` | finishGuide · fastForward · sanitizeIdlePending · IdleAccrual |
| 초월자 키트 — 방식 전환·블록 강화·전투 기준 | `kit.ts` | combatBasisFor · basisChoices · combatFactionIdOf · switchCombatBasis |
| 세이브 읽기 전체 과정 migrateSave — 형식 변환 뒤 보정, 거절 사유 | `migrate.ts` | StorageLike · migrateSave · lastLoadSaveError · saveRejectReason |
| 형식 변환: 음식·스킨·무기·각인·장비·펫 | `migrateItems.ts` | replaceRemovedFood · migrateSkinUnlocks · migrateWeaponDrops · migratePetUps |
| 형식 변환: 옛 단계 외형·특수 바스트로데·도감 외형 | `migrateLooks.ts` | remapSpecialVastoId · migrateTierLooks · migrateFormLooks · migrateSpecialVasto |
| 형식 변환: 블록·진화·초월자·능력치·원정 저장 | `migrateTracks.ts` | migrateRetiredKindBlocks · settleOldBranchExpedition · migrateEvolutionCancel · migrateDailyDungeon |
| 형식 변환 표 SAVE_MIGRATIONS — N → N+1 한 단계씩 (새 형식은 맨 끝에 추가) | `migrations.ts` | SAVE_MIGRATIONS · runSaveMigrations |
| 환생 | `rebirth.ts` | performRebirth |
| 칭호·등급전·승급(해방)·수련·탑 결과 기록 (칭호 조건 글 = `src/titleText.ts`) | `records.ts` | checkTitles · rankChallenge · recordRankBattle · ascensionAccess |
| 맡겨 두는 수련 — 시작·그만두기·회마다 정산·모험 잠금·수련 강화 비용 (배분·시간·미리보기 계산 = `src/engine/training/timed.ts`, 화면 = `src/ui/trainingView.ts`·`trainingTimer.ts`·`roomTraining.ts`) | `training.ts` | startTraining · settleTraining · battleBlock |
| 부활 | `revive.ts` | performRevive |
| 런 로그 기록 도우미 — 홈 회복·온천·상태 변화·전투 기록 | `runLogs.ts` | logHomeHeal · logSpaEnd · logVital · recordBattle |
| 세이브 읽을 때 값 보정 — 트랙·진화·돌봄·붕옥·치장 (형식 변환과 따로) | `sanitize.ts` | stripStability · sanitizeIdentities · sanitizeSlotSettings · repairRunLog |
| 무기 스킨(가진 무기·끼우기) | `weaponSkin.ts` | ownedWeaponSkins · bodyWeaponOf · equipWeaponSkin |
| 치장·스킨 입기, 시작 모습, 캐릭터 이름·성별 | `skins.ts` | artTierIndexOf · claimSkinUnlocks · setIdentity · needsIdentity |
| 특수던전(요일던전·레이드·보스 러시) 입장·정산 | `special.ts` | specialState · specialKeyOf · dailyAvailable · enterSpecial |
| 타일 합성·덱 보정 | `tiles.ts` | synthesizeTile · synthRandomPool · synthPreview · synthesizeTiles |
| 트랙(캐릭터·초월자) 다루기 — 목록·이름·규칙·난이도 ★·챕터 보스 판정 | `tracks.ts` | maxTierReached · sanitizeDifficulty · streakFor · settleStreak |
| 튜토리얼 진행 판정·목표 보상·도감 보상 | `tutorial.ts` | TutorialGrant · claimTutorialGoals · DexGrant · dexCounts |
| 세이브 데이터 구조 — SaveData·TrackData·SharedState 등 타입과 트랙 필드 목록 | `types.ts` | SaveData · SharedState · HogyokuState |
| 기능 해금(타일·펫·장비·무기)과 해금 선물·펫 칸 | `unlocks.ts` | tilesUnlocked · grantStarterTiles · unlockProgressOf · checkUnlocks |
| 해금 전에 못 받은 첫 보상 소급 (GDD 10절) | `retroRewards.ts` | settleRetroRewards · grantOwedGear |
| 여러 파일이 같이 쓰는 작은 도구 (값 검사·복사·반올림) | `util.ts` | nonNegInt · r2 · statBonusOf · jsonClone |
| 세이브 형식 번호·형식 이력·읽을 수 있는 최소 형식·세이브 키 | `version.ts` | SAVE_FORMAT_VERSION · MIN_LOADABLE_SAVE_FORMAT · LEGACY_MIGRATION_FLOOR · saveFormatGate |
| 떠돌이 상인(우라하라) 만남·만료 | `wanderer.ts` | settleWanderer · wandererHere · expireWanderer · meetWanderer |

## 전투 엔진 — `src/engine/combat/core/` (입구 `src/engine/combat/combat.ts`)

진화체 고유 능력은 `../evoUnique.ts`, 4단계 특성은 `../trait4.ts`, 뽑기 상점 탈착 특성의 조건부 효과는 `../detachFx.ts`(측정 `scripts/detach-sim.ts`), 봇은 `../bot.ts` 그대로.

| 고칠 것 | 파일 | 대표 함수 |
|---|---|---|
| 평타·펫 공격·육체 블록 | `attack.ts` | extraBasicAttack · basicAttack · petAttack · petBuffTick |
| 전투 공통 상수·id·작은 판정 (밸런스 줄임말 CX·EL·LB·BP, 틱·체인·속성 피해 표) | `base.ts` | CX · EL · LB · BP |
| 회피와 반격 자세 | `counter.ts` | evaded · counterIfStance |
| 전투 만들기 createCombat | `create.ts` | createCombat · liberationStartGaugeOf |
| 피해 계산 — 상성·배율·블록 피해·치명타 (체력은 깎지 않는다) | `damage.ts` | foeHpBandMult · matchupMultiplier · enemyElements · unitDamage |
| 적 행동 — 강공격·반격·처형·보스 기믹·회피 | `enemy.ts` | gimmickEverySeconds · bossGimmick · heavyWindup · shuffleTray |
| 진화체 고유 능력(evoUnique.ts)에 엔진 안쪽 동작을 넘기는 연결 | `evoApi.ts` |  |
| 해방 게이지·키트 상태 만들기·해방 끝내기 | `gauge.ts` | newKitState · addGauge · kitSwapTray · endLiberation |
| 타격 반영 — 적·나 체력 깎기, 상태 이상, 가시·펫 막기, 날아가는 타격(strike) | `hits.ts` | strike · landDueHits · dealDamage · takeDamage |
| 초월자 키트 — 해방 시작·끝, 숙련, 키트 블록 사용 | `kit.ts` | useKitBlock · liberate · kitBasicShot · kitAfterBasic |
| 블록 몸동작 길이·타격 시각 계산 (장비 '모션 시간 −' 포함) | `motion.ts` | blockMotionTarget · blockMotionOf · fitMotion · motionSpecOf |
| 전투에 넣는 값의 구조 — CombatParams·블록·키트·자세·몸동작·패시브 타입 | `paramTypes.ts` | CombatParams · CombatSkill · CombatKit · AbilityEffects |
| 전투 파라미터 기본값 defaultCombatParams | `params.ts` | defaultCombatParams |
| 블록 생성표 — 어떤 블록이 몇 초마다 나오나, 뽑기 | `pool.ts` | isFormBlockUse · physBodyOn · basicSources · blockSources |
| 각본 전투(튜토리얼)가 쓰는 동작 | `script.ts` | scriptLandHit · scriptSpawnBlock · scriptFillLiberation · scriptHeavyCast |
| 블록을 바에 넣기 — 생성·시작 블록·해방 블록·체인 보너스 | `spawns.ts` | applyChainHaste · spawn · placeEvoBlock · spawnEvoDraw |
| 자세(검은 뽑기·등불·분신) 동작 | `stance.ts` | stanceBasicShot · addStanceStacks · stanceHit · stanceAfterBasic |
| 전투 중 상태의 구조 — CombatState·CombatEvent·입력·각본·해방·보스 상태 타입 | `stateTypes.ts` | CombatState · PendingHit · LiberationState · CombatScript |
| 능력치·공격 속도·블록 생성 간격 계산 | `stats.ts` | spawnIntervalOf · tieredSpeedFactor · bodySpeedStatOf · refSpawnSeconds |
| 지금 할 수 있나 판정 — 해방·키트·자세·연출 정지·막기·아이템 (상태를 바꾸지 않는다) | `status.ts` | kitEvadeBuffOn · kitEvadeBuffSecondsLeft · kitBare · kitRiskOf |
| 한 틱 진행 — advanceTick·step·replayCombat | `step.ts` | step · replayCombat |
| 입력 처리 중 틱 보정(타격·몸동작 시각을 한 틱 뒤로) — step 이 켜고 끈다 | `tickLead.ts` | inputTickLead · setInputTickLead |
| 블록·막기·아이템·장비 사용과 몸동작 예약, 입력 처리 | `useBlock.ts` | advanceBlockMotion · blockMotionBusy · chargeButtons · applyInput |

## 패치 툴 — `src/tools/` · `src/studio/` · `src/config/patch/` (GDD 17-5)

사용자가 툴로 고친 값 = `src/config/patch/patch.json`(같은 항목이면 코드 기본값을 이긴다), 배치 = `src/config/patch/layout.json`(같은 자리면 종족 json 을 이긴다, 얹는 곳 `src/ui/bha/layoutBoot.ts`). 파일 안내·탭 더하는 법은 `docs/tools/patch-tool.md`. 코드에 적힌 화면 글도 툴에서 고친다 — 찾는 곳 `scripts/patch/uiText/`, 화면 글을 바꿀 때는 `patch.json` 의 `text/<파일>#<옛 글>` 줄을 먼저 본다. 옵션 넣고 빼기 = `src/tools/values/fx*.ts`, 추가 효과 자리(이름 있는 장비·펫·진화체) = `src/data/extraFx.ts`.

## 밸런스 수치 — `src/config/balance/` (입구 `src/config/balance.ts`)

`BALANCE.provisional.<키>` 의 키가 어느 파일인지는 입구의 목록에도 그대로 적혀 있다. 수치를 바꾸면 **입구의 `BALANCE_VERSION`** 을 올리고 옛 줄은 `// 이전:` 으로 남긴다(5줄을 넘으면 맨 아래 줄을 `docs/archive/balance-history.md` 목록 맨 위로).

| 고칠 것 | 파일 | BALANCE 키 |
|---|---|---|
| 모험 — 난이도 ★·스토리 스테이지·탑·특수던전·미로·타일·원정 (GDD 6절) | `adventure.ts` | difficulty · adventure · tower · specialDungeon · autoRun · endless · maze · expedition · tileDraw · tiles · tileVariants · tilePresets |
| 전투 — 전투 수치·블록 생성·속성·처형·해방·보스·적 성향·소모품 효과 (GDD 7절) | `combat.ts` | specialEnemies · foeExecute · liberation · elements · foeLeaning · physBlocks · battleTimeFail · boss · blockPool · combat · battleItems |
| 확정 수치 — 기획서 2장 템포 (BALANCE 맨 위 칸: expedition·battle·absorb·elements·rank·shop) | `confirmed.ts` | expedition · battle · absorb · elements · rank · shop |
| 돈·상점 — 팔기·영옥·뽑기·특성 상점·떠돌이 상인·먹이·노력치 책·출정품 (GDD 5절) | `economy.ts` | sell · food · evItems · jadeShop · gacha · traitShop · startItems · gold · wanderer · sortie |
| 4단계 진화체 고유 능력 수치 — 진화체 × 종족 (GDD 8-7) | `evoUniques.ts` | evoUniques |
| 성장·진화 — 능력치·흡수·리스크·진화·특성·패시브·노력치 (GDD 8절) | `evolution.ts` | skinUnlock · absorb · risk · stats · combatPower · abilitySlots · abilityGain · trait4 · ascension · abilities · evoProfile · evoAbilityCaps · statConvert · evoInvest · evolution |
| 펫·장비·대장간·무기·설계도 (GDD 9·10절) | `items.ts` | pets · gear · blueprint · smith · weapon |
| 둥지·돌봄·대기 보상·수련·튜토리얼·해금·테스트 모드 (GDD 3·13절) | `nest.ts` | training · testMode · tutorialRun · tutorialScript · tutorialRecover · unlocks · nest · idle |
| 미니게임 피하기 (GDD 17-4) | `minigame.ts` | minigameDodge |
| 투트랙·붕옥·합체·초월자·환생 (GDD 12절) | `transcend.ts` | twoTrack · hogyoku · hogyokuDrops · transcendentKits · transcendentGrowth · rebirth |
| 밸런스 수치의 구조 타입 | `types.ts` |  |

## 밸런스 점검 — `scripts/balance/` (입구 `scripts/balance.ts`, `npm run balance`)

한 구간만 돌리기: `npx vite-node scripts/balance.ts -- --only=combat` (이름은 `args.ts` 의 SECTIONS).

| 고칠 것 | 파일 | 대표 함수 |
|---|---|---|
| 실행 인자와 구간 표 (--check · --only= · --parallel 배분용 추정 시간) | `args.ts` | check · SECTIONS · CAMPAIGN_SECONDS · CAMPAIGN_USERS |
| 구간 boss23 · bosses · liberation — 보스전, 해방 | `bosses.ts` | runBoss23 · runLiberation · runBosses |
| 진화 봇 캠페인 — 그 단계에 갓 닿은 세이브(campaignFirstAt)를 만들어 뒤 구간이 쓴다 | `campaign.ts` | CAMPAIGNS · MAX_RUNS · botAscend · botTutorialRun |
| 구간 combat — 전투 승률·길이 | `combat.ts` | runCombat |
| 여러 구간이 같이 쓰는 기준 — 기준 빌드·적 풀·봇 정책·평균 | `common.ts` | botDecks · botDeck · HUMAN_CONTINUE_HP · CX |
| 구간 difficulty · laps — 원정 난이도 ★, 바퀴 이어하기 | `difficulty.ts` | runDifficulty · runLaps |
| 구간 expedition · absorb — 원정 루프, 흡수·리스크 | `expedition.ts` | runExpedition · runAbsorb · runAbsorbableGuard |
| 구간 equiv · abilities · evoUnique · evoProfile · peak — 진화체 비교 | `forms.ts` | runEquiv · runAbilities · runEvoUnique · runEvoProfile |
| 구간 branch · grounds — 미로(갈림길), 사냥터 | `grounds.ts` | runBranch · runGrounds |
| 회귀 가드 모으기 — 실패·후반 보류·목표 미달(기록), 마지막 판정 출력 | `guards.ts` | failures · lateFail · failAt · reportGuards |
| 구간 hogyoku — 붕옥 재료 공급 | `hogyoku.ts` | runHogyoku |
| 구간 ladder · leanings — 스토리 사다리, 적 성향 | `ladder.ts` | runLadder · runLeanings |
| 구간 story · content — 스토리 일반·어려움 이어 깨기 승률, 권장 전투력, 탑·요일·보스·토벌·쟁탈전 | `story.ts` | runStory · runContent |
| 밸런스 버전 출력과 구간 소요 시간(stderr) 찍기 | `log.ts` | startLog |
| --parallel: 구간을 자식 프로세스로 나눠 돌리고 출력을 모은다 | `parallel.ts` | runParallel |
| 구간 phys — 물공 진화체와 육체 블록 | `phys.ts` | runPhys |
| 구간 rebirth · policy · tree — 환생, 흡수 정책, 진화 트리 | `progress.ts` | runRebirth · runPolicy · runTree |
| 구간 variants · boss1 — 타일 변형, 1단계 보스전 | `variants.ts` | runVariants · runBoss1 |

스토리 난이도를 다시 맞출 때(GDD 6-8·7-16): `scripts/story-sweep.ts`(bodies = 봇 키우기, sweep = 승률 표) → `scripts/story-fit.ts`(A 맞춤) → `scripts/power-truth.ts`(전투력 식이 실제 세기와 맞나 — 식을 고치면 권장 표도 다시) → `scripts/story-rec.ts`(권장 전투력 표) → `scripts/content-sweep.ts`(다른 콘텐츠 표·맞춤) → `scripts/combo-sweep.ts`(전설·칭호·특성 하나씩, `--only=set` = 전설 4칸을 다 갖춘 조합). 몸 가정은 `scripts/lib/storyBodies.ts`·`storyChain.ts` PROGRESS, 다른 콘텐츠 몸은 `scripts/lib/contentChain.ts`. 진화체끼리 비교는 `scripts/form-sweep.ts`(같은 몸에 진화체만 바꿔 끼움 — `scripts/lib/formSwap.ts`).

## 블록 칸 (C.980·C.982·C.983, GDD 7-6·8-3)

| 고칠 것 | 파일 |
|---|---|
| 칸 종류(메인·블록·착용 불가·빈 블록)·노멀 셋 채우기·자동 배치·맞바꾸기 규칙 | `src/engine/absorb/build.ts` (slotKind·tidySlots·autoPlace·setSlot·setBlank) |
| 서브 칸 수(3) / 넘친 블록 옮기기 / 메인 칸 열고 닫기 | `src/config/balance/confirmed.ts` absorb.slotCount / `src/engine/absorb/build.ts` fitSlots / `src/engine/evolution/formBlock.ts` syncFormMain |
| 출현표(메인 40%·노멀 진화체 50%·서브 몫·메인 블록 확률·상한 100%) | `src/engine/combat/core/pool.ts` (spawnTableOf·mainBaseShareOf) · 수치 = `src/config/balance/combat.ts` blockPool (mainShare·mainShareNormal·mainShareMax) |
| 칸마다 등장 % (화면·끼우기 전후 비교) · 메인 확률 옵션 설명 줄 | `src/blockShares.ts` |
| 가방 블록 탭 화면(칸·카드·분류·정렬·아래 줄) / 모양 / 놓기·이름·그림·상세 수치 | `src/ui/blockWear.ts` / `src/ui/bha/block-wear.css` / `src/ui/buildPanel.ts` |
| 블록 실제 위력(강화 포함) | `src/engine/absorb/build.ts` blockPowerInAttacks |
| 블록 그림 배정(어느 블록 = 어느 그림) / 고르는 순서 / 배치·굽기 | `src/data/blockArtMap.json`(해방은 `releases.json` blockArt) / `src/ui/blockArt.ts` / `src/data/blockArt.json`·`scripts/block-icons/bake.cjs` |
| 흡수 후보 카드의 짧은 설명 / 카드 모양 | `src/data/traits/cardText.json` / `src/ui/bha/absorb-status.css` bha-cand--card |
| 칸 이름·번호·문구(가방·흡수·모험·상태 공용) | `src/ui/blockCells.ts` |
| 빈 블록 이름·설명·얻는 조건 / 조건 판정 | `src/data/traits/blankBlock.json` / `src/game/blankBlock.ts` |
| 칸 구성·메인 %별 승률 비교 | `scripts/block-mix.ts` |
| 빈 블록 조건을 실제로 깰 수 있나(블록 0번 보스전) | `scripts/blank-block-check.ts` |

## 특수던전·진급 시험·탑 화면 (C.975)

| 고칠 것 | 파일 |
|---|---|
| 왼쪽 블록 목록 + 오른쪽 상세창 공용 부품 | `src/ui/bha/stagePage.ts` (모양 = `story.css` `.bha-sdg__*`) |
| 요일던전·보스전·토벌전 | `src/ui/specialDungeonView.ts` |
| 진급 시험·번호 쟁탈전 · 보유자 임시 그림 | `src/ui/rankView.ts` · `src/data/ranks/look.ts` |
| 탑 화면(왼쪽 구간·오른쪽 층 상세) · 가운데 탑 그림과 BGA | `src/ui/towerView.ts` · `src/ui/bha/towerScene.ts` |
| 탑 층 그림·BGA 파일 찾기, 구간별 임시 하늘 | `src/data/art/towerArt.ts` · `src/data/art/tower.json` |
| 탑 층 임시 그림 만들기 | `scripts/art/tower-floors.py` |
