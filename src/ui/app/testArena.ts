// 테스트 모드·수련장 훈련 인형 (app.ts 에서 나눔, C.940)

import { trait4CondsOfNest } from '../../engine/evolution/traitPool';
import { getFaction } from '../../data/factions';
import type { EnemyDef } from '../../data/schema';
import { buildBattleRecord, createCombat, elapsedSeconds, liberationStartGaugeOf, type CombatState } from '../../engine/combat';
import { buildCombatParams } from '../../engine/absorb';
import { evolutionStatSnapshot } from '../../home';
import { applyEvolutionToParams, recordEvolutionPractice } from '../../engine/evolution';
import { applyDifficultyToParams, recommendedDifficulty } from '../../engine/difficulty';
import { applyCareToParams, bossSetupOf } from '../../engine/expedition';
import { type FactionConfig, roomOf } from '../../engine/faction';
import { battleCareOf, artSkinOf, carriedPetsOf, recordBattle, settleLiberationRisk, ascensionAccess, artTierIndexOf, type SaveData, statBonusOf, hogyokuDamageOfSave } from '../../game';
import { trainingHallView } from '../trainingHallView';
import { heroArtOf } from '../bha/battle';
import { dodgeGameView } from '../dodgeGame';
import { battleView } from '../battleView';
import { confirmDialog } from '../confirmDialog';
import { setBgm } from '../bgm';
import { BALANCE } from '../../config/balance';
import { evolvedArtOf } from '../evolvedArt';
import { showToast } from '../bha/nest';
import { applyGearToParams } from '../../engine/gear';
import { loadoutCarry } from '../../weapon';
import { applyPetsToParams, carriedPet } from '../../engine/pet';
import { applyTestArenaParams, clearTestSlot, newTestSave, testArenaEnemy, testEvolveTo, testPrepareEvolve, type TestArenaChoice, type TestBattleChoice } from '../../engine/testMode';
import { arenaDialog, practiceArenaSource, testArenaSlot, testArenaSource, type ArenaSource } from '../testModeArena';
import { applyPracticeRisk, PRACTICE_DUMMY_ID, practiceArenaEnemy, practiceFlagsOf, practiceFoes } from '../../engine/practiceArena';
import { isTestMode } from '../testMode';
import { testPanelView, type TestTab } from '../testModePanel';
import { battleBasis } from './labels';
import type { AppCtx } from './ctx';

/** 테스트 모드·수련장 훈련 인형 */
export function installTestArena(ctx: AppCtx): void {
  const { local, nav, root } = ctx;
  // ── 테스트 패널 (GDD 38-4): 테스트 모드에서만. 값은 테스트 칸에만 저장된다 ──
  function renderTest(faction: FactionConfig, s: SaveData, tab?: TestTab): void {
    testPanelView(root, faction, s, {
      persist: ctx.persist,
      onBattle: (c) => testBattle(faction, c),
      // 미니게임 '피하기' (C.1009, GDD 17-4): 구현만 됐고 여는 곳은 여기뿐. 보상·기록 없이 성공/실패만 알리고 패널로 돌아온다
      onDodge: (level) => ctx.open('test-dodge', () => dodgeGameView(root, {
        level, seed: Date.now() >>> 0, dev: ctx.dev, art: heroArtOf(roomOf(faction), faction.id, artTierIndexOf(s), artSkinOf(s)),
        onDone: (won) => {
          nav.pop();
          showToast({ eyebrow: '피하기', title: won ? '성공' : '실패' }, 0, 1600);
        },
      })),
      onNewFaction: (fid) => confirmDialog({
        title: `새 테스트 칸 — ${getFaction(fid).name}`,
        body: '지금 테스트 칸은 지워지고 전체 해금 상태로 새로 시작합니다. 진짜 세이브는 그대로 남습니다.',
        yes: '새로 만들기', no: '아니요',
        onYes: () => {
          ctx.save = newTestSave(fid);
          ctx.persist();
          ctx.nestScreen();
        },
      }),
      onReset: () => confirmDialog({
        title: '테스트 칸 초기화',
        body: '테스트 칸(슬롯·백업 포함)을 모두 지우고 처음 화면으로 갑니다. 진짜 세이브는 그대로 남습니다.',
        yes: '초기화', no: '아니요', danger: true,
        onYes: () => {
          clearTestSlot(local.store);
          ctx.titleScreen('테스트 칸을 비웠습니다. [새로 시작]으로 전체 해금 테스트 칸을 만듭니다.');
        },
      }),
      onMiniGame: (game) => ctx.playMiniGame(faction, s, game),
      onBodyChanged: () => {
        ctx.dress(s.wear);
        nav.top?.render();
      },
      // 초월자 얻기·트랙 전환 (C.434): 지금 트랙이 바뀌었다 — 방을 그 트랙으로 다시 (종족·초월자 그림·방 키)
      onTrackChanged: () => {
        ctx.persist();
        ctx.nestScreen();
      },
      // 시간 앞당기기 (GDD 102-7·109장 7): 패널이 셈한 결과로 방 복귀 알림
      onTimeAdvanced: (rep) => {
        ctx.absence = rep;
        ctx.hungryGreet = ctx.absence.flow.hunger >= BALANCE.provisional.nest.idleHungerNotice;
        ctx.persist();
        ctx.nestScreen();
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
          ctx.persist();
        };
        ctx.dress(s.wear);
        ctx.playEvolveCut(faction, preview, fromTier, pr, commit, fromArt, { onCommit: commit, onCancel: () => { done = true; } }, statsBefore);
      },
    }, tab);
  }

  /** 바로 전투 = 적 설정 창 (GDD 17-4 v6.083, C.457): 적 없이 들어가 창에서 적·수치를 정하면 등장, 쓰러뜨리면 다시 창 — 전투(내 체력)는 이어진다.
   *  지면 체력을 채워 다시 창. 기록은 테스트 칸 런 로그에만. c = 패널의 지난 고르기(창의 처음 값) */
  function testBattle(faction: FactionConfig, c: TestBattleChoice): void {
    if (!ctx.save) return;
    // 패널에서 적·★·연속·탑 층을 바꿨으면 창의 수치는 그 적의 기본값부터 (C.457)
    const same = ctx.lastArena.foeId === c.foeId && ctx.lastArena.star === c.star && ctx.lastArena.streak === c.streak && (ctx.lastArena.floor ?? null) === (c.floor ?? null);
    arenaBattle(faction, {
      navId: 'test-battle',
      pick: { ...ctx.lastArena, ...c, ...(same ? {} : { hpAttacks: null, attackAttacks: null, attackSeconds: null }) },
      source: (pick) => testArenaSource(faction, pick),
      enemyOf: (pick) => testArenaEnemy(pick),
      onPicked: (pick) => { ctx.lastArena = pick; },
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
      const s0 = ctx.save!;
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
      applyPracticeRisk(params, s0.nest.risk); // 붕옥 감응도 = 리스크 (GDD 12-4 v6.054): 지금 값으로 시작(둥지 값은 안 바뀜)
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
      const tutorial = run.tutorial && foe ? ctx.tutorialFor() : undefined;
      battleView(root, faction, s, {
        ...ctx.battleItemOpts(s0, s),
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
          ctx.persist();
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

  // ── 수련장 화면 (GDD 8-9 v6.242, C.561 — 옛 C.542 특수던전식 목록 대체): 카드 3장 — 본능 수련 = 종목 목록 화면, 아란칼화 = 설명 창 → 필드(app/ascension.ts),
  //    훈련 인형 = 적 설정 창 전투(테스트 전투와 같은 흐름, C.471). 설정 창 [나가기] = 이 화면(nav.pop), 이 화면 뒤로 = 방.
  //    설정 창·빈 적 자리 뒤로 = 방, [그만두기] = 설정 창 (v6.194 C.534 그대로) ──
  function practiceScreen(faction: FactionConfig): void {
    if (!ctx.save) return;
    const s = ctx.save;
    const access = ascensionAccess(s);
    trainingHallView(root, faction, {
      altarName: roomOf(faction).props.altar, trainLocked: ctx.trainLocked(s),
      points: s.training.points, pointsMax: BALANCE.provisional.training.pointsToComplete, practiceCount: s.evolution.practices ?? 0,
      ascend: access.ok ? 'open' : access.reason, formId: s.evolution.formId, save: s, onTrainDone: () => void ctx.showTrainingResult(faction, s),
    }, {
      onTrain: () => { if (!ctx.trainLocked(s) && !ctx.downBlocked(s)) ctx.open('training', () => ctx.renderTraining(faction, s)); },
      onAscend: () => ctx.askAscension(faction, s),
      onPractice: () => practiceArena(faction),
    });
  }

  /** 훈련 인형 적 설정 창 전투: 적 = 기본 훈련 인형 + 적 도감에서 본 적, ★ = 연 난이도까지(처음 = 권장 ★). 한 판 끝날 때마다 이번 생 훈련 인형 전투 수 +1 (각성형 조건) */
  function practiceArena(faction: FactionConfig): void {
    if (!ctx.save || ctx.careBlocked(ctx.save)) return;
    const s0 = ctx.save;
    const maxStar = s0.difficulty.unlocked;
    const star = ctx.lastPractice?.star ?? recommendedDifficulty(s0.evolution.tierIndex);
    arenaBattle(faction, {
      navId: 'practice-battle',
      pick: ctx.lastPractice ? { ...ctx.lastPractice, star: Math.min(maxStar, ctx.lastPractice.star) } : { foeId: PRACTICE_DUMMY_ID, star: Math.min(maxStar, star), streak: 0, floor: null, hpAttacks: null, attackAttacks: null, attackSeconds: null, ...practiceFlagsOf(PRACTICE_DUMMY_ID) }, // 처음 = 기본 훈련 인형 · 공격 안 함 · 무적 (GDD 8-9 v6.316, C.605)
      source: () => practiceArenaSource(faction, s0.enemyDex, maxStar, isTestMode()),
      enemyOf: (pick) => practiceArenaEnemy(practiceFoes(s0.enemyDex, isTestMode()), pick, maxStar),
      onPicked: (pick) => { ctx.lastPractice = pick; },
      onRoundEnd: (sv) => recordEvolutionPractice(sv.evolution), // 각성형 조건 (GDD 126장 협의 답, C.220): 이번 생 훈련 인형 전투 수 = 한 판(적 하나와 싸움)마다 1
      tutorial: true,
      practice: true, // 그만두기 = 설정 창, 설정 창·빈 자리 뒤로 = 방 (GDD 8-9 v6.194, C.534)
    });
  }

  Object.assign(ctx, { renderTest, practiceScreen } satisfies Partial<AppCtx>);
}
