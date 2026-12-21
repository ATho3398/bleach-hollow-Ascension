// 원정 화면 (GDD 1장, 2-1, 6장, 17-1): 캐릭터가 왼쪽을 향해 걷는 화면 + 위에 얹는 상태 줄·조우 알림, 둥지 칸에서 귀환 선택·타일 배치 팝업. (U-4 → R-1)
// 시간(칸당 5초, 1x/2x/4x)은 여기서 돌리고, 규칙은 engine/expedition 이 정한다. 12칸 길·칸 번호·바퀴는 엔진 안에만 있고 걷는 화면에는 보이지 않는다.
// 화면 DOM 은 한 번 만들고 상태가 바뀔 때마다 제자리에서 고친다.
import { chapterName, chapterOfStage, GIVE_UP_TEXT } from '../data/adventure';
import { anyBossName } from '../data/bossRush';
import { petBuddy } from './bha/pet';
import { petName } from '../inventory';
import { fullnessOf } from './bha/fullness';
import { BALANCE } from '../config/balance';
import { charArt } from '../data/art/manifest';
import { getTile, mutationName, synergyName, tileName } from '../data/tiles';
import { TRADE_CURRENCY_NAME } from '../data/economy';
import { getTrait, traitName } from '../data/traits';
import {
  abortExpedition, advance, autoNestChoice, canReturnMidway, canGiveUpMidway, giveUpConditionLoss, botEventChoice, isStageLapEnd, hasLaps, branchChoices, branchMapOf, canAbort, chooseContinue, chooseDraft, chooseReturn, drainEvents, enterBranchNode, finishRest, goldAvailable, hpFractionOf, hpShownOf, inFrenzy,
  dirOf, mazeHint, mutationMods, pendingFreeBoss, stageBossFoeOf, resolveEvent, treasureLootOf, setBranchAuto, setBranchAutoBlocks, branchAutoBlocksOn, towardGoal, type ExpeditionState, type PendingBattle, type StepEvent, type WandererMeet, type WandererMeetCtx,
} from '../engine/expedition';
import { junctionCards, mazeView } from './bha/mazeView';
import { getMazeDungeon, mazeHintText } from '../data/maze';
import { consumableName } from '../inventory';

/** 미로 지도 칸 한 변 (px, 기기 칸 안 좌표): 걷기 지도 · 갈림길 카드 창 지도 */
const MAZE_HUD_CELL = 12;
const MAZE_SHEET_CELL = 22;
import { isTestMode } from './testMode';
import { passWanderer } from './bha/wandererPass';
import { eventHint, tileHint, variantModsText } from './labels';
import { tileCss, tileIconId } from './bha/expedition';
import { groundName, roomOf, type FactionConfig } from '../engine/faction';
import { GROUNDS } from '../data/grounds';
import { button, chip, el, fitOneLine, icon, meter, mountApp, notice } from './bha/dom';
import { autoRunVeil } from './autoAbsorbView';
import { fixParticles } from '../engine/josa';
import { confirmDialog } from './confirmDialog';
import { onHold } from './bha/hold';
import { isAppAway, onAppAway } from './bha/appAway';
import { bossOmenSub, bubbleText, giveUpPenaltyContent, ENCOUNTER_DELAY_MS, MSG_ICON, msgKind, WATCHDOG_POLL_MS, watchdogAction } from './bha/expedition';
import { createExpClock, monoNow } from './bha/expClock';
import { elementDot, paintElement } from './bha/element';
import { roadPlanner } from './bha/road';
import { continueDetail, continueWords, lapGainLine } from './bha/lapEnd';
import { lapItemSlot } from './bha/lapItemSlot';
import { infoTip } from './bha/infoTip';
import { playCosmeticFx, takeEnterFx } from './bha/cosmeticFx';
import { isWalking, walkScene } from './bha/walk';
import { groundSceneBg } from './bha/sceneBg';
import { nextCellIsElite } from './warningLogic';
import { bossName, findEnemyDef, groundBossId } from '../data/bosses';
import { pickFaction } from '../data/schema';
import { shownName } from './displayName';
import { statName } from '../data/elements';
import { floatEl } from './bha/battle';
import { ACTION_FILL_MS, tween } from './bha/actionFx';
import { applyBlink, blinkGauges, changedKeys, tagGauge } from './bha/gaugeBlink';
import { foeAheadKind, walkAhead } from './bha/walkAhead';
import { onScreenBack } from './bha/screenBack';
/** 튜토리얼 갈림길 안내를 닫은 뒤 갈림길 카드가 기기 ✓ 를 받지 않는 시간 (C.694) */
const JUNCTION_GUIDE_HOLD_MS = 700;
/** 갈림길을 고른 바로 다음 칸이 상자일 때 상자가 나오기 전에 걷는 걸음 수 (C.694, 화면 연출) */
const CHEST_AFTER_PICK_STEPS = 2;
/** 자동 진행 중 귀환/계속·이벤트 창 대신 저절로 고르기까지 (C.732) — 도착 말풍선을 읽을 짧은 틈 */
const AUTO_PICK_MS = 900;
import { showToast } from './bha/nest';
import { coverTutorials, registerLayer } from './bha/overlayHost';
import { keepOldIcons } from './bha/iconMap';
import { showGuide } from './guideView';
import { rewardGrid, type RewardItem } from './bha/rewardGrid';
import { lootSpecs, rewardItemsOf, type RewardSpec } from './rewardItems';
import { animOf } from './bha/animPlayer';
import { loadPixelFx, playPixelFx, type PixelFxSheet } from './bha/pixelFx';
import { v2Icon } from './bha/iconMap';

const WALK_ART_BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export interface ExpeditionViewHandlers {
  /** 육성 단계(0부터): 걷는 캐릭터 그림 파일(char-<종족>-<번호>)을 고른다 */
  tierIndex?: number;
  /** 입고 있는 스킨 id (GDD 26-5). 없으면 진화체 그림 */
  skinId?: string | null;
  /** 전투가 시작될 때: 전투 화면으로 넘어간다. 끝나면 호출자가 expeditionView 를 다시 부른다 */
  onBattle: (p: PendingBattle) => void;
  onEnded: () => void;
  /** 폭주(호로화)가 일어났을 때: 연출 화면을 보여주고 끝나면 resume 을 부른다 */
  onBreakthrough: (resume: () => void) => void;
  /** 자동 진행 중 창 '자동 블록' 켬/끔 (C.864): 트랙 설정(autoBlocks)도 같이 바꾼다 */
  onAutoBlocks?: (on: boolean) => void;
  /** 자동 저장 시점(GDD 14-1): 전투 시작 직전, 둥지 칸 도착, 타일 배치, 휴식 후, 한 바퀴 더 */
  onSave: () => void;
  /** [?] 도움말 (C.19): 열려 있는 동안 원정 시간은 멈추고, 닫으면 onClose 로 이어간다 */
  openHelp: (onClose: () => void) => void;
  /** [가방] (GDD 144장 3, C.223): 걷기·휴식 중 회복 물건을 쓴다. 열려 있는 동안 원정 시간은 멈추고, 닫으면 onClose 로 이어간다. 없으면 버튼 없음 */
  openBag?: (onClose: () => void) => void;
  /** 바퀴 끝 창 소모품 칸 (GDD 212장 3): 머리 줄 버튼 글(short)·상태 한 줄(title) — change 는 고르기 창을 열고, 바꾸면 after 를 부른다(창 다시 그림). 없으면 줄 없음 */
  lapItem?: { line: () => string; short: () => string; filled: () => boolean; canChange: () => boolean; change: (after: () => void) => void };
  /** 우라하라 마주침 (GDD 5-5, C.549): name = 종족 설정 이름, ctx = 칸마다 굴리기 전에 묻는 재료(실제 시각·이미 와 있나 — 시각은 부른 쪽이 잰다, 이 화면 시계는 단조 시계),
   *  onMeet = 마주쳤다(방문 세우기·저장). 없으면 굴리지 않는다 */
  wanderer?: { name: string; ctx: () => WandererMeetCtx; onMeet: (m: WandererMeet) => void };
  /** 첫 진화 관문 안내 (C.848, GDD 8-1 v6.563): 있으면 진화 임박 말풍선 대신 이 문구 */
  evolveGate?: string;
  /** 얻은 것 → 공용 획득 보상 칸 (GDD 6-12 v6.350): save 로 보유 수까지. 없으면 보유 수 줄 없이 같은 칸 */
  rewardItems?: (specs: RewardSpec[]) => RewardItem[];
}

const EX = BALANCE.expedition;
const PX = BALANCE.provisional.expedition;
const RX = BALANCE.provisional.risk;

/** 원정 걷기 속도 배율. 배속 버튼(1x·2x·4x)은 C.118 에 삭제 — 1배 고정 (GDD 62장). 세이브의 옛 배속 값은 무시한다. 테스트 모드(GDD 38-4)만 setSpeed 로 바꾼다 */
let speed = 1;

/** 우라하라를 마주쳤는데 아직 인사 연출을 못 한 원정 (C.558): 마주친 칸이 걷는 칸이 아니면(전투 등) 다음 걷는 칸에서 — 전투 뒤 화면을 다시 만들어도 남게 모듈에 둔다 */
const GREET_DUE = new WeakSet<ExpeditionState>();

/** 테스트 모드 전용 (GDD 38-4). 일반 플레이는 늘 1 */
export function setSpeed(v: number): void {
  speed = Number.isFinite(v) && v > 0 ? v : 1;
}

export function expeditionView(root: HTMLElement, faction: FactionConfig, exp: ExpeditionState, h: ExpeditionViewHandlers, startMsg = ''): void {
  if (isTestMode()) (window as unknown as { __bhaExp?: unknown }).__bhaExp = exp; // 테스트 모드 점검용 (전투 __bhaCombat 와 같은 자리)
  let paused = false;
  let msg = startMsg;
  const tn = (id: string) => tileName(id, faction.id);

  /** 처음 화면 복귀 확인창(Q-3)·세로 전환이 열려 있으면 true: 시간이 멈춘다. dead = 이 화면을 떠났다(전투·결과로 넘어감). away = 폭주(호로화) 연출이 덮고 있다 */
  let held = false;
  let dead = false;
  let away = false;
  /** 보물 상자 (GDD 6-17 v6.347): 'come' 다가옴 · 'strike' 때림 · 'open' 열림 · 'result' 결과 바둑판. null = 상자 없음 */
  let chest: null | 'come' | 'strike' | 'open' | 'result' = null;
  let chestSteady = false;
  /** 상자를 때릴 때 타격 이펙트 (전투 타격과 같은 도트 시트 hit-spark — 받기 전이면 건너뜀) */
  let sparkSheet: PixelFxSheet | null = null;
  void loadPixelFx('hit-spark').then((sh) => (sparkSheet = sh));
  /** 튜토리얼 갈림길 안내를 이 화면에서 이미 띄웠다 (C.617 — 저장 상태 없음, 흡수 안내 first-absorb 와 같은 방식) */
  let junctionGuided = false;
  // 다음 할 일(한 칸 이동·전투 진입·휴식 끝)은 시계가 들고 있다: 일시정지·도움말은 남은 시간만 다시 셈하고 할 일을 지우지 않는다 (19-1)
  const clock = createExpClock({ speed: () => speed, blocked: () => paused || held || dead || away || isAppAway() }); // 앱 이탈도 멈춤 (GDD 119장 2)
  const stepMs = EX.secondsPerTile * 1000;

  /** 한 칸 이동을 새로 예약 */
  function nextStep(): void {
    if (exp.phase === 'moving') clock.set('step', stepMs, tick);
    else clock.cancel();
  }

  /** 배속·일시정지·멈춤이 바뀐 뒤: 들고 있는 일을 남은 시간으로 다시 건다. 지금 단계에 맞는 일이 없으면 만든다 */
  function resumeClock(): void {
    if (dead) return;
    const want = exp.phase === 'moving' ? 'step' : exp.phase === 'battle' || exp.phase === 'rest' ? 'phase' : null;
    if (want && clock.pending() !== want) {
      if (exp.phase === 'moving') clock.set('step', stepMs, tick);
      else if (exp.phase === 'battle') clock.set('phase', 0, enterBattle);
      else clock.set('phase', PX.restTimeTiles * EX.restSecondsPerTile * 1000, endRest);
    } else clock.rearm();
  }

  // ── 감시 타이머 (19-1 안전장치): 조우 뒤 멈추지 않은 시간이 ENCOUNTER_WATCHDOG_MS 를 넘도록 전투가 안 열리면 바로 진입,
  //    할 일이 사라졌거나 타이머가 안 걸려 있으면 다시 건다 ──
  let encounterWait = 0;
  let lastWatch = monoNow();
  const watch = setInterval(() => {
    const t = monoNow();
    const dt = Math.max(0, t - lastWatch); // C.139: 단조 시계 + 음수 방어
    lastWatch = t;
    if (dead) return clearInterval(watch);
    if (away || isAppAway()) return;
    if (!main.isConnected) return dispose();
    const blocked = paused || held;
    if (exp.phase === 'battle' && !blocked) encounterWait += dt;
    const act = watchdogAction({ phase: exp.phase, blocked, pending: clock.pending(), armed: clock.armed(), encounterWaitMs: encounterWait });
    if (act === 'enter-battle') enterBattle();
    else if (act === 'resume') resumeClock();
  }, WATCHDOG_POLL_MS);

  /** C.139 (GDD 88장 4): 화면 종료(전투로·끝·취소·귀환·떠남) 때 한 곳에서 시계·감시·hold 구독을 모두 푼다 */
  let unhold = (): void => undefined;
  // 앱 이탈 (GDD 119장 2): 떠나면 남은 시간을 셈해 멈추고, 돌아오면 그 남은 시간부터 그대로 이어 간다 (몰아서 진행하지 않는다)
  const unaway = onAppAway(() => {
    if (dead) return;
    resumeClock();
  });
  function dispose(): void {
    dead = true;
    closePause();
    clock.cancel();
    clearInterval(watch);
    unhold();
    unaway();
  }

  let battleRef: PendingBattle | null = exp.phase === 'battle' ? exp.pending ?? null : null;
  function enterBattle(): void {
    if (dead || exp.phase !== 'battle') return;
    dispose();
    h.onBattle(battleRef ?? exp.pending!);
  }

  function endRest(): void {
    if (exp.phase !== 'rest') return;
    const spring = exp.restSpring === true;
    const before = { full: fullnessOf(exp.hunger, PX.hungerMax), cond: exp.condition, risk: exp.risk, hp: hpFractionOf(exp) };
    finishRest(exp);
    restArrived = false;
    ahead.leave(); // 쉬던 장소가 뒤로 흘러간다 (GDD 128장 3)
    h.onSave();
    // 바뀐 값(오름·내림 — 온천 칸 리스크 내림 포함)의 판 막대·아이콘만 깜빡임 (GDD 208장 3·4)
    const blink = changedKeys({ hunger: before.full, cond: before.cond, risk: before.risk, hp: before.hp }, { hunger: fullnessOf(exp.hunger, PX.hungerMax), cond: exp.condition, risk: exp.risk, hp: hpFractionOf(exp) });
    blinkGauges(meters, blink);
    blinkGauges(hpBox, blink);
    if (spring) {
      // 줄어드는 값(리스크)은 예전처럼 떠오르는 숫자 (C.176, GDD 106장 2 · 201장 5)
      const fx = floatEl('heal', `${faction.riskGaugeName} −${Math.round(before.risk - exp.risk)}`, { left: 50, top: 8 });
      fx.classList.add('bha-walker__healnum', 'is-spring');
      fx.addEventListener('animationend', () => fx.remove());
      walk.walker.append(fx);
    } else {
      // 오른 값은 숫자 대신 왼쪽 위 판·발밑 체력 막대가 이전 값 → 새 값으로 차오른다 (GDD 201장 3, 줄어든 값은 바로 새 값)
      const to = { full: fullnessOf(exp.hunger, PX.hungerMax), cond: exp.condition, hp: hpFractionOf(exp) };
      const from = { full: Math.min(before.full, to.full), cond: Math.min(before.cond, to.cond), hp: Math.min(before.hp, to.hp) };
      if (from.full < to.full || from.cond < to.cond || from.hp < to.hp) {
        tween(ACTION_FILL_MS, (t) => {
          fillOver = t >= 1 ? null : { full: from.full + (to.full - from.full) * t, cond: from.cond + (to.cond - from.cond) * t, hp: from.hp + (to.hp - from.hp) * t };
          if (!dead) paintMeters();
        }, undefined, false);
      }
    }
    msg = spring ? `${faction.riskGaugeName}이(가) 가라앉았습니다` : `${faction.fullnessName}·컨디션이 회복됐습니다`;
    render();
    nextStep();
    autoChoose(); // 미로 휴식 칸 = 귀환/계속 창 — 자동 진행이면 창 없이 고른다 (C.732)
  }

  // ── 자동 진행 중 고르기 창 (GDD 6-17 자동, C.732 — 사용자 2026-12-08 "휴식만나니까 자동 적용 안됨"): 휴식 칸·체크포인트 '귀환할까?' 창과 이벤트 창을 띄우지 않고
  //    잠깐 뒤 저절로 고른다 — 귀환/계속 = 체력 기준(autoNestChoice), 이벤트 = 밸런스 봇과 같은 선택(botEventChoice). 보물 상자는 상자 연출이 따로 저절로 닫힌다(C.703)
  function autoChoose(): void {
    if (dead || !exp.branch?.auto) return;
    if (exp.phase === 'nest-choice') clock.set('phase', AUTO_PICK_MS, () => {
      if (dead || exp.phase !== 'nest-choice' || !exp.branch?.auto) return render();
      if (autoNestChoice(exp) === 'return') doReturn();
      else doContinue();
    });
    else if (exp.phase === 'event' && exp.eventPending && !isChestEvent()) clock.set('phase', AUTO_PICK_MS, () => {
      if (dead || exp.phase !== 'event' || !exp.branch?.auto) return render();
      pickEvent(botEventChoice(exp));
    });
  }

  /** 휴식 칸·체크포인트·바퀴 끝 [귀환] */
  function doReturn(): void {
    chooseReturn(exp);
    dispose();
    h.onEnded();
  }

  /** 휴식 칸·체크포인트 [계속] · 바퀴 끝 [한 바퀴 더] · 스테이지 모험 바퀴 끝 [계속](다음 바퀴, v6.463) */
  function doContinue(): void {
    const lapEnd = isStageLapEnd(exp);
    chooseContinue(exp);
    h.onSave();
    // 바퀴 끝 창 동안 일시정지가 걸려 있었어도 다시 걷는다 (GDD 176장 2: 서 있던 문제)
    paused = false;
    msg = lapEnd ? `${lapText(exp.stage?.run ?? 1)} 출발!` : '다시 출발!';
    render();
    nextStep();
  }

  /** 이벤트 창 선택 (창 버튼 · 뒤로 · 자동 진행) */
  function pickEvent(choice: number | null): void {
    const r = resolveEvent(exp, choice);
    if (!r.ok) {
      eventNote = r.reason;
      render();
      return;
    }
    msg = r.text;
    eventNote = '';
    h.onSave();
    render();
    nextStep();
  }

  /** 진화 임박 알림 (GDD 20-5 v4.1): 다음 그냥 걷는 칸에서 말풍선으로 (문구는 종족 설정, 수치는 보이지 않는다) */
  let nearMsg: string | null = null;

  function tick(): void {
    const w = h.wanderer;
    const ev = advance(exp, w?.ctx());
    // 갈래 지도 (GDD 6-17, C.597): 수동이면 엔진이 고르기를 기다린다(null) — 지도 창이 이미 떠 있으니 다시 그리지 않는다(기기 초점 유지)
    if (!ev) {
      // 미로 갈림길(수동): 엔진이 카드를 기다린다(null) — 카드 창을 띄우고 시계는 멈춘다
      if (exp.branch) return render();
      return resumeClock();
    }
    afterStep(ev);
  }

  /** 갈래 지도 칸을 골랐을 때 (지도 창 칸 버튼 · 기기 ✓) */
  function pickBranch(nodeId: string): void {
    if (dead || exp.phase !== 'moving') return;
    const ev = enterBranchNode(exp, nodeId, h.wanderer?.ctx());
    if (!ev) return;
    justPicked = true; // 고른 칸이 바로 상자면 몇 걸음 걸은 뒤 나온다 (C.694)
    try {
      afterStep(ev);
    } finally {
      justPicked = false;
    }
  }

  /** 한 걸음 뒤처리 (바퀴 길 advance · 갈래 지도 칸 고르기 공통): 우라하라 마주침·진화 임박·폭주 연출 → 사건 처리 */
  function afterStep(ev: StepEvent): void {
    const w = h.wanderer;
    const events = drainEvents(exp);
    let met: WandererMeet | null = null;
    for (const e of events) {
      if (e.kind === 'wanderer-meet') met = { lap: e.lap, cell: e.cell, at: e.at };
      if (e.kind === 'evolution-near') nearMsg = h.evolveGate ?? faction.evolutionNearText[e.level - 1] ?? faction.evolutionNearText[0];
      // 뼈 표식/수련 말뚝 승리 노력치 (C.124): 다음 걷는 칸 말풍선
      else if (e.kind === 'tile-ev') nearMsg = e.amount > 0 ? `${statName(e.stat, faction.id)} 노력치 +${e.amount}` : `${statName(e.stat, faction.id)} 노력치가 상한입니다`;
    }
    const go = (): void => {
      if (events.some((e) => e.kind === 'breakthrough')) {
        // 폭주(호로화) 연출이 화면을 덮는다. [계속]을 누르면 이 원정 화면을 다시 붙이고 이어간다
        away = true;
        clock.cancel();
        const stage = main.parentElement!;
        h.onBreakthrough(() => {
          if (dead) return;
          root.replaceChildren(stage);
          away = false;
          lastWatch = monoNow();
          handle(ev);
        });
        return;
      }
      handle(ev);
    };
    if (met && w) {
      // 우라하라 마주침 (GDD 5-5 v6.239 '마주침 연출', C.558 — 옛 C.549 확인 창·C.553 꾸밈 폐기): 방문을 세우고(15분·저장) 걷기는 멈추지 않는다.
      // 인사 연출은 걷는 칸에서 — 이 칸이 전투·휴식·이벤트·바퀴 끝이면 다음에 걷는 칸에서(전투 뒤 이 화면을 다시 불러도 이어진다)
      w.onMeet(met);
      GREET_DUE.add(exp);
    }
    go();
  }

  function handle(ev: StepEvent): void {
    switch (ev.kind) {
      case 'move':
        msg = nearMsg ?? '';
        nearMsg = null;
        if (GREET_DUE.delete(exp)) passWanderer(walk.el, walk.walker, speed); // 우라하라가 배경 쪽에서 흘러와 인사 (C.558)
        break;
      case 'battle':
        msg = ''; // '…조우!' 말풍선 삭제 (C.750, 사용자 2026-12-09 "내가 조우!안외쳐도 누가봐도 적 나오는데") — 적이 걸어와 서는 연출만
        battleRef = ev.battle;
        encounterWait = 0;
        // 조우 연출 (GDD 128장 2, C.202): 적이 걷는 앞쪽에 서 있고 캐릭터가 걸어가 마주친 뒤 전투가 열린다(강적·보스 같음, 그림 없으면 실루엣)
        approaching = true;
        ahead.foe({ enemyId: ev.battle.enemy.id, element: ev.battle.enemy.element, kind: foeAheadKind(ev.battle), label: ev.battle.boss ? '보스' : '강적' }, speed, () => {
          approaching = false;
          if (!dead) render();
        });
        h.onSave(); // 전투 시작 직전 상태 (전투 중 새로고침하면 여기서 다시 시작한다)
        render();
        clock.set('phase', ENCOUNTER_DELAY_MS, enterBattle);
        return;
      case 'event':
        // 보물 방 = 상자 조우 → 때려서 열기 → 바둑판 결과 (GDD 6-17 v6.347 — 옛 '묻힌 보물' 글 창·[챙긴다] 대체)
        if (exp.eventPending?.event === 'treasure') return startChest();
        // 이벤트 타일 (GDD 25-5 ③): 장면 위 창에서 고른다. 시간은 멈춘다
        msg = `${tn(exp.eventPending?.tileId ?? exp.slots[ev.cell]!)}!`;
        eventNote = '';
        h.onSave();
        render();
        autoChoose();
        return;
      case 'rest': {
        // 갈래 지도 휴식 칸은 길에 타일이 없다 → 기본 휴식 타일 그림·이름 (C.597)
        const restTile = exp.slots[ev.cell] ?? 'rest-a';
        msg = `${tn(restTile)}에서 쉽니다.`;
        // 휴식 칸 장소 (GDD 128장 3, C.202): 장소가 앞쪽에서 다가와 닿으면 회복 연출. 시간은 휴식 시간 안에서 쓴다
        restArrived = false;
        ahead.place({ tileId: restTile, factionId: faction.id, label: tn(restTile), spring: exp.restSpring === true }, speed, () => {
          restArrived = true;
          if (!dead) render();
        });
        render();
        clock.set('phase', PX.restTimeTiles * EX.restSecondsPerTile * 1000, endRest);
        return;
      }
      case 'supply': {
        // 보급 칸 (튜토리얼 미로 — GDD 13-2 v6.313, C.611): 담백한 획득 한 줄 (GDD 14-6 — '구급상자를 얻었다' 식). 가방에는 귀환 정산 때 들어간다
        const sup = exp.branch?.dungeon ? getMazeDungeon(exp.branch.dungeon)?.supply : undefined;
        const names = [...Object.keys(sup?.items ?? {}).map((id) => consumableName(id)), ...Object.keys(sup?.food ?? {}).map((id) => faction.foodNames[id as keyof typeof faction.foodNames] ?? id)];
        msg = names.length ? fixParticles(`${names.join('·')}을(를) 얻었습니다`) : '보급을 얻었습니다';
        break;
      }
      case 'stage-lap-end':
        msg = `${ev.run}바퀴 끝`;
        h.onSave();
        render();
        autoChoose(); // 자동 진행: 창 없이 체력 기준으로 고른다 (autoNestChoice, C.732 규칙)
        return;
      case 'checkpoint':
        // 체크포인트 칸 (GDD 6-17 ⑪): 귀환/계속 창 — 고정 던전은 여기서 귀환하면 다음에 여기서 이어 간다
        msg = '체크포인트에 닿았습니다';
        h.onSave();
        render();
        autoChoose();
        return;
      case 'lap-complete':
        planner.reset();
        // 바퀴 끝 임시 타일 (GDD 210장 2, C.355): 고르기 창 없이 받은 1장을 한 줄로 (못 받으면 도착만)
        msg = `${ev.rewardTile ? `이번 모험 타일: ${tn(ev.rewardTile)} · ` : ''}${faction.nestName}에 도착했습니다`;
        // 펫 (GDD 90장): 바퀴 끝 보상 펫 · pet-seek 타일 +1장
        if (ev.petFound) msg = `펫 발견: ${petName(ev.petFound, faction)}! · ${msg}`;
        if (ev.petTile) msg = `${msg} · 펫이 타일을 물어 왔습니다: ${tn(ev.petTile)}`;
        h.onSave();
        break;
      case 'ended':
        GREET_DUE.delete(exp);
        dispose();
        h.onEnded();
        return;
    }
    render();
    nextStep();
  }

  const tn_enemy = (p: PendingBattle) => p.boss ? `보스 ${anyBossName(p.boss, faction.id)}` : `${p.elite ? '강적 ' : ''}${p.tileId ? `(${tn(p.tileId)}) ` : ''}`;

  // ── 고정 DOM (한 번만 만든다) ──
  // 걷는 화면 (GDD 18-7): 캐릭터가 장면 가득 걷고, 정보는 배경 위에 떠 있는 작은 칩(왼쪽 위), 캐릭터 머리 위 말풍선(조우·획득·안내),
  // 모서리 작은 버튼(오른쪽 위), 귀환·선택 말풍선(장면 위 오버레이)으로 띄운다. 별도 상태 줄·패널은 없다.
  const helpBtn = button({ label: '도움말', icon: 'i-help', iconOnly: true, variant: 'ghost', size: 'small' });
  const where = el('div', 'bha-exp__where');
  // 지금 고른 사냥터 이름 (GDD 24-2). 종족 전체 지역 이름(huntingGroundName)이 아니라 사냥터별 이름
  const groundLabel = exp.stage ? `${exp.stage.id} ${chapterOfStage(exp.stage.id) ? chapterName(chapterOfStage(exp.stage.id)!, faction.storyNames) : ''}` : groundName(faction, exp.groundId, Math.max(0, GROUNDS.findIndex((g) => g.id === exp.groundId))); // 스테이지 모험 = '4-1 카라쿠라 마을' (C.712)
  where.append(el('b', '', groundLabel));
  // GDD 197장 3 (C.319): 왼쪽 위 = C.281 능력치 상태창 그대로 — 사냥터 이름 · (폭주 칩 · 다음 칸 강적 칩) · 바퀴 진행 · 배부름 · 컨디션(+공허) · 광기/호로화 · 슬롯 줄.
  // 체력만 판에서 빼고 캐릭터 발밑 막대(GDD 189장 ② 확정 자리)에 둔다. 이름은 전부 종족 설정(fullnessName·riskGaugeName·frenzyName·slotName).
  // 폭주 상태 칩 (GDD 23-2): 폭주(호로화)한 원정의 남은 동안 보인다
  const frenzyChip = chip(faction.frenzyName, 'danger');
  frenzyChip.classList.add('bha-frenzychip');
  frenzyChip.prepend(icon('i-risk', 'sm'));
  frenzyChip.hidden = true;
  // 다음 칸이 강적 칸이면 작은 ⚠ (GDD 76장 3번)
  const aheadChip = chip('다음 칸 강적', 'danger');
  aheadChip.classList.add('bha-exp__ahead');
  aheadChip.prepend(icon('i-warn', 'sm'));
  aheadChip.hidden = true;
  where.append(frenzyChip, aheadChip);
  const nextElite = (): boolean => exp.phase === 'moving' && nextCellIsElite(exp);
  const meters = el('div', 'bha-stack bha-stack--tight');
  const condChip = statChip('i-cond', '--bha-cond', '컨디션', 3);
  const fullChip = statChip('i-hunger', '--bha-hunger', faction.fullnessName, 3);
  const riskChip = statChip('i-risk', '--bha-risk', faction.riskGaugeName, 3);
  // 발밑 체력 (방 .bha-room__hp 와 같은 C.281 막대, GDD 192장 2): meter player 하나, 숫자 'n%' 는 막대 안 가운데
  const hpBox = el('div', 'bha-exp__hp');

  // 특성 슬롯 한 줄: 왼쪽 위 판(C.281)과 일시정지 창에 하나씩
  const makeSlotsLine = (): HTMLElement => {
    const line = el('div', 'bha-exp__slots');
    line.append(icon('i-slot', 'sm'), el('span', '', faction.slotName));
    let empty = 0;
    for (const id of exp.build.slots) {
      if (!id) {
        empty++;
        continue;
      }
      const m = paintElement(el('span', 'bha-lin'), getTrait(id).element);
      m.append(elementDot(getTrait(id).element, faction.id), traitName(id, faction.id));
      line.append(m);
    }
    if (empty > 0) line.append(el('span', 'bha-faint', `빈칸 ${empty}`));
    return line;
  };
  const slotsLine = makeSlotsLine();
  // 왼쪽 위 판 슬롯 칸 (C.853 사용자 2026-12-14 "왼쪽 위 텍스트 튀어나옴"): 판 폭 고정 — 이름 줄 대신 '본체 슬롯 · 빈칸 n' 한 줄 + 칸마다 속성 표시 한 줄(빈 칸 = 빈 동그라미).
  // 슬롯 수·이름 길이와 상관없이 두 줄 그대로. 이름은 낭독·마우스 글(aria-label·title), 일시정지 창은 이름 줄 그대로
  const makeSlotsPane = (): HTMLElement => {
    const box = el('div', 'bha-exp__slots bha-exp__slots--pane');
    const used = exp.build.slots.filter((id): id is string => Boolean(id));
    const empty = exp.build.slots.length - used.length;
    const head = el('div', 'bha-exp__slotshead');
    head.append(icon('i-slot', 'sm'), el('span', '', faction.slotName));
    if (empty > 0) head.append(el('span', 'bha-faint', `빈칸 ${empty}`));
    const dots = el('div', 'bha-exp__slotdots');
    for (const id of exp.build.slots) {
      if (!id) { dots.append(el('i', 'bha-eldot bha-exp__slotdot--empty')); continue; }
      const d = elementDot(getTrait(id).element, faction.id);
      d.title = traitName(id, faction.id);
      dots.append(d);
    }
    box.append(head, dots);
    const say = [...used.map((id) => traitName(id, faction.id)), ...(empty > 0 ? [`빈칸 ${empty}`] : [])].join(', ');
    box.setAttribute('aria-label', `${faction.slotName}: ${say}`);
    box.title = say;
    return box;
  };

  const chips = el('section', 'bha-exp__chips');
  chips.append(where, meters, makeSlotsPane());
  keepOldIcons(chips); // 판 안 아이콘 = C.281 그림 (전투 C.302 와 같은 방식, 이 판 안에서만)

  const walkArt = charArt(faction.id, h.tierIndex ?? 0, roomOf(faction).characterArt, WALK_ART_BASE, undefined, undefined, h.skinId);
  const walk = walkScene(faction.walkAnim, groundLabel, walkArt, groundSceneBg(faction, exp.groundId));
  const msgEl = el('p', 'bha-exp__msg');
  msgEl.setAttribute('aria-live', 'polite');
  walk.walker.append(msgEl); // 머리 위 말풍선
  // 휴식 회복 빛 (C.176, GDD 106장 2): 꾸밈 오라(.bha-walker::before)와 겹치지 않게 따로 둔 칸
  const healFx = el('span', 'bha-walker__heal');
  healFx.setAttribute('aria-hidden', 'true');
  healFx.hidden = true;
  walk.walker.append(healFx);
  // 데리고 간 펫 (GDD 90장): 걷는 캐릭터 뒤에 작게
  const buddy = petBuddy(exp.pet?.id ?? null, petName(exp.pet?.id ?? '', faction), faction, exp.pet?.skin); // 펫 스킨 (C.650)
  if (buddy) walk.walker.append(buddy);
  if (takeEnterFx()) window.setTimeout(() => playCosmeticFx('enter', walk.walker), 0); // 등장 연출 (GDD 25-11): 출발 직후 한 번
  // 걷는 앞쪽 (GDD 128장 2·3): 조우한 적·휴식 장소가 서는 길. 캐릭터보다 아래 층
  const ahead = walkAhead();
  walk.el.insertBefore(ahead.el, walk.walker);
  /** 적·장소가 다가오는 동안은 캐릭터가 계속 걷는다 */
  let approaching = false;
  /** 지금 처리 중인 걸음이 갈림길 카드를 고른 걸음인가 (C.694) */
  let justPicked = false;
  /** 갈림길 카드 ✓ 보호 마감 (performance.now 기준, C.694) */
  let junctionHoldUntil = 0;
  let restArrived = exp.phase === 'rest'; // 휴식 중에 다시 열면(이어하기) 이미 도착한 것으로
  const sceneWrap = el('section', 'bha-exp__scene');
  sceneWrap.append(walk.el);

  // 타일 배치판: 바퀴 끝 팝업에서만 쓴다 (원정 시작 전 배치는 placementView)
  const planner = roadPlanner({ exp, tileName: tn, onPlaced: () => h.onSave(), synergyName: (id) => synergyName(id, faction.id) });
  // 바퀴 변이 배너 (GDD 25-5 ④): 걷는 장면 위 가운데. C.170 의 위 가운데 길 칸 줄은 C.176 에 삭제(GDD 104장 3: 왼쪽 위 진행 막대와 겹침)
  const banner = el('div', 'bha-exp__banner');
  banner.setAttribute('role', 'status');
  /** 이벤트 창 안내 한 줄 (골드 부족 등) */
  let eventNote = '';
  /** 이벤트 창에서 뒤로 = 이 선택 (없으면 안내만) */
  let eventBack: (() => void) | null = null;

  // 배속 묶음(1x·2x·4x)은 C.118 에 삭제 (GDD 62장: 1배 고정)
  // [일시정지] (GDD 189장, C.298): 누르면 시간이 멈추고 일시정지 창(.bha-win) — [계속][도움말][귀환하기] + 컨디션·배부름·광기·슬롯 수치.
  // 기기 레이어로 등록해 ▲▼✓ 로 창 버튼에 닿고(버튼 자리 고정 173장 2), 뒤로 = 계속. 화면 밖 이유(확인 창·앱 이탈)로 멈춘 것은 창 없이 멈추기만 한다
  const pauseBtn = el('button', 'bha-btn bha-btn--icon bha-btn--small bha-exp__pausebtn');
  pauseBtn.type = 'button';
  let pauseOv: HTMLElement | null = null;
  let unregPause = (): void => undefined;
  const pauseStats = el('div', 'bha-exp__pstats');
  pauseStats.append(condChip.el, fullChip.el, riskChip.el);
  const closePause = (): void => {
    unregPause();
    unregPause = () => undefined;
    pauseOv?.remove();
    pauseOv = null;
  };
  const resumeFromPause = (): void => {
    closePause();
    paused = false;
    resumeClock();
    render();
  };
  // 원정 도중 [귀환하기] (GDD 81장, C.132): 걷기·휴식 중만. C.298 부터 일시정지 창 안. 확인 창이 열린 동안 시간은 멈춘다
  /** 일시정지 창 세 번째 칸: 걷기·갈림길·휴식(canAbort) + 바퀴 끝·휴식 칸 귀환/계속 창 (C.744).
   *  도중 귀환이 없는 모험(스토리·튜토리얼 — C.856)은 같은 자리에 [포기] (C.862, 모험 종류 데이터 canGiveUp) — 정산은 귀환과 같은 abortExpedition */
  const giveUpMode = canGiveUpMidway(exp);
  const pauseReturnOk = (): boolean => canAbort(exp) || (exp.phase === 'nest-choice' && canReturnMidway(exp));
  const abortBtn = button(giveUpMode ? { label: '포기', icon: 'i-quit', variant: 'ghost' } : { label: '귀환하기', icon: 'i-return', variant: 'ghost' });
  abortBtn.classList.add('bha-exp__abort');
  /** 세 번째 칸 자리 고정 (C.856): 누를 수 없을 때도 버튼을 빼지 않고 같은 크기 빈 칸(is-vacant — 안 보이고 못 누름)으로 — [계속][도움말] 폭·위치 그대로 */
  const syncAbortBtn = (): void => {
    const ok = pauseReturnOk();
    abortBtn.classList.toggle('is-vacant', !ok);
    abortBtn.disabled = !ok;
    if (ok) abortBtn.removeAttribute('aria-hidden');
    else abortBtn.setAttribute('aria-hidden', 'true');
  };
  abortBtn.onclick = () => {
    // 바퀴 끝·휴식 칸 귀환/계속 창이 뜬 동안 = 그 창의 [귀환]과 같은 보통 귀환(얻은 것 지킴) — 기기 뒤로와 같은 확인 창 (C.744)
    if (exp.phase === 'nest-choice' && canReturnMidway(exp)) {
      confirmDialog({
        title: '지금 귀환', body: '지금 돌아가면 얻은 것을 모두 지킵니다', yes: '귀환', no: '계속 고르기', focusNo: true,
        onYes: () => {
          if (dead || exp.phase !== 'nest-choice') return;
          closePause();
          chooseReturn(exp);
          dispose();
          h.onEnded();
        },
      });
      return;
    }
    if (!canAbort(exp)) return;
    confirmDialog({
      // [포기] 문구 = 데이터 giveUp.json (C.878, provisional) + 컨디션 패널티 미리 보기(튜토리얼은 없음)
      ...(giveUpMode
        ? { title: GIVE_UP_TEXT.title, body: GIVE_UP_TEXT.body, ...giveUpPenaltyContent(giveUpConditionLoss(exp)), yes: GIVE_UP_TEXT.yes, no: GIVE_UP_TEXT.noWalk, focusNo: true }
        : { title: '지금 귀환', body: '이번 바퀴 완주 보상은 없습니다', yes: '귀환하기', no: '계속 가기' }),
      onYes: () => {
        if (dead || !canAbort(exp)) return;
        closePause();
        abortExpedition(exp);
        dispose();
        h.onEnded();
      },
    });
  };
  const openPause = (): void => {
    if (pauseOv || dead) return;
    paused = true;
    resumeClock();
    render();
    const win = el('div', 'bha-win bha-exp__pause');
    const head = el('div', 'bha-win-head');
    head.append(icon('i-pause'), el('h2', 'bha-title', '일시정지'));
    const body = el('div', 'bha-win-body');
    body.append(pauseStats, slotsLine);
    const foot = el('div', 'bha-win-foot');
    const goOn = button({ label: '계속', icon: 'i-play', variant: 'primary', onClick: resumeFromPause });
    goOn.dataset.devStart = '';
    const pauseHelp = button({ label: '도움말', icon: 'i-help', variant: 'ghost', onClick: () => helpBtn.click() });
    foot.append(goOn, pauseHelp);
    // 세 번째 칸 = [귀환하기] 또는 [포기](스토리·튜토리얼, C.862) — 누를 수 없는 때는 같은 크기 빈 칸(is-vacant)으로 남겨 [계속][도움말] 폭·위치가 그대로 (C.856)
    syncAbortBtn();
    foot.append(abortBtn);
    win.append(head, body, foot);
    const ov = el('div', 'bha-overlay bha-overlay--in-app bha-exp__pauseov');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', '일시정지');
    ov.append(win);
    main.append(ov);
    pauseOv = ov;
    const unregLayer = registerLayer(ov, resumeFromPause);
    const uncoverTut = coverTutorials(ov); // 일시정지 창도 튜토리얼 카드·입력 막기를 비켜 간다 (GDD 194장 3·222장 1 겹침 전수)
    unregPause = () => {
      unregLayer();
      uncoverTut();
    };
  };
  pauseBtn.onclick = () => {
    if (pauseOv) resumeFromPause();
    else {
      // 자동 진행 중 걷기 화면 [일시정지] = 자동 진행을 끄고 일시정지 창 (C.744, GDD 6-17 자동 — 입력 잠금은 전투 화면만)
      if (exp.branch?.auto) stopAuto();
      openPause();
    }
  };
  // [가방] (GDD 144장 3): 걷기·휴식 중 회복 물건 — 일시정지하고 창, 닫으면 이어 간다. C.298: 아이콘 버튼
  const bagBtn = button({ label: '가방', icon: 'i-heal', iconOnly: true, variant: 'ghost', size: 'small' });
  bagBtn.classList.add('bha-exp__bag');
  bagBtn.onclick = () => {
    if (!h.openBag || dead || !(exp.phase === 'moving' || exp.phase === 'rest')) return;
    const wasPaused = paused;
    paused = true;
    resumeClock();
    render();
    h.openBag(() => {
      paused = wasPaused;
      resumeClock();
      render();
    });
  };
  // 오른쪽 위: [가방][일시정지] 아이콘 2개 (+ 그 밑 손에 든 타일 수)
  const corner = el('div', 'bha-exp__corner');
  const cornerRow = el('div', 'bha-exp__cornerrow');
  if (h.openBag) cornerRow.append(bagBtn);
  cornerRow.append(pauseBtn);

  // 미로 걷기 지도 (GDD 6-17 v6.311~, C.609): 오른쪽 위 아이콘 밑 — 안개 지도(지금 칸 둘레 7×5) · 걸은 칸 (옛 [자동] 토글은 C.703 에 뺐다)
  const mazeHud = el('div', 'bha-mazehud');
  mazeHud.hidden = true;
  // 둥지 칸 도착 선택은 장면 위 말풍선 오버레이 (타일 배치판은 안에 있다)
  const sheetBox = el('div', 'bha-exp__sheetbox');
  // 자동 진행 중 (GDD 6-17 자동, C.703 — 사용자 2026-12-08 "자동 진행 눌러놓은 상태에선 화면 페이드? 걸고 자동 진행 중 보여주고"):
  // 걷는 화면 위 반투명 덮개 + 가운데 '자동 진행 중' + 작은 [중지](수동으로 돌아감 — 남은 갈림길·흡수를 사람이 고른다)
  // C.864 (사용자 2026-12-14): 걷기·전투 같은 창(autoRunVeil) — 더 어두운 막 + '자동 블록' 켬/끔(바로 반영) + [중지]
  function stopAuto(): void {
    if (!exp.branch?.auto) return;
    setBranchAuto(exp, false);
    if (exp.phase === 'nest-choice' || exp.phase === 'event') clock.cancel(); // 걸어 둔 자동 고르기를 지운다 — 창이 떠서 사람이 고른다 (C.732)
    h.onSave();
    render();
  }
  const veil = autoRunVeil({
    blocks: () => branchAutoBlocksOn(exp),
    onBlocks: (on) => { setBranchAutoBlocks(exp, on); h.onAutoBlocks?.(on); h.onSave(); },
    onStop: stopAuto,
  });
  const autoFade = veil.root;
  autoFade.hidden = true;
  autoFade.dataset.autoRun = '';
  sceneWrap.append(chips, cornerRow, corner, mazeHud, hpBox, banner, sheetBox, autoFade);
  const main = mountApp(root, { fixed: true, cls: 'bha-exp bha-v2' }, sceneWrap);

  helpBtn.onclick = () => {
    const wasPaused = paused;
    paused = true;
    resumeClock();
    h.openHelp(() => {
      paused = wasPaused;
      resumeClock();
      render();
    });
  };

  /** 휴식 회복 차오름 중 보여 줄 값 (GDD 201장 3: 배부름·컨디션·체력이 이전 값 → 새 값으로 0.8초) — null = 지금 값 */
  let fillOver: { full: number; cond: number; hp: number } | null = null;
  /** 왼쪽 위 판 막대 줄 + 발밑 체력 막대 (render 와 휴식 차오름이 같이 부른다) */
  function paintMeters(): void {
    const spike = exp.lap >= PX.hungerSpikeLap;
    const hungerDanger = spike || exp.hunger >= PX.hungerMax * 0.8;
    const fullNow = Math.round(fillOver?.full ?? fullnessOf(exp.hunger, PX.hungerMax));
    const condNow = Math.round(fillOver?.cond ?? exp.condition);
    const hpShown = hpShownOf(exp); // 빈사 = 지금 / 원래 최대 (GDD 3절 v6.320, C.610)
    const hpFrac = (fillOver?.hp ?? hpFractionOf(exp)) * hpShown.cap;
    // 바퀴 진행 (pos/12) · 이어 오는 체력(GDD 107장 4번, 30% 아래 위험 색) · 배부름 · 컨디션 · 광기/호로화(+ 폭주 블록 가산, C.513)
    // 왼쪽 위 판 (GDD 197장 3 = C.281 막대 줄 그대로, 체력만 발밑)
    meters.replaceChildren(
      // 미로 (C.609): 바퀴 대신 걸음 수 — 막대 = 목적지까지 가까워진 정도(출발 → 목적지 거리 비율)
      exp.branch ? mazeProgressMeter() : meter({ kind: 'sp', label: '바퀴', icon: 'i-loop', value: exp.pos, max: EX.loopTiles, compact: true, valueText: `${exp.lap}바퀴` }),
      tagGauge(meter({ kind: 'hunger', label: faction.fullnessName, icon: 'i-hunger', value: fullNow, max: PX.hungerMax, compact: true, zoneLow: 0.2, danger: hungerDanger }), 'hunger'),
      tagGauge(meter({ kind: 'cond', label: '컨디션', icon: 'i-cond', value: condNow, max: PX.conditionMax, compact: true, valueText: `${condNow}` }), 'cond'),
      tagGauge(meter({
        kind: 'risk', label: faction.riskGaugeName, icon: 'i-risk', value: Math.round(exp.risk), max: RX.limit, compact: true, zone: 0.6, danger: Boolean(exp.breakthrough) || exp.risk >= 60,
        // 광기 수치만 (C.853 사용자 2026-12-14 "폭주블록 확률 알려줄 필요 없잖아. 걍 지워" — 옛 C.513 '· 폭주 블록 +n%' 꼬리 삭제, 엔진 riskBonus 계산은 그대로)
        valueText: exp.breakthrough ? `${faction.frenzyName}! (${Math.round(exp.risk)})` : `${Math.round(exp.risk)} / ${RX.limit}`,
      }), 'risk'),
    );
    const hpPct = Math.round(hpFrac * 100);
    hpBox.replaceChildren(tagGauge(meter({ kind: 'player', label: '체력', icon: 'i-heal', value: hpPct, max: 100, compact: true, inside: true, zoneLow: 0.3, danger: hpFrac < 0.3, valueText: `${hpPct}%`, cap: hpShown.cap }), 'hp'));
    applyBlink(meters); // 깜빡이는 중이면 다시 그린 줄에도 (GDD 208장 3)
    applyBlink(hpBox);
    hpBox.title = `체력 ${hpPct}%`;
  }

  // ── 상태에 맞춰 제자리 갱신 ──
  function render(): void {
    // 휴식 칸 회복 모션 (C.176, GDD 106장 2): 머무는 동안 캐릭터 위로 초록 빛이 오른다
    healFx.hidden = exp.phase !== 'rest' || !restArrived;
    const spike = exp.lap >= PX.hungerSpikeLap;
    const hungerDanger = spike || exp.hunger >= PX.hungerMax * 0.8;

    paintMeters();
    const full = Math.round(fullnessOf(exp.hunger, PX.hungerMax));
    fullChip.set(full / PX.hungerMax, String(full), hungerDanger);
    condChip.set(exp.condition / PX.conditionMax, String(Math.round(exp.condition)), false);
    riskChip.set(exp.risk / RX.limit, exp.breakthrough ? `${Math.round(exp.risk)}` : String(Math.round(exp.risk)), Boolean(exp.breakthrough) || exp.risk >= 60,
      exp.breakthrough ? `${faction.frenzyName}!` : '',
      exp.breakthrough ? `${faction.frenzyName}! (${Math.round(exp.risk)})` : `${Math.round(exp.risk)} / ${RX.limit}`); // 폭주 블록 확률 문구 없음 (C.853)
    // 폭주·다음 칸 강적 칩 (C.281 그대로 — 배부름·컨디션·광기 위험은 판 막대 위험 색으로 보인다)
    frenzyChip.hidden = !inFrenzy(exp);
    aheadChip.hidden = !nextElite();
    // 보스 기척 (GDD 37장 2번): 자유 원정에 보스가 나온 바퀴, 보스 칸을 지나기 전까지. 걷기 화면에는 길이 안 보이므로 칸 번호·남은 칸으로 표시
    const omen = pendingFreeBoss(exp);
    banner.hidden = !exp.mutation && !omen;
    banner.classList.toggle('bha-exp__banner--boss', omen !== null);
    const bannerKids: HTMLElement[] = [];
    if (omen) {
      const c = chip(`보스 기척 · ${anyBossName(omen.bossId, faction.id)}`, 'danger');
      c.prepend(icon('i-warn', 'sm'));
      const den = exp.slots[omen.cell];
      bannerKids.push(c, el('span', 'bha-exp__bannersub', bossOmenSub(omen.cell, exp.pos, den ? tn(den) : null)));
    }
    if (exp.mutation) {
      const c = chip(`${exp.lap}바퀴 변이 · ${mutationName(exp.mutation, faction.id)}`, 'rare');
      c.prepend(icon('i-warn', 'sm'));
      bannerKids.push(c, el('span', 'bha-exp__bannersub', variantModsText(mutationMods(exp.mutation), faction.id).join(' · ')));
    }
    banner.replaceChildren(...bannerKids);
    main.classList.toggle('is-frenzy', inFrenzy(exp));

    walk.update({ walking: isWalking(exp.phase, paused) || (approaching && !paused) || (exp.phase === 'rest' && !restArrived && !paused), speed });

    // 머리 위 말풍선: 조우·획득·휴식·경고·일시정지·도착 때만 뜬다 (그냥 걷는 중에는 감춘다)
    const kind = msgKind(exp.phase, msg, spike);
    const text = bubbleText({ phase: exp.phase, paused, msg, kind, nestName: faction.nestName });
    msgEl.hidden = text === '';
    msgEl.className = `bha-exp__msg${kind ? ` bha-exp__msg--${kind}` : ''}`;
    msgEl.replaceChildren(icon(paused && exp.phase === 'moving' && !msg ? 'i-pause' : MSG_ICON[kind]), el('span', '', text));

    // 일시정지
    pauseBtn.replaceChildren(icon(paused ? 'i-play' : 'i-pause'));
    pauseBtn.classList.toggle('is-on', paused);
    pauseBtn.setAttribute('aria-label', paused ? '재개' : '일시정지');
    syncAbortBtn();
    bagBtn.disabled = !(exp.phase === 'moving' || exp.phase === 'rest'); // 걷기·휴식 중만 (전투는 [소모품], 이벤트·바퀴 끝 창은 그 창부터)
    // '손에 든 타일 n장' 표시 삭제 (C.750, 사용자 2026-12-09 "뭔 손에 든 타일 1장 이딴거뜨던데 없애라") — 손 타일 기능은 그대로
    main.classList.toggle('is-paused', paused);

    // 둥지 칸 도착: 귀환 / 한 바퀴 더. 이벤트 타일: 고르기 창. 미로 갈림길(수동): 카드 창 (GDD 6-17 ⑭)
    const junction = !!exp.branch && exp.phase === 'moving' && !exp.branch.auto && branchChoices(exp).length >= 2;
    const chestEv = isChestEvent();
    // 자동 진행이면 귀환/계속·이벤트 창을 띄우지 않는다 — autoChoose 가 잠깐 뒤 고른다 (C.732)
    const autoPick = !!exp.branch?.auto && (exp.phase === 'nest-choice' || (exp.phase === 'event' && !chestEv));
    main.classList.toggle('has-sheet', !autoPick && (exp.phase === 'nest-choice' || (exp.phase === 'event' && (!chestEv || chest === 'result')) || junction));
    main.classList.toggle('has-map', junction);
    // 걷는 동안 미로 칸 지도(오른쪽 위, 안개) + [자동] — 갈림길 카드 창이 떠 있으면 창 안 지도를 본다
    // 조우 연출(전투 단계, 전투 화면 열리기 전)에도 지도를 그대로 둔다 (C.750, 사용자 "조우하면 맵 왜 없어지는데")
    mazeHud.hidden = !(exp.branch && ((exp.phase === 'moving' && !junction) || exp.phase === 'battle'));
    autoFade.hidden = !(exp.branch?.auto && exp.phase !== 'ended');
    if (!autoFade.hidden) veil.sync();
    main.classList.toggle('is-auto', !autoFade.hidden); // 자동 진행 덮개 위로 [일시정지]를 올린다 (C.744)
    if (!mazeHud.hidden) paintMazeHud();
    if (autoPick) sheetBox.replaceChildren();
    else if (exp.phase === 'nest-choice') sheetBox.replaceChildren(...nestSheet());
    else if (exp.phase === 'event' && chestEv) {
      const parts = chest === 'result' ? lootSheet() : [];
      if (parts[1] && chestSteady) parts[1].classList.add('is-steady');
      chestSteady = parts.length > 0;
      sheetBox.replaceChildren(...parts);
    }
    else if (exp.phase === 'event') sheetBox.replaceChildren(...eventSheet());
    else if (junction) {
      // 이미 카드 창이 떠 있으면(다시 그리기) 튀어나오는 애니를 다시 하지 않는다 — 반쯤 투명한 틈에 뒤 화면이 비치지 않게 (C.601)
      const steady = !!sheetBox.querySelector('.bha-mazesheet');
      const parts = junctionSheet();
      if (steady) parts[1]!.classList.add('is-steady');
      sheetBox.replaceChildren(...parts);
      applyJunctionHold();
      // 튜토리얼 갈림길 안내 (GDD 13-2 v6.333, C.617): 갈림길 카드가 처음 뜰 때 안내 카드 1장(다른 튜토리얼 카드와 같은 틀 · 갈림길이라 시계는 이미 멈춤) — 닫으면 카드를 고른다
      if (exp.tutorial && !junctionGuided) {
        junctionGuided = true;
        // 안내를 닫은 바로 뒤에는 갈림길 카드가 ✓ 를 받지 않는다 (C.694, 사용자 2026-12-08 "튜토창 ㅇㅋ만 눌렀는데 선택지 지맘대로 선택함"):
        // 안내 [알겠어요]는 ✓ 진입 보호(C.522) 때문에 여러 번 누르게 되는데, 닫히자마자 기기 초점이 첫 카드로 가서 남은 ✓ 가 그 카드를 골랐다
        showGuide(faction, 'first-junction', { pauseLabel: '안내 중', onDone: () => holdJunctionCards(JUNCTION_GUIDE_HOLD_MS) });
      }
    }
    else {
      sheetBox.replaceChildren();
    }
  }

  function mazeProgressMeter(): HTMLElement {
    const m = branchMapOf(exp)!;
    const b = exp.branch!;
    const d = (id: string) => Math.abs(m.cells[id]!.x - m.cells[m.goal]!.x) + Math.abs(m.cells[id]!.y - m.cells[m.goal]!.y);
    const total = Math.max(1, d(m.start));
    const walked = b.visited.length - 1;
    // 외길(갈림길 없는 맵 — 스토리 모험 고정 맵): 진행 = 걸은 걸음 ÷ 전체 걸음, 글 = 'm/N걸음' (GDD 6-17 v6.613 — 바퀴 표기 없음)
    const cells = Object.values(m.cells);
    const lineSteps = cells.every((c) => c.next.length <= 1) ? cells.length - 1 : 0;
    const done = Math.round(Math.max(0, Math.min(1, lineSteps > 0 ? walked / lineSteps : 1 - d(b.at) / total)) * 100);
    // 바퀴 개념이 있는 모험(무한 — 모험 종류 데이터 laps)만 지금 바퀴를 같은 칸에 짧게 — 'n바퀴 · m걸음'
    const steps = lineSteps > 0 && !hasLaps(exp) ? `방 ${walked}/${lineSteps}` : `방 ${walked}개`;
    return meter({ kind: 'sp', label: '미로', icon: 'i-loop', value: done, max: 100, compact: true, valueText: exp.stage && hasLaps(exp) ? `${lapText(exp.stage.run ?? 1)} · ${steps}` : steps });
  }

  /** 목적지 이름 (카드 '○○ 쪽'): 보스 칸 = 보스 이름. 출구(끝방)는 카드에 방향을 안 보이므로 쓰지 않는다 (C.732) */
  function goalName(): string {
    const foe = stageBossFoeOf(exp); // 보스방 강적 (C.909 — 스토리 맵 데이터 boss)
    if (foe) return shownName(pickFaction(findEnemyDef(foe).name, faction.id));
    const bossId = groundBossId(exp.factionId, exp.groundId);
    return bossId ? anyBossName(bossId, faction.id) : '보스';
  }

  function paintMazeHud(): void {
    const m = branchMapOf(exp)!;
    const b = exp.branch!;
    mazeHud.replaceChildren(
      mazeView({ maze: m, at: b.at, visited: b.visited, known: b.known, cell: MAZE_HUD_CELL, window: { cols: 7, rows: 5 } }),
      el('span', 'bha-mazehud__steps bha-num', `탐색 ${b.visited.length - 1}`),
    );
  }

  /** 갈림길 카드 창 (GDD 6-17 ⑭ 초안 D, C.609): 왼쪽 = 안개 지도(지금 칸 둘레), 오른쪽 = 갈래마다 카드(방향 + 기척 힌트 + 보스 쪽). 기기 ▲▼ 카드 · ✓ 이동 */
  /** 갈림길 카드에 기기 ✓ 진입 보호를 건다 (device.ts confirm 이 data-dev-hold-until 을 본다 — 보호 중 ✓ 는 버리고 보호를 늘린다) */
  function holdJunctionCards(ms: number): void {
    junctionHoldUntil = performance.now() + ms;
    applyJunctionHold();
  }
  /** 다시 그린 카드에도 같은 보호를 건다 — 안내를 닫으면 화면이 다시 그려져 카드가 새로 생긴다 */
  function applyJunctionHold(): void {
    if (performance.now() >= junctionHoldUntil) return;
    for (const b of sheetBox.querySelectorAll<HTMLElement>('.bha-mazecard')) b.dataset.devHoldUntil = String(junctionHoldUntil);
  }

  function junctionSheet(): HTMLElement[] {
    const m = branchMapOf(exp)!;
    const b = exp.branch!;
    const choices = branchChoices(exp);
    const title = el('h2', 'bha-sheet__title bha-title bha-grow');
    title.append(icon('i-target'), `갈림길 — ${choices.length}갈래`);
    const hpShown = hpShownOf(exp); // 빈사 = 지금 / 원래 최대 (GDD 3절 v6.320, C.610)
    const hpFrac = hpShown.fraction;
    const hpPct = Math.round(hpFrac * 100);
    const hpBar = meter({ kind: 'player', label: '체력', icon: 'i-heal', value: hpPct, max: 100, compact: true, inside: true, zoneLow: 0.3, danger: hpFrac < 0.3, valueText: `${hpPct}%`, cap: hpShown.cap });
    hpBar.classList.add('bha-lapend__hp');
    const winHead = el('div', 'bha-win-head bha-mazesheet__head');
    // 튜토리얼 미로 (GDD 13-2 v6.313 "튜토에선 힌트 알려주지 말고"): 기척·목적지 쪽 표시·[자동] 없음
    const tut = exp.tutorial === true;
    // 갈림길 카드 창에도 [일시정지] (C.744 — 뒤 HUD 는 창이 덮어 숨으니 창 머리에): 누르면 일시정지 창 → [귀환하기]. 튜토리얼은 귀환이 없어 안 둔다
    const sheetPause = button({ label: '일시정지', icon: 'i-pause', iconOnly: true, variant: 'ghost', size: 'small', onClick: () => pauseBtn.click() });
    sheetPause.dataset.junctionPause = '';
    winHead.append(title, hpBar, helpBtn); // 지도 [자동] 토글은 뺐다 (C.703 — 자동은 모험 준비 [자동 진행])
    if (!exp.tutorial) winHead.append(sheetPause);
    const gName = goalName();
    const cards = junctionCards(
      choices.map((to) => ({ to, dir: dirOf(m.cells[b.at]!, m.cells[to]!), hint: tut ? null : mazeHintText(mazeHint(m, b.at, to)), toward: !tut && m.goalKind !== 'exit' && towardGoal(m, b.at, to) })), // 출구(끝방) 쪽 표시 없음 — 지도에 출구가 안 보여 근거 없는 표시 (C.732, 사용자 2026-12-08 "출구가 어딨다고 출구쪽 ㅇㅈㄹ하냐")
      gName,
      pickBranch,
    );
    const mapCol = el('div', 'bha-mazesheet__map');
    mapCol.append(mazeView({ maze: m, at: b.at, visited: b.visited, known: b.known, cell: MAZE_SHEET_CELL, window: { cols: 7, rows: 7 } }), el('span', 'bha-mazesheet__steps bha-num', `탐색 ${b.visited.length - 1}`)); // 길 고르기 설명 삭제 (C.720 — 검수 1208 #9)
    const body = el('div', 'bha-win-body bha-mazesheet__body');
    body.append(mapCol, cards);
    const sheet = el('div', 'bha-sheet bha-win bha-sheet--wide bha-mazesheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', '갈림길');
    sheet.dataset.branchSheet = 'pick';
    sheet.append(winHead, body);
    return [el('div', 'bha-sheet__scrim'), sheet];
  }

  /** 바퀴 표시 (v6.463): 무한 모험 'n바퀴' — 바퀴 개념이 있는 모험만 부른다(스토리 모험은 바퀴 없음, v6.613 — 모험 종류 데이터 laps) */
  function lapText(run: number): string {
    return `${run}바퀴`;
  }

  function nestSheet(): HTMLElement[] {
    const over = exp.lap >= EX.defaultLaps;
    const d = exp.draft;
    const title = el('h2', 'bha-sheet__title bha-title bha-grow');
    // 머리 한 줄 (C.218, GDD 140장 2): "1바퀴 끝 — 타일 1장 고르기". v2 창 머리 48(.bha-win-head) — [?] 는 머리 오른쪽 칸 (T-2: 시트가 머리 줄을 대신)
    const cpHere = exp.branch ? branchMapOf(exp)!.cells[exp.branch.at]?.kind === 'checkpoint' : false;
    const lapEnd = isStageLapEnd(exp);
    title.append(icon('i-nest'), lapEnd ? `${exp.stage?.run ?? 1}바퀴 끝` : exp.branch ? (cpHere ? '체크포인트 — 귀환하시겠습니까?' : '휴식 칸 — 귀환하시겠습니까?') : d && d.picked === null ? `${exp.lap}바퀴 끝 — 타일 1장 고르기` : `${exp.lap}바퀴 끝 — ${faction.nestName}에 도착`);
    // 지금 체력 (GDD 193장 3): 머리 줄 오른쪽 = 걷기 화면과 같은 C.281 체력 막대(숫자 막대 안) — 더 갈지 말지의 근거. 본문(뽑기·배치판)을 밀지 않는다
    const hpShown = hpShownOf(exp); // 빈사 = 지금 / 원래 최대 (GDD 3절 v6.320, C.610)
    const hpFrac = hpShown.fraction;
    const hpPct = Math.round(hpFrac * 100);
    const hpBar = meter({ kind: 'player', label: '체력', icon: 'i-heal', value: hpPct, max: 100, compact: true, inside: true, zoneLow: 0.3, danger: hpFrac < 0.3, valueText: `${hpPct}%`, cap: hpShown.cap });
    hpBar.classList.add('bha-lapend__hp');
    hpBar.dataset.lapHp = String(hpPct);
    const winHead = el('div', 'bha-win-head');
    // 다음 바퀴 준비 — 소모품 칸 (GDD 212장 3): 머리 줄 체력 왼쪽 작은 버튼(본문을 밀지 않는다, C.358), 누르면 가방의 다른 소모품으로 바꿔 끼우기·빼기
    const li = h.lapItem;
    winHead.append(title, ...(li ? [lapItemSlot({ line: li.line(), short: li.short(), filled: li.filled(), canChange: li.canChange(), onChange: () => li.change(() => render()) })] : []), hpBar, helpBtn);
    const ret = button({
      label: '귀환', icon: 'i-return', variant: 'primary', size: 'lg',
      onClick: doReturn,
    });
    const more = button({
      icon: 'i-loop', size: 'lg',
      onClick: doContinue,
    });
    const label = el('span', 'bha-btn__label');
    // 미로 (GDD 6-17, C.597 → C.609): 휴식 칸·체크포인트 창 = [귀환] / [계속](미로를 이어 간다, 걸은 칸)
    const bm = exp.branch ? branchMapOf(exp) : null;
    // 스테이지 모험 바퀴 끝 (v6.463): [계속] = 다음 바퀴 새 미로
    if (lapEnd) label.append('계속', el('span', 'bha-btn__sub', `(${lapText((exp.stage?.run ?? 1) + 1)})`));
    else if (bm) label.append('계속', el('span', 'bha-btn__sub', `(방 ${exp.branch!.visited.length - 1}개 탐색했습니다)`));
    else label.append('한 바퀴 더', el('span', 'bha-btn__sub', `(${exp.lap + 1}바퀴)`));
    more.append(label);
    // 이어하기 배율 (GDD 121장 5 · 193장 3): [한 바퀴 더] 아래에 다음 바퀴를 말로('적이 더 세지고 보상이 늘어난다'), 배율 숫자는 옆 ⓘ
    const nx = exp.lap + 1;
    // 미로: 설명 줄(계속·귀환 규칙·체크포인트 안내) 삭제 (C.720 — 검수 1208 #9)
    const multLine = el('p', 'bha-continue-mult', bm ? '' : continueWords(nx));
    multLine.hidden = !!bm;
    multLine.dataset.continueMult = '';
    const multInfo = infoTip('다음 바퀴', () => ({ lead: '한 바퀴 더 돌면 적과 보상이 이만큼 커집니다', groups: [continueDetail(nx)] }));
    multInfo.classList.add('bha-continue__info');
    if (bm) multInfo.hidden = true;
    // 창이 뜨면 기기 초점 = [귀환] (GDD 176장 2) — 창 뒤 모서리 버튼은 visibility 로 숨어 초점 순서에서 빠진다
    ret.dataset.devStart = 'nest-choice';
    const grid = el('div', 'bha-grid2');
    grid.append(ret, more);
    // 버튼 아래 작은 글 두 칸: [귀환] 아래 = 이번 바퀴 얻은 것(GDD 193장 3 — 돌아가면 지킨다는 [귀환] 설명으로), [한 바퀴 더] 아래 = 다음 바퀴(말로) + ⓘ (C.218)
    const notes = el('div', 'bha-continue__notes');
    const gain = el('p', 'bha-continue-keep bha-lapend__gain', lapGainLine(exp, faction.foodGroupName, TRADE_CURRENCY_NAME, faction.absorbActionName));
    gain.dataset.lapGain = '';
    gain.title = `${gain.textContent} — 돌아가면 얻은 것을 지킵니다`;
    multLine.title = multLine.textContent ?? '';
    ret.title = '돌아가면 얻은 것을 지킵니다';
    notes.append(gain, multLine, multInfo);
    const actions = el('div', 'bha-continue');
    actions.append(grid, notes);
    // v2 창 (GDD 183장 S12): 머리 48 · 본문(뽑기 · 손 · 배치판, 안에서 스크롤) · 아래 [귀환]/[한 바퀴 더] 같은 크기 48
    const sheet = el('div', 'bha-sheet bha-win bha-lapend');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', `${faction.nestName}에 도착했습니다`);
    // 설명 영역(낮은 LCD 에서는 이 안만 스크롤)과 버튼 줄을 나눈다: 귀환/한 바퀴 더 버튼은 항상 보인다
    const info = el('div', 'bha-win-body bha-sheet__scroll');
    // 노란 알림은 맨 위 (GDD 140장 2)
    // 권장 바퀴 딱 = '다 돌았다', 넘기면 '넘겼다' (GDD 176장 18: 2바퀴 막 끝냈는데 '넘겼다'였다)
    if (over && !exp.branch) info.append(notice('warn', exp.lap === EX.defaultLaps ? '권장 바퀴를 다 돌았습니다. 더 돌수록 보상도 위험도 커집니다.' : `권장 ${EX.defaultLaps}바퀴를 넘겼습니다. 더 돌수록 보상도 위험도 커집니다.`));
    // 바퀴 끝 임시 타일 한 줄 알림 (GDD 210장 2, C.355): 이번 바퀴 끝에 받은 임시 타일(고르기 없음) — 없으면 줄 없음
    const lapTemp = (exp.tempLog ?? []).find((t) => t.from === 'lap' && t.lap === exp.lap);
    if (lapTemp) {
      const line = notice('info', `받은 타일: ${tn(lapTemp.tileId)} — 이번 모험 동안만 길에 놓을 수 있습니다`, { icon: 'i-timer' });
      line.dataset.lapTemp = lapTemp.tileId;
      info.append(line);
    }

    // 가로 화면 한 장에 다 들어가게 (C.218, GDD 140장 2): 드래프트가 있으면 왼쪽 = 카드 3장(같은 크기 세로 줄), 오른쪽 = 길·손 배치판
    const body = el('div', `bha-nestsheet__body${d ? ' has-draft' : ''}`);
    if (d) sheet.classList.add('bha-sheet--wide');
    // 드래프트 (GDD 25-5 ①): 3장 중 1장 → 이번 바퀴 길에 바로 놓는다(보관함에는 안 들어감, 안 놓고 계속하면 사라진다)
    if (d) {
      const box = el('div', 'bha-draft');
      box.dataset.draft = d.picked === null ? 'open' : 'picked';
      const head = el('p', 'bha-sheet__body bha-draft__head');
      // 임시 타일 설명은 여기 한 번만 (C.218)
      head.append(d.picked === null ? `${d.options.length}장 중 1장 — 이번 모험에만 쓰는 타일` : fixParticles(`${tn(d.options[d.picked]!)}을(를) 골랐습니다 — 아래 길에 놓거나 손에 둡니다`));
      const row = el('div', 'bha-draft__row');
      d.options.forEach((id, i) => {
        const t = getTile(id);
        const css = tileCss(t.kind);
        const card = el('button', `bha-tilechip bha-tilechip--${css} bha-draft__card${d.picked === i ? ' is-selected' : ''}`);
        card.type = 'button';
        card.disabled = d.picked !== null;
        card.setAttribute('aria-pressed', String(d.picked === i));
        // 이름 = 맨 위 한 줄(카드 폭 전부, 넘치면 글자 줄임 — C.309), 아래 = 아이콘(24) + 설명 두 줄 (C.310 아이콘 되살림 — 190장, 옆 손 카드와 같은 모양)
        const ic = el('span', 'bha-tilechip__icon');
        ic.append(icon(tileIconId(css)));
        card.append(fitOneLine(el('b', 'bha-draft__name', tn(id))), ic, el('small', 'bha-draft__hint', tileHint(t, faction.id)));
        card.title = `${tn(id)} — ${tileHint(t, faction.id)}`; // 설명은 카드에서 두 줄까지 (C.308)
        if (t.kind === 'event' || !exp.deck.includes(id)) card.append(el('span', 'bha-chip bha-chip--rare bha-draft__tag', t.kind === 'event' ? '이벤트' : '새 타일'));
        card.onclick = () => {
          const r = chooseDraft(exp, i);
          if (!r.ok) return;
          h.onSave();
          render();
        };
        row.append(card);
      });
      box.append(head, row);
      body.append(box);
    }
    if (!exp.branch && (exp.hand.length > 0 || planner.canEdit() || d)) {
      // 받은 타일(임시, GDD 121장 4 ②)은 지금 다음 바퀴 칸에 놓거나 손에 두고 다음 바퀴에 놓는다. 원정이 끝나면 사라진다. 이 팝업이 길 순서가 보이는 유일한 곳
      // 놓는 법은 배치판 안내 줄(road note)이 말한다 — 같은 설명을 두 번 쓰지 않는다 (C.218)
      body.append(planner.el);
      planner.refresh();
    }
    if (body.childElementCount > 0) info.append(body);
    // GDD 173장 2: 고르기·배치로 안 글이 바뀌는 창(뽑기·손·배치판)은 높이 고정 → [귀환]·[한 바퀴 더]가 위아래로 안 움직인다
    if (body.childElementCount > 0) sheet.classList.add('bha-sheet--fixed');
    actions.classList.add('bha-win-foot');
    sheet.append(winHead, info, actions);
    return [el('div', 'bha-sheet__scrim'), sheet];
  }

  /** 이벤트 타일 창 (GDD 25-5 ③): 상인(골드로 1개)·제단(특성 하나 위력↑ 대신 리스크↑)·보물·함정·갈림길(둘 중 하나) */
  function isChestEvent(): boolean {
    return exp.phase === 'event' && exp.eventPending?.event === 'treasure';
  }

  /** 보물 상자 ① 조우 (GDD 6-17 v6.347): 적 조우처럼 앞에서 상자가 다가와 서고 캐릭터가 멈춘다(이벤트 단계 — 원정 시간 멈춤).
   *  자동 모드는 같은 연출을 짧게 (결과 창은 잠깐 뒤 저절로 닫힘) */
  function startChest(): void {
    if (chest) return;
    chest = 'come';
    chestSteady = false;
    eventBack = null;
    approaching = true;
    // 갈림길을 고른 바로 다음 칸이 상자면 그 길로 몇 걸음 걸은 뒤 상자가 나온다 (C.694, 사용자 2026-12-08 "상자도, 선택하고 바로나와버려서 정신없음. 좀 걷다가 상자 나와야지") — 화면 연출만, 수치·칸 그대로
    const lead = justPicked ? CHEST_AFTER_PICK_STEPS * stepMs : 0;
    const come = (): void => {
      if (dead || chest !== 'come') return;
      msg = '보물 상자!';
      render();
      ahead.chest(speed, () => {
        approaching = false;
        if (dead || chest !== 'come') return;
        render();
        clock.set('phase', exp.branch?.auto ? 120 : 420, strikeChest);
      });
    };
    if (lead > 0) clock.set('phase', lead, come);
    else come();
    h.onSave();
    render();
  }

  /** ② 때리기: 평타 동작(그림에 attack 이 있으면 그 동작, 없으면 앞으로 한 번 들어가기) → 타격 순간 상자 흔들림 + 타격 이펙트 */
  function strikeChest(): void {
    if (dead || chest !== 'come') return;
    chest = 'strike';
    const anim = animOf(walk.walker);
    const r = anim?.has('attack') ? anim.play('attack') : null;
    if (!r) {
      walk.walker.classList.remove('is-strike');
      void walk.walker.offsetWidth;
      walk.walker.classList.add('is-strike');
      window.setTimeout(() => walk.walker.classList.remove('is-strike'), 600);
    }
    clock.set('phase', r ? Math.max(60, r.hitAtMs) : 150, () => {
      if (dead) return;
      ahead.chestState('hit');
      const box = ahead.el.querySelector<HTMLElement>('.bha-ahead--chest .bha-ahead__img');
      if (sparkSheet && box) {
        const a = box.getBoundingClientRect();
        const w = walk.el.getBoundingClientRect();
        const k = w.width > 0 ? walk.el.offsetWidth / w.width : 1; // 화면 배율(LCD 맞춤)을 걷어 낸 좌표
        playPixelFx(walk.el, sparkSheet, { x: (a.left + a.width * 0.55 - w.left) * k, y: (a.top + a.height * 0.55 - w.top) * k, scale: 2 });
      }
      clock.set('phase', exp.branch?.auto ? 200 : 300, openChest);
    });
  }

  /** ③ 열림: 상자가 튀어 오르고 빛 고리·빛 점 → 결과 바둑판 */
  function openChest(): void {
    if (dead || chest !== 'strike') return;
    chest = 'open';
    ahead.chestState('open');
    msg = '상자가 열렸습니다';
    render();
    clock.set('phase', exp.branch?.auto ? 450 : 950, () => {
      if (dead || chest !== 'open') return;
      chest = 'result';
      eventBack = takeChest;
      render();
      if (exp.branch?.auto) clock.set('phase', 1500, takeChest); // 자동 모드: 결과 창 잠깐 → 저절로 닫힘
    });
  }

  /** ⑤ [확인]: 챙기고(지급 규칙 그대로 — 정산 때 가방) 다시 걷는다 */
  function takeChest(): void {
    if (dead || chest !== 'result' || !isChestEvent()) return;
    chest = null;
    chestSteady = false;
    eventBack = null;
    const r = resolveEvent(exp, null);
    msg = r.ok ? r.text : r.reason;
    ahead.leave();
    h.onSave();
    render();
    nextStep();
  }

  /** ④ 결과 창: 얻은 것 바둑판(칸 = 그림 + 개수, 누르면 상세) + [확인] */
  function lootSheet(): HTMLElement[] {
    const loot = treasureLootOf(exp.eventPending?.treasure);
    const title = el('h2', 'bha-sheet__title bha-title bha-grow');
    title.append(v2Icon('box'), '보물 상자');
    const winHead = el('div', 'bha-win-head');
    winHead.append(title);
    const body = el('div', 'bha-win-body bha-stack');
    const specs = lootSpecs(loot);
    body.append(rewardGrid(h.rewardItems ? h.rewardItems(specs) : rewardItemsOf(faction, null, specs), { label: '보물 상자에서 얻은 것' })); // 공용 획득 보상 바둑판 (GDD 6-12 v6.350) — 칸 누르면 옆 말풍선
    const ok = button({ label: '확인', icon: 'i-check', variant: 'primary', onClick: takeChest });
    ok.dataset.devStart = 'loot';
    const foot = el('div', 'bha-event__foot bha-win-foot');
    foot.append(ok);
    const sheet = el('div', 'bha-sheet bha-win bha-lootsheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', '보물 상자');
    sheet.dataset.loot = '';
    sheet.append(winHead, body, foot);
    return [el('div', 'bha-sheet__scrim'), sheet];
  }

  function eventSheet(): HTMLElement[] {
    const ev = exp.eventPending!;
    const E = BALANCE.provisional.tileVariants.events;
    const title = el('h2', 'bha-sheet__title bha-title bha-grow');
    title.append(icon('i-tile-combo'), tn(ev.tileId));
    const winHead = el('div', 'bha-win-head');
    winHead.append(title, helpBtn);
    const info = el('div', 'bha-win-body bha-sheet__scroll');
    info.append(el('p', 'bha-sheet__body', eventHint(ev.event)));
    const choices = el('div', 'bha-event__choices');
    const act = pickEvent;
    const gold = goldAvailable(exp);
    let leave: HTMLElement | null = null;
    eventBack = null;
    if (ev.event === 'merchant') {
      info.append(el('p', 'bha-sheet__body', `가진 ${TRADE_CURRENCY_NAME} ${gold}`));
      (ev.offers ?? []).forEach((o, i) => {
        const name = o.kind === 'food' ? faction.foodNames[o.id as keyof typeof faction.foodNames] : `타일 ${tn(o.id)}`;
        const b = button({ label: `${name} — ${o.price} ${TRADE_CURRENCY_NAME}`, icon: o.kind === 'food' ? 'i-care-feed' : 'i-deck', disabled: gold < o.price, onClick: () => act(i) });
        b.dataset.offer = String(i);
        choices.append(b);
      });
      leave = button({ label: '그냥 지나가기', icon: 'i-chevron-right', variant: 'ghost', onClick: () => act(null) });
    } else if (ev.event === 'altar') {
      info.append(el('p', 'bha-sheet__body', `${faction.riskGaugeName} ${Math.round(exp.risk)} → ${Math.min(BALANCE.provisional.risk.limit, Math.round(exp.risk + E.altar.risk))}`));
      const traits = ev.traits ?? [];
      if (traits.length === 0) info.append(el('p', 'bha-faint', '장착한 블록이 없습니다'));
      traits.forEach((id, i) => {
        const b = button({ label: `${traitName(id, faction.id)} 위력 +${Math.round(E.altar.traitPower * 100)}%`, icon: 'i-slot', onClick: () => act(i) });
        b.prepend(elementDot(getTrait(id).element, faction.id));
        choices.append(b);
      });
      leave = button({ label: '바치지 않기', icon: 'i-close', variant: 'ghost', onClick: () => act(null) });
    } else if (ev.event === 'trap') {
      choices.append(button({ label: '각오하고 지나가기', icon: 'i-warn', variant: 'danger', onClick: () => act(null) }));
    } else {
      choices.append(
        button({ label: `보호막 ${Math.round(E.crossroads.shield * 100)}% (다음 전투)`, icon: 'i-guard', onClick: () => act(0) }),
        button({ label: `${TRADE_CURRENCY_NAME} +${E.crossroads.gold}`, icon: 'i-rare', onClick: () => act(1) }),
      );
    }
    // 실패 이유 줄은 늘 자리를 둔다(한 줄, 비면 안 보임) — 생겼다 없어지며 아래 선택 버튼이 내려가지 않게 (GDD 173장 2)
    const note = el('p', 'bha-small bha-danger-text bha-event__note', eventNote || '\u00a0');
    note.style.visibility = eventNote ? 'visible' : 'hidden';
    note.dataset.eventNote = '';
    info.append(note);
    // 뒤로 (GDD 128장 4): 그냥 지나가기가 있는 창은 그것, 하나뿐인 선택(함정)은 그 선택, 갈림길은 고르라는 안내 — 보물은 상자 연출(startChest, v6.347)
    eventBack = leave || ev.event === 'trap' ? () => act(null) : null;
    const sheet = el('div', 'bha-sheet bha-win bha-event');
    sheet.dataset.event = ev.event;
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', tn(ev.tileId));
    const grid = el('div', 'bha-event__foot bha-win-foot');
    grid.append(choices);
    if (leave) grid.append(leave);
    // 창이 뜨면 기기 초점 = 첫 고를 수 있는 선택 (GDD 176장 2와 같은 규칙)
    [...grid.querySelectorAll<HTMLButtonElement>('button')].find((b) => !b.disabled)?.setAttribute('data-dev-start', 'event');
    sheet.append(winHead, info, grid);
    return [el('div', 'bha-sheet__scrim'), sheet];
  }

  // 뒤로 (GDD 128장 4, C.202 — 잠긴 원정 화면도 뒤로가 무언가 한다): 바퀴 끝 창 = 귀환 확인(기본 아니요) · 이벤트 창 = 지나가기 · 걷기 = 일시정지/재개
  onScreenBack({
    alive: () => !dead,
    mine: () => main.isConnected && !away,
    run: () => {
      if (exp.phase === 'nest-choice' && canReturnMidway(exp)) {
        confirmDialog({
          title: '지금 귀환', body: '지금 돌아가면 얻은 것을 모두 지킵니다', yes: '귀환', no: '계속 고르기', focusNo: true,
          onYes: () => {
            if (dead || exp.phase !== 'nest-choice') return;
            chooseReturn(exp);
            dispose();
            h.onEnded();
          },
        });
      } else if (exp.phase === 'event') {
        if (eventBack) eventBack();
        else if (isChestEvent()) return; // 보물 상자 연출 중: 결과 창이 뜨면 뒤로 = [확인]
        else showToast({ eyebrow: '안내', title: '둘 중 하나를 고르세요' });
      } else pauseBtn.click();
    },
  });

  render();
  resumeClock();
  if (isChestEvent()) startChest(); // 보물 상자 앞에서 다시 열린 화면(새로고침·이어하기): 조우부터 다시
  else autoChoose(); // 자동 진행 중 귀환/계속·이벤트 앞에서 다시 열린 화면 (C.732)

  let wasPaused = false;
  if (!dead) unhold = onHold((sig) => {
    if (dead || (!main.isConnected && !away)) return dispose();
    if (sig === 'hold') {
      if (held) return;
      held = true;
      wasPaused = paused;
      paused = true; // 모양도 일시정지로
      resumeClock();
      render();
    } else if (sig === 'release') {
      if (!held) return;
      held = false;
      paused = wasPaused;
      resumeClock();
      render();
    } else {
      dispose();
    }
  });
}


/** 걷기 상태 칩 (리디자인 v2 .bha-chip--status, GDD 183장 S08): 아이콘 + 작은 막대 + 고정 폭 숫자(nw 자리) [+ 뒤 글].
 *  color = 디자인 토큰 이름(막대·아이콘 색). 위험이면 위험 색 테두리. 이름·값 전체는 aria-label·title 로 */
function statChip(iconId: string, color: string, label: string, nw: number, suffix = ''): {
  el: HTMLElement;
  set: (frac: number, text: string, danger: boolean, extra?: string, full?: string) => void;
} {
  const c = el('span', 'bha-chip bha-chip--status bha-exp__stat');
  c.style.setProperty('--c', `var(${color})`);
  c.style.setProperty('--nw', `${nw}ch`);
  c.setAttribute('role', 'img');
  const fill = el('i');
  const bar = el('span', 'bha-chip-meter');
  bar.append(fill);
  const num = el('b');
  const after = el('span', 'bha-exp__statx');
  c.append(icon(iconId, 'sm'), bar, num);
  if (suffix) c.append(el('span', 'bha-exp__statsuf', suffix));
  c.append(after);
  return {
    el: c,
    set: (frac, text, danger, extra = '', full) => {
      fill.style.width = `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`;
      num.textContent = text;
      after.textContent = extra;
      after.hidden = extra === '';
      c.classList.toggle('is-danger', danger);
      c.classList.toggle('bha-chip--alert', danger); // 공용 상태 칩 위험 = 빨간 테두리 (C.296)
      const say = full ?? `${label} ${text}${extra ? ` · ${extra}` : ''}`;
      c.setAttribute('aria-label', say);
      c.title = say;
    },
  };
}
