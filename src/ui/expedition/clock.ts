// 걷기 시계·멈춤·전투로 넘어감·귀환/계속 (expeditionView.ts 에서 나눔, C.940)

import { fullnessOf } from '../bha/fullness';
import { tileName } from '../../data/tiles';
import { autoNestChoice, botEventChoice, isStageLapEnd, chooseContinue, chooseReturn, finishRest, hpFractionOf, resolveEvent, type PendingBattle } from '../../engine/expedition';
import { isTestMode } from '../testMode';
import { isAppAway, onAppAway } from '../bha/appAway';
import { WATCHDOG_POLL_MS, watchdogAction } from '../bha/expedition';
import { createExpClock, monoNow } from '../bha/expClock';
import { floatEl } from '../bha/battle';
import { ACTION_FILL_MS, tween } from '../bha/actionFx';
import { blinkGauges, changedKeys } from '../bha/gaugeBlink';
import { loadPixelFx, type PixelFxSheet } from '../bha/pixelFx';
import { speed, EX, PX, AUTO_PICK_MS } from './options';
import type { ExpeditionCtx } from './ctx';

/** 걷기 시계·멈춤·전투로 넘어감·귀환/계속 */
export function setupClock(ctx: ExpeditionCtx): void {
  const { exp, startMsg, faction, h } = ctx;
  if (isTestMode()) (window as unknown as { __bhaExp?: unknown }).__bhaExp = exp; // 테스트 모드 점검용 (전투 __bhaCombat 와 같은 자리)
  ctx.paused = false;
  ctx.msg = startMsg;
  const tn = (id: string) => tileName(id, faction.id);

  /** 처음 화면 복귀 확인창(Q-3)·세로 전환이 열려 있으면 true: 시간이 멈춘다. dead = 이 화면을 떠났다(전투·결과로 넘어감). away = 폭주(호로화) 연출이 덮고 있다 */
  ctx.held = false;
  ctx.dead = false;
  ctx.away = false;
  /** 보물 상자 (GDD 6-17 v6.347): 'come' 다가옴 · 'strike' 때림 · 'open' 열림 · 'result' 결과 바둑판. null = 상자 없음 */
  ctx.chest = null;
  ctx.chestSteady = false;
  /** 상자를 때릴 때 타격 이펙트 (전투 타격과 같은 도트 시트 hit-spark — 받기 전이면 건너뜀) */
  ctx.sparkSheet = null;
  void loadPixelFx('hit-spark').then((sh) => (ctx.sparkSheet = sh));
  /** 튜토리얼 갈림길 안내를 이 화면에서 이미 띄웠다 (C.617 — 저장 상태 없음, 흡수 안내 first-absorb 와 같은 방식) */
  ctx.junctionGuided = false;
  // 다음 할 일(한 칸 이동·전투 진입·휴식 끝)은 시계가 들고 있다: 일시정지·도움말은 남은 시간만 다시 셈하고 할 일을 지우지 않는다 (19-1)
  const clock = createExpClock({ speed: () => speed, blocked: () => ctx.paused || ctx.held || ctx.dead || ctx.away || isAppAway() }); // 앱 이탈도 멈춤 (GDD 119장 2)
  const stepMs = EX.secondsPerTile * 1000;

  /** 한 칸 이동을 새로 예약 */
  function nextStep(): void {
    if (exp.phase === 'moving') clock.set('step', stepMs, ctx.tick);
    else clock.cancel();
  }

  /** 배속·일시정지·멈춤이 바뀐 뒤: 들고 있는 일을 남은 시간으로 다시 건다. 지금 단계에 맞는 일이 없으면 만든다 */
  function resumeClock(): void {
    if (ctx.dead) return;
    const want = exp.phase === 'moving' ? 'step' : exp.phase === 'battle' || exp.phase === 'rest' ? 'phase' : null;
    if (want && clock.pending() !== want) {
      if (exp.phase === 'moving') clock.set('step', stepMs, ctx.tick);
      else if (exp.phase === 'battle') clock.set('phase', 0, enterBattle);
      else clock.set('phase', PX.restTimeTiles * EX.restSecondsPerTile * 1000, endRest);
    } else clock.rearm();
  }

  // ── 감시 타이머 (19-1 안전장치): 조우 뒤 멈추지 않은 시간이 ENCOUNTER_WATCHDOG_MS 를 넘도록 전투가 안 열리면 바로 진입,
  //    할 일이 사라졌거나 타이머가 안 걸려 있으면 다시 건다 ──
  ctx.encounterWait = 0;
  ctx.lastWatch = monoNow();
  const watch = setInterval(() => {
    const t = monoNow();
    const dt = Math.max(0, t - ctx.lastWatch); // C.139: 단조 시계 + 음수 방어
    ctx.lastWatch = t;
    if (ctx.dead) return clearInterval(watch);
    if (ctx.away || isAppAway()) return;
    if (!ctx.main.isConnected) return dispose();
    const blocked = ctx.paused || ctx.held;
    if (exp.phase === 'battle' && !blocked) ctx.encounterWait += dt;
    const act = watchdogAction({ phase: exp.phase, blocked, pending: clock.pending(), armed: clock.armed(), encounterWaitMs: ctx.encounterWait });
    if (act === 'enter-battle') enterBattle();
    else if (act === 'resume') resumeClock();
  }, WATCHDOG_POLL_MS);

  /** C.139 (GDD 88장 4): 화면 종료(전투로·끝·취소·귀환·떠남) 때 한 곳에서 시계·감시·hold 구독을 모두 푼다 */
  ctx.unhold = (): void => undefined;
  // 앱 이탈 (GDD 119장 2): 떠나면 남은 시간을 셈해 멈추고, 돌아오면 그 남은 시간부터 그대로 이어 간다 (몰아서 진행하지 않는다)
  const unaway = onAppAway(() => {
    if (ctx.dead) return;
    resumeClock();
  });
  function dispose(): void {
    ctx.dead = true;
    ctx.closePause();
    clock.cancel();
    clearInterval(watch);
    ctx.unhold();
    unaway();
  }

  ctx.battleRef = exp.phase === 'battle' ? exp.pending ?? null : null;
  function enterBattle(): void {
    if (ctx.dead || exp.phase !== 'battle') return;
    dispose();
    h.onBattle(ctx.battleRef ?? exp.pending!);
  }

  function endRest(): void {
    if (exp.phase !== 'rest') return;
    const spring = exp.restSpring === true;
    const before = { full: fullnessOf(exp.hunger, PX.hungerMax), cond: exp.condition, risk: exp.risk, hp: hpFractionOf(exp) };
    finishRest(exp);
    ctx.restArrived = false;
    ctx.ahead.leave(); // 쉬던 장소가 뒤로 흘러간다 (GDD 128장 3)
    h.onSave();
    // 바뀐 값(오름·내림 — 온천 칸 리스크 내림 포함)의 판 막대·아이콘만 깜빡임 (GDD 208장 3·4)
    const blink = changedKeys({ hunger: before.full, cond: before.cond, risk: before.risk, hp: before.hp }, { hunger: fullnessOf(exp.hunger, PX.hungerMax), cond: exp.condition, risk: exp.risk, hp: hpFractionOf(exp) });
    blinkGauges(ctx.meters, blink);
    blinkGauges(ctx.hpBox, blink);
    if (spring) {
      // 줄어드는 값(리스크)은 예전처럼 떠오르는 숫자 (C.176, GDD 106장 2 · 201장 5)
      const fx = floatEl('heal', `${faction.riskGaugeName} −${Math.round(before.risk - exp.risk)}`, { left: 50, top: 8 });
      fx.classList.add('bha-walker__healnum', 'is-spring');
      fx.addEventListener('animationend', () => fx.remove());
      ctx.walk.walker.append(fx);
    } else {
      // 오른 값은 숫자 대신 왼쪽 위 판·발밑 체력 막대가 이전 값 → 새 값으로 차오른다 (GDD 201장 3, 줄어든 값은 바로 새 값)
      const to = { full: fullnessOf(exp.hunger, PX.hungerMax), cond: exp.condition, hp: hpFractionOf(exp) };
      const from = { full: Math.min(before.full, to.full), cond: Math.min(before.cond, to.cond), hp: Math.min(before.hp, to.hp) };
      if (from.full < to.full || from.cond < to.cond || from.hp < to.hp) {
        tween(ACTION_FILL_MS, (t) => {
          ctx.fillOver = t >= 1 ? null : { full: from.full + (to.full - from.full) * t, cond: from.cond + (to.cond - from.cond) * t, hp: from.hp + (to.hp - from.hp) * t };
          if (!ctx.dead) ctx.paintMeters();
        }, undefined, false);
      }
    }
    ctx.msg = spring ? `${faction.riskGaugeName}이(가) 가라앉았습니다` : `${faction.fullnessName}·컨디션이 회복됐습니다`;
    ctx.render();
    nextStep();
    autoChoose(); // 미로 휴식 칸 = 귀환/계속 창 — 자동 진행이면 창 없이 고른다 (C.732)
  }

  // ── 자동 진행 중 고르기 창 (GDD 6-17 자동, C.732 — 사용자 2026-12-08 "휴식만나니까 자동 적용 안됨"): 휴식 칸·체크포인트 '귀환할까?' 창과 이벤트 창을 띄우지 않고
  //    잠깐 뒤 저절로 고른다 — 귀환/계속 = 체력 기준(autoNestChoice), 이벤트 = 밸런스 봇과 같은 선택(botEventChoice). 보물 상자는 상자 연출이 따로 저절로 닫힌다(C.703)
  function autoChoose(): void {
    if (ctx.dead || !exp.branch?.auto) return;
    if (exp.phase === 'nest-choice') clock.set('phase', AUTO_PICK_MS, () => {
      if (ctx.dead || exp.phase !== 'nest-choice' || !exp.branch?.auto) return ctx.render();
      if (autoNestChoice(exp) === 'return') doReturn();
      else doContinue();
    });
    else if (exp.phase === 'event' && exp.eventPending && !ctx.isChestEvent()) clock.set('phase', AUTO_PICK_MS, () => {
      if (ctx.dead || exp.phase !== 'event' || !exp.branch?.auto) return ctx.render();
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
    ctx.paused = false;
    ctx.msg = lapEnd ? `${ctx.lapText(exp.stage?.run ?? 1)} 출발!` : '다시 출발!';
    ctx.render();
    nextStep();
  }

  /** 이벤트 창 선택 (창 버튼 · 뒤로 · 자동 진행) */
  function pickEvent(choice: number | null): void {
    const r = resolveEvent(exp, choice);
    if (!r.ok) {
      ctx.eventNote = r.reason;
      ctx.render();
      return;
    }
    ctx.msg = r.text;
    ctx.eventNote = '';
    h.onSave();
    ctx.render();
    nextStep();
  }

  Object.assign(ctx, { tn, clock, stepMs, nextStep, resumeClock, dispose, enterBattle, endRest, autoChoose, doReturn, doContinue, pickEvent } satisfies Partial<ExpeditionCtx>);
}
