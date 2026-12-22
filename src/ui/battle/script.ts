// 덮개 창·전투 튜토리얼 각본·안내 카드·블록 줄 뒤집기 (battleView.ts 에서 나눔, C.936)

import { type Block, type CombatInput, scriptAck, scriptPrompt, scriptStep, scriptWaitOf, SCRIPT_STAGES, evoSpecialOf, evoExecLinesOf, evoSpecialOffReason } from '../../engine/combat';
import { evoText, fillEvoText } from '../../data/evolution/uniques';
import { SCRIPT_SCENES } from '../../data/help';
import { el, icon } from '../bha/dom';
import { helpOverlay } from '../helpView';
import { tutorialOverlay, type TutorialHandle } from '../tutorialOverlay';
import { cellsInScreenOrder, loadTrayFlip, TRAY_FLIP_CLASS, TRAY_FLIP_EVENT } from '../trayFlip';
import { safeStorage } from './text';
import type { BattleCtx } from './ctx';

/** 덮개 창·전투 튜토리얼 각본·안내 카드·블록 줄 뒤집기 */
export function setupScript(ctx: BattleCtx): void {
  const { s, faction, opts, bf, labels, p, tray, libBtn, guardBtn, itemBtn, gearBtn, pauseBtn, helpBtn, app } = ctx;
  // ── 오버레이 (조우 · 일시정지 · 결과) ──
  ctx.overlayEl = null;
  const showOverlay = (inner: HTMLElement): HTMLElement => {
    ctx.overlayEl?.remove();
    const ov = el('div', 'bha-overlay bha-overlay--in-app');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    const ovTitle = inner.querySelector('h2');
    if (ovTitle) {
      ovTitle.id = 'bha-battle-ov-title';
      ov.setAttribute('aria-labelledby', ovTitle.id);
    }
    ov.append(inner);
    app.append(ov);
    ctx.overlayEl = ov;
    return ov;
  };
  const hideOverlay = () => {
    ctx.overlayEl?.remove();
    ctx.overlayEl = null;
  };
  const ovMark = (iconId: string, color?: string) => {
    const m = el('span', 'bha-battle-ov__mark');
    m.append(icon(iconId));
    if (color) m.style.color = color;
    return m;
  };

  // ── 튜토리얼·도움말 ──
  ctx.tutorial = null;
  let tutorialPractice = false;
  /** 첫 전투에 저절로 뜬 튜토리얼이면 true — 회색 덮개·멈춘 화면 모습 없이 (GDD 129-1). 도움말 다시 보기는 false */
  let tutorialAuto = false;
  // 각본 전투 카드는 멈춰 있어도 화면을 흐리게 하지 않는다 (GDD 129장 3)
  const syncPausedLook = () => app.classList.toggle('is-paused', ctx.paused || (ctx.tutorialOpen && !tutorialPractice && !tutorialAuto));

  // ── 각본 전투 (첫 원정 첫 전투, GDD 123장 5, C.199): 엔진 각본(engine/combat/script)이 멈춰 기다리면 설명 카드를 띄운다.
  // 설명 카드(ack) = 전투 멈춤 + [다음](✓), 막기·블록 카드 = 전투 시간은 멈춘 채 그 버튼만 누를 수 있다 (기기 ▲▼ 도 그 대상만)
  const scripted = !!s.script;
  /** 카드 닫힘 → 행동까지 빈 화면 (GDD 129-2 1 "한 0.5초") */
  const SCRIPT_ACT_DELAY_MS = 500;
  ctx.scriptReady = false;
  ctx.scriptCard = null;
  let scriptCardStage: string | null = null;
  let scriptAckOpen = false;
  /** 설명 카드가 뜨는 단계 (단계 글자 "튜토리얼 n / 7") */
  const SCRIPT_CARDS: readonly string[] = SCRIPT_STAGES.filter((x) => !!SCRIPT_SCENES[x]);
  const scriptHold = (): boolean => !!s.script && scriptPrompt(s) !== null;
  /** 각본 행동 단계(막기·블록)에서 누른 입력 (GDD 129-2 1): 카드를 먼저 닫고 SCRIPT_ACT_DELAY_MS 빈 화면(전투 멈춘 채) 뒤에 엔진에 넣는다 */
  ctx.scriptPending = null;
  /** 각본 행동 입력이 방금 들어갔다 (GDD 224장 2): 이 프레임에 시작한 모션과 엔진 시계를 같은 출발점에 — 멈춰 있던 동안의 프레임 시간을 더하지 않고 연출도 바로 푼다 */
  ctx.scriptResumed = 0;
  /** 누른 입력이 지금 기다리는 행동과 맞는가 (막기 = guard, 블록 = use) — 맞지 않는 누름은 카드를 닫지 않는다 */
  const scriptWants = (x: CombatInput): boolean => {
    const pr = scriptPrompt(s);
    return !!pr && pr.wait !== 'ack' && pr.wait === x.type;
  };
  /** 각본 행동 입력 처리 (프레임마다): 맞는 입력이 오면 카드 닫기 → 0.5초 뒤 엔진. 받아들여지지 않으면 카드를 다시 띄운다 */
  const pumpScriptInput = (now: number): void => {
    if (!ctx.scriptPending) {
      const input = ctx.queue.find(scriptWants);
      ctx.queue.length = 0;
      if (!input) return;
      const pr = scriptPrompt(s)!;
      ctx.scriptPending = { input, at: now + SCRIPT_ACT_DELAY_MS, stage: pr.stage };
      scriptCardStage = `act:${pr.stage}`; // 닫힘(onFinish)이 다음 카드를 띄우지 않게
      ctx.scriptCard?.dismiss();
      ctx.scriptCard = null;
      return;
    }
    ctx.queue.length = 0;
    if (now < ctx.scriptPending.at) return;
    const { input, stage } = ctx.scriptPending;
    ctx.scriptPending = null;
    const ok = scriptPrompt(s)?.stage === stage && scriptStep(s, input)[0] === true;
    if (ok) ctx.scriptResumed = 2; // 이번 프레임 + 다음 프레임: 새 연출은 다음 프레임부터 시간이 흐른다(실측 C.367 — 안 그러면 피해가 1프레임 먼저)
    if (!ok && scriptCardStage === `act:${stage}`) scriptCardStage = null; // 안 됐으면 같은 카드를 다시
    syncScript();
    ctx.drawHud();
    ctx.drawTray();
  };
  const syncScript = (): void => {
    if (!scripted || !ctx.scriptReady || ctx.scriptPending) return; // 행동 입력을 기다리는 0.5초 동안은 카드를 다시 띄우지 않는다
    const pr = s.status === 'playing' ? scriptPrompt(s) : null;
    const id = pr?.stage ?? null;
    if (id === scriptCardStage) return;
    ctx.scriptCard?.dismiss();
    ctx.scriptCard = null;
    scriptCardStage = id;
    if (scriptAckOpen) ctx.overlayOpen = false;
    scriptAckOpen = false;
    const scene = pr ? SCRIPT_SCENES[pr.stage] : undefined;
    if (!pr || !scene) {
      syncPausedLook();
      return;
    }
    const ack = pr.wait === 'ack';
    scriptAckOpen = ack;
    if (ack) ctx.overlayOpen = true;
    syncPausedLook();
    ctx.scriptCard = tutorialOverlay(faction, {
      scenes: [scene],
      name: 'script',
      vars: scriptVars,
      pauseLabel: ack ? '튜토리얼 중 — 전투 멈춤' : null,
      finishLabel: '다음',
      script: { step: scriptStepOf(pr.stage), waitFor: pr.wait === 'guard' ? '[data-sc="guard"]' : pr.wait === 'use' ? '[data-sc^="block."]' : pr.wait === 'liberate' ? '[data-sc="liberate"]' : undefined, onPrev: ack ? scriptBackFrom(pr.stage, pr.stage) : undefined },
      onFinish: (status) => {
        if (scriptCardStage !== id) return;
        ctx.scriptCard = null;
        scriptCardStage = null;
        if (scriptAckOpen) ctx.overlayOpen = false;
        scriptAckOpen = false;
        if (status === 'completed' && ack) scriptAck(s);
        syncScript();
        ctx.drawHud();
        ctx.drawTray();
      },
    });
  };
  /** 각본 카드 자리표시자: {libName} = 지금 쓰는 해방 이름(영력 해방 / 레스렉시온 — 종족 설정) (GDD 241-B 1) */
  // {libFullName} = 진화 뒤 해방 이름(레스렉시온 / 만해 — 종족 설정 liberation.name). GDD 243장 9 보충: 공격 속도는 그때만 오른다
  /** 꺼진 진화체 특수 블록 안내 한 줄 (C.508 점검C 8): 처형선 0 = 데이터 offNote(켜는 법), 강적·보스·선 위 = 공통 문구. 켜져 있으면 '' */
  const evoOffNote = (b: Block): string => {
    const why = evoSpecialOffReason(s, b);
    if (!why) return '';
    if (why === 'elite') return '강적·보스에게는 쓸 수 없습니다';
    if (why === 'above') return `적 체력이 블록 처형선(${Math.round(evoExecLinesOf(s).block * 100)}%) 아래로 내려가면 켜집니다`;
    const note = evoText(evoSpecialOf(p, b.traitId)?.offNote, bf.id);
    if (why === 'need') return note && p.evo ? fillEvoText(note, p.evo.nums) : '아직 쓸 수 없습니다'; // C.515 데이터 조건(추파카브라 '저장돼야')
    return note && p.evo ? fillEvoText(note, p.evo.nums) : '블록 처형선이 0%라 꺼져 있습니다';
  };
  // {ascName} = 레스렉시온/만해를 여는 승급 이름(아란칼화 / 만해 구상화 — 종족 설정 ascension.name, C.522 점검D TOP 8)
  const scriptVars = { libName: labels.liberation.name, libFullName: bf.liberation.name, ascName: bf.ascension.name };
  const scriptStepOf = (stage: string): string => `튜토리얼 ${SCRIPT_CARDS.indexOf(stage) + 1} / ${SCRIPT_CARDS.length}`;
  /** 앞(-1)·뒤(+1) 설명 카드(ack) — 막기·블록을 기다리는 카드는 건너뛴다 (GDD 229장 1) */
  const scriptAckNear = (stage: string, dir: -1 | 1): string | null => {
    for (let i = SCRIPT_CARDS.indexOf(stage) + dir; i >= 0 && i < SCRIPT_CARDS.length; i += dir) if (scriptWaitOf(SCRIPT_CARDS[i]!) === 'ack') return SCRIPT_CARDS[i]!;
    return null;
  };
  /** [이전] 동작: 앞 설명 카드가 있으면 그 글을 다시 띄우는 함수 (없으면 undefined = [이전] 없음). cur = 지금 전투가 기다리는 단계 */
  const scriptBackFrom = (stage: string, cur: string): (() => void) | undefined => {
    const back = scriptAckNear(stage, -1);
    return back ? () => scriptReview(back, cur) : undefined;
  };
  /**
   * 각본 전투 [이전] (GDD 229장 1): 앞 설명 카드의 글만 다시 보여 준다 — 전투 상태(엔진 각본 단계)는 멈춘 그대로.
   * [다음]은 다음 설명 카드로, 지금 단계까지 오면 지금 카드를 다시 띄운다. 지금 카드가 설명 카드일 때만 [이전]이 있어 전투는 내내 멈춰 있다
   */
  const scriptReview = (stage: string, cur: string): void => {
    const scene = SCRIPT_SCENES[stage];
    if (!scene || scriptCardStage !== cur) return;
    ctx.scriptCard = tutorialOverlay(faction, {
      scenes: [scene],
      name: 'script',
      vars: scriptVars,
      pauseLabel: '튜토리얼 중 — 전투 멈춤',
      finishLabel: '다음',
      script: { step: scriptStepOf(stage), onPrev: scriptBackFrom(stage, cur) },
      onFinish: (status) => {
        if (scriptCardStage !== cur) return;
        ctx.scriptCard = null;
        if (status !== 'completed') return;
        const fwd = scriptAckNear(stage, 1);
        if (fwd && SCRIPT_CARDS.indexOf(fwd) < SCRIPT_CARDS.indexOf(cur)) return scriptReview(fwd, cur);
        // 지금 카드로 돌아옴: syncScript 가 같은 단계를 새로 띄운다
        scriptCardStage = null;
        syncScript();
      },
    });
  };
  const startTutorial = (auto = false) => {
    if (ctx.tutorial) return;
    ctx.overlayOpen = true;
    ctx.tutorialOpen = true;
    tutorialAuto = auto;
    syncPausedLook();
    ctx.tutorial = tutorialOverlay(faction, {
      replay: !auto,
      // 직접 해 보기 장면: 전투가 다시 흐르고 블록 바를 만질 수 있다. 장면을 나가면 다시 멈춘다
      onPractice: (on) => {
        tutorialPractice = on;
        ctx.overlayOpen = !on;
        syncPausedLook();
      },
      onFinish: () => {
        tutorialPractice = false;
        ctx.tutorial = null;
        ctx.overlayOpen = false;
        ctx.tutorialOpen = false;
        syncPausedLook();
        opts.tutorial?.onDone();
      },
    });
  };
  const openHelp = () => {
    if (ctx.overlayOpen) return;
    ctx.overlayOpen = true; // 열려 있는 동안 전투를 멈춘다
    helpOverlay(faction, { screen: 'battle', onClose: () => (ctx.overlayOpen = false), onReplayTutorial: () => { ctx.overlayOpen = false; startTutorial(false); } });
  };
  helpBtn.onclick = openHelp;
  pauseBtn.dataset.sc = 'pause';
  helpBtn.dataset.sc = 'help';
  libBtn.dataset.sc = 'liberate';
  tray.cells.forEach((c, i) => (c.dataset.sc = `block.${i + 1}`));
  // 기기 버튼 커서 (C.197, GDD 122장 3): 순서 = 머리 버튼 → 막기·소모품·장비·해방 → 블록 칸 왼쪽부터. 시작 = 첫 블록 칸(칸 1), ✓ = 'bha-press'
  // C.216 (GDD 138장 2): 칸 1 이 맨 오른쪽이라 DOM 순서를 뒤집어 ▲▼ 도 화면 왼쪽 → 오른쪽으로 (칸 자리는 grid-column 이 정한다)
  // C.541 (GDD 7절 v6.206 [블록 생성 위치 반전]): 켜면 칸 1 이 맨 왼쪽(격자 ltr) — DOM 도 칸 1 부터. 전투 중 설정에서 바꿔도 바로 따라간다
  ctx.trayFlip = loadTrayFlip(safeStorage());
  const applyTrayFlip = () => {
    tray.grid.classList.toggle(TRAY_FLIP_CLASS, ctx.trayFlip);
    tray.grid.prepend(...cellsInScreenOrder(tray.cells, ctx.trayFlip));
  };
  applyTrayFlip();
  const onTrayFlip = () => {
    if (ctx.stopped || !app.isConnected) return ctx.unflip();
    const now = loadTrayFlip(safeStorage());
    if (now === ctx.trayFlip) return;
    ctx.trayFlip = now;
    applyTrayFlip();
  };
  window.addEventListener(TRAY_FLIP_EVENT, onTrayFlip);
  ctx.unflip = () => window.removeEventListener(TRAY_FLIP_EVENT, onTrayFlip);
  for (const b of [guardBtn.root, itemBtn.root, gearBtn.root, libBtn]) b.dataset.devOrder = '1';
  tray.cells.forEach((c, i) => {
    c.dataset.devOrder = '2';
    c.dataset.devPress = '';
    c.dataset.devOff = '';
    if (i === 0) c.dataset.devStart = '';
  });

  Object.assign(ctx, { showOverlay, hideOverlay, ovMark, syncPausedLook, scripted, scriptHold, pumpScriptInput, syncScript, evoOffNote, startTutorial } satisfies Partial<BattleCtx>);
}
