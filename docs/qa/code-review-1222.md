# 코드 전체 점검 (2026-12-22, 코딩513)

기준 커밋 `3f2f167`(C.931 · 밸런스 290). **코드는 고치지 않았다.** 파일을 나누는 작업이 같이 진행 중이라 줄 번호는 곧 밀린다 — **함수 이름으로 찾는다**(모든 항목에 적어 둠).
읽는 법: 아래 1~4절만 보면 된다. 항목 상세는 `grep -n "### S2 " docs/qa/code-review-1222.md` 처럼 번호로 찾아 그 부분만 읽는다.

## 1. 요약

- 항목 **67개**: 치명 3 · 상 11 · 중 25 · 하 28 (같은 원인끼리 합친 수).
- 재현 54 · 일부만 재현 5 · 코드로만 7 · 의심 1. 재현 시험 중 세이브·모험·진화·경제·전투의 vitest 와 화면 시험(건너뛰기·백업·쟁탈전·탑·보스전·토벌전·상자)은 찾은 쪽과 별도로 한 번 더 돌려 같은 결과를 봤다.
- 기준선: typecheck 통과 · 테스트 6,304 통과(1 건너뜀) · 빌드 성공 = **지금 테스트는 아래 버그를 하나도 못 잡는다**. balance:check 는 돌리지 않았다(코드 변경 없음).
- 종족 비교 분기(`faction === …`) **0건**. 다만 3번째 종족 json 을 실제로 넣으면 앱이 흰 화면이 된다(T1·T2).
- 하드코딩된 비밀값은 못 찾았다(이름 검색 기준).

### 먼저 고칠 10개

| 순서 | 번호 | 심각도 | 무엇 | 재현 | 왜 먼저 · 고치는 법 |
|---|---|---|---|---|---|
| 1 | S2 | 치명 | 세이브가 900KB 를 넘으면 클라우드에 못 올리는데, 로그아웃은 '올렸다'고 보고 기기 세이브를 지운다 | 재현 | 오래 한 사람일수록 걸린다(스토리 봇 약 270판). `uploadBeforeLeave` 가 `tooBig` 이면 막기 = S. 한도 자체는 따로(M~L) |
| 2 | S1·S3 | 치명 | 로그인 확인 창에서 새로고침, 또는 로그인 직후 읽기 실패 → 묻지 않고 한쪽 진행을 지운다 | 재현 | '주인이 다르고 기기에 진행이 있으면 늘 묻기' 하나로 둘 다 풀린다. S~M |
| 3 | A1 | 상 | 우라하라를 12걸음째 이후에 만난 모험은 새로고침하면 통째로 폐기 | 재현 | 4챕터부터. 중간 저장 검사 `validShape` 의 칸 상한이 옛 12칸. S |
| 4 | U2 | 상 | 쟁탈전·탑·요일던전·보스전·아란칼화 결과가 [계속]을 눌러야 저장 | 재현(쟁탈전·탑·보스전) | 이겨도 보상을 잃고, 져도 무를 수 있다. 원정처럼 `onDecided` 에서 정산. M |
| 5 | A2 | 상 | 자동 진행 중 상자 연출에서 [중지]·[일시정지] → 화면 멈춤 | 재현 | 앱을 다시 켜야 풀린다. S |
| 6 | U1 | 상 | 홈 안내 마지막 카드에서 [튜토리얼 건너뛰기] → 가방·시장 등이 잠긴 채 남음 | 재현 | 새 캐릭터 첫 화면. 깃발 초기화를 한 함수로. S |
| 7 | E2 | 상 | 이치고 '천년혈전' 모드가 모험에 안 실리고 귀환하면 풀림 | 재현 | `cloneEvolution` 이 `kit.mode` 를 빠뜨림. 한 줄, S |
| 8 | A3·E1 | 상 | 무한 모험의 바퀴 수가 늘 1 → 지면 모든 바퀴를 잃고, 사냥꾼형 진화는 절대 안 열림 | 재현 | 뿌리가 같다(`exp.lap` 대신 `stage.run`). `exp.lap` 을 그냥 올리면 밸런스가 바뀌니 기록에만 쓴다. S~M |
| 9 | C1~C4 | 상·중 | 예약한 블록이 사라지거나 능력 효과가 빠짐(혈·낙화·지침·숙성·굳음) | 재현 | 손으로 할 때만 걸려 밸런스 측정에도 안 나온다. 예약(`useQueue`) 처리 한 곳. S |
| 10 | S4·S5·S6 | 상 | 저장 공간 부족·깨진 슬롯·두 기기 교차 진행 때 서버의 새 판을 덮거나 슬롯이 사라짐 | 재현 | 두 기기를 쓰는 사람. S~M |

- 묶어서 고치면 싼 것: **세이브 한 묶음**(S1~S6) · **onDecided 한 묶음**(U2, E4) · **바퀴 수 한 묶음**(A3·E1·A4·A11·A12·A13) · **블록 예약 한 묶음**(C1~C6) · **백업 화면 한 묶음**(U4·U5).
- 세이브 형식(`SAVE_FORMAT_VERSION`)을 꼭 올려야 하는 항목은 없다. A12·A14·E4 는 '없으면 옛 동작'인 선택 칸이 하나씩 필요하다.

## 2. 사용자 결정이 필요한 것

1. **S2** 세이브가 계속 커진다(대부분 전투 기록 `runLog.battles`). 한도를 늘리려면 ① 클라우드 문서를 여러 개로 나눔 ② 전투 기록을 줄이거나 요약(CLAUDE.md 규칙 4 '런 로그는 남긴다'와 부딪힘). 추천 ①.
2. **E1** 사냥꾼형 조건 '5바퀴째 강적 2마리 × 원정 3번'은 무한 모험(환생 1회 뒤)에서만 가능 — 첫 생에도 열리게 스토리 기준으로 바꿀지.
3. **A4** 스토리 한 판을 펫 친밀도 몇 바퀴로 칠지.
4. **E3** 합체 때 두 캐릭터의 무기 강화·박은 각인석을 남길지, 각인석만 돌려줄지, 지금처럼 없앨지(없앤다면 확인 창에 표시).
5. **G2** 기기 시계가 앞섰다 돌아온 사람의 대기 보상이 그날까지 멈춘다 — 풀어 줄 상한(예: 24시간)을 둘지. G1 을 고칠 때 같이 정해야 한다.
6. 무한 모험 승리 회복이 몇 바퀴든 10%(기획 6-10 은 4바퀴부터 0). 고치면 난이도를 다시 재야 한다.
7. **C6** 붕옥 융합이 풀린 뒤 예약해 둔 프라고르가 나가는 것, **U8** 토벌전을 켜 둔 채 30분 비우면 판이 사라지는 것이 의도인지.

## 3. 전체 목록 (심각도순)

크기 = 고치는 크기(S 작음 · M 중간 · L 큼).

| 번호 | 심각도 | 무엇 | 함수 (3f2f167) | 재현 | 크기 |
|---|---|---|---|---|---|
| S1 | 치명 | 로그인 확인 창이 뜬 채 새로고침하면 다음에 안 묻고 한쪽 진행을 지움 | `cloudSave.ts onAuth` · `cloudSave.ts start` · `cloudSave.ts syncWithServer` · `cloudSave.ts decideSameAccount` | 재현 | S~M |
| S2 | 치명 | 900KB 넘은 세이브는 못 올리는데 로그아웃이 기기 세이브를 지움 | `cloudSave.ts CLOUD_TEXT_MAX_BYTES` · `cloudSave.ts doFlush` · `cloudSave.ts uploadBeforeLeave` · `cloudSave.ts signOut` | 재현 | S(막기) · M~L(한도) |
| S3 | 치명 | 로그인 직후 읽기 실패 → 연결 복귀 시 묻지 않고 기기 진행 삭제(백업 없음) | `cloudSave.ts retryNow` · `cloudSave.ts reclaim` · `cloudSave.ts returnToDevice` · `cloudSave.ts doFlush` | 재현 | S |
| S4 | 상 | 계정 판을 받다가 저장 공간이 모자라면, 다음 저장이 옛(반쪽) 기기 판으로 서버의 새 판을 덮는다 | `cloudSave.ts reconcileSame` · `cloudSave.ts applyFailed` · `cloudSave.ts applyAccountToDevice` | 재현 | M |
| S5 | 상 | 기기에서 깨진 슬롯은 서버 원문을 남겨도 목록에서 빠져, 다른 기기에서는 그 슬롯이 사라진다 | `cloudSave.ts doFlush` | 재현 | S~M |
| S6 | 상 | 두 기기가 서로 다른 슬롯을 진행하면 서버 목록과 원문이 어긋나고 기기끼리 갈라진다 | `cloudSave.ts reconcileSame` · `cloudSave.ts doFlush` · `cloudSave.ts decideSameAccount` | 재현 | S |
| A1 | 상 | 우라하라를 12걸음째 이후에 만난 모험은 새로고침하면 통째로 폐기된다 | `expedition.ts enterMazeCell` · `snapshot.ts validShape` · `game.ts readActiveExpedition` | 재현 | S |
| A2 | 상 | 자동 진행 중 보물 상자 연출에서 [중지]·[일시정지]를 누르면 화면이 멈춘다 | `expeditionView.ts stopAuto` · `expeditionView.ts startChest` · `expeditionView.ts expeditionView` · `expedition.ts watchdogAction` | 재현 | S |
| A3 | 상 | 무한 모험에서 지면 마지막 바퀴가 아니라 모든 바퀴의 획득물을 잃는다 | `expedition.ts startNextStageLap` · `expedition.ts endExpedition` · `expedition.ts summarize` | 재현 | M |
| E1 | 상 | 사냥꾼형(h4:hunter — 카사도르·추성)은 어떤 방법으로도 열리지 않는다 | `game.ts recordExpedition` · `expedition.ts startNextStageLap` · `expedition.ts chooseContinue` | 재현 | S |
| E2 | 상 | 이치고 '천년혈전' 전투 모드가 모험에서 적용되지 않고, 모험 한 번 뒤 풀린다 | `evolution.ts cloneEvolution` · `expedition.ts createExpedition` · `game.ts recordExpedition` · `game.ts performRevive` | 재현 | S |
| C1 | 상 | 꺼진 특수 블록(추파카브라 혈·공화 낙화)을 동작 중에 누르면 블록이 사라짐 | `combat.ts applyInput` · `combat.ts useReserved` · `evoUnique.ts useEvoSpecial` | 재현 | S |
| U1 | 상 | 홈 안내 마지막 카드에서 [튜토리얼 건너뛰기]를 하면 방·월드맵이 모험만 되게 잠긴 채 남는다 | `app.ts askSkipTutorial` · `app.ts startApp` · `app.ts show` · `app.ts runHomeIntro` | 재현 | S |
| U2 | 상 | 원정 밖 전투(쟁탈전·탑·보스전 등) 결과가 [계속]을 눌러야 저장됨 — 패배 무르기·이긴 보상 유실 | `app.ts runRankBattle` · `app.ts fight` · `app.ts runTower` · `app.ts runAscensionBattle` | 재현 | M |
| S7 | 중 | 로그인이 앱 밖에서 풀린 뒤 한 진행은 다른 계정으로 로그인하면 경고·올리기·백업 없이 사라진다 | `cloudSave.ts onAuth` · `cloudSave.ts syncWithServer` | 재현 | S~M |
| S8 | 중 | 시계가 앞선 기기가 충돌에서 늘 이겨, 실제로 더 최근인 다른 기기 진행을 덮는다 | `cloudSave.ts decideSameAccount` · `cloudSave.ts doFlush` | 재현 | M |
| S9 | 중 | localStorage 접근 자체가 막힌 브라우저(사이트 데이터 차단)에서는 빈 화면으로 멈춘다 | `app.ts startApp`(맨 앞 localStorage 읽기) | 재현 | S |
| S10 | 중 | 저장 공간이 가득 차면 슬롯을 지울 수 없고, 덮어쓰기는 약속한 백업 없이 진행된다 | `saveSlots.ts deleteSlot` · `app.ts renderSpecies` · `app.ts renderSlotPick` · `app.ts persist` | 재현(일부) | S~M |
| A4 | 중 | 모험으로는 펫 친밀도가 전혀 오르지 않고 바퀴 끝 펫 드롭도 없다 | `game.ts settlePets` · `expedition.ts advance` | 재현 | S |
| A7 | 중 | 토벌전 [연습]이 소모품을 실제로 쓴다 | `app.ts beginBattle` · `app.ts showExpedition` | 재현 | S |
| A8 | 중 | 토벌전에는 빈사 페널티(체력 10%·속도 절반)가 안 걸린다 | `app.ts startRaid` | 재현 | S |
| A9 | 중 | 배고픔이 높으면 토벌전이 도중에 '탈진'으로 실패하고 입장권을 잃는다 | `app.ts startRaid` · `expedition.ts advance` | 재현 | S |
| A11 | 중 | 무한 모험은 새 바퀴 초반에 귀환하면 영구 타일 굴림이 없다 | `expedition.ts rollPermTile` | 재현 | S |
| E3 | 중 | 합체하면 두 캐릭터의 무기 강화·박은 각인석이 사라지는데 확인 창에 없다 | `game.ts performFusion` · `hogyokuView.ts fusionLists` | 재현 | S |
| E4 | 중 | 번호 쟁탈전 도중 새로고침하면 진 것으로 치지 않는다 (패배 회피·상대 난수 재굴림) | `app.ts runRankBattle` | 코드로만 | M |
| E5 | 중 | 부활하면 같은 접속 동안 환생으로 올린 4단계 노력치 상한이 빠진다 | `game.ts performRevive` | 재현 | S |
| C2 | 중 | 아라포(호로 실패형) '지침'이 시작되면 예약해 둔 블록이 전부 증발 | `combat.ts advanceBlockMotion` · `combat.ts useBlock` · `combat.ts useReserved` | 재현 | S |
| C3 | 중 | 4단계 특성 '숙성'(바에 머문 시간만큼 피해 +): 예약해서 쓰면 보너스가 0 | `trait4.ts t4Tick` · `trait4.ts t4BlockCtx` | 재현 | S |
| C4 | 중 | 만리장(사신 흙·특수) '굳음': 굳은 3체인을 예약해서 쓰면 효과가 통째로 없다 | `evoUnique.ts updateHarden` · `evoUnique.ts evoGroupHardened` · `combat.ts useBlock` | 재현 | S |
| G1 | 중 | 기기 날짜를 앞뒤로 오가면 입장권·교감 하루 상한이 매번 새로 참 | `specialDungeon.ts refillTickets` · `nest.ts gainBond` | 재현 | S |
| G2 | 중 | 기기 시계가 한 번 앞서 갔다 돌아오면 그만큼 대기 보상·회복이 멈춘다 (푸는 길 없음) | `game.ts markSeen` · `game.ts accrueIdle` · `nest.ts tickNestOnline` · `wanderer.ts wandererHereAt` | 재현 | S~M |
| G3 | 중 | 영옥 소모품을 여러 개 살 때 되돌릴 수 없는 확인 창이 1개 값만 보인다 | `shopView.ts shopConfirmText` · `shopView.ts buy` | 재현 | S |
| G4 | 중 | [자동 착용]이 아직 잠긴 장신구 칸에 장신구를 끼운다 | `inventory.ts autoEquipGear` · `gear.ts autoEquipPlan` · `equipView.ts wearActions` | 재현 | S |
| U3 | 중 | 기기 ✓ 를 빠르게 연타하면 확인 창 [예]가 두 번 실행된다 (이중 구매) | `confirmDialog.ts yes` · `device.ts confirm` | 재현(일부) | S |
| U4 | 중 | 세이브 가져오기 직후 0.7초 안에 뒤로 가면 옛 세이브가 가져온 것을 덮어쓴다 | `backupView.ts apply` · `backupView.ts revert` · `app.ts persist` | 재현 | S |
| U5 | 중 | [이전 세이브로 되돌리기]를 두 번 누르면 도로 원래대로 바뀐다 | `backupView.ts revert` | 재현 | S |
| U6 | 중 | 앱을 켜 둔 채 30분 넘게 비웠다 돌아오면 모험 실패 정산이 안 걸린다 | `app.ts startApp`(돌아왔을 때 시한 확인) · `appAway.ts` pagehide | 재현 | S |
| T1 | 중 | 3번째 종족 json 을 하나 추가하면 앱이 흰 화면으로 멈춘다 (콤보 이름 검사) | `index.ts parseCombos` | 재현 | S |
| T2 | 중 | 콤보 이름을 채워도 3번째 종족은 특성 이름·4단계 전투·타일에서 다시 깨진다 | `schema.ts pickFaction` · `evolution.ts applyEvolutionToParams` · `physBlocks.ts physBlockName` | 재현 | M~L |
| S11 | 하 | 올리기 응답을 잃으면 자기 옛 판이 '다른 기기 판'으로 잡혀 슬롯 백업을 덮는다 | `cloudSave.ts decideSameAccount` · `cloudSave.ts reconcileSame` · `cloudSave.ts stashAccountCopy` | 재현 | S |
| S12 | 하 | 도구 허브(/tools/)를 열면 오프라인 게임 화면이 도구 허브로 바뀐다 | scripts/sw-template.js promoteShell·shellAssets (부르는 자산이 0개면 통과), 제외 경로는 `/art-studio/` 뿐. | 재현 | S |
| S13 | 하 | 이름이 'feast' 인 캐릭터는 형식 142 변환 때 이름이 'tonic' 으로 바뀐다 | `game.ts SAVE_MIGRATIONS` · `game.ts replaceRemovedFood` | 재현 | S |
| S14 | 하 | navigator.locks 가 없는 브라우저에서 두 탭을 0.3초 안에 같이 열면 둘 다 플레이된다 | `tabLock.ts acquirePlayLock` | 재현 | S |
| A12 | 하 | 무한 모험에서 보스를 여러 번 잡아도 도감·보스 기록은 1번만 는다 | `expedition.ts startNextStageLap` · `game.ts settleFreeBoss` | 재현 | M |
| A13 | 하 | 무한 보스를 이긴 직후 끝방에서 귀환하면 보스 처치 수가 빠진다 | `expedition.ts advanceBranch` | 재현 | S |
| A14 | 하 | 자동 전투에서 소모품을 쓴 뒤 [중지]·자동 블록을 누르고 새로고침하면 사용 횟수만 깎인다 | `app.ts beginBattle` · `game.ts restoreBattleEntry` | 재현 | S |
| A15 | 하 | 입장권 없음 알림이 없어진 판매처를 안내한다 | `app.ts startRaid` | 코드로만 | S |
| E6 | 하 | 사망·빈사 상태에서도 환생·합체가 된다 | `game.ts performRebirth` · `game.ts fusionGate` · `lcdScreens.ts careView` | 재현 | S |
| E7 | 하 | 합체 확인 창·붕옥 개발 요약 판의 옛 문구 | `hogyokuView.ts fusionLists` | 재현(일부) | S |
| E8 | 하 | 환생 엔진 함수가 트랙 규칙을 보지 않는다 | `game.ts performRebirth` | 재현 | S |
| E9 | 하 | 기획서·주석 불일치 | — | 코드로만 | — |
| C5 | 하 | 예약한 유지형(keep) 블록이 돌아오며 바가 8칸을 넘는다 | `combat.ts useReserved` | 재현 | S |
| C6 | 하 | 아이젠 프라고르: 붕옥 융합이 풀린 뒤에도 예약분이 해방 밖에서 쓰인다 | `combat.ts kitSwapTray` · `combat.ts endLiberation` | 재현 | S |
| C7 | 하 | 허무 적 처형 원: 적이 경직·연출로 멈춘 동안에도 시간이 흘러 끝나자마자 처형당한다 | `combat.ts advanceTick` | 재현(일부) | S |
| C8 | 하 | 발도 떼기가 거절되면 상태는 바뀌는데 입력 기록이 안 남아 리플레이가 어긋난다 | `combat.ts releaseDraw` · `combat.ts applyInput` | 재현 | S |
| C9 | 하 | 전투력이 아라포의 최대 체력 감소를 안 센다 | `combatPower.ts maxHpOf` | 재현 | S |
| G5 | 하 | 우라하라가 아직 못 쓰는 품목을 진열한다 (희귀 타일·장신구·설계도) | `game.ts skip` | 재현 | S |
| G6 | 하 | `sellEntry` 에 NaN 개수가 들어오면 골드가 NaN 이 된다 | src/sell.ts `sellEntry` (`Math.max(1, Math.min(e.count, Math.floor(count)))`) | 재현 | S |
| G7 | 하 | 판매가 주석이 실제 계산과 다르다 | src/sell.ts `halfOfShop`(이름·주석 '산 값의 절반'), `foodSellPrice`·`itemSellPrice` 주석 '절반' | 코드로만 | S |
| U7 | 하 | 슬롯을 연 뒤 첫 구간(최대 15초) 놀던 시간이 안 쌓인다 | `app.ts enterSlot` | 코드로만 | S |
| U8 | 하 | 토벌전을 켜 둔 채 30분 넘게 비우면 강제 새로고침으로 판이 사라진다 | `app.ts startApp` · `app.ts saveProgress` | 의심 | S |
| T4 | 하 | 사신에게도 '둥지'라고 나오는 문구 2곳 | `inventory.ts evItemLock` · `app.ts AUTO_STOP_CARE` | 코드로만 | S |
| T5 | 하 | 날짜 경계가 두 가지: 기기 0시와 KST 05시 | `nest.ts dayKey` · `specialDungeon.ts SHIFT` · `titleDexView.ts formatUnlockTime` · `saveSlots.ts formatPlayedAt` | 재현(일부) | S |
| T6 | 하 | 안 쓰는 CSS 가 배포 CSS 에 그대로 실린다 | 아래 'CSS' 절 | 재현 | M |
| T7 | 하 | 저장소 맨 위에 작업용 그림·파일 9개(약 2.3MB) | ichigo.png, now-market.{hollow,shinigami}.png, now-room.{…}.png, now-worldmap.{…}.png, nr- | 재현 | S |
| T8 | 하 | 주석과 실제 값이 다른 곳(대표) | — | 코드로만 | S |
| P1 | 하 | 방을 떠날 때마다 홈 화면 DOM 이 안 풀림(한 번에 노드 258·리스너 18) | `shortcuts.ts registerCancelHook` · `dock.ts` 취소 고리 | 재현 | S |

- 합친 것: A5→E1 · A6→U2 · A10·T3→G1. 뺀 것: C10(부르는 곳 없는 화면).

### P1 [하] 방을 떠날 때마다 홈 화면 DOM 이 메모리에 남는다
- 위치: src/ui/bha/shortcuts.ts `registerCancelHook`·`runCancelHooks` / 등록하는 곳 src/ui/bha/dock.ts (`registerCancelHook((top) => …)`, 돌려받은 해제 함수를 안 쓴다)
- 실패 입력: 방 ↔ 가방·책장·수련장·붕옥·월드맵·상태를 오간다
- 결과: 왕복 1번마다 떨어진 홈 화면 한 벌(노드 258 · 요소 리스너 18, 힙 약 50~70KB)이 남는다. 화면 안 [뒤로]·Esc·기기 취소 버튼 어느 것으로 돌아와도 같다. 새로고침하면 풀린다. 하루 수백 번 오가면 수만 노드라 저사양 폰에서만 의미가 있어 '하'
- 까닭: 고리는 '한 번이라도 붙어 있는 동안 불린 적이 있어야'(`shown`) 'gone' 으로 지워진다. 보통은 방에 있는 동안 취소를 안 누르니 영영 안 지워진다. 힙 스냅샷에서 `cancelHooks → Map → footer.bha-homedock → main.bha-room → div.bha-stage` 로 붙잡힌 것을 확인
- 재현: 재현됨 (Playwright + CDP, 9바퀴: 노드 2,420 → 14,971 · 리스너 187 → 1,098 · 힙 10.1 → 11.8MB). window·document 리스너와 타이머는 늘지 않는다. road.ts 도 같은 방식이라 같이 볼 것(전투·설정은 따로 안 잼)
- 고치는 방향: 등록 뒤 붙었다가 떨어진 것을 등록 때 정리(`registerCancelHook` 에서 떨어진 고리 청소)하거나 화면을 치울 때 해제 함수를 부른다. S

## 4. 성능

측정: 배포와 같은 빌드본, 컨테이너의 Chromium(실제 폰 아님), CPU 4배 느리게. 프레임·로딩은 다른 작업이 없을 때 쟀다. 전투는 스토리 1-2 첫 전투(4단계 호로) 한 판이라 후반의 많은 이펙트는 못 봤다.

### 4-1. 용량

| 무엇 | 크기 | 압축 뒤 |
|---|---|---|
| 배포 전체 | 약 60MB(음악 27.3 · 이펙트 fx 19.2 · 그림 art 7.6 · 코드·글꼴 5.2) | — |
| 메인 스크립트 | 2,153KB | 740KB |
| CSS 한 벌 | 631KB(규칙 약 5,390개) | 106KB |
| 종이인형 동작 데이터(첫 화면 전에 받음) | 439KB | 83KB |
| Firebase(로그인할 때만) | 940KB | 231KB |
| 첫 화면 글꼴 9개 | 874KB | 이미 압축 |

- 스크립트에서 큰 것(소스맵으로 나눔): src/ui/bha 403KB · 전투 엔진 140KB · 그림 정보 128KB · game.ts 104KB. JSON 데이터는 따로 안 나눴다.
- 이펙트는 켜고 20초 뒤에 천천히 받는데 지금 **19MB** 다(`src/swWarm.ts`·`scripts/sw-template.js` 주석은 '약 11MB' — 낡음). 데이터 요금을 쓰는 폰에서는 큰 양이다.
- 큰 그림: `device-zaraki-back` 727KB · `-front` 780KB · `device-badge-back` 1,227KB(webp), `evolve-hollow.png` 648KB. 펼쳤을 때 큰 것은 `device-vround-*` 3600×3600(장당 약 52MB)이지만 시험 전용이라 상점에 안 나온다. 진화 이펙트 시트는 1696×1568(장당 약 10.6MB).
- 저장소: `docs/captures` 116MB, `.git` 334MB — 게임에는 영향 없고 새로 받을 때만 느리다.

### 4-2. 켜는 시간 (주소 열기 → [이어하기] 보임)

| 조건 | 시간 |
|---|---|
| 처음 접속, 망 제한 없음(화소 3배, 3회 중앙값) | 2.6초 · 방까지 3.2초 |
| 두 번째 접속 | 1.7초 · 방까지 2.1초 |
| 처음, 10Mbps (1회) | 5.1초 |
| 처음, 4Mbps (1회) | **10.8초** |

- 첫 화면까지 약 **4MB**: 스크립트 805KB + 그림 약 2.0~2.3MB(210장 기다림) + 글꼴 874KB + CSS 103KB. 느린 망에서는 대부분이 '그림 210장 다 받기'(7.9초)다.
- 켤 때 펼쳐 고정하는 그림 메모리 = 방 78.5MB + 카드 50.4MB = **약 129MB**. 메모리가 적은 폰에서 탭이 죽을 수 있는 크기라 실제 저사양 폰 확인이 필요하다(여기서는 못 함).

### 4-3. 프레임

| 화면 | fps | 가장 긴 프레임 | 화면 스레드 바쁨 | 프레임당 스크립트 |
|---|---|---|---|---|
| 방 가만히 | 60 | 17ms | 38% | 1.8ms |
| 월드맵 가만히 | 60 | 17ms | 42% | 1.3ms |
| 전투 시작 순간(2.5초) | 41 | **317ms** | 83% | 3.5ms |
| 전투 8초 | 57 | 83ms | 83% | 5.0ms |

- 가만히 있어도 매 프레임 화면을 새로 내보내(프레임당 커밋 3.4~4.6ms) 배터리를 쓴다.
- 전투가 시작될 때 긴 작업이 2~3개(100~150ms) 잇달아 난다. 프로파일에서 `enterBattle → battleView` 가 약 150ms, 그 앞뒤로 종이인형 그리기(`draw`·`samplePose`)가 겹친다. 전투 화면을 길을 걷는 동안 미리 만들면 줄어든다.
- 엔진 자체는 가볍다: 무작위 전투 10,323판·약 141만 틱을 1분에 돌렸다(다른 작업과 같이).
- 메모리: 전투 화면을 90초 열어 두는 동안 힙 11.2~11.7MB, 노드 2,758 그대로(늘지 않음). 화면을 오갈 때 새는 것은 P1.

### 4-4. 추천 순서
1. 그림 210장을 '첫 화면에 꼭 보이는 것'과 '방에 들어간 뒤'로 나눔 — 느린 망 첫 로딩에 가장 크다. M
2. P1 누수. S
3. 글꼴 874KB 중 첫 화면에 안 쓰는 굵기 미루기. S~M
4. 전투 화면 미리 만들기. M
5. 안 쓰는 CSS 약 50KB 지우기(T6). M

## 5. 못 본 곳

- **실제 기기**: 진짜 폰·사파리·세로로 든 화면·90도 회전 좌표·터치 취소.
- **실제 Firebase**: 클라우드는 가짜 서버로만 봤다(보안 규칙 에뮬레이터·토큰 만료·팝업 로그인 안 봄). 배포본에서 서비스 워커가 새 버전으로 바뀌는 과정도 실제로는 안 돌렸다.
- **옛 세이브 원본**: 형식 87~142 는 지금 구조에 번호만 붙여 확인. 사신·초월자·장비가 가득 찬 세이브의 왕복은 일부만.
- **화면 코드**: `battleView.ts`·`lcdScreens.ts`·`roomView.ts`·`settingsView.ts`·`trainingView.ts` 등은 타이머·리스너 주변 위주. 그림 재생기(`rigAnim`·`animPlayer`·`pixelFx`), 미니게임, 테스트 모드 화면은 거의 안 봤다.
- **수치**: 기획서 수치와 `balance.ts` 전체 대조 안 함. `!` 단언 1,441곳은 수만 셌다. 히든 진화의 실제 빈도 안 잼.
- 후반 전투·원정 지도 걷기의 프레임, 장시간 플레이 메모리.
- `docs/archive/` 는 규칙대로 안 읽었다.

## 6. 안 쓰는 코드·데이터 요약

- 어디서도 참조 없음: **98개 · 867줄 · 47.5KB**(그중 이름이 scripts·tests 글에도 안 나오는 것 85개·519줄). 큰 것 = `planView`(206줄) · `presetPanel`(123줄) · `practiceResultView`(51줄) · `openAutoAbsorbSettings`·`openAutoRunSettings`(67줄) · battle.ts 의 `blockEl`·`trayEl`·`runEl`.
- 테스트에서만 씀: 139개 · 834줄. CSS 클래스 229개·규칙 428개(약 50KB, **배포본에도 실림**). balance 키 1개(`sell.jadeToGold`).
- 저장소 맨 위 작업용 파일 9개(약 2.3MB) — T7.
- 지우면 안 되는 것: `gear.oldEnhanceCost`(옛 세이브 환급에 씀).
- 전체 표는 '상세 T'.

재현 시험 파일은 약속대로 커밋하지 않았다. 상세의 `<임시>/…` 는 이 세션 임시 폴더라 다른 세션에서는 못 연다 — 항목마다 적은 '실패 입력'으로 다시 만든다.


---

## 상세 S. 세이브·마이그레이션·클라우드·PWA

재현 파일: `<임시>/tests-save/` (cloud · local · size · sw `.test.ts`, 화면 `save-ui.cjs`·`save-ui2.cjs`). 돌리려면 저장소 `tests/tmp-save/` 로 옮긴다(import 상대 경로).
클라우드 항목은 모두 가짜 서버(tests/helpers/cloudTest) + 실제 `CloudSync` 로 돌렸다. 외부 Firebase 에는 접속하지 않았다.
dev-log·qa-1220 에서 아래 항목과 같은 '알려진 일'은 찾지 못했다(두 파일은 검색과 끝부분만 봤다).

#### S1 [치명] ③ 확인 창('계정의 진행으로 바꿉니다')이 뜬 채 새로고침·앱 종료하면, 다음에 켤 때 묻지 않고 한쪽 진행을 지운다
- 위치: src/cloudSave.ts:1182 (판정 전에 로그인 기억을 씀) → 834 (기억만 있고 주인이 없으면 주인 = 그 계정) → 1384~1386 · 581, 게스트 쪽은 1216·1220·1412 (`fresh=false` 면 안 묻는다)
- 함수(3f2f167): `cloudSave.ts onAuth` · `cloudSave.ts start` · `cloudSave.ts syncWithServer` · `cloudSave.ts decideSameAccount` · `cloudSave.ts afterAuth`
- 실패 입력: 계정에 4단계 세이브. 다른 기기에서 로그인 없이 새 캐릭터를 만든 뒤 Google 로그인 → 확인 창에서 아무것도 안 누르고 새로고침
- 결과: 로그인 없이 만든 경우 = 기기의 1단계 캐릭터가 계정 세이브를 덮는다(계정 판은 이 기기 슬롯 백업에만, 알림 없음). 게스트였던 경우 = 게스트 진행이 확인·백업 없이 삭제. 기대: 16-4 ③ '계속할까?' 를 다시 묻는다
- 재현: 재현됨. ① 'A 확인 창 뜬 채 새로고침': `asks 0 … server [[1,0]] backup 3` ② 'A2 게스트': `asks 0 tier 3 backup null` ③ 실제 화면(save-ui.cjs, `?cloudfake`): 새로고침 전 서버 `계정것 3` → 후 `기기것 0`
- 고치는 방향: 로그인 기억에 '판정 끝남' 표시를 두거나 주인 기록이 다르거나 없으면 fresh 와 상관없이 ③ 을 묻는다. 옛 빌드 호환(834)은 맞춘 판 기록(bha-cloud-sync)이 있을 때만. S~M, 세이브 형식 변경 없음

#### S2 [치명] 한 슬롯이 900KB 를 넘으면(봇 기준 모험 약 270판) 클라우드에 영영 못 올리고, 그 상태로 로그아웃·계정 바꾸기를 하면 그동안의 진행이 사라진다
- 위치: src/cloudSave.ts:179(한도) · 1563~1567 (너무 크면 `dirty=false` 로 두고 끝냄) → 1144~1146 (`!dirty` = '올렸다') → 1155·1165 (기기 세이브·백업 삭제). 계정 바꾸기는 1134 → 1394
- 함수(3f2f167): `cloudSave.ts CLOUD_TEXT_MAX_BYTES` · `cloudSave.ts doFlush` · `cloudSave.ts uploadBeforeLeave` · `cloudSave.ts signOut` · `cloudSave.ts switchAccount` · `cloudSave.ts syncWithServer`
- 실패 입력: 큰 세이브로 저장 → 상태 too-big → 설정 [로그아웃]
- 결과: 로그아웃이 성공(null)하고 기기 세이브 삭제, 서버에는 한도를 넘기 전 옛 판만 남는다. 기대: 16-4 '마지막 저장을 못 올리면 하지 않는다'
- 재현: 재현됨 'C 너무 큰 세이브 → 로그아웃' `signOut returns null device empty backup null, server [[1,1]]`(기기는 4단계였다). 이 시험은 채움 글로 크기를 키웠다. 크기는 따로 재현: 'size' 스토리 봇(1-1부터, 25번째 스테이지에서 반복) 모험 100판 395KB · 200판 679KB · 400판 1,270KB · 1,500판 4,530KB. 200~400 사이를 이어 약 270판. 실제 플레이어는 판당 전투 수에 따라 다르다. 대부분은 `runLog.battles`
- 고치는 방향: ① uploadBeforeLeave 가 `tooBig` 이면 false (S, 먼저) ② 압축 글자를 UTF-8 에 유리하게(글자당 3바이트) 바꾸거나 슬롯 원문을 여러 문서로 나눔 (M~L, 문서 구조·firestore.rules 변경, 세이브 형식은 그대로). 런 로그를 줄이는 것은 규칙 4라 사용자 결정

#### S3 [치명] 로그인 직후 읽기에 실패하고 '연결됨'·복귀·[다시 올리기]로 이어지면 ③ 확인 없이 기기 진행을 백업 없이 지운다
- 위치: src/cloudSave.ts:968·970·1260·1327·1624·1663·1665 (`syncWithServer()` 를 fresh 없이 부름) → 1412 → 1434
- 함수(3f2f167): `cloudSave.ts retryNow` · `cloudSave.ts reclaim` · `cloudSave.ts returnToDevice` · `cloudSave.ts doFlush` · `cloudSave.ts onOnline` · `cloudSave.ts syncWithServer`
- 실패 입력: 로그인 없이 3단계까지 진행 → 진행이 있는 계정으로 로그인하는 순간 읽기 실패 → online 이벤트
- 결과: 기기 슬롯이 계정 판으로 바뀌고 백업도 없다. 기대: 16-4 ③ 확인 창
- 재현: 재현됨 'B 읽기 실패 후 연결 복귀' `asks 0 tier 3 backup null`. 재시도 타이머만으로 이어지면 정상으로 묻는다('B2' `asks 1`)
- 고치는 방향: 첫 항목과 같은 고침(주인이 다르고 기기 진행이 있으면 늘 묻기). S, 세이브 형식 변경 없음

#### S4 [상] 계정 판을 받다가 저장 공간이 모자라면, 다음 저장이 옛(반쪽) 기기 판으로 서버의 새 판을 덮는다
- 위치: src/cloudSave.ts:1473 (받기 전에 serverKnown=true) · 1486~1487 · 1508~1514, 원자적이지 않은 쓰기 529~555
- 함수(3f2f167): `cloudSave.ts reconcileSame` · `cloudSave.ts applyFailed` · `cloudSave.ts applyAccountToDevice`
- 실패 입력: 폰이 잠든 사이 PC 가 진행해 올림 → 폰 복귀, localStorage 가득 → 폰에서 한 번 더 저장
- 결과: '세이브를 저장하지 못했습니다' 알림 뒤 폰의 옛 진행이 검사를 통과해 서버를 덮는다(거절 0). 슬롯 일부만 바뀐 상태로도 남는다. 기대: 16-4 '어떤 경로로도 모르는 서버 판을 덮지 않는다'
- 재현: 재현됨 'D2' `server [[1,2]] stale 0`(서버는 4단계였다), 'D' 는 슬롯 1만 새 판·슬롯 2는 옛 판이 된 뒤 둘 다 덮음
- 고치는 방향: applyFailed 때 serverKnown=false 로 두고 올리기를 멈춤, 쓰기 전에 옛 값을 들고 있다가 실패하면 되돌림. M, 세이브 형식 변경 없음

#### S5 [상] 기기에서 깨진 슬롯은 서버 원문을 남겨도 목록에서 빠져, 다른 기기에서는 그 슬롯이 사라진다
- 위치: src/cloudSave.ts:1573~1590 (원문·해시는 남기지만 `meta.slots` 는 local.slots 만). 읽기는 목록에 있는 슬롯만 읽는다(src/cloudFirebase.ts readAccount)
- 함수(3f2f167): `cloudSave.ts doFlush`
- 실패 입력: 슬롯 1·2 를 올림 → 이 기기 슬롯 2 원문 손상 → 슬롯 1 저장 → 새 기기 로그인
- 결과: 새 기기에 슬롯 2 없음. 서버 문서는 있지만 아무도 읽지 않는다. 기대: 16-4(C.904) '깨져 열 수 없을 때는 서버의 그 슬롯 원문을 지우지 않는다' 의 취지
- 재현: 재현됨 'E' 서버 `list [[1,…]] docs [1,2]`, 새 기기 `슬롯2 empty`. 기존 테스트(c904 '열 수 없는 기기 슬롯')는 문서가 남는지만 본다
- 고치는 방향: 남긴 슬롯은 서버 목록의 옛 항목(요약·해시)도 그대로 다시 쓴다. S~M, 세이브 형식 변경 없음

#### S6 [상] 두 기기가 서로 다른 슬롯을 진행하면 서버 목록과 원문이 어긋나고 기기끼리 갈라진다
- 위치: src/cloudSave.ts:1497~1502 · 1572 (올릴 슬롯을 '옛 맞춘 판' 해시로 고름 — 1479 의 늦은 도착 경로는 서버 해시로 바르게 함), 판정이 계정 통째 581
- 함수(3f2f167): `cloudSave.ts reconcileSame` · `cloudSave.ts doFlush` · `cloudSave.ts decideSameAccount`
- 실패 입력: 기기 2 가 슬롯 1 을 4단계로 올림 → 그 뒤 기기 1(잠들어 있던 쪽)이 슬롯 2 를 진행해 올림
- 결과: 서버 목록은 슬롯 1 = 2단계, 원문은 4단계. 기기 1 은 2단계, 새 기기는 4단계로 보인다. 기기 1 에는 알림이 없고 기기 2 의 슬롯 1 은 기기 1 백업에만 있다
- 재현: 재현됨 'F' `server list [[1,1],[2,3]] · slot1 doc tier 3 · dev1 1/3 · dev3 3/3` (숫자는 0부터)
- 고치는 방향: stashAccountCopy 뒤 맞춘 판 기록을 hashesOf(server) 로 바꾼다(S). 슬롯별 승패로 바꾸는 것은 규칙 변경이라 사용자 결정. 세이브 형식 변경 없음

#### S7 [중] 로그인이 앱 밖에서 풀린 뒤 한 진행은 다른 계정으로 로그인하면 경고·올리기·백업 없이 사라진다
- 위치: src/cloudSave.ts:1200~1209 (주인 기록은 A 로 남음) → 1392~1395
- 함수(3f2f167): `cloudSave.ts onAuth` · `cloudSave.ts syncWithServer`
- 실패 입력: 계정 A 로그인 중 토큰 만료·인증 저장소 삭제 → 로그아웃 상태로 계속 진행 → 계정 B 로그인
- 결과: `asks 0`, 기기 비움, A 의 서버 판은 옛 진행. 주석 'A 는 바꾸기 전에 올렸다' 가 이 길에서는 성립하지 않는다
- 재현: 재현됨 'H 인증 밖에서 풀림 → B 로그인'. 같은 계정으로 다시 로그인하면 정상('H2')
- 고치는 방향: 맞춘 판 해시와 지금 기기가 다르면(안 올린 진행) ③ 처럼 묻는다. S~M, 세이브 형식 변경 없음

#### S8 [중] 시계가 앞선 기기가 충돌에서 늘 이겨, 실제로 더 최근인 다른 기기 진행을 덮는다
- 위치: src/cloudSave.ts:581 · 1585 (양쪽 모두 기기 시계)
- 함수(3f2f167): `cloudSave.ts decideSameAccount` · `cloudSave.ts doFlush`
- 실패 입력: 기기 1 시계가 3일 빠름, 안 올린 진행이 조금 있음. 기기 2 가 하루 뒤 4단계까지 올림 → 기기 1 저장
- 결과: 서버가 4단계 → 3단계로 돌아가고 4단계 판은 기기 1 백업에만
- 재현: 재현됨 'I 시계 앞선 기기' `server [[1,2]] dev 2 bk 3`
- 고치는 방향: 서버 시각(serverTimestamp)과의 차이로 기기 시각을 보정해 비교. M, 세이브 형식 변경 없음

#### S9 [중] localStorage 접근 자체가 막힌 브라우저(사이트 데이터 차단)에서는 빈 화면으로 멈춘다
- 위치: src/ui/app.ts:204 (`localStorage` 를 감싸지 않고 읽음)
- 함수(3f2f167): `app.ts startApp`
- 실패 입력: 브라우저 설정에서 쿠키·사이트 데이터 차단 후 접속
- 결과: startApp 이 예외로 끝나 글자 하나 없는 화면, 안내 없음
- 재현: 재현됨 save-ui.cjs `getter text: "" errs: ['denied']`, 위치는 save-ui2.cjs 스택(startApp). 접근은 되고 쓰기만 막히면 처음 화면은 정상
- 고치는 방향: try 로 감싸 실패하면 메모리 저장소 + '저장되지 않습니다' 안내. S, 세이브 형식 변경 없음

#### S10 [중] 저장 공간이 가득 차면 슬롯을 지울 수 없고, 덮어쓰기는 약속한 백업 없이 진행된다
- 위치: src/saveSlots.ts:149 (백업 실패 = 삭제 실패) · src/ui/app.ts:1264 (stashSlot 결과를 안 봄) · 1233 (안내 문구) · 558 ('쓰지 않는 슬롯을 비우면 됩니다') · src/saveBackup.ts:114
- 함수(3f2f167): `saveSlots.ts deleteSlot` · `app.ts renderSpecies` · `app.ts renderSlotPick` · `app.ts persist` · `saveBackup.ts applyImport`
- 실패 입력: 저장 공간이 거의 찬 상태에서 슬롯 삭제 / 덮어쓰고 새로 시작 / 가져오기
- 결과: 삭제는 '지우지 못했습니다', 가져오기는 실패(공간 확보 없음). 새로 시작은 '백업에 한 번 보관됩니다' 라고 한 옛 세이브가 백업 없이 사라진다. 저장 실패 알림도 실행당 한 번뿐이다(app.ts:554)
- 재현: 저장 함수 수준에서 재현됨 '용량 부족 삭제·새 게임·가져오기' `stash false delete false · new game write ok backup false · import false`. 화면 문구·흐름은 코드로만 확인
- 고치는 방향: 삭제는 백업이 안 되면 한 번 더 묻고 지우기, 새로 시작은 백업 실패 때 멈추고 묻기, 가져오기는 writeSlotSave 의 공간 확보를 같이 씀. S~M, 세이브 형식 변경 없음

#### S11 [하] 올리기 응답을 잃으면 자기 옛 판이 '다른 기기 판'으로 잡혀 슬롯 백업을 덮는다
- 위치: src/cloudSave.ts:577 (뒤쪽 `server.meta.device === device` 조건이 앞 조건과 같아 아무 일도 안 함) · 1498 · 559~568 (내용이 같은 슬롯 백업까지 덮음)
- 함수(3f2f167): `cloudSave.ts decideSameAccount` · `cloudSave.ts reconcileSame` · `cloudSave.ts stashAccountCopy`
- 실패 입력: 서버에는 써졌는데 응답 시간 초과 → 그 사이 한 번 더 저장
- 결과: 환생·부활 직전 백업 같은 쓸모 있는 백업이 몇 초 전 자기 사본으로 바뀐다. 진행 손실은 없다
- 재현: 재현됨 'O 응답 유실' `backup before 1 after 2 reason cloud`
- 고치는 방향: 서버 판의 device 가 나이고 base 가 내가 맞춘 판이면 upload 로 본다. S, 세이브 형식 변경 없음

#### S12 [하] 도구 허브(/tools/)를 열면 오프라인 게임 화면이 도구 허브로 바뀐다
- 위치: scripts/sw-template.js promoteShell·shellAssets (부르는 자산이 0개면 통과), 제외 경로는 `/art-studio/` 뿐. 페이지는 public/tools/index.html
- 실패 입력: 워커가 켜진 브라우저로 `/tools/` 방문 → 오프라인(또는 3초 넘게 느린 망)에서 게임 열기
- 결과: 게임 대신 'BHA 도구 허브'. 온라인으로 게임을 한 번 열면 돌아온다. 도구를 쓰는 사람만 해당
- 재현: 재현됨 sw.test.ts `then offline game: BHA 도구 허브` (워커 코드를 가짜 캐시로 실행, 실제 배포에서는 안 봄)
- 고치는 방향: 자산이 0개면 승격하지 않기 + `/tools/` 제외. S, 세이브 형식 변경 없음

#### S13 [하] 이름이 'feast' 인 캐릭터는 형식 142 변환 때 이름이 'tonic' 으로 바뀐다
- 위치: src/game.ts:3341 · 3347~3368 (런 로그 밖 모든 글자를 바꿈)
- 함수(3f2f167): `game.ts SAVE_MIGRATIONS` · `game.ts replaceRemovedFood`
- 실패 입력: 형식 141 이하 세이브의 이름이 정확히 `feast`
- 결과: 이름 변경. 재현: 재현됨 'feast 이름' `feast -> tonic`
- 고치는 방향: name 칸 제외. S, 세이브 형식 변경 없음

#### S14 [하] navigator.locks 가 없는 브라우저에서 두 탭을 0.3초 안에 같이 열면 둘 다 플레이된다
- 위치: src/tabLock.ts:58~71 (기다리는 동안의 'who' 에는 답하지 않음)
- 함수(3f2f167): `tabLock.ts acquirePlayLock`
- 실패 입력: 옛 브라우저(BroadcastChannel 만 있음)에서 탭 복원 등으로 동시에 시작
- 결과: 한 번에 한 창 규칙이 안 걸림. 재현: 재현됨 'tabLock 동시 시작' `two tabs true true`
- 고치는 방향: 물을 때 시작 시각·난수를 실어 작은 쪽이 이기게. S, 세이브 형식 변경 없음

### 확인했고 문제 없던 것
- 형식 87~142 번호를 붙인 새 세이브(두 종족) 변환: 예외·거절 없음, 골드 유지. 지금 구조에 옛 번호만 붙인 것이라 옛 구조 자체의 시험은 아니다
- 필드 왕복: 새 세이브 두 종족 차이 0. 봇 1,500판 호로 세이브(압축 덩어리 포함) 저장→불러오기 차이 0. 숫자·참거짓 124칸을 하나씩 바꿔 보니 8칸만 되돌아갔고, 모두 상한 자르기나 붕옥 탭이 닫힌 조합이라 정상으로 보인다
- 잘린 JSON·null·숫자·배열: 불러오기 null, 손상 표시, 백업으로 복구, 손상본은 백업 자리에 남음. 미래 형식은 '열 수 없음'으로 표시
- 재화 음수·글자·null → 0, 소수 → 내림. 쓰기만 막힌 저장소 → 'failed', 처음 화면 정상
- 시계를 24시간 앞당겼다 되돌림: 대기 보상 24시간은 한 번 받지만 되돌린 뒤 실제 시각이 따라올 때까지 다시 쌓이지 않음(반복 이득 없음)
- 잠든 기기 복귀·모르는 서버 판 거절(C.904)은 기존 테스트 코드로 확인(이번에 다시 돌리지는 않음)
- firestore.rules: 본인 uid 만 읽기·쓰기, 그 밖 경로 막힘(코드로만 확인). 원문 한도는 글자 수, 코드는 바이트 기준이라 코드가 더 엄격하다. slot 값과 문서 번호 일치, common·device 크기는 검사하지 않지만 자기 문서에만 영향

### 못 본 곳
- 실제 Firebase(SDK·규칙 에뮬레이터·토큰 만료·팝업 로그인), 실제 폰·사파리, 실제 localStorage 5MB 한도
- 서비스 워커를 배포 빌드로 실제 브라우저에서 돌리지 않음. '옛 번들 + 새 형식 세이브'는 코드로만 봤다: 기기 슬롯은 '열 수 없음'으로 막힌다. 서버 판이 아직 옛 형식이면 위 '목록에서 빠짐'과 같은 일이 날 수 있다(의심, 재현 안 함)
- 옛 형식의 실제 세이브 원본, 사신·두 트랙·초월자·장비·펫이 찬 세이브의 왕복, 문자열·배열 칸을 하나씩 바꾸는 검사
- 큰 세이브(1.2MB 이상)로 로그아웃하는 흐름을 화면에서 끝까지 하지 않음(함수 수준까지)
- src/ui/app.ts 는 저장 관련 부분만 읽음

### 안 쓰는 코드·데이터
- src/cloudSave.ts:577 뒤쪽 조건(앞 조건과 같음)
- src/saveBackup.ts `BACKUP_KEY` 는 src 에서 안 쓰고 테스트만 쓴다 (`isUpdateReady`·`*ForTest`·`recoverSpaSoak` 도 파일 밖에서는 테스트만)
- idleGearHeld 설명(src/game.ts:101)은 '트랙 칸'이지만 실제로는 슬롯 공용 칸 — 주석만 틀림
- scripts/sw-template.js 의 '코드 분할 조각이 없다' 취지 주석은 낡음(firebase 조각이 따로 있다)


---

## 상세 A. 모험·지도·던전

재현 자료: `<임시>/tests-adventure/` (fuzz·repro·repro2 = vitest, browser/ = Playwright p·q·t.cjs). 고친 파일 없음.
화면 재현은 테스트 모드(`?test=1`)·개발 서버에서 했다.

#### A1 [상] 우라하라를 12걸음째 이후에 만난 모험은 새로고침하면 통째로 폐기된다
- 위치: src/engine/expedition/expedition.ts:1010 부근(enterMazeCell 이 걸음 수를 그대로 마주침 cell 로 넘김)·404(rollWandererAt) / src/engine/expedition/snapshot.ts:171(`m.cell < L`, L = loopTiles 12) / src/game.ts:2227(corrupt → activeExpedition = null)
- 함수(3f2f167): `expedition.ts enterMazeCell` · `snapshot.ts validShape` · `game.ts readActiveExpedition`
- 실패 입력: 스토리 4-1 이후(외길 15~20칸)나 무한 모험에서 12걸음째 이후 칸에서 우라하라를 만남 → 모험이 끝나기 전에 앱이 다시 켜짐
- 결과: 중간 저장이 '손상'으로 판정돼 지워진다. 골드·먹이·흡수·노력치·장비가 정산 없이 사라지고 런 로그에 패배 한 줄만 남는다 / 기대: 이어하기 (GDD 6-11 자동 저장)
- 재현: 재현됨(repro.test.ts A). 시드 400판씩 — 4-1: 마주침 72판 중 복원 실패 25판, 8-12: 82 중 35, 무한 1바퀴: 63 중 17. 예: cell 17, 번 골드 467 → `read: corrupt, active: null`. 펫 없이도 4챕터 이후 판의 약 6~9%가 이 상태가 되고, 실제 손실은 그 뒤 새로고침했을 때만
- 고치는 방향: 검사 상한을 미로면 걸음 수 기준으로 풀거나 L 검사를 없앤다. S, 세이브 형식 변경 없음(이미 저장된 판도 같이 살아난다). '12 이상은 깨진 값'으로 보는 기존 검사 tests/c549.test.ts:219 도 같이 고쳐야 한다

#### A2 [상] 자동 진행 중 보물 상자 연출에서 [중지]·[일시정지]를 누르면 화면이 멈춘다
- 위치: src/ui/expeditionView.ts:681 stopAuto(phase 'event' 면 `clock.cancel()`) · 1054~1120 상자 연출(같은 clock 'phase' 로 이어짐) · 648(일시정지도 stopAuto) / src/ui/bha/expedition.ts:59 watchdogAction(event 는 아무 일 안 함)
- 함수(3f2f167): `expeditionView.ts stopAuto` · `expeditionView.ts startChest` · `expeditionView.ts expeditionView` · `expedition.ts watchdogAction`
- 실패 입력: 환생 1회 이상, 자동 진행 모험, 상자를 때리는 순간부터 결과 칸이 뜨기 전까지(약 1초)에 [중지] 또는 [일시정지]
- 결과: 상자 결과 창이 영영 안 뜬다. 12초 뒤에도 그대로이고 Esc 도 안 듣는다. event 단계라 귀환도 안 된다. 앱을 다시 켜면 상자부터 이어진다(잃는 것 없음) / 기대: 수동으로 바뀌고 상자 연출은 계속
- 재현: 재현됨(browser/p.cjs — 때리기·열림·일시정지 세 경우 모두 12초 뒤 phase event 그대로). 상자가 다가오는 동안 누르면 정상. 일시정지 뒤 [계속]을 누른 경우는 돌려 보지 않았다
- 고치는 방향: stopAuto 에서 상자 연출 중(chest !== null)이면 clock 을 지우지 않는다. S, 형식 변경 없음

#### A3 [상] 무한 모험에서 지면 마지막 바퀴가 아니라 모든 바퀴의 획득물을 잃는다
- 위치: src/engine/expedition/expedition.ts:793 startNextStageLap(`stage.run` 만 올리고 `exp.lap` 은 1 그대로) · 2537 · 2573 · 2595(`a.lap === exp.lap` 이면 잃음)
- 함수(3f2f167): `expedition.ts startNextStageLap` · `expedition.ts endExpedition` · `expedition.ts summarize`
- 실패 입력: 무한 모험 3바퀴째 전투에서 패배(또는 30분 넘게 비워 실패 정산)
- 결과: 1·2바퀴에서 번 것까지 전부 lost / 기대: "패배하면 마지막 바퀴에서 얻은 것만 잃는다", 전부 잃는 것은 바퀴가 없는 스토리와 시간 초과만 (GDD 6-11, 6-18)
- 재현: 재현됨(repro.test.ts C) `run 3, lap 1, gold 103 → kept 0 lost 103`
- 고치는 방향: 획득 기록의 lap 에 지금 바퀴(stage.run)를 쓰는 함수를 하나 둔다. 단순히 exp.lap 을 올리면 winHealByLap·적 배율·허기 급증·리스크 가산이 한꺼번에 켜져 밸런스가 바뀌므로 피한다. M, 형식 변경은 없어도 된다(이어 온 옛 판은 lap 1 로 남음)

#### A4 [중] 모험으로는 펫 친밀도가 전혀 오르지 않고 바퀴 끝 펫 드롭도 없다
- 위치: src/game.ts:1841~1842(petLaps 에 `exp.lapsCompleted`) · src/engine/expedition/expedition.ts:1431~1433(lapsCompleted·lapPetRolls 는 옛 바퀴 길에서만 불림)
- 함수(3f2f167): `game.ts settlePets` · `expedition.ts advance`
- 실패 입력: 펫을 데리고 스토리 4-1 을 10판, 무한 모험(3바퀴 넘게)을 10판
- 결과: 친밀도 바퀴 수 0 그대로. 대기 보상으로만 오른다 / 기대: 데리고 다닌 원정 바퀴로 10·30·60·100 에서 오름 (GDD 9-4)
- 재현: 재현됨(repro2.test.ts '펫 친밀도') 둘 다 `10판 뒤 laps 0`. 펫 드롭은 코드로만 확인
- 고치는 방향: 무한 = 마친 바퀴 수. 스토리 한 판을 몇 바퀴로 칠지는 규칙이라 사용자 결정이 필요하다. S, 형식 변경 없음

#### A5 [중] 사냥꾼 히든 진화 조건을 채울 수 없다 ⟶ E1 과 같음
- 위치: src/game.ts:1620(`b.lap >= hunterLap`, hunterLap = 5) — 전투 기록 lap 이 모든 모험에서 1
- 함수(3f2f167): `game.ts recordExpedition`
- 실패 입력: 무한 모험을 8바퀴까지 돌며 5바퀴 이후 강적 2마리 이상 처치
- 결과: hunterRuns 가 안 오른다 → h4:hunter 와 히든 통로의 사냥꾼 조건이 도달 불가 / 기대: 5바퀴째 강적 2회 처치 원정 3번(통로 2번) (GDD 8절)
- 재현: 재현됨(repro2.test.ts '사냥꾼 조건') 조건을 채운 12판에서 `hunterRuns undefined, 전투 기록 lap 최대 1`
- 고치는 방향: 전투 기록에 stage.run 을 남기고 그것으로 센다(위 '모든 바퀴 상실'과 같은 원인, 함께 고치면 좋다). S~M

#### A6 [중] 탑·보스전·요일던전 결과가 [계속]을 눌러야 저장된다 — 이겨도 날아가고, 져도 무를 수 있다 ⟶ U2 와 같음(탑·보스전 화면 재현은 이쪽)
- 위치: src/ui/app.ts:2348 runTower · 2221 startSpecialRun(onEnd 에서만 기록, `onDecided` 없음). 모험 전투는 C.510 에서 onDecided 로 고쳐졌고(2525) 여기엔 빠졌다. onDecided 를 넘기는 곳은 2525 하나뿐이라 쟁탈전·아란칼화도 같은 구조로 보인다(코드로만)
- 함수(3f2f167): `app.ts runTower` · `app.ts startSpecialRun` · `app.ts beginBattle`
- 실패 입력: ① 보스전을 이기고 승리 창에서 [계속] 전에 앱이 꺼짐 ② 빈사로 탑에서 지고 결과 창에서 새로고침
- 결과: ① 입장권만 쓰이고 보상·처치 기록 없음 ② 패배 기록과 빈사 사망이 없던 일이 됨 / 기대: 판정 순간 저장. GDD 6-11 의 이 규칙은 모험 절에 적혀 있어 다른 전투에도 적용할지는 확인이 필요하다
- 재현: 재현됨(browser/t.cjs) 탑·보스전 × 승리·패배 네 경우 모두 새로고침 뒤 기록 0, dead false. 입장권 소모는 코드로만 확인(테스트 모드는 입장권을 다시 채운다)
- 고치는 방향: onDecided 에서 기록·저장하고 onEnd 는 화면만 넘긴다. 요일던전은 마지막 판 또는 패배 때 정산. M, 형식 변경 없음

#### A7 [중] 토벌전 [연습]이 소모품을 실제로 쓴다
- 위치: src/ui/app.ts:2497(expBattleItemOpts 에 연습 검사 없음) · 2620 openBag(걷기 가방도 같음). 요일던전·보스전은 `practice ? {} : …` 로 막혀 있다
- 함수(3f2f167): `app.ts beginBattle` · `app.ts showExpedition`
- 실패 입력: 토벌전 → [연습] → 전투 중 [소모품]
- 결과: 회복약 5개 → 4개로 저장 / 기대: 연습은 끝나면 원래 상태 그대로 (GDD 6-16)
- 재현: 재현됨(browser/q.cjs) 토벌전 `n 5 → 4`, 보스전 연습은 5 그대로. 걷기 가방은 코드로만 확인
- 고치는 방향: raidRuns 의 practice 면 소모품·가방을 싣지 않는다. S

#### A8 [중] 토벌전에는 빈사 페널티(체력 10%·속도 절반)가 안 걸린다
- 위치: src/ui/app.ts:2154 startRaid(createExpedition 에 `care` 를 안 넘김)
- 함수(3f2f167): `app.ts startApp`
- 실패 입력: 빈사 상태로 토벌전 입장
- 결과: 온전한 체력·속도로 싸운다 / 기대: 원정 밖 전투도 빈사면 체력 10%·속도 절반 (GDD 3절, 보스전은 적용됨)
- 재현: 재현됨(browser/q.cjs) 같은 몸 토벌전 `maxHp 241, speed 1` · 보스전 `maxHp 24.1, speed 0.5`
- 고치는 방향: `care: { weak: false, tired: false, dying: battleCareOf(s0).dying }` 를 넘긴다. S

#### A9 [중] 배고픔이 높으면 토벌전이 도중에 '탈진'으로 실패하고 입장권을 잃는다
- 위치: src/ui/app.ts:2154(`hunger: s0.nest.hunger`) · src/engine/expedition/expedition.ts:1423~1428
- 함수(3f2f167): `app.ts startApp` · `expedition.ts advance`
- 실패 입력: 배고픔 92 이상으로 토벌전 입장
- 결과: 전투를 다 이겨도 `exhausted` 로 실패. 화면에 미리 알리는 곳을 찾지 못했다 / 기대: 토벌전은 배부름을 남기지 않는 콘텐츠이고(app.ts prepareRaidEnd 주석), 요일던전·보스전은 배고픔을 안 본다
- 재현: 재현됨(repro2.test.ts S) 작전 5개 모두 `90 → raid-clear, 92 → exhausted`. 의도라는 기록은 GDD 6-16 에서 못 찾았다
- 고치는 방향: 토벌전은 hunger 0 으로 시작하거나 raid 면 탈진 판정을 건너뛴다. S

#### A10 [중] 기기 시계를 앞뒤로 옮길 때마다 입장권이 다시 찬다 ⟶ G1 과 같음
- 위치: src/engine/specialDungeon.ts:149 · 155(`!==` 비교)
- 함수(3f2f167): `specialDungeon.ts refillTickets`
- 실패 입력: 입장권을 다 쓰고 시계를 지난주로 → 다 쓰고 다시 오늘로 → 반복
- 결과: 왕복마다 요일 2·보스 3·토벌 2장이 다시 찬다 / 기대: 되돌린 시계로는 안 참 (대기 보상·돌봄 시간에는 역행 방어가 있다)
- 재현: 재현됨(repro.test.ts B) 5번 왕복에 70장 사용
- 고치는 방향: `ds > t.dayStart` 일 때만 채운다(미래로 갔다 온 세이브는 그날까지 안 참 — 대기 보상과 같은 방식). 앞으로만 옮기는 것은 이것으로 못 막는다. S, 형식 변경 없음

#### A11 [중] 무한 모험은 새 바퀴 초반에 귀환하면 영구 타일 굴림이 없다
- 위치: src/engine/expedition/expedition.ts:2336(지금 바퀴의 visited 만 셈, prevLaps 무시)
- 함수(3f2f167): `expedition.ts rollPermTile`
- 실패 입력: 2바퀴를 마치고 3바퀴째 첫 칸에서 [귀환하기]
- 결과: 마친 바퀴 0 으로 쳐서 굴림 없음. 추가 바퀴당 +4% 도 지난 바퀴분이 안 붙는다 / 기대: 마친 바퀴 1 이상이면 40% + 추가 바퀴당 4% (GDD 6-5)
- 재현: 재현됨(repro.test.ts F) 3바퀴 첫 칸 귀환 150판 중 타일 0장
- 고치는 방향: prevLaps 의 걸음 수를 합친다. S

#### A12 [하] 무한 모험에서 보스를 여러 번 잡아도 도감·보스 기록은 1번만 는다
- 위치: src/engine/expedition/expedition.ts:802(새 바퀴에 result 를 비움) · src/game.ts:2075 settleFreeBoss
- 함수(3f2f167): `expedition.ts startNextStageLap` · `game.ts settleFreeBoss`
- 결과: 보스 2번 처치 → 도감 kills 1, bossBattles 1줄. 마지막 바퀴에 보스가 없으면 0 이 된다(코드로 확인)
- 재현: 재현됨(repro2.test.ts D) `bossKills 2, kills 1`
- 고치는 방향: 바퀴 끝에서 결과를 목록에 쌓고 정산 때 모두 기록. M, 중간 저장에 칸 추가

#### A13 [하] 무한 보스를 이긴 직후 끝방에서 귀환하면 보스 처치 수가 빠진다
- 위치: src/engine/expedition/expedition.ts:947(다음 걸음에서만 bossKills +1)
- 함수(3f2f167): `expedition.ts advanceBranch`
- 결과: 보스를 이겼는데 기록 `boss 0`. 첫 '깸' 영옥은 보스가 3바퀴부터 나와 바퀴 조건으로 받으므로 손해 없음. 창은 다음 걸음 전 1초 남짓
- 재현: 재현됨(repro2.test.ts E) `run 5, result won, endless {laps 5, boss 0}, 영옥 5`
- 고치는 방향: 정산 때 끝방 승리가 아직 안 세졌으면 더한다. S

#### A14 [하] 자동 전투에서 소모품을 쓴 뒤 [중지]·자동 블록을 누르고 새로고침하면 사용 횟수만 깎인다
- 위치: src/ui/app.ts:2525 아래 autoRun onStop·onBlocks(전투 중 saveProgress) · src/game.ts:2196 restoreBattleEntry(개수만 복구)
- 함수(3f2f167): `app.ts beginBattle` · `game.ts restoreBattleEntry`
- 결과: 전투는 처음부터, 약 개수는 복구되지만 이번 모험 사용 횟수는 줄어든 채 / 기대: 전투 직전 상태
- 재현: 재현됨(repro2.test.ts V, 엔진 순서대로) `충전 3 → 2, 개수 3`
- 고치는 방향: battleEntry 에 lapItems 길이·itemCharges 를 함께 넣는다. S, 중간 저장에 선택 칸 추가

#### A15 [하] 입장권 없음 알림이 없어진 판매처를 안내한다
- 위치: src/ui/app.ts:2160 · 2227(`상점 기타 탭`)
- 함수(3f2f167): `app.ts startRaid`
- 결과: 입장권 판매는 우라하라로 옮겨졌는데(balance.ts:2136 부근 주석) 옛 자리를 알려 준다. 평소엔 [입장]이 비활성이라 이 알림은 드물다
- 재현: 코드로만 확인
- 고치는 방향: 문구 교체. S

### 사용자 결정이 필요할 수 있는 것 (버그로 세지 않음)
- 무한 모험은 exp.lap 이 1 이라 승리 회복이 몇 바퀴든 10% 다. GDD 6-10 은 1바퀴 10% → 4바퀴부터 0. 다만 6-18 난이도 기준 측정(3.7바퀴)이 지금 상태에서 나온 값이라 고치면 다시 맞춰야 한다. 5바퀴 이후 리스크 가산(8절)도 같은 이유로 안 걸린다.

### 확인했고 문제 없던 것
- 미로 생성: 실제 크기 9×6 6,000 시드 · 16×10 1,200 시드에서 오류·예외·막다른 길 0, 최대 29ms. (게임에서 안 쓰는 3×3 은 254/500 예외)
- 봇 진행 614판 45,535걸음(스토리 전 스테이지 × 일반·어려움 × 두 종족, 무한 1~20, 토벌전 5개): 무작위 시점 저장→복원 실패 0·내용 달라짐 0·NaN 0·범위 밖 0·멈춤 0. 전투는 결과만 정해 빠르게 넘겼고, 이 퍼즈에는 우라하라를 넣지 않았다(위 첫 항목이 그 구멍)
- 두 번 정산: 모험 끝·특수던전 끝 모두 한 번만 돌게 막혀 있음(코드로 확인)
- 출발 때 소모(타일·출정품)와 중간 저장은 같은 동기 흐름. 입장권은 입장 순간 차감(그만둬도 안 돌려줌 = 규칙)
- 전투 중 새로고침 = 같은 시드로 다시(규칙), 흡수 후보 재굴림 없음
- 상인에게 쓴 골드는 져도 유지(규칙). 그래서 정산 골드가 음수로 보일 수 있으나 저장 골드는 0 아래로 안 감
- 탑은 이긴 층 재도전이 화면에 없음 → 수련권 반복 불가
- 맡은 파일에서 종족 하드코딩은 눈에 띄지 않음

### 못 본 곳
- 실제 전투를 끝까지 치르는 장시간 봇(밸런스 영역), 세로 화면·실기기
- 원정 중 다른 기기 클라우드 저장과 겹칠 때, 여러 탭 동시 실행
- expeditionView.ts 1260행 이후 일부, 중간 저장의 옛 형식 마이그레이션 경로는 훑기만 함
- 30분 시한 직전 새로고침, 밸런스 버전이 바뀐 직후 정산은 코드로만 봄

### 안 쓰는 코드·데이터
- 게임 코드에서 부르는 곳이 없음(테스트에서만 쓰는 것 있음): `chooseStage`(expedition.ts), `stageForStar`(adventure.ts), `mazeMinForkGap`(maze.ts), `raidBattleCount`(specialDungeon.ts)
- 미로 전환 뒤 실제로 안 닿는 것으로 보임(지우기 전 확인 필요): 드래프트(chooseDraft·botDraft·바퀴 끝 창의 드래프트 분기), 옛 바퀴 길 배치(beginPlanning·finishPlanning·moveTile·swapTiles·swapWithHand·chooseGround·chooseDifficulty, planView·road), 자유 모험 보스 굴림(rollFreeBoss·pendingFreeBoss), 바퀴 끝 펫 굴림(lapPetRolls)
- 값이 비어(0·빈 표) 효과 없는 분기: `boss.reward.firstJade`, `chapterBossJade`


---

## 상세 E. 진화·환생·붕옥·초월자

임시 테스트: `<임시>/tests-evolution/` (repro · integrity · fuzz · helper). 저장소의 `tests/tmp-evolution/` 에 두고 `npx vitest run tests/tmp-evolution` 으로 다시 돌린다.

#### E1 [상] 사냥꾼형(h4:hunter — 카사도르·추성)은 어떤 방법으로도 열리지 않는다
- 위치: src/game.ts:1620 (`b.lap >= HD.hunterLap`), src/engine/expedition/expedition.ts:793 `startNextStageLap`, 2107~2115 `chooseContinue`, src/config/balance.ts hidden.hunterLap 5
- 함수(3f2f167): `game.ts recordExpedition` · `expedition.ts startNextStageLap` · `expedition.ts chooseContinue`
- 실패 입력: 3단계에서 스토리·무한 모험을 아무리 돌며 강적을 잡는다
- 결과: 무한 모험의 다음 바퀴는 `exp.stage.run` 만 올리고 `exp.lap` 은 늘 1 이다. 전투 기록의 lap 도 1 이라 '5바퀴째 이상' 이 거짓 → `hunterRuns` 0. 스토리는 바퀴 자체가 없다(v6.613). 실제 게임이 만드는 모험은 전부 미로(`branch`)라 옛 `exp.lap++` 길은 타지 않는다. 기대(GDD 8-8): 5바퀴째 강적 2마리 원정 3번이면 사냥꾼형. 이 진화체와 거기 달린 특성 칸·펫 칸, 3단계 통로의 사냥꾼 갈래(hunterRuns 2)도 같이 죽는다
- 재현: 재현됨 (integrity.test '사냥꾼형') `run 288 exp.lap 1 battles 1959 elites won 504 max battle.lap 1`. 이 봇 원정은 끝나지 않아 정산까지는 안 갔고, hunterRuns 0 은 game.ts:1620 의 조건식으로 확인
- 고치는 방향: 전투 기록 lap 에 `stage.run` 을 쓰거나 판정에서 run 을 본다. S, 세이브 형식 변경 없음. 단 고쳐도 무한 모험은 환생 1회 뒤라 첫 생에는 못 연다 — 조건을 스토리에 맞출지는 사용자 결정

#### E2 [상] 이치고 '천년혈전' 전투 모드가 모험에서 적용되지 않고, 모험 한 번 뒤 풀린다
- 위치: src/engine/evolution/evolution.ts:230-232 `cloneEvolution` 이 kit 을 `{id, levels}` 만 복사(`mode` 빠짐). 부르는 곳 expedition.ts:664(출발), game.ts:1614(정산), game.ts:788(초월자 부활)
- 함수(3f2f167): `evolution.ts cloneEvolution` · `expedition.ts createExpedition` · `game.ts recordExpedition` · `game.ts performRevive`
- 실패 입력: 이치고 트랙에서 [천년혈전] 선택 → 모험 출발 → 귀환
- 결과: 모험 전투는 기본 모드 블록(월아)으로 싸우고, 귀환하면 세이브의 mode 가 사라져 기본으로 돌아간다. 스킨만 혈쇄로 남는다. 부활도 같다. 세이브의 진화 상태를 바로 쓰는 전투(번호 쟁탈전 등과 같은 방식)는 복사하지 않아 정상 — 그래서 방 기준 시험에선 안 보인다. 기대(GDD 12-4): 고른 모드로 모험
- 재현: 재현됨 (repro.test 'kit.mode') `tybw exp mode= basic blocks getsuga | 방 mode= tybw tybw kodachi,odachi`, 정산 뒤 `{ id:'ichigo', levels:{} } trskin:ichigo:bloodchain`
- 고치는 방향: `kit: { ...e.kit, levels: {...} }`. S, 형식 변경 없음. 이미 모드를 잃은 세이브는 다시 고르면 된다

#### E3 [중] 합체하면 두 캐릭터의 무기 강화·박은 각인석이 사라지는데 확인 창에 없다
- 위치: src/game.ts:1375 부근 `fresh()` (newTrack + 스킨·착용만), `inheritTranscendentTrack` 의 weapon 줄, src/ui/hogyokuView.ts:651 `fusionLists`
- 함수(3f2f167): `game.ts performFusion` · `hogyokuView.ts fusionLists`
- 실패 입력: 무기를 강화하고 각인석을 박은 두 캐릭터로 합체
- 결과: 초월자도 새 무기, 새 두 캐릭터도 새 무기 → 쓴 골드·제련석과 박혀 있던 각인석(가방으로 안 돌아옴)이 없어진다. 코드 주석은 "키웠던 캐릭터 트랙의 무기는 그 트랙에 그대로" 라 실제와 반대다. '사라지는 것' 목록에도 무기가 없다. 각자의 탑 최고 층(초월자는 높은 쪽 승계)·입장권도 목록에 없다. GDD 9-1 은 "초월자 트랙은 새 무기" 까지만 정해 두 캐릭터 쪽은 기획이 비어 있다 → 의도 확인 필요
- 재현: 재현됨 (repro.test '합체') 강화 10·7 + 각인 → 세 트랙 모두 `parts 0/0/0, engraves null`
- 고치는 방향: (가) 새 트랙에 weapon 유지, (나) 각인석만 가방으로, (다) 의도면 목록·주석 수정. 사용자 결정. S, 형식 변경 없음

#### E4 [중] 번호 쟁탈전 도중 새로고침하면 진 것으로 치지 않는다 (패배 회피·상대 난수 재굴림)
- 위치: src/ui/app.ts:3084-3125 `runRankBattle` — 시작 전에 `persist()` 만 하고 '싸우는 중' 표시가 없다. 결과는 끝날 때만 기록하고 시드는 매번 `Math.random`
- 함수(3f2f167): `app.ts runRankBattle`
- 실패 입력: 지기 직전에 새로고침/앱 종료
- 결과: 도전 전 상태로 돌아가 바로 다시 도전할 수 있다. 기대(GDD 11-2 "도중에 빠질 수 없다", 11-1 패배 = 한 칸 하락 + 모험 한 번 뒤 재도전). [그만두기]는 이미 패배로 처리하므로 새로고침만 빠져나간다. 빈사로 도전했을 때의 사망도 피한다
- 재현: 코드로만 확인 (화면에서 돌려 보지 않음)
- 고치는 방향: 시작할 때 도전 표시를 세이브에 남기고 불러올 때 표시가 있으면 패배 정산. M, 칸 추가(없으면 안 싸우는 중 — 선택 칸)

#### E5 [중] 부활하면 같은 접속 동안 환생으로 올린 4단계 노력치 상한이 빠진다
- 위치: src/game.ts:783-806 `performRevive` — `newEvolution()` 에 `evCapBonus` 를 옮기지 않는다(환생·불러오기는 채움)
- 함수(3f2f167): `game.ts performRevive`
- 실패 입력: 환생 1회 이상 → 사망 → 부활 → 새로고침 없이 4단계까지 다시 키움
- 결과: 상한이 3200 + 보너스가 아니라 3200, 다음 환생의 상한 증가 계산도 낮은 상한을 쓴다. 새로고침하면 되돌아온다. 기대(GDD 3-6 부활 창 "노력치 상한은 유지됩니다")
- 재현: 재현됨 (repro.test) `capbonus 294 → after revive undefined → after reload 294`, 퍼즈에서도 부활 뒤에만 어긋남
- 고치는 방향: `evolution.evCapBonus = statSum(save.rebirth.evCapBonus)` 한 줄. S, 형식 변경 없음

#### E6 [하] 사망·빈사 상태에서도 환생·합체가 된다
- 위치: src/game.ts:2798 `performRebirth`, 1305 `fusionGate`, src/ui/lcdScreens.ts:340 `rebirthOk`
- 함수(3f2f167): `game.ts performRebirth` · `game.ts fusionGate` · `lcdScreens.ts careView`
- 실패 입력: 4단계에서 사망한 채 상태 화면 → [환생]
- 결과: 환생은 성공하지만 새 1단계 몸이 `dead: true`·체력 2%·피곤 그대로라 바로 [부활]을 또 해야 한다. 빈사도 그대로 이어진다. 사망한 캐릭터로 합체하면 사망이 그냥 사라진다. GDD 3-6 은 "사망하면 [부활] 만 할 수 있다"
- 재현: 엔진은 재현됨 (repro.test) `rebirth true { dead: true, col: true, hp: 0.02, tired: true }`, `dead gate { ok: true }`. 화면 버튼이 안 막히는 것은 코드로 확인
- 고치는 방향: 두 관문에 `nest.dead` 거부. 빈사 때 풀지 막을지는 기획 확인. S, 형식 변경 없음

#### E7 [하] 합체 확인 창·붕옥 개발 요약 판의 옛 문구
- 위치: src/ui/hogyokuView.ts:651-666, 319(orbDetail)
- 함수(3f2f167): `hogyokuView.ts fusionLists`
- 결과: '강화로 오른 능력치 (새 캐릭터에도)' = 이미 붕옥 데미지로 바뀜(C.679). '스토리 모험 진행'이 남는다고 하지만 이어받는 것은 초월자뿐이고 새 두 캐릭터는 1-1부터다(재현: 초월자 cleared `{3-10:1}`, 두 캐릭터 `{}`). 합체 뒤 붕옥 데미지가 줄어든다는 문장은 실제(+150% 유지, GDD 12-3)와 반대
- 재현: 목록은 재현됨, 붕옥 문장은 코드로만 확인
- 고치는 방향: 문구만. S

#### E8 [하] 환생 엔진 함수가 트랙 규칙을 보지 않는다
- 위치: src/game.ts:2798 `performRebirth` (`trackRulesOf(save).rebirth` 확인 없음 — 화면만 막음)
- 함수(3f2f167): `game.ts performRebirth`
- 결과: 초월자에게 부르면 1단계로 내려가고 kit·basis·final 이 빠진다(불러오면 다시 채워짐). 지금 화면에서는 도달하지 않는다
- 재현: 퍼즈에서 직접 불렀을 때만. 방어용
- 고치는 방향: 관문 한 줄. S

#### E9 [하] 기획서·주석 불일치
- docs/gdd/11-rank-rebirth.md 11-4 "각성형·허무형 = 환생 1회 이상" ↔ 8-8 허무형에는 환생 조건이 없음(코드는 8-8 을 따름)
- src/game.ts 의 newTrack 설명 주석이 다른 함수 위에 있고, 환생 주석에 옛 '5단계'가 남음

### 확인했고 문제 없던 것
- 사냥꾼을 뺀 4단계 진화체: 무작위 전이 또는 판정 함수로 후보에 드는 것 확인. 단 독(t4:poison)은 전이에서 안 나왔고 조건식만 읽음. 각성·허무·물흙 융합은 판정 함수에 조건을 채워 넣어 확인(실제 플레이 빈도는 안 잼)
- 칭호: 조건의 진화체·보스 id 는 모두 존재. hidden-rank-1·2, tag-2·3 은 조건 없음 = [미정]으로 이미 알려짐
- 데이터 참조: 진화체·고유 능력·물공 블록·특성 풀·효과·밸런스 프로필·콤보·해방·고유 블록·초월자 모드 블록 id 이상 없음. 사신 formLooks 와 일부 호로 히든 외형은 비어 있음(그림 대기로 보고 버그로 올리지 않음)
- 퍼즈 두 번(약 12만 + 8만 걸음: 모험·진화·취소·환생·사망·부활·합체·트랙 교체·저장/불러오기): 예외·NaN·음수 재화·칸 중복·보유 중복·불러오기 실패·트랙 유실 없음. 저장 왕복 차이는 0↔없음, 트랙 순서, 시험용으로 억지로 만든 상태뿐
- 환생 초기화/유지 목록은 위 항목 말고는 11-4 와 같다. 환생 때 강화 횟수·블록 유지(진화체 전용 블록만 빠짐 = 기획)
- 부활 뒤 1단계 노력치가 단계 상한을 넘는 것 = 기획(3-6)
- 붕옥·전용 블록 강화: 확인·차감·저장이 한 동기 흐름이라 연타로 이중 소모·지급되지 않음(코드)
- 진화 연출 새로고침: pending + stageSeed 로 같은 결과. 취소도 저장돼 재굴림 안 됨(코드)

### 못 본 곳
- 화면을 브라우저로 돌려 보지 않았다(쟁탈전 새로고침, 연출 중 연타, 흡수 연출 중 두 번 누르기)
- 히든 진화체의 실제 빈도, 퍼즈는 전투를 승패로 강제해 전투 중 규칙은 안 봄
- 흡수 화면 후보의 확률·분포, 테스트 모드 전용 길, 형식 87~141 옛 세이브 변환, 클라우드 저장
- 미니게임(training/games.ts) 내용은 훑기만 했다

### 안 쓰는 코드·데이터
- src 안에서 부르는 곳 없음(테스트만 쓰거나 아예 없음): formAbilities `sameRoute` · training `resetTrainingKeepCompletion` · absorb/build `categoryCounts` · absorb/auto `AUTO_ABSORB_RISK_LIMIT` · evolution `nextTier`·`evoIntervalFullAspd` · tierLook `tierLookIds` · cutscene `cutsceneLines`·`CUTSCENE_PROVISIONAL` · uniques `EVO_UNIQUES_PROVISIONAL` · formBlock `FORM_BLOCKS_PROVISIONAL` · traits `traitFamily`·`traitElement` · balanceProfiles `curveName`·`leanName`·`balanceProfileOf`
- hogyokuView `developAllPreview`·`gainedText`·`hogyokuStage`·`trackNowText` 와 game.ts `developAll`(옛 세 트랙 일괄 강화), absorbView `weaknessText`·`absorbRuleText`·`absorbResultLine`·`absorbDesc`, rankView `rankStakeText`
- `exp.lap` 기준 규칙(바퀴 보상·후반 리스크·사냥 힐 감소·배고픔 급증)은 미로 모험에서 lap 이 늘 1 이라 첫 바퀴 값만 쓴다 — 모험 영역에서 의도 확인 필요


---

## 상세 C. 전투 엔진

재현 시험 = `<임시>/tests-combat/` (repro.test.ts · repro2.test.ts · fuzz.test.ts · util.ts · nan.test.ts). 저장소에 다시 넣을 때는 `tests/tmp-combat/` 에 둔다. repro 시험은 값을 찍기만 하고 단언은 없다 — 아래 숫자는 그 출력이다.
1~4번은 뿌리가 같다: **C.610 예약(`useQueue`)이 블록을 바에서 먼저 빼 두는데, 뺀 동안의 상태(쓸 수 있나·나이·굳음·쉼)를 아무도 챙기지 않는다.** 한 번에 고치는 편이 낫다. 자동 진행·봇은 앞 동작이 끝난 뒤에만 눌러서 1~4번에 걸리지 않는다 = 손으로 할 때만 손해이고 밸런스 측정에도 안 나온다.

#### C1 [상] 추파카브라 고정 혈 블록·공화 낙화 블록: 꺼진 상태에서 다른 블록 동작 중에 누르면 블록이 사라진다
- 위치: src/engine/combat/combat.ts:3455-3466 (예약 때 evoSpecialUsable 검사 없음) · 2342-2354 (useReserved 실패 때 블록 버림) · src/engine/combat/evoUnique.ts:1128 · 화면 src/ui/battleView.ts pointerup (꺼진 이유만 알리고 입력은 그대로 보냄)
- 함수(3f2f167): `combat.ts applyInput` · `combat.ts useReserved` · `evoUnique.ts useEvoSpecial`
- 실패 입력: 보통 블록을 쓰고 그 동작이 끝나기 전에 꺼진 특수 블록(저장량 부족한 혈 블록 / 처형선 위의 낙화 블록)을 누름
- 결과: 실제 = 입력이 받아들여지고 블록이 없어짐. 혈 블록은 다시 안 생겨 그 전투 내내 '저장 → 흡혈' 능력을 못 쓴다. 낙화 블록은 다음 허무 블록이 나올 때까지 없음. 동작 중이 아닐 때 누르면 거절되고 그대로 남는다 / 기대 = 데이터 설명 '바 첫 칸에 고정(사용해도 유지)'·'써도 칸 유지'
- 재현: 재현됨 (repro A: `안 바쁠 때 누름 = false 바에 남음 true` → `바쁠 때 누름 = [true] 150초 뒤 고정 블록 수 0`, repro2 A3: `[true,true] 남음 false`). 퍼즈 무작위 입력에서도 43판
- 고치는 방향: 예약 직전에 '지금 쓸 수 있나'를 검사해 거절 + useReserved 실패 때 버리지 말고 바로 되돌림. 크기 S, 세이브 형식 변경 없음

#### C2 [중] 아라포(호로 실패형) '지침'이 시작되면 예약해 둔 블록이 전부 증발
- 위치: src/engine/combat/combat.ts:2332-2335 (halted 만 기다리고 evoResting 은 안 봄) · 3107 · 2349-2353 (주석 '못 쓰면(있을 수 없음)')
- 함수(3f2f167): `combat.ts advanceBlockMotion` · `combat.ts useBlock` · `combat.ts useReserved`
- 실패 입력: 지침이 거의 찬 상태에서 블록을 연달아 누름, 또는 쉬는 동안 앞 동작이 남아 있을 때 누름
- 결과: 실제 = 첫 블록이 지침을 채우고, 줄 선 블록은 피해 없이 사라짐 / 기대 = 막기·경직처럼 기다렸다가 풀리면 사용 (같은 자리 주석 '막기·경직 중엔 기다렸다가 풀리면')
- 재현: 재현됨 (repro B: 예약 3 · 쓴 블록 1 · 바에 남음 0 · 줄 0). 퍼즈에서도 6건
- 고치는 방향: 2334행을 `halted(s) || evoResting(s)` 로, 쉬는 동안 새 예약은 거절. 크기 S, 형식 변경 없음

#### C3 [중] 4단계 특성 '숙성'(바에 머문 시간만큼 피해 +): 예약해서 쓰면 보너스가 0
- 위치: src/engine/combat/trait4.ts:172-174 (바에 없는 블록의 나이를 매 틱 지움) · 324-328 (나이 없으면 0초)
- 함수(3f2f167): `trait4.ts t4Tick` · `trait4.ts t4BlockCtx`
- 실패 입력: 숙성 장착, 오래 묵힌 블록을 앞 블록 동작 중에 누름
- 결과: 실제 = 피해 36.0 / 기대 = 바로 썼을 때와 같은 50.4 (+40%). 블록을 연달아 쓰면 두 번째부터 늘 손해
- 재현: 재현됨 (repro C: `바로 [50.4] 예약 [36]`)
- 고치는 방향: live 집합에 useQueue 블록도 넣거나 누른 순간의 나이를 예약에 저장. 크기 S, 형식 변경 없음

#### C4 [중] 만리장(사신 흙·특수) '굳음': 굳은 3체인을 예약해서 쓰면 효과가 통째로 없다
- 위치: src/engine/combat/evoUnique.ts:760-771 (바에 없는 묶음은 잊음) · 775-781 · combat.ts:3175
- 함수(3f2f167): `evoUnique.ts updateHarden` · `evoUnique.ts evoGroupHardened` · `combat.ts useBlock`
- 실패 입력: 굳은 흙 3체인을 다른 블록 동작 중에 누름
- 결과: 실제 = 피해 366.7 · 방어막 0 · '굳음!' 없음 / 기대 = 피해 586.7 · 방어막 27.7 · '굳음!' (데이터 설명 '굳은 3체인 사용 시 피해 + · 방어막 +')
- 재현: 재현됨 (repro D)
- 고치는 방향: 누른 순간의 hardened 를 예약에 담아 쓸 때 쓴다(숙성과 같은 자리). 크기 S, 형식 변경 없음

#### C5 [하] 예약한 유지형(keep) 블록이 돌아오며 바가 8칸을 넘는다
- 위치: src/engine/combat/combat.ts:2344 (unshift, 상한 검사 없음)
- 함수(3f2f167): `combat.ts useReserved`
- 실패 입력: 저장량이 찬 혈 블록을 다른 블록 동작 중에 누르고, 기다리는 동안 빈 칸이 새 블록으로 참
- 결과: 실제 = 9/8칸 (9번째는 화면 칸이 없어 못 누름, 다른 블록을 쓰면 풀림) / 기대 = 최대 8칸
- 재현: 재현됨 (repro A2: `칸 9 / 8`, 저장량은 손으로 채움). 천쇄참월 불 켜기(3986행)도 같은 길이지만 코드로만 확인
- 고치는 방향: keep 블록은 바에 자리를 남겨 두거나 예약 묶음 몫만큼 생성 상한을 줄임. 크기 S, 형식 변경 없음

#### C6 [하] 아이젠 프라고르: 붕옥 융합이 풀린 뒤에도 예약분이 해방 밖에서 쓰인다
- 위치: src/engine/combat/combat.ts:3329-3350 (kitSwapTray 가 바만 훑고 useQueue 는 안 봄) · 3624
- 함수(3f2f167): `combat.ts kitSwapTray` · `combat.ts endLiberation`
- 실패 입력: 감응도 33에서 프라고르 3개를 연달아 누름 (2개째에 30 밑으로 내려가 융합 해제)
- 결과: 실제 = 해제 뒤 3개째가 감응도 소모 없이 프라고르로 나감(피해 28.8) / 기대 = 해방 중에만 나오는 블록(releaseOnly)이라 해제 때 바의 블록처럼 바뀜
- 재현: 재현됨 (repro2 E2: `t10 해방 끝` → `t19 프라고르 28.8`, 감응도 27 그대로). 자세를 바꾼 뒤 옛 자세 블록이 쓰이는 것은 코드로만 확인
- 고치는 방향: kitSwapTray·switchStance 가 useQueue 블록도 바꾸게. 단 '누른 순간 기준'이 의도면 그대로 — 확인 필요. 크기 S, 형식 변경 없음

#### C7 [하] 허무 적 처형 원: 적이 경직·연출로 멈춘 동안에도 시간이 흘러 끝나자마자 처형당한다
- 위치: src/engine/combat/combat.ts:4417-4427 (t4 경직·cineHold 가 foeExecuteTick 보다 앞) · foeExecuteTick (절대 틱 비교)
- 함수(3f2f167): `combat.ts advanceTick`
- 실패 입력: 처형 원이 떠 있을 때 '몰아붙이기' 경직이나 '최후의 월아천충' 연출(무적)이 걸림
- 결과: 실제 = 판정 틱이 연출 속에 지나가고, 안 눌렀으면 연출이 끝난 틱에 패배 / 기대 = '적의 모든 타이머가 멈춘다'(4420행 주석)대로 원도 같이 멈춤
- 재현: 연출은 재현됨 (repro2 F2: 원 hitTick 13 · 연출 끝 32 → 32틱에 `lost executed`, 연출 상태는 손으로 넣음). 경직은 코드로만 확인. 연출 중에도 처형 막기 입력 자체는 받는다 — 그래서 '하'
- 고치는 방향: 멈춘 틱마다 ring.hitTick·startTick 을 +1. 크기 S, 형식 변경 없음

#### C8 [하] 발도 떼기가 거절되면 상태는 바뀌는데 입력 기록이 안 남아 리플레이가 어긋난다
- 위치: src/engine/combat/combat.ts:3942-3943 (draw = null 뒤 false) · 3484 (ok 일 때만 기록)
- 함수(3f2f167): `combat.ts releaseDraw` · `combat.ts applyInput`
- 실패 입력: 이치고 천년혈전 대도 자세에서 누르기 → 막기(패링) → 떼기
- 결과: 실제 = 원본 무너짐 0·평타 14, 리플레이 무너짐 1·평타 13 / 기대 = 7-1절 '같은 시드 + 같은 입력 기록 = 같은 결과'
- 재현: 재현됨 (repro2 G2). 지금 replayCombat 은 시험에서만 쓰여 게임에는 영향 없음
- 고치는 방향: 상태를 바꿨으면 true 를 돌려주거나 거절 때 draw 를 되돌림. 크기 S, 형식 변경 없음

#### C9 [하] 전투력이 아라포의 최대 체력 감소를 안 센다
- 위치: src/engine/combatPower.ts:40-42 (주석 '전투 시작과 같은 식') ↔ combat.ts createCombat 의 `evoMaxHpMultOf`
- 함수(3f2f167): `combatPower.ts maxHpOf`
- 실패 입력: 아라포(h4:fail 호로)의 전투력 표시
- 결과: 실제 = 전투 최대 체력은 183.3 → 110.0 인데 전투력은 능력이 있든 없든 1,574 / 기대 = 8-1절 '최종 전투 수치' 기준 (빼는 것은 '전투 중에만 켜지는 버프'뿐, 이건 늘 붙는 감소)
- 재현: 재현됨 (repro H)
- 고치는 방향: maxHpOf 에 evoMaxHpMultOf 를 곱함. 크기 S, 형식 변경 없음

#### C10 [하] 연습 결과 창: 칼마는 리스크 변화가 '(+-7)' 꼴로 보인다 ⟶ 버그에서 뺌 — `practiceResultView` 를 부르는 곳이 없다(안 쓰는 코드)
- 위치: src/ui/practiceView.ts:61 (`(+${s.riskGained})`)
- 함수(3f2f167): `practiceView.ts practiceResultView`
- 실패 입력: 칼마(h4:stable 호로, 블록마다 리스크 감소)로 연습 전투
- 결과: 실제 = 음수 앞에 '+' / 기대 = 부호에 맞는 표시
- 재현: 음수가 되는 것은 재현됨(퍼즈 41판), 글자는 코드로만 확인. 원정은 음수를 따로 처리해 문제 없음 (expedition.ts:1743)
- 고치는 방향: 부호를 값에 맞춰 붙임. 크기 S, 형식 변경 없음

### 확인했고 문제 없던 것
- 퍼즈 60초: **10,323판 · 약 141만 틱** (두 종족 · 1~4단계 전 진화체 · 초월자 kit 와 모드 · 4단계 특성 무작위 · 장비 · 펫 1~2 · 보스 3 · 환경 · 폭주 · 빈사, 입력 = 자동 진행/봇/무작위 연타). NaN·무한 0, 체력 범위 벗어남 0, 음수 피해·회복 0, 중복 uid 0, 안 끝나는 전투 0, 종료 사건은 늘 1번, 예외 0, 부르는 쪽 params 변경 0. 걸린 것은 위 1·2번과 리스크 음수뿐 ('낙뢰' 1건은 게이지가 가득이라 검사식이 잘못 센 것으로 보임)
- 리플레이 3,441판: 틱·승패·양쪽 체력·난수 상태 일치 (위 발도 건은 무작위로는 안 나와 따로 만듦)
- 첫 퍼즈에서 나온 NaN 은 시험이 넣은 소모품·장비 모양이 틀려서였다. 고친 뒤 0
- 코드로 읽어 확인: 고정 틱 순서 · 동시 사망(반사·되갚기로 이긴 뒤 더 진행 안 함) · 시간 제한은 승리 판정 뒤 · 해방 능력치 되돌리기 · 치명/능력 난수 분리 · 적 체력 = 기본 공격 N회분 식 · 맡은 파일에 종족 id 분기 없음
- 의심했다가 내린 것: grantExtraBlocks 가 spawnExclude 를 건너뜀 → 지금 그 데이터를 쓰는 진화체가 없음 · evoDamageAdjust 의 'kill' 규칙 중첩 → 그 규칙을 쓰는 데이터가 없음

### 못 본 곳
- src/config/balance.ts 전투 구역은 필요한 키만 찾아 봤다 (처음부터 끝까지 읽지 않음). 07-combat.md 1~140행도 관련 줄만
- 실제 화면(브라우저)으로는 확인하지 않음 — 화면 쪽은 battleView.ts 의 입력 부분만 읽음
- 각본(튜토리얼) 전투는 퍼즈에 없음. 흡수 후보(offer.ts)는 읽기만 함
- 탑·특수던전·쟁탈전이 params 를 만드는 쪽은 안 봄. 퍼즈의 적 세기는 무작위라 밸런스 판단에는 못 씀

### 안 쓰는 코드·데이터
- 물공 블록 자기 타이머: `physSpawnSecondsOf`(combat.ts:1374, 늘 null) → 1455 · 3005 · 3561 갈래, `drawPhysFamily`, `physSpawned`, `SpawnEntry.phys`, `physBlockSpawnSeconds`
- 해방 블록 종류 `'liberation'`: 만드는 곳 없음 (useBlock 3139-3152 · liberationHit), `LiberationState.spawnAcc`·`nextSlot` 은 0 만 넣음
- `motion-hasten` 사건: 내는 곳 없음 (battleView.ts:1459 · attackFx.ts:599 받는 쪽만 남음)
- `basicTimerPoolOf` = `blockPoolOf` 그대로, useBlock 의 `heal` 늘 0
- `passiveMultipliers`·`passiveSecondsCuts`(build.ts:323·334): traits.json 이 전부 공격 skill 22개라 늘 기본값
- 보스 기믹 `'reflect'`: 보스 데이터에 없음 (seal·summon·element 만)
- `spawnExclude` 장치(evoUnique.ts:953 · uniques.ts:351): 데이터 사용처 없음


---

## 상세 G. 경제·상점·뽑기·장비

기준: main 3f2f167 (C.931). 임시 테스트는 `<임시>/tests-economy/`(fuzz.test.ts, repro.test.ts)에 있다.
다시 돌리려면 저장소 `tests/tmp-economy/` 로 복사한 뒤 `npx vitest run tests/tmp-economy` (import 경로가 그 위치 기준).
상·치명은 없다. 화면(브라우저)으로 재현한 항목은 없고, 전부 함수 수준 재현 + UI 코드 읽기다.

#### G1 [중] 기기 날짜를 앞↔뒤로 오가면 입장권이 매번 다시 찬다
- 위치: src/engine/specialDungeon.ts:146 `refillTickets` (`t.dayStart !== ds`, `t.weekStart !== ws`). 같은 꼴: src/engine/nest.ts:417 `gainBond` (`bondDay !== day`)
- 함수(3f2f167): `specialDungeon.ts refillTickets` · `nest.ts gainBond`
- 실패 입력: 기기 날짜를 D일 → D+7일 → D일 … 로 바꿔 가며 특수던전에 들어간다.
- 결과: '다르면 채움'이라 이미 채운 날로 돌아가도 다시 찬다. 날짜 두 개만 오가도 요일던전에 끝없이 들어간다(골드 던전 1판 ★1 3,750). 교감도 하루 상한 6이 매번 풀려 바로 100. / 기대: 하루 2장까지(GDD 6-16), 교감 하루 상한(3절). 대기 보상은 이미 '앞으로만 감'이라 되돌리기로는 이득이 없다(3절).
- 재현: 재현됨 — repro '날짜를 하루 앞↔뒤로…' `이틀(두 날짜)만 오갔는데 입장 40 정상 4`. repro '교감 하루 상한도 같다' `교감 100`(20번 오감).
- 스스로 반박: 일부러 시계를 돌려야 하고 혼자 하는 오프라인 게임이라 '치명(재화 무한)'으로 올리지 않았다. 시계를 앞으로만 계속 돌리는 이득은 이걸 고쳐도 남는다.
- 고치는 방향: `ds > t.dayStart`, `ws > t.weekStart`(앞으로 갈 때만). 단 시계가 잘못 앞서 갔던 사람이 그날까지 막히므로 아래 항목과 같은 상한(예: 이틀 넘게 앞서 있으면 지금으로 맞춤)을 같이. S, 세이브 형식 변경 없음.

#### G2 [중] 기기 시계가 한 번 앞서 갔다 돌아오면 그만큼 대기 보상·회복이 멈춘다 (푸는 길 없음)
- 위치: src/game.ts:820 `markSeen`, src/game.ts:1927 `accrueIdle`, src/engine/nest.ts:500 `tickNestOnline`, src/engine/wanderer.ts:53 `wandererHereAt`
- 함수(3f2f167): `game.ts markSeen` · `game.ts accrueIdle` · `nest.ts tickNestOnline` · `wanderer.ts wandererHereAt`
- 실패 입력: 기기 시계가 30일 앞인 채로 한 번 켰다가 시계를 되돌린다.
- 결과: `lastSeenAt`·`nest.lastTickMs` 가 30일 앞에 남아 29일 동안 대기 보상 0. 같은 시각을 쓰는 배부름·컨디션·홈 체력 시간 흐름도 멈춘다(코드로만 확인). 앞선 시계에서 만난 우라하라는 15분이 아니라 그날까지 남는다. 시계가 몇 년 앞서 있었다면 사실상 영구.
- 기대: GDD 3절·16절은 '되돌리면 0, 앞선 값 유지'라 **이중 계산을 막는 것은 의도**. 다만 막힘이 언제 풀리는지·상한은 기획서에 없다 → 고칠지는 결정이 필요하다.
- 재현: 재현됨 — repro '시계를 30일 앞으로…' `되돌린 뒤 29일 동안 받은 횟수 0 골드 0 lastSeenAt 앞선 일수 30`, '우라하라…' `10일 뒤에도 있음? true`.
- 고치는 방향: 불러올 때·정산할 때 저장 시각이 지금보다 상한(예: 24시간) 넘게 앞이면 보상 없이 지금으로 맞춘다. 우라하라는 `nowMs < visit.at` 이 크면 떠난 것으로. 상한을 두면 시계 앞뒤 반복으로 하루치를 다시 받는 길이 열리니 값은 사용자 결정. S~M, 형식 변경 없음.

#### G3 [중] 영옥 소모품을 여러 개 살 때 되돌릴 수 없는 확인 창이 1개 값만 보인다
- 위치: src/ui/shopView.ts:94 `shopConfirmText`, 부르는 곳 src/ui/shopView.ts:194 부근 `buy(row, qty)`
- 함수(3f2f167): `shopView.ts shopConfirmText` · `shopView.ts buy`
- 실패 입력: 스킨 상점 [소모품] → 노력치 전체 초기화권(영옥 15) → 수량 5 → 구매.
- 결과: 상세 창 버튼은 '영옥 75'로 맞는데, 이어 뜨는 확인 창은 '노력치 전체 초기화권 — 영옥 15 … 되돌릴 수 없습니다'. [사기]를 누르면 75가 나간다. / 기대: 확인 창에 개수·합계(GDD 5-3 '확인 창은 영옥 품목', 뽑기 확인 창은 합계를 보인다).
- 재현: 재현됨(함수) — repro '5개를 사도 확인 문구는 1개 값' `영옥 15 / 실제 차감 75`. 화면 흐름은 코드로만 확인.
- 고치는 방향: `shopConfirmText(row, qty)` 로 '이름 ×5 — 영옥 75'. S, 형식 변경 없음.

#### G4 [중] [자동 착용]이 아직 잠긴 장신구 칸에 장신구를 끼운다
- 위치: src/inventory.ts:966 `autoEquipGear` → src/engine/gear.ts:659 `autoEquipPlan` (해금 검사 없음). 상세 창 [착용]은 src/ui/equipView.ts:146 에서 막는다.
- 함수(3f2f167): `inventory.ts autoEquipGear` · `gear.ts autoEquipPlan` · `equipView.ts wearActions`
- 실패 입력: 3단계(장비 해금, 해방 클리어 전) + 우라하라에서 장신구 구매 → 장비 탭 [자동 착용].
- 결과: 장신구 칸은 자물쇠이고 [착용]도 흐린데 자동 착용은 끼운다. `loadoutCarry`(src/weapon.ts:25)도 해금을 안 봐서 전투 능력치에 들어간다. / 기대: 장신구 3칸은 해방 클리어 뒤(GDD 10절 표·9절).
- 재현: 재현됨 — repro '자동 착용이 잠긴 장신구 칸에 끼운다' `장신구 해금 false 자동 착용 수 1 { acc1: 'g1' }`, '3단계에서 장신구 품목을 사고 자동 착용' `true 1`.
- 고치는 방향: 자동 착용 계획(되도록 `equipGearItem`)에서 `accessory` 해금 전이면 장신구를 뺀다. S, 형식 변경 없음.

#### G5 [하] 우라하라가 아직 못 쓰는 품목을 진열한다 (희귀 타일·장신구·설계도)
- 위치: src/game.ts:1809 `meetWanderer` 의 `skip` (펫·장비·무기만 거른다)
- 함수(3f2f167): `game.ts skip`
- 실패 입력: 두 번째 방문부터, 타일 해금 전(1단계) 또는 해방 클리어 전(3단계).
- 결과: 타일 해금 전에도 희귀 타일 칸이 나와 '잠김'으로 자리만 차지한다. 3단계에서는 못 끼는 장신구와, 대장장이가 없어 못 쓰는 설계도가 팔린다. / 기대: '희귀 타일은 타일 해금 뒤'(GDD 5-5 해금 줄·10절 2단계 줄)는 **명백히 어긋남**. 장신구·설계도·붕옥 재료·수련권은 기획서에 줄이 없어 의도인지 확인 필요(대기 보상·드롭은 C.915 에서 해방 전 장신구를 뺐다).
- 재현: 재현됨 — repro '우라하라 두 번째 방문…' (각 2,000번 방문·14,000칸): 1단계 희귀 타일 470칸·설계도 416칸, 3단계 장신구 610칸·설계도 345칸.
- 고치는 방향: `skip` 에 `rareTile → !save.tiles.unlocked` 추가(S). 나머지는 결정 뒤. 형식 변경 없음.
- 덧붙임: 기획서 5-5 는 '스토리에서는 안 굴린다'인데 코드(src/engine/expedition/expedition.ts:482 `wandererRollable`)는 튜토리얼만, 화면은 토벌전만 뺀다. 스토리가 기본 모험이 된 뒤(C.734) 문장이 낡은 것일 수 있어 버그로 올리지 않았다. 기획서 문장 정리 필요.

#### G6 [하] `sellEntry` 에 NaN 개수가 들어오면 골드가 NaN 이 된다
- 위치: src/sell.ts `sellEntry` (`Math.max(1, Math.min(e.count, Math.floor(count)))`)
- 실패 입력: `sellEntry(save, faction, 'food-snack', NaN, …)`.
- 결과: `gold: NaN`, 보유 골드·먹이도 NaN. 0·음수·소수·아주 큰 수는 정상(1~보유 수로 자름).
- 재현: 재현됨(함수) — repro '판매 수량 NaN' `{ ok: true, gold: NaN, count: NaN } NaN NaN`. **지금 화면에서는 수량이 −/+/최대 버튼뿐이라 닿는 길을 찾지 못했다** — 방어용.
- 고치는 방향: 정수가 아니면 실패로. S, 형식 변경 없음.

#### G7 [하] 판매가 주석이 실제 계산과 다르다
- 위치: src/sell.ts `halfOfShop`(이름·주석 '산 값의 절반'), `foodSellPrice`·`itemSellPrice` 주석 '절반'
- 결과: 실제는 `sell.shopRate` 0.02(2%, C.917). 동작은 의도대로이고 글만 낡았다.
- 재현: 코드로만 확인.
- 고치는 방향: 이름·주석 정리. S, 형식 변경 없음.

### 이미 알려짐 (docs/qa/qa-1220.md)
- 구급상자 값과 빈사 막힘, 골드 수입이 요일던전·대기 보상에 몰림, 타일·특성 뽑기 100,000 과다.

### 확인했고 문제 없던 것
- 재화 보존 퍼즈: 두 종족 × 부유/가난 × 시드 6개 × 1,200걸음(28,800걸음), 28가지 조작. 매 걸음 골드·영옥 = 시작 값 + 런 로그 합, 음수·NaN 없음, 실패한 조작은 무변경, 장비 40칸 상한, 낀 장비 유지, 중간 저장→불러오기 보존. 어긋남 0건.
  - 한계: 재료·제련석·각인석은 음수·NaN 만 보고 지급량까지 대조하지는 않았다. 펫 강화 축 이름을 일부 임의로 넣어 성공 횟수가 적다. 각인석 합성 성공도 12번뿐.
- 우라하라 모든 품목을 하나씩 사고 저장→불러오기: 사라지는 품목 없음(두 종족).
- 산 값보다 비싸게 팔리는 품목 없음(우라하라 첫 방문 반값·묶음 포함).
- 확률 합: 우라하라 티어표·★별 티어 가중치 100, 타일·특성·각인석 뽑기 표 1. 천장 규칙은 기획·코드 모두 없음.
- 각인석 뽑기(C.931): 10회 값을 먼저 확인해 부분 소모 없음, 무기 해금 전 잠김, 런 로그 남음. 특성 10연은 남은 수만큼만.
- 새로고침 재굴림: 뽑기·제작·합성·세공 모두 결과를 보이기 전에 저장한다(코드로 확인).
- 가방 가득: 상점·우라하라·제작은 막음, 대기 보상은 남겨 둠, 드롭·탑·특수던전은 자동 판매 골드.
- 낀 장비·어느 트랙이든 끼운 특성은 판매 목록에 없음. 튜토리얼 회복 중 구급상자 잠금.
- 전투 재시작 때 소모품 되돌리기: 원정 중에는 방·시장으로 나갈 수 없고 전투 중 빈 칸 고르기도 없어 복제·증발 길을 찾지 못했다.
- 우라하라 시간 만료: 1초마다 확인해 창을 닫고, 만료 뒤에는 구매가 실패한다.
- 종족 이름으로 갈라지는 하드코딩은 읽은 범위에 없음.

### 못 본 곳
- 브라우저 실제 화면: 연타·끌어다 놓기·확인 창 연속 누르기를 직접 눌러 보지 않았다(구매·받기 함수가 동기라 코드로는 이중 처리 없음).
- src/ui/roomView.ts 672~741행, src/ui/equipView.ts·smithView.ts 의 긴 줄 뒷부분(출력이 잘림).
- 데이터 JSON(items·gacha·blurbs·pets·foods·materials·skins·dexRewards)은 테스트로 훑었을 뿐 한 줄씩 읽지 않았다.
- src/game.ts 의 세이브 변환(migrateSave) 전체. 기획서 4·9·16절 전문.
- 영옥으로 통화를 바꿨을 때(gacha.currency)의 화면. 여러 탭으로 같은 슬롯을 동시에 연 경우(save 영역).
- 우편·출석: src 에 해당 기능이 없다(grep 0건).

### 안 쓰는 코드·데이터
- src 에서 부르는 곳 없음, 테스트에서도 없음: `rollLegendExtra`(engine/gear.ts:232), `randomEvBook`(engine/evItems.ts:125).
- src 에서 부르는 곳 없음, 테스트만 부름: `applyAbsenceHunger`(engine/nest.ts:494), `hoursToWeak`(engine/nest.ts:172), `wandererGradeOdds` + 데이터 `wanderer.gradeWeights`, `settleIdle`(주석에 시험·도구용이라 적힘), `synthesizeTile`(옛 호출), `weaponLevelSum`, `grantCosmetic`, `isFullyFed`, `idleSummaryText`·`idleRuleText`(ui/idleView.ts), `traitRows`(shop.ts:781).
- 도달하지 않는 갈래: `buyTraitItem` 과 shopView 의 `trait-` 줄(특성은 뽑기로만), `sellGearEntry`(equipView 는 import 만), `deckSlot` 구매 갈래·`deckSlotPrices`(판매 중지, 산 칸은 세이브에 남음), 하루 판매 제한 `shopDaily`·`SOLD_OUT_TODAY`(지금 상점에 해당 품목 없음 — 기획서 5-3 에도 적힘).
- `gear.oldEnhanceCost` 는 옛 세이브 환급에 쓰므로 지우면 안 된다.


---

## 상세 U. UI 상태·타이머·이벤트

재현 스크립트: `<임시>/tests-ui/` (Playwright, dev 5191). 저장소 파일은 고치지 않았다. vitest 는 쓰지 않았다(화면 흐름이라 브라우저로 재현).

#### U1 [상] 홈 안내 마지막 카드에서 [튜토리얼 건너뛰기]를 하면 방·월드맵이 모험만 되게 잠긴 채 남는다
- 위치: src/ui/app.ts:394~404 (건너뛰기), 799·842·851 (forceAdventure), 825 (homeIntroOpen), 640 (recoverOpen), 868 (guideOpen); src/ui/tutorialOverlay.ts:304 dismissAllTutorials
- 함수(3f2f167): `app.ts askSkipTutorial` · `app.ts startApp` · `app.ts show` · `app.ts runHomeIntro` · `app.ts runRecover` · `app.ts runGuide` · `tutorialOverlay.ts dismissAllTutorials`
- 실패 입력: 튜토리얼을 마친 적 있는 기기 → 새 캐릭터 → 홈 안내 1·2·3 [다음] → 4/4('먼저 모험을 떠나자')에서 [튜토리얼 건너뛰기].
- 결과: 실제 = 안내는 사라졌는데 가방을 눌러도 안 열리고 월드맵의 방·시장·온천 등이 전부 잠김(모험만 열림). 새로고침하면 풀린다. 기대 = 건너뛰면 튜토리얼 잠금도 풀림(GDD 13절).
- 까닭: dismissAllTutorials 는 카드만 치우고 onFinish 를 부르지 않는다. onFinish 에서만 끄는 깃발이 true 로 남고 enterSlot·titleScreen 도 초기화하지 않는다.
- 재현: 재현됨. r1-skip.cjs → `가방 누름 -> nav room`, 월드맵 home/market/rank/tower/spa 모두 is-locked. 새로고침 뒤 같은 세이브는 `room>chest`, home·market·spa 열림.
- 같은 뿌리(코드로만 확인): recoverOpen 이 남으면 방 안내·해금 안내가 안 뜨고(app.ts:1651), guideOpen 이 남으면 runGuide 가 막힌다. 클라우드 다른 기기 막힘(onCloudBlocked 492~509) → 처음 화면으로 가는 길도 이 깃발을 안 지운다. 다른 슬롯으로 옮겨도 남는다.
- 고치는 방향: 깃발 네 개를 한 함수에서 초기화하고 건너뛰기·enterSlot·titleScreen 에서 부른 뒤 방을 다시 그린다. 크기 S, 세이브 형식 변경 없음.

#### U2 [상] 번호 쟁탈전에서 진 뒤 [결과 보기] 전에 새로고침하면 패배가 없던 일이 된다
- 위치: src/ui/app.ts:3104 (쟁탈전), 같은 꼴 2254 (요일던전·보스전), 2356 (탑), 3147 (아란칼화). 원정만 2525 에서 onDecided 를 쓴다. battleView.ts:2394
- 함수(3f2f167): `app.ts runRankBattle` · `app.ts fight` · `app.ts runTower` · `app.ts runAscensionBattle` · `app.ts beginBattle` · `battleView.ts frame`
- 실패 입력: 쟁탈전 패배 → 결과 창이 뜬 상태에서 새로고침(앱 종료) → 다시 도전.
- 결과: 실제 = 기록 0건, 도전 기회 그대로. 되풀이하면 이길 때까지 무를 수 있다. 기대 = 판정 순간 저장(C.510 이 원정에서 막은 것과 같은 구멍).
- 재현: 쟁탈전만 재현됨. r5-decided.cjs(4단계로 고친 세이브) → 판정 뒤·새로고침 뒤 `rankBattles 0, 도전가능 true`, 대조로 [결과 보기]를 누르면 `rankBattles 1, 도전가능 false`.
- 코드로만 확인: 빈사 상태면 사망 판정(game.ts:2447 dieIfDyingLost)도 피한다. 요일던전·보스전은 반대로 손해다. 입장권은 들어갈 때 저장되므로(app.ts:2220) 이기고 [계속] 전에 꺼지면 보상만 사라진다.
- 반박 검토: GDD 7-14 '전투 도중 다시 켜면 직전 상태'는 도중 이야기이고, 판정 뒤는 아니다. 단 기획서가 원정 밖 전투를 따로 적지는 않는다.
- 고치는 방향: 네 곳의 정산을 onDecided 로 옮기고 onEnd 는 화면만 연다. 크기 M, 세이브 형식 변경 없음.

#### U3 [중] 기기 ✓ 를 빠르게 연타하면 확인 창 [예]가 두 번 실행된다 (이중 구매)
- 위치: src/ui/confirmDialog.ts:80~84 (yes 가 닫힌 뒤에도 onYes 실행), src/ui/bha/device.ts:545~560 (떼어진 버튼도 click)
- 함수(3f2f167): `confirmDialog.ts yes` · `device.ts confirm`
- 실패 입력: 영옥 상점 특성 뽑기 1회 확인 창에서 ✓ 연타.
- 결과: 실제 = 확인 한 번에 20만 골드(2회분)가 나가고 결과 창이 두 장 겹침. 기대 = 1회.
- 재현: 느린 기기 조건에서만 재현됨. r3-dbl.cjs, CPU 6배 느림 + ✓ 3번(60·80ms 간격) → 골드 1,000,000 → 800,000 (3번 중 3번). 1배·4배 느림, 또는 2번 누름에서는 이중 구매가 나오지 않았다. 다만 30ms 간격 2번에서는 결과 창이 열린 채 뒤의 [1회]가 눌려 새 확인 창이 떴다.
- 넓이: confirmDialog 를 쓰는 곳 전부(구매·합체·환생 등)가 같은 길이다. 나머지는 따로 돌려 보지 않았다.
- 고치는 방향: yes/no 첫 줄에 `if (closed) return`, confirm() 은 `cur.el.isConnected` 를 보고 아니면 refresh. 크기 S, 세이브 형식 변경 없음.

#### U4 [중] 세이브 가져오기 직후 0.7초 안에 뒤로 가면 옛 세이브가 가져온 것을 덮어쓴다
- 위치: src/ui/backupView.ts:127, 133 (setTimeout(applied, 700)), src/ui/app.ts:538 persist
- 함수(3f2f167): `backupView.ts apply` · `backupView.ts revert` · `app.ts persist`
- 실패 입력: 설정 → 백업 → 붙여넣기 → [덮어쓰기] → 바로 뒤로.
- 결과: 실제 = '가져왔습니다'라고 했는데 옛 세이브로 돌아가 있다. 기대 = 가져온 세이브(GDD 16절 백업·복구). 0.7초 동안 메모리의 옛 세이브가 살아 있어 아무 저장이나 덮어쓴다. 원본 파일은 남으므로 다시 가져오면 된다.
- 재현: 재현됨. r4-backup.cjs → 덮어쓴 직후 777777, 뒤로 간 뒤 2131. 기다린 대조는 777777.
- 고치는 방향: 쓰자마자 applied 를 부르거나, 쓰는 순간 save=null 로 저장을 막고 화면을 잠근다. 크기 S, 세이브 형식 변경 없음.

#### U5 [중] [이전 세이브로 되돌리기]를 두 번 누르면 도로 원래대로 바뀐다
- 위치: src/ui/backupView.ts:130~134, src/saveBackup.ts swapWithBackup
- 함수(3f2f167): `backupView.ts revert`
- 결과: 실제 = '되돌렸습니다'라고 뜨지만 두 번 맞바꿔 그대로다. 버튼이 0.7초 동안 살아 있다.
- 재현: 재현됨. r4-backup.cjs 더블클릭 → 777777 그대로, 대조로 한 번 누르면 2131.
- 고치는 방향: 위 항목과 같이(성공하면 버튼 잠금). 크기 S, 세이브 형식 변경 없음.

#### U6 [중] 앱을 켜 둔 채 30분 넘게 비웠다 돌아오면 모험 실패 정산이 안 걸린다
- 위치: src/ui/app.ts:285~297, src/ui/bha/appAway.ts pagehide
- 함수(3f2f167): `app.ts startApp`
- 실패 입력: 모험 중 홈키 → 40분 뒤 돌아옴(탭이 살아 있음) → 자동 새로고침 → 이어하기.
- 결과: 실제 = 모험이 이어진다. 기대 = 모험 실패 정산(GDD 6절 119줄, 16절 22줄). 새로고침의 pagehide 가 떠난 시각을 '지금'으로 덮어쓴다.
- 재현: 재현됨. r2-expire.cjs(시계 +40분, visibilitychange 흉내) → pagehide 저장 때 leftAtMs = 지금, 이어하기 = `expedition!` + '전투 재시작'. 떠난 시각이 덮이지 않은 앞선 실행에서는 같은 40분에 방 + 빈사(실패 정산)였다. 실제 폰에서는 확인하지 않았다.
- 반박 검토: 플레이어에게 유리한 쪽이고, 폰이 탭을 죽이면 규칙대로 걸린다. 그래서 중.
- 고치는 방향: reload 직전에 시한 초과 표시를 세워 그 뒤 markExpeditionLeft 를 건너뛴다. 크기 S, 세이브 형식 변경 없음.

#### U7 [하] 슬롯을 연 뒤 첫 구간(최대 15초) 놀던 시간이 안 쌓인다
- 위치: src/ui/app.ts:1329 `playTick = Date.now()` (다른 곳은 monoNow())
- 함수(3f2f167): `app.ts enterSlot`
- 결과: 다음 tickPlay 에서 차이가 음수라 0 으로 처리된다(tamagoLogic.ts:503).
- 재현: 코드로만 확인.
- 고치는 방향: monoNow() 로 바꾼다. 크기 S, 세이브 형식 변경 없음.

#### U8 [하] 토벌전을 켜 둔 채 30분 넘게 비우면 강제 새로고침으로 판이 사라진다
- 위치: src/ui/app.ts:286~295, 1042
- 함수(3f2f167): `app.ts startApp` · `app.ts saveProgress`
- 결과: 토벌전은 중간 저장이 없어 입장권만 쓰고 끝난다. GDD 6절 153줄은 '끄면 입장권만 쓰고 끝'이라 했고, 켜 둔 채 비운 경우는 적혀 있지 않다.
- 재현: 의심(의도일 수 있음, 돌려 보지 않음).
- 고치는 방향: 의도인지 사용자 확인. 아니면 토벌전은 새로고침하지 않는다. 크기 S, 세이브 형식 변경 없음.

### 확인했고 문제 없던 것
- 누수 측정(leak.cjs, 화면마다 6번 열고 닫기): 수련장 전투 화면·책장·가방·월드맵·시장·온천·챕터 지도·상태 모두 전역 리스너 47→47, 타이머 8→8, 노드 수 그대로. 상태 설명·소모품·더보기 창도 늘지 않음.
- 모험 출발→포기 3판(leak2.cjs): 전역 리스너 48→47, 타이머 8→8.
- 위 측정은 window·document 리스너, setInterval·setTimeout 만 센다. 요소에 단 리스너, ResizeObserver, Audio 는 세지 않았다.
- 코드로 짝 확인: app·device·tutorialOverlay·dragdrop·battleView(TRAY_FLIP, hold, away)·expeditionView watch·spaView·roomView hp/idle·settingsView·lcdScreens·equipView·trainingView 키·wandererChip·bha/battle 배경 타이머·nest 알림 미루기.
- bgm·fx 의 window 리스너는 해제가 없지만 앱에 한 번만 달린다(bgm 은 C.196 의도).
- 큰 dt: 전투 250ms, 수련 0.1초로 잘린다. 전투는 화면을 떠나면 멈춘다.
- innerHTML: 세 곳(sprite, paperdoll, attackFx)뿐이고 사용자 이름을 넣는 곳을 찾지 못했다.
- 테스트 모드: ?test=1, 버전 줄 7번, 키링 3번으로 누구나 켤 수 있지만 기획된 동작이고 세이브 칸이 따로다.
- 합체·환생 연출 타이머: 떠난 뒤 울려도 떼어진 요소만 만진다.

### 못 본 곳
- 끝까지 읽지 못함: battleView 1~149·1235~1700·1800~1895·1925~2175, lcdScreens·roomView·settingsView·trainingView·spaView·resultView·expeditionView·bgm·fx·attackFx·bootView 는 타이머·리스너 주변만, device 1~200, testModePanel·testModeArena, equipView·shopView·identityView 등 나머지 화면도 grep 과 일부만.
- tamago·vkeyboard·infoTip·rewardGrid·pickList·viewtitle 은 grep 표만 봤다. 그림 재생기(rigAnim·animPlayer·pixelFx 등), engine/tutorialGoals.ts 는 안 봤다.
- 돌려 보지 않음: 90도 회전 좌표, 포인터 취소, 실제 폰, 클라우드 로그인 흐름, 토벌전·탑·요일던전·아란칼화, 설정 화면 반복 열기.

### 안 쓰는 코드·데이터
- src/ui/bha/v2/root.ts:65 가 돌려주는 dispose 를 부르는 곳을 src/ui, src/ui/bha 바로 아래에서는 찾지 못했다(하위 폴더는 확인 안 함). 전수 조사는 하지 않았다.


---

## 상세 T. 종족 하드코딩·안 쓰는 코드·정적 위험

방법: 타입스크립트 API 로 모든 최상위 선언 6,911개를 src·studio·scripts·tests 뿌리에서 따라가는 참조 스크립트(static-out/refs.cjs), balance 키 3,804개 심볼 참조(bal.cjs), CSS 클래스 2,524개 대 문자열·템플릿 대조(css.cjs), knip(저장소 밖 설치, 파일·export 만 — 거의 못 잡아 자체 결과를 기준으로 삼음), 3번째 종족은 설정 파일을 만들지 않고 vite 플러그인으로 메모리에 'quincy'(사신 설정 복사)를 넣어 확인. 시험 파일은 find/tests-static/.

### 항목

#### T1 [중] 3번째 종족 json 을 하나 추가하면 앱이 흰 화면으로 멈춘다 (콤보 이름 검사)
- 위치: src/data/evolution/index.ts:219-228 (parseCombos 가 모듈 적재 때 FACTIONS 전부에 이름을 요구), src/data/evolution/combos.json (3개 모두 hollow·shinigami 이름만, '*' 없음)
- 함수(3f2f167): `index.ts parseCombos`
- 실패 입력: src/data/factions/ 에 올바른 종족 json(사신 설정 복사, id·name·theme 만 바꿈)을 하나 넣고 앱을 연다
- 결과: src 모듈 384개 중 140개 적재 실패, 브라우저는 글자 하나 없는 빈 화면. 기대: 기획서 2-1 "3번째 종족은 json 파일 하나로 추가된다"
- 반박 검토: 기획서 2-2 는 공용 데이터에 종족 키로 이름을 두라고도 하므로 '이름이 더 필요하다'는 것 자체는 의도로 볼 수 있다. 그러나 없는 이름 하나가 기존 두 종족까지 못 켜게 하는 것은 의도로 볼 근거가 없다. 지금 두 종족만으로는 생기지 않는다(그래서 상이 아니라 중)
- 재현: 재현됨 — third-load.test.ts "콤보 데이터 오류: combo-t2: quincy 이름 없음 …", Chromium 에서도 본문 글자 0자 + 같은 pageerror
- 고치는 방향: combos.json 에 '*' 이름을 더하고, pickFaction 을 쓰는 데이터 전체의 '*' 유무를 시험 하나로 검사. S, 세이브 변경 없음

#### T2 [중] 콤보 이름을 채워도 3번째 종족은 특성 이름·4단계 전투·타일에서 다시 깨진다
- 위치: src/data/schema.ts:8-12 (pickFaction 이 던짐), src/data/traits/traits.json, src/data/evolution/physBlocks.json, src/data/titles/titles.json, src/data/tiles/tiles.json, src/engine/evolution/evolution.ts:684 → formBlock.ts → physBlocks.ts:64
- 함수(3f2f167): `schema.ts pickFaction` · `evolution.ts applyEvolutionToParams` · `physBlocks.ts physBlockName`
- 실패 입력: 위 상태에서 콤보 이름만 메모리에서 채우고 quincy 로 진행
- 결과(예외): 특성 이름 19/22 · 특성 설명 19/22 · 물공 블록 이름 6/6 · 칭호 이름 27/30. 3·4단계 진화체의 전투 값 계산(applyEvolutionToParams)은 34개 중 25개에서 예외(사신은 0). 결과(조용히 빔): 고유 능력 0/27 · 해방 이름 0/27 · 놓을 수 있는 타일 0개(호로 26개) · 시작 타일 0개 · 시너지 이름은 id 그대로
- 화면: 4단계 테스트 세이브(quincy)는 이름 정하기 [확인]에서 예외가 나 홈으로 넘어가지 못한다. 같은 순서로 사신은 홈까지 간다
- 재현: 재현됨 — third-probe·third-tier1.test.ts, static-out/play2.cjs
- 고치는 방향: 공용 데이터에 '*' 기본값(중립 이름)과 '이 종족에 없으면 고유 능력 없음'을 명시. 종족마다 직접 써야 하는 데이터 목록을 기획서 2-1 에 적기. M~L, 세이브 변경 없음

#### T3 [중] 기기 날짜를 뒤로 갔다 앞으로 오면 입장권·교감·하루 판매 수가 계속 새로 찬다 (economy.md 와 같은 항목 — 하나로 셀 것) ⟶ G1 과 같음
- 위치: src/engine/specialDungeon.ts:148-163 (refillTickets 가 `!==` 비교), src/engine/nest.ts:417-422 (gainBond), src/shop.ts:142-151
- 함수(3f2f167): `specialDungeon.ts refillTickets` · `nest.ts gainBond` · `shop.ts shopDailyLeft`
- 실패 입력: 기기 시계를 8일 전 ↔ 오늘로 번갈아 바꾸고 그때마다 입장권을 쓴다
- 결과: 실제 시간 0일에 10번 바꿔 입장권 70장, 교감 +60(1일 간격 왕복, 하루 상한 6). '마지막으로 채운 날'이 다르기만 하면 채우므로 과거로 되돌려도 찬다. 기대: 기획서 16절·3절은 돌봄 시계(lastSeenAt)를 되돌리면 0 으로 친다 — 입장권·하루 제한에는 같은 막음이 없다
- 재현: 엔진 함수로 재현됨(clock.test.ts "왕복 10번 → 70 장", "교감 60"). 화면에서 끝까지 해 보지는 않음
- 고치는 방향: `새 날짜 > 저장된 날짜`일 때만 채운다. 이미 미래 날짜가 저장된 세이브가 오래 못 채우는 경우의 처리도 함께. S, 세이브 변경 없음

#### T4 [하] 사신에게도 '둥지'라고 나오는 문구 2곳
- 위치: src/inventory.ts:409 ('모험 중에는 못 씁니다 — 둥지에서 씁니다'), src/ui/app.ts:199 ('둥지 돌봄 필요', 자동 진행 종료 사유)
- 함수(3f2f167): `inventory.ts evItemLock` · `app.ts AUTO_STOP_CARE`
- 실패 입력: 사신으로 모험 중 노력치 품목을 열거나, 돌봄이 필요해 자동 진행이 멈춘다
- 결과: 사신의 nestName 은 '대원실'인데 '둥지'로 나온다. 기대: 기획서 2-1 "화면 글자에 종족 이름(둥지·먹이 등)을 직접 적지 않는다"
- 재현: 코드로만 확인(문자열 고정, 종족 인자를 받지 않음)
- 고치는 방향: faction.nestName 을 넘겨 채운다. S

#### T5 [하] 날짜 경계가 두 가지: 기기 0시와 KST 05시
- 위치: src/engine/nest.ts:411 dayKey(교감 하루 상한·상점 회복 물건 하루 판매) = 기기 시간대 0시 / src/engine/specialDungeon.ts:86-93(입장권·요일) = KST 05시 / src/ui/titleDexView.ts:27 칭호 시각 = KST 고정, src/saveSlots.ts:318 슬롯 시각 = 기기 시간대
- 함수(3f2f167): `nest.ts dayKey` · `specialDungeon.ts SHIFT` · `titleDexView.ts formatUnlockTime` · `saveSlots.ts formatPlayedAt`
- 결과: 같은 순간이 서울 12-22, 로스앤젤레스 12-21. 한국 안에서도 0~5시 사이에는 상점 하루 제한은 새 날, 요일던전은 어제다. 기획서 3절이 교감 '0시 기준', 6-16 이 05시라고 각각 적어 규칙 자체는 의도로 보인다. 시간대만 바꿔도 상점·교감이 새로 차는 점만 남는다
- 재현: dayKey 만 재현됨
- 고치는 방향: 상점·교감도 KST 로 고정할지 결정. S

#### T6 [하] 안 쓰는 CSS 가 배포 CSS 에 그대로 실린다
- 위치: 아래 'CSS' 절
- 결과: 안 쓰는 클래스 229개, 규칙 428개, 원본 약 49.7KB(원본 CSS 872KB 의 5.7%). JS 쪽 죽은 코드는 빌드가 걷어 내지만(evoProfile·presetPanel 이 dist JS 에 없음) CSS 는 남는다(dist CSS 에서 bha-stored__gauge 확인)
- 고치는 방향: 묶음별로 지우고 캡처 비교. M

#### T7 [하] 저장소 맨 위에 작업용 그림·파일 9개(약 2.3MB)
- 위치: ichigo.png, now-market.{hollow,shinigami}.png, now-room.{…}.png, now-worldmap.{…}.png, nr-1.png, nr-export.json — 모두 커밋 36485c8 에서 들어옴
- 결과: git 으로 추적되지만 게임 코드는 안 쓴다(ichigo.png 이름은 scripts/c432-proof.cjs 에 나옴 — 같은 파일인지 확인 뒤 지울 것). 배포본에는 안 들어간다
- 고치는 방향: 삭제. S

#### T8 [하] 주석과 실제 값이 다른 곳(대표)
- src/config/balance.ts:1854 "1초에 … 체력 1% → 가득 10초" ↔ 실제 spa.hpPerSecond 1/20 = 5%, 20초(바로 아래 C.241 주석은 맞음)
- 자동 대조 후보 27건을 훑었다. 나머지는 대부분 '옛 → 새' 이력이거나 다른 뜻의 숫자로 보이며, balance.ts:645(continueScale.enemyAttack)는 끝까지 확인하지 못했다
- 고치는 방향: 그 줄만 고침. S

### 종족 하드코딩 전수

#### 진짜 분기: 0건
`=== 'hollow'`·`=== 'shinigami'`·switch·삼항·테마 비교·종족 id 배열 인덱싱을 모두 찾았고 규칙이 갈리는 곳은 없었다. qa-1220 의 "0건"과 같다(이미 알려짐).

#### id 가 코드에 박힌 곳
| 위치 | 내용 | 판정 |
|---|---|---|
| src/data/skins/index.ts:49-87 | 스킨 목록 factionId: 'hollow' | 데이터(ts 안). 종족 전용 스킨 |
| src/data/skins/index.ts:88 | getFaction('hollow').frenzyName | 데이터지만 호로 설정이 없으면 적재 때 예외 |
| src/engine/faction.ts:302 | DEFAULT_ROOM.characterArt 'char.hollow' | 기본값. room 을 안 적은 새 종족은 호로 그림 |
| src/studio/main.ts:416 | FACTIONS[0]?.theme ?? 'hollow' | 도구 기본값 |
| src/data/art/manifest.ts:172-285 | char.hollow·place.tower.hollow 등 | 그림 키(데이터) |
| src/config/balance.ts:1188-1409 | 진화체별 { hollow, shinigami } 수치, guardByKey '…/hollow' | 데이터 키. 새 종족 칸이 없으면 빈 표 |
| src/data/evolution/{balanceProfiles,factionCategories,formBlocks,physBlocks,releases,uniques,combos,cutscene}.json, traits, tiles, titles, holders, blurbs(gearNoun) | 종족 키 이름·규칙 | 데이터. '*' 없는 곳이 위 두 항목의 원인 |
| src/data/titles/titles.json factions, pets.json legacySplit.to | 종족 전용 표시·옛 세이브 이동 | 데이터 |
| src/ui/bha/fxLab.ts:48 | char-shinigami.png | 개발용 화면 |
| saveCodec.ts:178, game.ts:2856, studio/github.ts:6 | 'bleach-hollow-ascension' | 게임 이름. 종족 아님 |

#### `FACTIONS[0]` (순서 의존, 모두 표시용)
app.ts:1048(세이브 없을 때 도움말)·1182(시작 화면 테마), tabBlockedView.ts:7, hogyokuView.ts:589(모르는 초월체 그림의 방), layoutDraft.ts:232, v2/gallery.ts:86·88, studio/main.ts:416. 파일 이름이 hollow 보다 앞서는 종족을 넣으면 시작 화면 테마가 바뀐다.

#### CSS
theme-hollow.css·theme-shinigami.css(파일 자동 수집) 말고도 종족 테마 선택자가 v2/bha.css:48·57, battle-c281.css:5·6, walk-scene.css:35 에 있다. 새 테마는 앞의 두 파일에도 묶음을 더해야 색이 다 나온다(tokens.css:9 의 "theme-xxx.css 하나 복사해서 값만 바꾸면 끝"과 다름). v2/bha.css:56 의 .bha-soul 은 아무도 안 쓰는 옛 별칭.

#### 설정 파일 필수 칸
사신 설정에서 한 칸씩 빼 본 결과 81칸 중 필수 47, 선택 34(emblem·birthFx·evolveFx·room·worldmap·market·tower·tutorial·storyNames 등).

### 확인했고 문제 없던 것
- 난수: 엔진(전투·모험)은 시드 난수만 쓴다. Math.random 은 시작 시드 만들기(app.ts:1108·1866·1984·2167·2251·2354·2392·2978·3103·3146), 뽑기·합성·돌봄의 rand 기본 인자, 순수 표시(글리치·말풍선)뿐. 뽑기·합성은 시드를 저장하지 않으므로 새로고침 재굴림 여부는 저장 시점에 달렸고 그 판단은 경제·세이브 영역 몫
- `as any` 0건, any 타입 0건. `!` 1,441곳(combat.ts 88, maze.ts 67, rigEffects.ts 64, shop.ts 61 …)은 수만 셌고 하나씩 보지는 않음. `as unknown as` 135곳의 절반쯤은 game.ts 옛 세이브 변환
- 빈 catch·값만 돌려주는 catch 를 전수로 훑음: 대부분 localStorage·오디오·포인터 캡처처럼 실패해도 되는 곳이고 주석이 있다. 저장 실패는 삼키지 않는다(writeSave false → writeSlotSave 'failed' → app.ts:552-558 알림). 오류를 남기지 않아 원인을 알기 어려운 곳은 game.ts:3973(깨진 초월자 트랙을 말없이 안 만듦), 2370
- 데이터: 적·보스·특성·펫·스킨·칭호·속성·진화체 id 중복 0, validateEvoUniques 0건, validateBalanceProfiles 0건, 종족 설정이 가리키는 펫·진화체 id 모두 있음, 진화체 고유 능력 수치 중 안 쓰는 키 0
- 비밀: src·scripts 에서 실제 키로 보이는 하드코딩은 찾지 못함(이름 검색 기준). 토큰은 studio/main.ts:30-31 이 사용자가 넣은 값을 localStorage 에 두고, AI 도구는 환경 변수(scripts/ai-tools/lib/config.ts:53)에서 읽는다. 시험용 가짜 값은 scripts/c323·c325·c828-studio-proof.cjs
- 그림: public/art·fx·audio 에서 확실히 안 쓰는 파일은 찾지 못함. 이름이 코드에 안 보이는 것은 모두 조합 키(bg-<장면>-ground, device-<모양>-back, <펫>-still, 도트 fx <이름>-<속성>, weapon-*-ph-*)로 설명된다. manifest 에만 있고 파일·리그가 없는 키 17개(place.* 10개, prop.home, scene.market 등)는 '있으면 쓰는' 자리

### 못 본 곳
- 이 영역은 도구로 전수 검색했고, src 9.6만 줄을 처음부터 끝까지 눈으로 읽지는 않았다. `!` 단언 1,441곳의 안전 여부도 하나씩 보지 않았다
- 3번째 종족 화면은 시작·이름 정하기까지만. 전투·흡수·도감 화면은 데이터 함수 예외로만 확인했고, 합체(붕옥)는 보지 않았다
- CSS 는 문자열 대조라 `:is()` 안의 일부만 죽은 선택자는 규칙 수에 넣지 않았다. is-*, 짧은 앞부분 조합은 '쓰는 것'으로 쳤다
- 매개변수는 noUnusedParameters 결과만. 값이 늘 같은 인자는 찾지 않았다
- 주석·값 대조는 '키 이름 뒤에 숫자' 꼴만. 기획서 수치와 balance 대조는 하지 않았다
- docs/archive 는 읽지 않음

### 안 쓰는 코드·데이터

#### 확실히 안 씀 (src·studio·scripts·tests 어디서도 참조 없음)
'scripts/tests 글자에 이름'이 붙은 것은 참조가 아니라 같은 낱말이 그 파일 글 안에 있다는 뜻이라 지우기 전에 그 파일을 본다. *_PROVISIONAL 상수는 데이터의 임시 표시를 내보내기만 한 것.

98개 · 867줄 · 47,540바이트

| 위치 | 이름 | 줄 | 바이트 | 비고 |
|---|---|---|---|---|
| src/data/adventure/index.ts:185 | nextStage | 4 | 134 |  |
| src/data/adventure/index.ts:190 | chapterBossStage | 4 | 145 |  |
| src/data/art/anim.ts:46 | animDef | 3 | 116 |  |
| src/data/art/rig/pose.ts:476 | OUTER_SLOTS | 1 | 82 |  |
| src/data/dexRewards/index.ts:38 | DEX_MILESTONES_PROVISIONAL | 1 | 67 |  |
| src/data/economy/index.ts:4 | TRADE_CURRENCY_PROVISIONAL | 1 | 47 |  |
| src/data/economy/index.ts:8 | SHOP_PREPARING_TEXT | 1 | 120 |  |
| src/data/evolution/abilities.ts:63 | ABILITIES_PROVISIONAL | 1 | 63 |  |
| src/data/evolution/cutscene.ts:31 | CUTSCENE_PROVISIONAL | 1 | 66 |  |
| src/data/evolution/physBlocks.ts:52 | PHYS_BLOCKS_PROVISIONAL | 1 | 65 |  |
| src/data/evolution/uniques.ts:637 | EVO_UNIQUES_PROVISIONAL | 1 | 65 |  |
| src/data/gallery/index.ts:37 | ILLUSTS_PROVISIONAL | 1 | 60 |  |
| src/data/gear/index.ts:63 | GEAR_PROVISIONAL | 1 | 57 |  |
| src/data/gear/index.ts:138 | REMOVED_LEGEND_IDS | 1 | 138 |  |
| src/data/grounds/index.ts:71 | GROUNDS_PROVISIONAL | 1 | 60 |  |
| src/data/help/riskText.ts:13 | CP | 1 | 41 | export 아님 tests 글자에 이름 |
| src/data/help/textFormat.ts:35 | times | 1 | 53 | scripts 글자에 이름 |
| src/data/pets/index.ts:43 | PETS_PROVISIONAL | 1 | 61 |  |
| src/data/raids/index.ts:38 | getRaid | 3 | 101 |  |
| src/data/schema.ts:331 | HIDDEN_FORM_KINDS | 1 | 159 |  |
| src/data/shop/frameV2.ts:37 | artToLogical | 1 | 98 |  |
| src/data/shop/index.ts:350 | WANDERER_PROVISIONAL | 1 | 69 |  |
| src/data/traits/index.ts:142 | traitFamily | 3 | 96 |  |
| src/data/traits/index.ts:147 | traitElement | 3 | 83 |  |
| src/data/tutorial/index.ts:31 | TUTORIAL_LINES_PROVISIONAL | 1 | 67 |  |
| src/data/tutorials/index.ts:43 | TUTORIAL_GOALS_PROVISIONAL | 1 | 67 |  |
| src/engine/absorb/auto.ts:87 | AUTO_ABSORB_RISK_LIMIT | 1 | 77 |  |
| src/engine/absorb/build.ts:279 | categoryCounts | 9 | 391 |  |
| src/engine/combat/combat.ts:1651 | blockSpeedFactorOf | 3 | 166 | tests 글자에 이름 |
| src/engine/combat/evoUnique.ts:1066 | evoExecutes | 3 | 86 |  |
| src/engine/combat/evoUnique.ts:1203 | evoActionsOf | 3 | 147 |  |
| src/engine/contentLevels.ts:29 | contentDiffNo | 3 | 96 |  |
| src/engine/difficulty.ts:185 | applyStageToParams | 3 | 155 |  |
| src/engine/enemyDex.ts:84 | isEnemyCardId | 3 | 113 |  |
| src/engine/enemyDex.ts:88 | enemyCard | 3 | 111 |  |
| src/engine/evItems.ts:125 | randomEvBook | 3 | 159 |  |
| src/engine/evolution/evolution.ts:471 | nextTier | 3 | 110 |  |
| src/engine/evolution/evolution.ts:886 | currentForm | 3 | 112 |  |
| src/engine/evolution/formBlock.ts:24 | FORM_BLOCKS_PROVISIONAL | 1 | 65 |  |
| src/engine/expedition/expedition.ts:2477 | chooseStage | 9 | 533 |  |
| src/engine/expedition/maze.ts:529 | mazeMinForkGap | 22 | 632 | scripts 글자에 이름 |
| src/engine/expedition/maze.ts:617 | mazeChokeCells | 17 | 517 | scripts 글자에 이름 |
| src/engine/expedition/maze.ts:636 | mazeStepsToGoal | 3 | 195 | scripts 글자에 이름 |
| src/engine/expedition/maze.ts:641 | mazeBranchEliteErrors | 13 | 561 |  |
| src/engine/gear.ts:232 | rollLegendExtra | 8 | 391 |  |
| src/engine/gear.ts:299 | legendOptCuts | 1 | 64 |  |
| src/engine/gear.ts:456 | gearLinesOf | 5 | 183 |  |
| src/engine/nest.ts:592 | overfeedFreeLeft | 3 | 193 |  |
| src/engine/playerName.ts:67 | NAME_RULE_LINE | 1 | 145 |  |
| src/engine/playerName.ts:69 | IDENTITY_LATER_LINE | 1 | 105 | tests 글자에 이름 |
| src/engine/testMode.ts:59 | TEST_SLOT | 1 | 27 |  |
| src/engine/wanderer.ts:111 | wandererGradeOdds | 6 | 481 | tests 글자에 이름 |
| src/engine/weapon.ts:20 | isWeaponPart | 1 | 134 |  |
| src/game.ts:1879 | splitEv | 14 | 594 | export 아님  |
| src/inventory.ts:479 | gainEvItem | 4 | 311 |  |
| src/pwa.ts:65 | showAutoRestartNoticeForTest | 3 | 100 | scripts 글자에 이름 |
| src/tilePresets.ts:78 | renameTilePreset | 6 | 287 |  |
| src/ui/absorbView.ts:35 | weaknessText | 4 | 222 | tests 글자에 이름 |
| src/ui/absorbView.ts:41 | absorbRuleText | 4 | 579 | tests 글자에 이름 |
| src/ui/absorbView.ts:314 | absorbDesc | 3 | 152 |  |
| src/ui/autoAbsorbView.ts:72 | openAutoAbsorbSettings | 38 | 1666 |  |
| src/ui/autoAbsorbView.ts:138 | openAutoRunSettings | 29 | 1324 |  |
| src/ui/battleView.ts:375 | statusChip | 7 | 349 | export 아님  |
| src/ui/battleView.ts:384 | setMeterValue | 11 | 556 | export 아님  |
| src/ui/bha/battle.ts:92 | cutEl | 5 | 155 |  |
| src/ui/bha/battle.ts:427 | BLOCK_ICON | 3 | 164 | export 아님  |
| src/ui/bha/battle.ts:450 | blockEl | 22 | 1120 |  |
| src/ui/bha/battle.ts:483 | trayEl | 16 | 591 |  |
| src/ui/bha/battle.ts:501 | runEl | 9 | 475 |  |
| src/ui/bha/combatPower.ts:18 | resetPowerMemory | 3 | 65 |  |
| src/ui/bha/corner.ts:81 | resetCornerSpanMemoForTest | 3 | 74 |  |
| src/ui/bha/cosmeticFx.ts:16 | dataKey | 1 | 88 | export 아님  |
| src/ui/bha/element.ts:68 | elementDamageRows | 12 | 681 | tests 글자에 이름 |
| src/ui/bha/glitchName.ts:49 | setGlitchFrozen | 5 | 210 | scripts 글자에 이름 |
| src/ui/bha/infoTip.ts:197 | withInfo | 5 | 205 |  |
| src/ui/bha/nest.ts:29 | careButtons | 16 | 833 |  |
| src/ui/bha/nest.ts:144 | deckRow | 18 | 1013 |  |
| src/ui/bha/pixNum.ts:77 | outBack | 1 | 94 | export 아님 scripts 글자에 이름 |
| src/ui/bha/preDecode.ts:115 | preDecodeStateForTest | 3 | 184 |  |
| src/ui/bha/statusBox.ts:119 | canvasFoot | 1 | 67 | export 아님  |
| src/ui/bha/statusBox.ts:120 | footOffsetPx | 25 | 1112 |  |
| src/ui/bha/tilePresets.ts:11 | PX | 1 | 43 | export 아님 scripts 글자에 이름 |
| src/ui/bha/tilePresets.ts:37 | presetPanel | 123 | 5990 | tests 글자에 이름 |
| src/ui/bha/walk.ts:95 | walkStateTag | 6 | 217 |  |
| src/ui/cloudView.ts:499 | accountName | 1 | 164 |  |
| src/ui/galleryView.ts:241 | illustCount | 1 | 62 |  |
| src/ui/hogyokuView.ts:96 | hogyokuStage | 4 | 182 |  |
| src/ui/hogyokuView.ts:410 | developAllPreview | 3 | 117 |  |
| src/ui/hogyokuView.ts:415 | gainedText | 3 | 185 |  |
| src/ui/lcdScreens.ts:554 | openChestAtPets | 3 | 66 |  |
| src/ui/planView.ts:119 | planView | 206 | 14487 | tests 글자에 이름 |
| src/ui/practiceView.ts:25 | practiceResultView | 51 | 3681 |  |
| src/ui/spaView.ts:91 | spaHoldFull | 3 | 131 | tests 글자에 이름 |
| src/ui/specialDungeonView.ts:168 | ticketRefillText | 4 | 327 |  |
| src/ui/specialDungeonView.ts:377 | resetSpecialPick | 6 | 114 |  |
| src/ui/testModeArena.ts:75 | testArenaDialog | 3 | 205 |  |
| src/ui/trainingView.ts:25 | labeled | 5 | 131 | export 아님 tests 글자에 이름 |
| src/ui/weaponView.ts:32 | WX | 1 | 38 | export 아님 tests 글자에 이름 |

큰 덩어리: planView(옛 모험 준비 화면, 206줄), presetPanel(타일 프리셋 칸, 123줄), practiceResultView(51줄), openAutoAbsorbSettings·openAutoRunSettings(67줄), battle.ts 의 blockEl·trayEl·runEl 묶음.

#### 게임에서는 안 쓰고 테스트에서만 씀
139개 · 834줄 · 49,627바이트

| 위치 | 이름 | 줄 | 바이트 | 비고 |
|---|---|---|---|---|
| src/data/adventure/maps/index.ts:144 | stageFoes | 3 | 102 |  |
| src/data/art/rig/pose.ts:220 | rigMotionsReady | 3 | 69 |  |
| src/data/art/rig/pose.ts:474 | HAIR_SLOTS | 1 | 57 |  |
| src/data/art/rig/pose.ts:490 | validateRig | 64 | 4438 |  |
| src/data/enemies/index.ts:23 | enemyPatternName | 1 | 94 |  |
| src/data/enemies/index.ts:132 | PRACTICE_DUMMY_ART | 1 | 63 |  |
| src/data/evolution/balanceProfiles.ts:37 | validateBalanceProfiles | 28 | 2651 |  |
| src/data/evolution/cutscene.ts:7 | CUTSCENE_LINE_COUNT | 1 | 37 |  |
| src/data/evolution/cutscene.ts:15 | parseCutscene | 14 | 745 |  |
| src/data/evolution/cutscene.ts:30 | CUTSCENE | 1 | 57 |  |
| src/data/evolution/cutscene.ts:40 | cutsceneLines | 3 | 260 |  |
| src/data/evolution/index.ts:60 | getForm | 5 | 152 | scripts 글자에 이름 |
| src/data/evolution/physBlocks.ts:68 | physAbilityName | 4 | 182 |  |
| src/data/gear/index.ts:69 | GEAR_KIND_FACTIONS | 1 | 92 |  |
| src/data/gear/index.ts:71 | gearKindAllowed | 4 | 173 |  |
| src/data/gear/index.ts:81 | GEAR_ITEM_SLOTS | 1 | 108 |  |
| src/data/gear/index.ts:165 | GEAR_LEGEND_KINDS | 1 | 113 |  |
| src/data/help/index.ts:120 | BATTLE_HELP_TARGETS | 1 | 173 |  |
| src/data/help/index.ts:198 | placeholdersOf | 3 | 126 |  |
| src/data/shop/index.ts:225 | SHOP_PROVISIONAL | 1 | 57 |  |
| src/data/traits/index.ts:133 | traitAbbr | 7 | 275 |  |
| src/engine/absorb/risk.ts:15 | ABSORB_MODES | 1 | 77 |  |
| src/engine/adventure.ts:238 | stageForStar | 7 | 368 |  |
| src/engine/combat/combat.ts:1368 | basicTimerPoolOf | 4 | 346 |  |
| src/engine/combat/combat.ts:1404 | spawnRatesOf | 15 | 663 |  |
| src/engine/combat/combat.ts:4098 | spawnGaugeOf | 10 | 603 |  |
| src/engine/combat/combat.ts:4496 | replayCombat | 11 | 398 |  |
| src/engine/difficulty.ts:36 | isPeakDifficulty | 3 | 121 |  |
| src/engine/difficulty.ts:63 | difficultyFactor | 3 | 109 |  |
| src/engine/evolution/formAbilities.ts:113 | sameRoute | 6 | 313 |  |
| src/engine/evolution/tierLook.ts:45 | tierLookIds | 15 | 688 |  |
| src/engine/evolution/traitPool.ts:167 | validateTraitPool | 13 | 597 |  |
| src/engine/expedition/expedition.ts:2461 | chooseGround | 5 | 359 |  |
| src/engine/expedition/expedition.ts:2468 | chooseDifficulty | 7 | 521 |  |
| src/engine/expedition/expedition.ts:2514 | unplacedKept | 17 | 561 |  |
| src/engine/expedition/expedition.ts:2664 | deckOptions | 3 | 111 |  |
| src/engine/expedition/maze.ts:436 | mazeLengthRange | 16 | 603 |  |
| src/engine/expedition/maze.ts:612 | mazeForkCount | 3 | 139 | scripts 글자에 이름 |
| src/engine/gear.ts:573 | gearCarry | 4 | 295 |  |
| src/engine/gender.ts:38 | genderLookNote | 6 | 688 |  |
| src/engine/nest.ts:172 | hoursToWeak | 4 | 217 |  |
| src/engine/nest.ts:437 | touchDisliked | 5 | 249 |  |
| src/engine/nest.ts:494 | applyAbsenceHunger | 3 | 186 |  |
| src/engine/specialDungeon.ts:206 | dailyOpenList | 3 | 133 |  |
| src/engine/specialDungeon.ts:378 | raidBattleCount | 3 | 115 |  |
| src/engine/testMode.ts:673 | testEvolveNext | 6 | 320 | scripts 글자에 이름 |
| src/engine/training/games.ts:307 | playMiniGameBot | 11 | 419 |  |
| src/engine/training/games.ts:319 | botMove | 33 | 1765 | export 아님  |
| src/engine/training/training.ts:51 | resetTrainingKeepCompletion | 3 | 168 |  |
| src/engine/unlocks.ts:117 | unlockHintText | 3 | 167 |  |
| src/game.ts:546 | isFullyFed | 3 | 119 |  |
| src/game.ts:700 | applyAbsence | 3 | 129 |  |
| src/game.ts:1276 | developAll | 14 | 598 |  |
| src/game.ts:2069 | settleIdle | 3 | 222 |  |
| src/game.ts:2094 | synthesizeTile | 3 | 193 |  |
| src/home.ts:24 | HP_POTION_ID | 1 | 42 |  |
| src/inventory.ts:555 | petUniqueSpeedName | 4 | 246 |  |
| src/inventory.ts:561 | petUniqueHasValue | 4 | 135 |  |
| src/inventory.ts:595 | upgradePetWithGold | 13 | 1070 |  |
| src/inventory.ts:819 | gearSpecialText | 11 | 660 |  |
| src/inventory.ts:884 | sellGearEntry | 9 | 377 |  |
| src/pwa.ts:43 | isUpdateReady | 3 | 66 |  |
| src/pwa.ts:63 | markUpdateReadyForTest | 1 | 62 | scripts 글자에 이름 |
| src/pwa.ts:75 | dismissedBuildForTest | 1 | 73 |  |
| src/recoverTutorial.ts:96 | recoverSpaSoak | 8 | 490 |  |
| src/recoverTutorial.ts:136 | recoverFeed | 7 | 260 |  |
| src/saveBackup.ts:9 | BACKUP_KEY | 1 | 43 |  |
| src/shop.ts:517 | grantCosmetic | 6 | 235 |  |
| src/shop.ts:548 | wornCosmetics | 3 | 208 |  |
| src/shop.ts:775 | traitItemId | 1 | 65 |  |
| src/shop.ts:781 | traitRows | 7 | 559 |  |
| src/tilePresets.ts:22 | placementLimitOf | 3 | 157 |  |
| src/tilePresets.ts:34 | tilePresetsFor | 3 | 245 |  |
| src/tilePresets.ts:48 | saveTilePreset | 21 | 1396 |  |
| src/tilePresets.ts:71 | deleteTilePreset | 5 | 236 |  |
| src/tilePresets.ts:86 | cellsOfPlan | 3 | 176 |  |
| src/tilePresets.ts:91 | applyTilePreset | 12 | 475 |  |
| src/ui/absorbView.ts:137 | absorbResultLine | 8 | 564 |  |
| src/ui/attackFx.ts:176 | bodyLeadMs | 1 | 148 |  |
| src/ui/attackFxConfig.ts:19 | ELITE_HEAVY_BODIES | 1 | 85 |  |
| src/ui/autoAbsorbView.ts:14 | autoAbsorbRuleText | 4 | 331 |  |
| src/ui/autoAbsorbView.ts:20 | autoAbsorbSummary | 3 | 197 |  |
| src/ui/battleModes.ts:23 | BATTLE_MODES | 15 | 2204 |  |
| src/ui/bha/animPlayer.ts:228 | preloadedCount | 1 | 59 |  |
| src/ui/bha/appAway.ts:62 | resetAppAwayForTest | 6 | 124 |  |
| src/ui/bha/artBox.ts:143 | resetArtBoxesForTest | 8 | 155 |  |
| src/ui/bha/battle.ts:99 | chainLevelAt | 4 | 192 |  |
| src/ui/bha/battle.ts:712 | BATTLE_SPEED_KEY_REMOVED | 1 | 59 |  |
| src/ui/bha/expedition.ts:87 | ALL | 1 | 25 | scripts 글자에 이름 |
| src/ui/bha/expedition.ts:90 | filterFoes | 3 | 240 |  |
| src/ui/bha/gaugeBlink.ts:70 | blinkingKeys | 3 | 107 |  |
| src/ui/bha/hangulIme.ts:90 | typeAll | 5 | 177 |  |
| src/ui/bha/iconMap.ts:8 | V2_ICON_NAMES | 1 | 57 |  |
| src/ui/bha/iconMap.ts:95 | V2_ICON_PROVISIONAL | 5 | 366 |  |
| src/ui/bha/nestLogic.ts:6 | unequippedOwned | 3 | 153 |  |
| src/ui/bha/nestLogic.ts:43 | countText | 1 | 85 |  |
| src/ui/bha/overlayHost.ts:107 | resetTutorialCoverForTest | 4 | 97 |  |
| src/ui/bha/pixNum.ts:420 | renderPixNumFrame | 5 | 253 |  |
| src/ui/bha/room.ts:257 | roomFootShadowPx | 7 | 385 |  |
| src/ui/bha/roomFloor.ts:96 | isFootOnFloor | 5 | 312 |  |
| src/ui/bha/roomFloor.ts:102 | distToPoly | 5 | 208 | export 아님  |
| src/ui/bha/roomLogic.ts:115 | absenceText | 8 | 572 |  |
| src/ui/bha/shineClock.ts:43 | resetShineClockForTest | 3 | 69 |  |
| src/ui/bha/tilePresets.ts:24 | presetPreview | 3 | 223 |  |
| src/ui/bha/tilePresets.ts:29 | presetSummary | 5 | 298 |  |
| src/ui/bha/util.ts:20 | nudgeValue | 4 | 212 |  |
| src/ui/bha/v2/battle.ts:10 | V2_PATH | 13 | 765 |  |
| src/ui/bha/v2/battle.ts:25 | V2_GLYPH | 1 | 119 |  |
| src/ui/bha/v2/battle.ts:37 | v2FamilyPath | 3 | 185 |  |
| src/ui/bha/walk.ts:87 | walkState | 7 | 472 | scripts 글자에 이름 |
| src/ui/cloudView.ts:159 | summaryLine | 4 | 341 |  |
| src/ui/equipView.ts:95 | targetSlotOf | 6 | 275 |  |
| src/ui/equipView.ts:103 | wornItems | 4 | 329 | export 아님  |
| src/ui/equipView.ts:109 | equipStats | 7 | 473 |  |
| src/ui/fxSettings.ts:100 | resetFxSettings | 8 | 249 |  |
| src/ui/helpLayout.ts:215 | placeCardBox | 10 | 366 |  |
| src/ui/hogyokuView.ts:238 | trackNowText | 3 | 124 |  |
| src/ui/idleView.ts:38 | idleYieldLines | 12 | 667 |  |
| src/ui/idleView.ts:90 | idleSummaryText | 17 | 1026 |  |
| src/ui/idleView.ts:109 | idleRuleText | 3 | 260 |  |
| src/ui/lcdScreens.ts:105 | critPercentText | 3 | 171 |  |
| src/ui/planView.ts:52 | difficultyButtonText | 3 | 222 |  |
| src/ui/planView.ts:57 | difficultyFoeText | 4 | 324 |  |
| src/ui/planView.ts:64 | difficultyInfo | 10 | 699 |  |
| src/ui/planView.ts:76 | difficultyDetail | 12 | 772 |  |
| src/ui/planView.ts:90 | groundStrengthWords | 7 | 278 | export 아님  |
| src/ui/planView.ts:99 | groundInfo | 5 | 261 |  |
| src/ui/planView.ts:106 | groundElementsText | 3 | 198 |  |
| src/ui/planView.ts:111 | groundDetail | 5 | 305 |  |
| src/ui/rankView.ts:49 | rankStakeText | 3 | 313 |  |
| src/ui/shopView.ts:104 | boughtText | 4 | 298 |  |
| src/ui/shortcutMap.ts:14 | RESERVED_CODES | 1 | 204 |  |
| src/ui/shortcutMap.ts:75 | findProblems | 10 | 503 |  |
| src/ui/spaView.ts:50 | SPA_FULL_TEXT | 1 | 61 |  |
| src/ui/spaView.ts:63 | spaEndText | 5 | 415 |  |
| src/ui/specialDungeonView.ts:396 | specialRewardText | 8 | 818 | scripts 글자에 이름 |
| src/ui/weaponView.ts:155 | KATANA_BOX | 1 | 68 |  |
| src/ui/weaponView.ts:157 | katanaX | 1 | 110 |  |
| src/weapon.ts:72 | weaponLevelSum | 3 | 139 |  |

타일 프리셋 저장·적용(src/tilePresets.ts)과 진화 컷씬 문구(cutscene.ts·json)는 기능 전체가 시험에서만 산다. *ForTest 는 의도된 것.

#### scripts(밸런스·도구)와 테스트에서만 씀 — 지우지 말 것
69개 · 823줄 · 42,787바이트

| 위치 | 이름 | 줄 | 바이트 | 비고 |
|---|---|---|---|---|
| src/data/art/anim.ts:44 | ANIM_ACTION_KEYS | 1 | 86 |  |
| src/data/art/anim.ts:84 | animCounts | 5 | 232 |  |
| src/data/art/anim.ts:91 | animCountsLine | 6 | 460 |  |
| src/data/art/files.ts:37 | enemyArtKey | 3 | 85 |  |
| src/data/art/files.ts:47 | artFileName | 3 | 84 |  |
| src/data/art/list.ts:21 | artWishlist | 11 | 985 |  |
| src/data/art/list.ts:45 | animWishlist | 14 | 890 |  |
| src/data/art/rig/pose.ts:358 | jointMoveShift | 6 | 238 |  |
| src/data/art/rig/pose.ts:450 | motionLook | 4 | 266 |  |
| src/data/art/rig/pose.ts:479 | hairRect | 3 | 186 |  |
| src/data/art/rig/pose.ts:484 | insideFrame | 4 | 234 |  |
| src/data/evolution/balanceProfiles.ts:22 | DATA | 1 | 50 | export 아님 scripts 글자에 이름 |
| src/data/evolution/balanceProfiles.ts:24 | PROFILE_CURVES | 1 | 83 |  |
| src/data/evolution/balanceProfiles.ts:25 | PROFILE_LEANS | 1 | 81 |  |
| src/data/evolution/balanceProfiles.ts:27 | curveName | 1 | 101 |  |
| src/data/evolution/balanceProfiles.ts:28 | leanName | 1 | 140 |  |
| src/data/evolution/balanceProfiles.ts:31 | balanceProfileOf | 3 | 171 |  |
| src/data/evolution/build.ts:18 | generateFormTable | 13 | 535 |  |
| src/data/evolution/generate.ts:43 | FORM_MAX_CHAIN | 1 | 32 |  |
| src/data/evolution/generate.ts:45 | addTendency | 5 | 212 | export 아님  |
| src/data/evolution/generate.ts:51 | scaleTendency | 3 | 161 | export 아님  |
| src/data/evolution/generate.ts:72 | form | 13 | 475 | export 아님 scripts 글자에 이름 |
| src/data/evolution/generate.ts:87 | TIER4_HIDDEN | 10 | 433 |  |
| src/data/evolution/generate.ts:99 | SPECIAL_ELEMENT_CATEGORY | 1 | 100 |  |
| src/data/evolution/generate.ts:101 | generateForms | 39 | 2903 |  |
| src/data/evolution/physBlocks.ts:54 | PHYS_ELEMENT_IDS | 1 | 78 |  |
| src/data/evolution/uniques.ts:696 | evoFormIds | 3 | 76 |  |
| src/engine/absorb/build.ts:262 | elementCounts | 9 | 253 |  |
| src/engine/absorb/offer.ts:63 | statAbsorbOnly | 3 | 157 |  |
| src/engine/combat/autoBlocks.ts:124 | playCombatAuto | 9 | 293 |  |
| src/engine/combat/bot.ts:34 | COMBO_HOLD_SECONDS | 1 | 29 | export 아님  |
| src/engine/combat/bot.ts:36 | cells | 7 | 246 | export 아님 scripts 글자에 이름 |
| src/engine/combat/bot.ts:44 | roleOf | 1 | 83 | export 아님  |
| src/engine/combat/bot.ts:47 | groupSize | 1 | 119 | export 아님  |
| src/engine/combat/bot.ts:50 | bestRun | 9 | 260 | export 아님  |
| src/engine/combat/bot.ts:61 | trayAfterUse | 5 | 245 | export 아님  |
| src/engine/combat/bot.ts:68 | joinUse | 18 | 1030 | export 아님  |
| src/engine/combat/bot.ts:89 | sequenceUse | 20 | 896 | export 아님  |
| src/engine/combat/bot.ts:111 | botInput | 96 | 5858 |  |
| src/engine/combat/bot.ts:209 | playCombatBot | 11 | 713 | scripts 글자에 이름 |
| src/engine/combat/bot.ts:248 | HUMAN_BOT_DEFAULTS | 1 | 138 |  |
| src/engine/combat/bot.ts:251 | playCombatHuman | 40 | 2078 |  |
| src/engine/combat/combat.ts:1687 | spawnSecondsNow | 3 | 88 |  |
| src/engine/combat/combat.ts:1826 | attackSecondsNow | 3 | 94 |  |
| src/engine/combat/script.ts:170 | playScriptedCombat | 13 | 536 |  |
| src/engine/difficulty.ts:179 | stageScaleFor | 4 | 213 |  |
| src/engine/evolution/analysis.ts:22 | randomBuild | 11 | 511 | export 아님  |
| src/engine/evolution/analysis.ts:35 | randomAbsorbs | 11 | 492 | export 아님  |
| src/engine/evolution/analysis.ts:48 | randomState | 26 | 1603 |  |
| src/engine/evolution/analysis.ts:75 | analyzeTree | 27 | 1728 |  |
| src/engine/evolution/evolution.ts:833 | evoIntervalFullAspd | 4 | 225 |  |
| src/engine/expedition/bot.ts:36 | BOT_BRANCH | 1 | 59 |  |
| src/engine/expedition/bot.ts:37 | botBranchPick | 10 | 602 |  |
| src/engine/expedition/bot.ts:48 | KIND_SCORE | 1 | 62 | export 아님  |
| src/engine/expedition/bot.ts:51 | traitScore | 4 | 174 | export 아님  |
| src/engine/expedition/bot.ts:57 | botPickTrait | 21 | 1261 |  |
| src/engine/expedition/bot.ts:79 | placeAll | 11 | 336 | scripts 글자에 이름 |
| src/engine/expedition/bot.ts:92 | botDraft | 21 | 699 |  |
| src/engine/expedition/bot.ts:115 | botEvent | 4 | 131 | scripts 글자에 이름 |
| src/engine/expedition/bot.ts:133 | playExpedition | 42 | 2774 | scripts 글자에 이름 |
| src/engine/foeLeaning.ts:12 | LEANING_STAT | 1 | 117 |  |
| src/engine/gear.ts:219 | legendBaseLines | 11 | 546 |  |
| src/engine/gear.ts:625 | referenceLoadout | 14 | 1025 |  |
| src/game.ts:839 | referenceTileStock | 3 | 174 |  |
| src/game.ts:4911 | sanitizeDeck | 24 | 877 |  |
| src/ui/bha/paperdoll.ts:14 | createDollClock | 63 | 1888 |  |
| src/ui/bha/paperdoll.ts:101 | css | 1 | 101 | export 아님 scripts 글자에 이름 |
| src/ui/bha/paperdoll.ts:103 | createPaperdoll | 72 | 2819 |  |
| src/ui/bha/rigFx.ts:27 | fxSvg | 29 | 1877 |  |

#### 게임이 읽지 않는 파일
| 파일 | 바이트 | 쓰는 곳 |
|---|---|---|
| src/engine/index.ts | 241 | 없음(확실히 안 씀) |
| src/ui/battleModes.ts | 3,661 | 테스트만 |
| src/data/evolution/cutscene.ts · cutscene.json | 1,982 · 423 | 테스트만 |
| src/ui/bha/tilePresets.ts | 8,246 | 테스트만 |
| src/data/art/list.ts | 3,451 | scripts |
| src/data/evolution/balanceProfiles.ts · .json | 5,612 · 7,532 | scripts·테스트 |
| src/ui/bha/paperdoll.ts | 6,486 | scripts·테스트 |
| src/data/art/rig/arrancar-base.lock.json | 14,006 | scripts·테스트 |

#### balance 키
| 키 | 줄 | 상태 |
|---|---|---|
| sell.jadeToGold | 555 | 확실히 안 씀(주석도 '표만') |
| nest.feedHunger | 1813 | 테스트만. 실제 값은 nest.foodTypes |
| shop.snackFoodPerRunGuard | 244 | 테스트·scripts |
| combat.enemyHpByKind | 1959 | 테스트·scripts |
| foeLeaning.investShare | 867 | 테스트·scripts |
| evolution.analysis | 1512 | 테스트·scripts |
| evoProfile 전체 | 1132-1191 | 테스트·scripts(밸런스 가드) |
| difficulty.peak.guard | 662 | scripts |
| adventure.ladder | 752 | normalSecs 는 scripts 만, 나머지는 이름 겹침이 있어 확정 못 함 |
오탐으로 거른 것: sell.prices 의 food-*, thornsThresholdTier3·ReturnTier3(단계 번호로 키 조합), 스테이지·속성·등급 표처럼 변수로 찾는 키, `blockPool`·`combat` 을 통째로 넘기는 값.
또 balance.ts 402,766바이트 중 약 127,800바이트가 BALANCE_VERSION 옛 이력 주석이다(동작과 무관).

#### 안 쓰는 import·지역 변수·매개변수 (tsc --noUnusedLocals --noUnusedParameters, src 138건)
- src/data/help/riskText.ts: num:8, CP:13
- src/engine/combat/combat.ts: ELEMENTAL_IDS:8, EVO_TRAIT_PREFIX:18, p:3064, els:4076
- src/engine/expedition/expedition.ts: exp:991
- src/engine/gender.ts: fixParticles:5
- src/engine/specialDungeon.ts: ContentDiff:18
- src/engine/testMode.ts: isGearKind:22, MAX_DIFFICULTY:40
- src/engine/tower.ts: ENEMIES:8, RunLog:18
- src/game.ts: gainTrait:9, doNestAction:10, addEv:12, stepsNeeded:12, HogyokuMaterialRecord:25, FoodSettlement:44, StageSettlement:54, petBonus:80, placementLimitOf:81, splitEv:1879
- src/home.ts: healHomeHp:18, logHomeHeal:19, storeConsumable:20
- src/inventory.ts: guidePending:24, petBonus:29
- src/sell.ts: getGoldItem:7
- src/shop.ts: HOGYOKU_TRACK_NAMES:30
- src/ui/absorbView.ts: hooks:326
- src/ui/app.ts: rankHolderRA:30, HogyokuTrackId:31, NORMAL_FOODS:36, hogyokuPercent:41, registerCancelHook:50, mountApp:73, notice:73, panel:73, formName:103, getGround:116, GuideId:121, DIFF_NAMES:177, ENDLESS_NAME:177, chapterOfStage:178, e:1511, askLowHp:1928
- src/ui/battleView.ts: traitAbbr:14, kitEvadeBuffSecondsLeft:19, stanceHoldBonusOf:25, stanceBreakTakenOf:25, stanceDrawPreviewOf:25, chip:44, setV2Gauge:48, blockEl:54, cutEl:54, runEl:55, trayEl:55, BlockSpec:56, BlockVisual:56, weaknessesOf:59, statusChip:375, setMeterValue:384
- src/ui/bha/cosmeticFx.ts: dataKey:16
- src/ui/bha/dock.ts: FOOD_IDS:5
- src/ui/bha/element.ts: NORMAL_ELEMENT:3
- src/ui/bha/pixNum.ts: outBack:77
- src/ui/chapterMapView.ts: c:376
- src/ui/cloudView.ts: LINK_TAKEN_TEXT:4
- src/ui/equipView.ts: GEAR_GRADE_NAMES:7, statName:9, combatEvolutionOf:11, getMaterial:14, gearLinesOf:17, gearScore:17, sellGold:17, evoExtraPetPower:19, gearLinesText:21, petAffinityText:22, petEffectText:22, sellGearEntry:22, sortedGear:22, affinityOf:24, imageArt:36
- src/ui/evolutionPanel.ts: normalSlotNote:9, current:176
- src/ui/expeditionView.ts: bossName:48, tn_enemy:432
- src/ui/hogyokuView.ts: AttackCategory:19, hogyokuSel:125
- src/ui/labels.ts: CombatParams:8
- src/ui/lcdScreens.ts: petAffinityText:22, getGoldItem:35, gateHint:36, skinItemId:44, unlockHintText:46, TILES_LOCKED_TEXT:47, shownName:52, notice:56, FOOD_IDS:59, elementDamageOf:65, capTierOf:65, evCaps:65, confirmDialog:66, 줄 전체:78, more:494
- src/ui/legendGearView.ts: getMaterial:8
- src/ui/petView.ts: button:14
- src/ui/photoView.ts: formName:4, playerElementsOf:7, form:23
- src/ui/rankView.ts: fixParticles:16
- src/ui/resultView.ts: gold:47
- src/ui/rewardItems.ts: imageArt:18
- src/ui/roomView.ts: fullnessOf:22, lockProp:27, playerElementsOf:37
- src/ui/settingsView.ts: fixParticles:6
- src/ui/shopView.ts: SKIN_SUBTABS:14, ItemCategory:14
- src/ui/smithView.ts: BALANCE:5, getMaterial:8, legendBaseLines:10, matsText:13, h:17
- src/ui/sortieView.ts: iconArt:10
- src/ui/spaView.ts: seated:256
- src/ui/specialDungeonView.ts: difficultyLabels:14, towerLabels:14, TOWER_FLOORS:28
- src/ui/testModePanel.ts: capTierOf:16, evCaps:16
- src/ui/trainingView.ts: evText:22, labeled:25
- src/ui/weaponView.ts: WEAPON_PARTS:13, registerLayer:19, WX:32
- src/ui/worldMapView.ts: icon:12

#### CSS 클래스 (괄호 = 나오는 규칙 수, t = 이름이 나오는 tests 파일 수, s = scripts 파일 수, 뒤 숫자 = 첫 줄)
css bytes 872235 rules 4955 classes 2524 unused 229 dyn 452 dead rules 428 bytes 49673

##### src/ui/bha/absorb-status.css 1 
 bha-absorb__note(1) 130

##### src/ui/bha/battle-c281.css 9 
 bha-block__fam(2,t1) 43 · bha-stored(17) 96 · bha-stored__icon(6) 97 · bha-stored__body(1) 98 · bha-stored__name(6) 99 · bha-stored__meta(4) 100 · bha-stored__gauge(3) 102 · bha-stored__pips(5) 104 · bha-block__lock(3) 127

##### src/ui/bha/battle-scene.css 20 
 bha-battle__units(1) 13 · bha-battle__toprow(1) 75 · bha-battle__foehead(4) 76 · bha-battle__foename(2) 77 · bha-battle__name(2) 78 · bha-battle__bar(8) 80 · bha-battle__time(11,s1) 84 · bha-battle__timelabel(2) 87 · bha-battle__logbtn(1) 101 · bha-battle__controls(19) 105 · bha-battle__mid(1) 106 · bha-battle__midinfo(1) 107 · bha-battle__sprow(1) 108 · bha-battle__sp(5) 109 · bha-battle__mestatus(3) 110 · bha-battle__spnote(4) 111 · bha-legend(11,t1) 116 · bha-stored--liberation(10) 182 · bha-battle-autolock__badge(1) 310 · bha-battle-autolock__label(1) 311

##### src/ui/bha/chapterMap.css 2 
 bha-chmap__dots(3) 22 · bha-chmap__diffs(2) 27

##### src/ui/bha/components/bha-v2.css 38 
 bha-head--over(1) 5 · bha-body(2) 6 · bha-title--lg(2) 9 · bha-sep(1) 15 · bha-focusable(1) 18 · is-focus--top(1) 21 · bha-btn-count(2) 30 · bha-badge--accent(1) 41 · bha-temp(1) 43 · bha-pop-val(1) 50 · bha-toggle-off(1) 62 · bha-toggle-sep(2) 63 · bha-switch(4) 64 · bha-gauge-row(2) 73 · bha-hp(1,t1,s1) 75 · bha-hp-bar(4) 76 · bha-hp-txt(2) 80 · bha-gen(4) 84 · bha-gen-bar(2) 86 · bha-card--shop(1) 98 · bha-card--tile(2) 99 · bha-card--item(2) 100 · bha-row-txt(3) 105 · is-hl(2) 114 · bha-lock(2) 116 · bha-scene(4,s2) 123 · bha-scene-bg(2) 124 · bha-obj(5) 126 · bha-statline(2) 143 · bha-kv(4) 145 · bha-tut-step(1) 154 · bha-tut-arrow(1) 155 · bha-tut-arrow--left(1) 156 · bha-tut-arrow--down(1) 157 · bha-tut-foot(1) 158 · bha-blk(4,t1,s2) 161 · bha-blk--empty(1) 164 · bha-blk--sm(3) 165

##### src/ui/bha/components/components.css 21 
 is-press(3) 28 · bha-lin--a(1) 93 · bha-lin--b(1) 94 · bha-lin--c(1) 95 · bha-lin--d(1) 96 · bha-lin--e(1) 97 · bha-overlay--clear(1) 310 · bha-setbonus(2) 400 · bha-pips(4) 424 · bha-tilechip__count(1) 503 · bha-cast(3) 585 · bha-cast__title(2) 594 · bha-cast__track(2) 596 · bha-cast__hint(2) 598 · bha-linbar(1) 692 · bha-linbar__track(1) 693 · bha-linbar__seg(2) 694 · bha-linbar__empty(1) 696 · bha-linbar__legend(2) 697 · bha-linbar__item(6) 698 · is-lead(1) 703

##### src/ui/bha/components/v2-shared.css 1 
 bha-mdhint(3) 93

##### src/ui/bha/cosmetics.css 1 
 bha-room__name(2,s16) 55

##### src/ui/bha/design-system/base.css 7 
 bha-h2(1) 79 · bha-h3(2) 80 · bha-good-text(1) 89 · bha-stack--loose(1) 95 · bha-grid3(1) 101 · bha-spacer(1) 102 · bha-divider(2) 103

##### src/ui/bha/design-system/theme-hollow.css 1 
 bha-theme-hollow(1,t1) 7

##### src/ui/bha/design-system/theme-shinigami.css 1 
 bha-theme-shinigami(1,t1) 7

##### src/ui/bha/expedition.css 16 
 bha-practice__filters(5) 9 · is-healing(1) 76 · bha-plan__minirow(1) 201 · bha-plan__line(5,t1,s2) 203 · bha-plan__how(1) 217 · bha-plan__side(14,t2,s2) 220 · bha-plan__mini(1,t1) 241 · bha-plan__minicell(8,s2) 242 · bha-plan__minitext(2,s1) 249 · bha-bmappick__box(1) 297 · bha-bmappick(4,s2) 298 · bha-bmappick__chip(3,s4) 299 · bha-lootcell(8,t1,s1) 339 · bha-lootgrid(1) 340 · bha-lootcell__n(1) 350 · bha-lootcell__name(1) 351

##### src/ui/bha/pixel-skin-keep.css 5 
 bha-altar-page(7) 4 · bha-bulk__open(2) 4 · bha-event__loot(2,s1) 4 · bha-evo__fact(6) 4 · bha-evo__left(3) 4

##### src/ui/bha/pixel-skin-rings.css 15 
 bha-owned__row(3,t1) 7 · bha-foerow(4) 8 · bha-riskexplain(5) 99 · bha-petcard(3) 127 · bha-train__card(6,t1,s2) 132 · bha-lgconfirm__mat(3) 201 · bha-nametag(2) 244 · bha-statchip(3) 246 · bha-bubble(2,s4) 247 · bha-release__seal(11) 248 · bha-release(4) 249 · bha-price(4) 251 · bha-item(6,s1) 252 · bha-grade(2) 253 · bha-statusbar(2) 254

##### src/ui/bha/room.css 3 
 bha-room__note(2,t1,s1) 15 · bha-room__chipname(1) 243 · bha-room__chipmax(1) 268

##### src/ui/bha/screens-lcd.css 37 
 bha-edex__art--row(1,s1) 46 · bha-edex__head(1,t1) 52 · bha-evo__cta(2) 104 · bha-care__evhint(1) 144 · bha-slider__row(2,s1) 255 · bha-settings__cloud-btn--hidden(1) 264 · bha-start__left(3) 302 · bha-start__lead(2) 305 · bha-species__desc(2) 317 · bha-species__path(3) 318 · bha-practicepage(6) 322 · bha-foelist(2) 326 · bha-absorb__rule(1) 396 · bha-evo__hint(1) 414 · bha-start__right(3) 419 · bha-start__slotshead(1) 421 · bha-species__tagline(1,t2,s1) 530 · bha-skinthumb(1) 545 · bha-riskexplain__title(1) 587 · bha-nest__bond(1,t1) 600 · bha-ident__rule(1,s1) 626 · bha-ident__later(2,s1) 626 · bha-hgfoot(1,t1,s2) 688 · bha-hgwhy(1) 711 · bha-hgcost(1) 775 · bha-hgcost__item(6) 776 · bha-hgitem(2) 782 · bha-hgitem__now(1,s1) 783 · bha-petup__btn(1) 1001 · bha-petcards(1) 1026 · is-wide(1) 1028 · bha-petcard__label(1) 1029 · bha-petcard__value(4) 1030 · bha-petcard--good(1) 1031 · bha-petcard--em(1) 1032 · bha-petcard--empty(1) 1033 · bha-petcard__text(1) 1034

##### src/ui/bha/screens/screens.css 15 
 bha-battle__enemy(2) 14 · bha-battle__foetags(2) 18 · bha-battle__castslot(1) 19 · bha-battle__castidle(2) 20 · bha-battle__me(2) 29 · bha-battle__hint(3) 45 · bha-evo__facts(1) 168 · bha-evo__fact--hidden(1) 172 · bha-owned(1) 176 · bha-owned__mark(1) 179 · bha-owned__name(1) 180 · bha-owned__desc(1) 181 · bha-exp__top(1) 208 · bha-exp__bar(2) 222 · bha-break__sub(1) 235

##### src/ui/bha/shop.css 1 
 bha-sortie__note(1) 230

##### src/ui/bha/story.css 1 
 bha-thall__line(1,t1) 89

##### src/ui/bha/training.css 8 
 bha-train__tickets(4,t1,s1) 5 · bha-train__ticketlabel(1) 6 · bha-train__cards(1) 10 · bha-train__chips(1) 17 · bha-train__cardtop(1) 20 · bha-train__cardname(1) 21 · bha-train__line(1) 22 · bha-train__line--reward(1) 23

##### src/ui/bha/v2/bha.css 26 
 bha-soul(1,t1) 56 · bha-t3(1) 80 · bha-art--char(2) 162 · bha-block__face(3) 195 · bha-block__glyph(1,t2,s7) 199 · is-droppable(1) 242 · bha-tileico(4) 244 · bha-drag(1) 254 · bha-synergy(1) 256 · bha-tile--wander(1) 257 · bha-tile--hollow(1) 257 · bha-tile--elite(1) 257 · bha-tile--merchant(1) 257 · bha-tile--altar(1) 257 · bha-tile--spring(1) 258 · bha-tile--trap(1) 258 · bha-tile--grass(1) 258 · bha-item__pic(2) 262 · bha-item__name(1) 264 · bha-item__desc(1) 265 · bha-swatch(1) 272 · bha-grade--rare(1) 274 · bha-scroll(1) 287 · bha-walk-sky(3) 294 · bha-walk-ground(3) 296 · bha-mini(1) 301
{
  'src/ui/bha/absorb-status.css': [ 1, 94 ],
  'src/ui/bha/battle-scene.css': [ 52, 6724 ],
  'src/ui/bha/chapterMap.css': [ 5, 434 ],
  'src/ui/bha/components/bha-v2.css': [ 64, 7829 ],
  'src/ui/bha/components/components.css': [ 35, 4361 ],
  'src/ui/bha/components/v2-shared.css': [ 3, 273 ],
  'src/ui/bha/design-system/base.css': [ 8, 631 ],
  'src/ui/bha/expedition.css': [ 46, 5933 ],
  'src/ui/bha/pixel-skin.css': [ 4, 472 ],
  'src/ui/bha/room.css': [ 5, 808 ],
  'src/ui/bha/screens-lcd.css': [ 61, 5443 ],
  'src/ui/bha/screens/screens.css': [ 57, 6071 ],
  'src/ui/bha/shop.css': [ 4, 332 ],
  'src/ui/bha/story.css': [ 1, 109 ],
  'src/ui/bha/training.css': [ 16, 1786 ],
  'src/ui/bha/v2/bha.css': [ 65, 8282 ],
  'src/ui/bha/walk-scene.css': [ 1, 91 ]
}
