// 진행 고리·승패 창·조우 띠 (맨 마지막) (battleView.ts 에서 나눔, C.940)

import { rewardGrid } from '../bha/rewardGrid';
import { BALANCE } from '../../config/balance';
import { absorbReasons } from '../../engine/absorb';
import { drainCombatEvents, elapsedSeconds, step, scriptStep } from '../../engine/combat';
import { frameTicks } from '../../engine/tutorial';
import { button, el, icon, tag } from '../bha/dom';
import { autoRunVeil } from '../autoAbsorbView';
import { playOnce, setText, hpNumbers } from '../bha/battle';
import { registerLayer } from '../bha/overlayHost';
import { asBack } from '../bha/screenBack';
import { emitFeedback, strongestCue } from '../fx';
import { playCosmeticFx } from '../bha/cosmeticFx';
import { isTestMode, testSpeedMul } from '../testMode';
import { AUTO_RESULT_MS, eventLine } from './text';
import type { BattleCtx } from './ctx';

/** 진행 고리·승패 창·조우 띠 (맨 마지막) */
export function startLoop(ctx: BattleCtx): void {
  const {
    opts, s, faction, bf, labels, p, enemy, enemyName, fx, elementChip, foeElDot, fillFoeElDot, isBoss, patternView, phaseChip, phaseText, minionChip,
    foe, units, controls, stop, halted, bar, app, showOverlay, hideOverlay, ovMark, scripted, scriptHold, pumpScriptInput, syncScript, startTutorial,
    say, cues, attack, react, drawTray, drawHud, queue, endPress, drawExecRing,
  } = ctx;
  // ── 끝: 결과 오버레이 (버튼을 누르면 다음 화면) ──
  let ended = false;
  const showResult = () => {
    const finish = () => {
      if (ended) return;
      ended = true;
      window.clearTimeout(ctx.autoResultTimer);
      ctx.releaseAutoLock();
      opts.onEnd(s);
    };
    const inner = el('div', s.status === 'won' ? 'bha-battle-ov bha-battle-ov--win' : 'bha-battle-ov bha-battle-ov--lose');
    const actions = el('div', 'bha-battle-ov__actions');
    if (s.status === 'won') {
      const canAbsorb = opts.absorb === true && absorbReasons(s).length > 0;
      // 버튼 글자는 상태가 아니라 행동으로 (GDD 100장 #42)
      const go = asBack(button({ label: canAbsorb ? `${faction.absorbActionName}하러 가기` : '계속', variant: 'primary', size: 'lg', icon: canAbsorb ? 'i-absorb' : undefined, onClick: finish })); // 뒤로 = 이 버튼 (GDD 14-4 결과 = [확인]류, C.666)
      go.append(icon('i-chevron-right'));
      actions.append(go);
      inner.append(
        ovMark('i-flag-win'),
        el('span', 'bha-battle-ov__eyebrow', `${Math.round(elapsedSeconds(s))}초`),
        el('h2', 'bha-battle-ov__title', '승리'),
        el('p', 'bha-battle-ov__sub', `${enemyName}을(를) 쓰러뜨렸습니다.`),
        ...(opts.winRewards?.length ? [(() => {
          const row = rewardGrid(opts.winRewards, { label: '얻은 것' });
          row.dataset.battle = 'win-rewards';
          return row;
        })()] : []),
        actions,
      );
    } else {
      const timeout = s.lossReason === 'timeout';
      const go = asBack(button({ label: '결과 보기', size: 'lg', onClick: finish })); // 뒤로 = 이 버튼 (C.666)
      go.append(icon('i-chevron-right'));
      actions.append(go);
      const failRun = timeout && !!opts.timeFail; // 무한 모험 시간 초과 = 모험 실패 (C.767)
      const sub = el('p', 'bha-battle-ov__sub', failRun ? '이번 모험 보상은 하나도 받지 못합니다. 체력은 그대로 돌아갑니다.' : timeout ? `남은 시간 안에 쓰러뜨리지 못했습니다. 적 체력 ${hpNumbers(s.enemy.hp, s.enemy.maxHp).now} / ${hpNumbers(s.enemy.hp, s.enemy.maxHp).max}` : s.lossReason === 'executed' ? '처형을 막지 못했습니다.' : '체력이 0이 되었습니다.'); // 처형 = 허무 적 (GDD 8-8 v6.160 ④, C.531)
      inner.append(
        ovMark(timeout ? 'i-timer' : 'i-broken', timeout ? 'var(--bha-warn)' : 'var(--bha-danger)'),
        el('span', 'bha-battle-ov__eyebrow', failRun ? '시간 초과 — 모험 실패' : timeout ? '시간 초과 패배' : s.lossReason === 'executed' ? '처형 패배' : '패배'),
        el('h2', 'bha-battle-ov__title', timeout ? '시간이 다 됐습니다' : labels.defeatState),
        sub,
        actions,
      );
    }
    showOverlay(inner);
    if (s.status === 'won') playCosmeticFx('win', inner.parentElement ?? inner); // 승리 연출 꾸밈 (GDD 25-11)
    actions.querySelector<HTMLElement>('button')?.focus();
    // 자동 진행 (C.732): 결과 창을 잠깐 보인 뒤 저절로 다음(흡수·정산) — [중지]를 누르면 타이머를 지우고 사람이 누른다
    if (ctx.autoOn) ctx.autoResultTimer = window.setTimeout(() => { if (ctx.autoOn) finish(); }, AUTO_RESULT_MS);
  };

  // ── 실시간 루프: 화면 프레임마다 쌓인 시간만큼 엔진 틱을 돌린다 (1x/2x) ──
  const tickMs = p.tickSeconds * 1000;
  // 테스트 모드(?test=1)에서만: 캡처 proof 스크립트가 상태(봉인·해방 게이지)를 만들 수 있게 전투 상태를 건넨다 (C.261). 평소에는 아무것도 없다
  if (isTestMode()) (window as unknown as { __bhaCombat?: unknown }).__bhaCombat = s;
  ctx.acc = 0;
  ctx.execAcc = () => ctx.acc;
  let fxHalted = false;
  let last = performance.now();
  const frame = (now: number) => {
    if (!app.isConnected) stop(); // 화면을 떠난 전투는 루프도 멈춘다 (C.489 — 떠난 뒤에도 돌던 루프)
    if (ctx.stopped) return;
    const dt = Math.min(250, now - last);
    last = now;
    if (s.status === 'playing') {
      const frozen = halted() || scriptHold(); // 각본 전투가 기다리는 동안도 시간이 흐르지 않는다 (C.199)
      if (frozen !== fxHalted) attack.setPaused((fxHalted = frozen));
      // 각본이 막기·블록을 기다리면 틱 없이 그 입력만 받는다
      // 각본 행동 단계 (GDD 129-2 1): 카드 닫힘 → 약 0.5초 빈 화면 → 블록 모션·적 피해 (막기도 같은 순서)
      if (scriptHold() && !halted()) {
        if (queue.length || ctx.scriptPending) pumpScriptInput(now);
      }
      const resumed = ctx.scriptResumed > 0;
      if (resumed) ctx.scriptResumed--;
      if (resumed && !(halted() || scriptHold()) && fxHalted) attack.setPaused((fxHalted = false));
      // 각본 대기에서 풀린 두 프레임은 엔진 시간을 흘리지 않는다(새 연출이 다음 프레임부터 흐르므로, C.367). 단 강공격 빔이 날아가는 중(막기 안내 동안 같이 멈춰 있던 연출)이면
      // 그 연출은 풀린 프레임부터 바로 흐르므로 엔진도 멈추기 전 몫(acc)과 이번 프레임 시간을 그대로 이어 쓴다 — 빔이 닿는 프레임 = 판정 (GDD 245장 3)
      const keep = !resumed || ctx.heavyInFlight;
      const f = frameTicks(keep ? ctx.acc : 0, keep ? dt : 0, testSpeedMul(), tickMs, halted() || scriptHold()); // 1배 고정 (GDD 62장, C.118) × 테스트 모드 속도 배율 (GDD 38-4, 평소 1)
      ctx.acc = f.acc;
      for (let n = 0; n < f.ticks && s.status === 'playing' && !scriptHold(); n++) {
        const usedBefore = s.itemUsed;
        const usesBefore = s.itemUses ?? 0;
        // 자동 진행 (C.731): 이 틱의 자동 입력을 사람 입력 뒤에 — 같은 엔진 입력이라 체인 보상·게이지가 똑같다
        const auto = opts.autoPilot && !halted() ? opts.autoPilot(s) : null;
        if (auto) queue.push(...(Array.isArray(auto) ? auto : [auto]));
        if (s.script) scriptStep(s, queue.splice(0, queue.length));
        else step(s, queue.splice(0, queue.length));
        // 소모품을 썼으면 보관 개수 −1 (GDD 108장 3번, 부르는 쪽이 세이브에 반영)
        if (opts.sharedItems ? (s.itemUses ?? 0) > usesBefore : !usedBefore && s.itemUsed) ctx.armedItem?.onUse();
      }
    }
    if (halted()) queue.length = 0;
    for (const ev of drainCombatEvents(s)) {
      const line = eventLine(ev, s, labels, bf.id);
      if (line) say(line);
      react(ev);
      if (ev.kind === 'boss-phase' && isBoss) {
        setText(phaseChip.lastElementChild as HTMLElement, phaseText());
        app.classList.add('is-boss-phase');
        playOnce(phaseChip, 'is-flash');
      }
      if (ev.kind === 'boss-element') {
        fillFoeElDot();
        playOnce(foeElDot, 'is-flash');
        showElementBand();
      }
      if (ev.kind === 'boss-summon') playOnce(minionChip, 'is-flash');
    }
    if (cues.length) {
      const c = strongestCue(cues);
      cues.length = 0;
      if (c) emitFeedback(c, fx);
    }
    drawHud();
    drawTray();
    drawExecRing();
    syncScript();
    if (s.status !== 'playing') {
      stop();
      opts.onDecided?.(s); // 결과 저장은 판정 순간 (C.510: [결과 보기] 전에 다시 켜서 패배를 무르는 구멍)
      ctx.scriptCard?.dismiss();
      ctx.scriptCard = null;
      if (scripted && s.status === 'won') {
        opts.tutorial?.onDone(); // 각본 전투를 끝냈으면 첫 전투 튜토리얼을 본 것으로 (GDD 123장 5)
        // 처치 연출 (GDD 129장 3): 슬로우 + 적이 사라진 뒤 결과 창 없이 바로 다음(흡수) 화면
        say({ role: 'cast', icon: 'i-flag-win', text: `${enemyName}을(를) 쓰러뜨렸습니다.` });
        const slow = BALANCE.provisional.tutorialScript.killSlowSeconds;
        for (const a of app.getAnimations({ subtree: true })) a.playbackRate = 0.3;
        app.classList.add('is-tutkill');
        app.style.setProperty('--bha-tutkill', `${slow}s`);
        foe.classList.add('is-vanish');
        endPress();
        window.setTimeout(() => opts.onEnd(s), slow * 1000 + 200);
        return;
      }
      if (s.status === 'lost') say({ role: 'cast', icon: 'i-broken', text: s.lossReason === 'timeout' ? '시간 제한을 넘겼습니다.' : s.lossReason === 'executed' ? '처형당했습니다.' : `${labels.defeatState}.` });
      endPress();
      if (opts.autoEnd) {
        // 테스트 모드 연속 전투 (C.457): 결과 창 없이 — 적이 사라진 뒤 바로 다음(적 설정 창)
        if (s.status === 'won') {
          app.classList.add('is-tutkill'); // 각본 처치와 같은 사라짐 (짧게)
          app.style.setProperty('--bha-tutkill', '0.6s');
          foe.classList.add('is-vanish');
        }
        window.setTimeout(() => opts.onEnd(s), 800);
        return;
      }
      if (ctx.tutorialOpen) ctx.tutorial?.close(); // 직접 해 보기 중에 끝나면 튜토리얼도 마무리
      window.setTimeout(showResult, 700);
      return;
    }
    requestAnimationFrame(frame);
  };

  drawHud();
  drawTray();
  say({ role: 'cast', icon: 'i-cast', text: `${enemyName} — 블록을 눌러 쓰고, 붙여 놓아 ${labels.chain}!` }); // 로그 첫 줄('조우!' 삭제, C.750)
  if (opts.rule) say({ role: 'cast', icon: 'i-info', text: `규칙 · ${opts.rule.name} — ${opts.rule.line}` });
  requestAnimationFrame(frame);

  // 조우 연출 (전투 시간은 멈춰 있다): 눌러서 넘기거나 잠시 뒤 사라진 다음 튜토리얼이 있으면 시작한다
  const encounter = el('div', `bha-battle-ov bha-battle-ov--encounter${opts.boss ? ' bha-battle-ov--boss' : ''}`);
  const stats = el('div', 'bha-battle-ov__stats');
  if (opts.boss) stats.append(tag('보스', 'elite'));
  else if (enemy.class === 'elite') stats.append(tag('강적', 'elite'));
  stats.append(elementChip());
  if (patternView) {
    const pc = el('span', 'bha-chip bha-chip--pattern');
    pc.append(icon(patternView.icon), patternView.label);
    stats.append(pc);
  }
  encounter.append(
    el('span', 'bha-battle-ov__eyebrow', opts.boss ? `${opts.boss.eyebrow} · ${opts.banner ?? ''}` : opts.banner ?? '전투 연습'),
    el('span', 'bha-battle-ov__line'),
    el('h2', 'bha-battle-ov__title', enemyName), // 옛 '이름 + 조우' 제목 삭제 (C.750, 사용자 2026-12-09) — 보스·일반 모두 이름만
    el('span', 'bha-battle-ov__line'),
    stats,
    ...(opts.rule ? [el('p', 'bha-small', `규칙 · ${opts.rule.name} — ${opts.rule.line}`)] : []),
  );
  // 보스 속성이 바뀔 때 이름 띠 (GDD 35장): 보스 이름 + 새 속성 칩. 잠시 전투 시간이 멈춘다
  function showElementBand(): void {
    if (ctx.overlayOpen || ctx.overlayEl || s.status !== 'playing') return;
    const band = el('div', 'bha-battle-ov bha-battle-ov--encounter bha-battle-ov--boss');
    const row = el('div', 'bha-battle-ov__stats');
    row.append(tag('속성 변화', 'elite'), elementChip());
    band.append(el('span', 'bha-battle-ov__eyebrow', opts.rule ? `규칙 · ${opts.rule.name}` : `페이즈 ${s.boss?.phase ?? 1}`), el('span', 'bha-battle-ov__line'), el('h2', 'bha-battle-ov__title', enemyName), el('span', 'bha-battle-ov__line'), row);
    ctx.overlayOpen = true;
    const ov = showOverlay(band);
    let done = false;
    let offBand = (): void => undefined;
    const close = () => {
      if (done) return;
      done = true;
      offBand();
      if (ctx.overlayEl === ov) hideOverlay();
      ctx.overlayOpen = false;
    };
    ov.addEventListener('click', close); // 누르기 시작(pointerdown)에 닫으면 이어지는 click 이 뒤 전투 버튼에 간다 (C.994)
    offBand = registerLayer(ov, close); // 뒤로 = 띠 닫기 (C.666 — 옛: 등록 안 돼 뒤로가 안내 띠만 띄웠다)
    window.setTimeout(close, 1400);
  }

  ctx.overlayOpen = true;
  const encounterOverlay = showOverlay(encounter);
  let encounterDone = false;
  // 뒤로(◀·Esc·폰 뒤로) = 조우 연출 넘기기 — 누름과 같다 (C.666, GDD 14-4 '연출 = 넘기기'. 옛: 등록 안 돼 뒤로가 안내 띠만 띄웠다)
  const offEncounter = registerLayer(encounterOverlay, () => endEncounter());
  const endEncounter = () => {
    if (encounterDone) return;
    encounterDone = true;
    offEncounter();
    hideOverlay();
    ctx.overlayOpen = false;
    if (scripted) {
      ctx.scriptReady = true;
      syncScript();
    } else if (opts.tutorial) startTutorial(true);
  };
  encounterOverlay.addEventListener('click', endEncounter);
  window.setTimeout(endEncounter, opts.boss ? 2600 : 1500); // 보스 이름 띠는 조금 더 오래

  // ── 자동 진행 잠금 (GDD 6-17 자동, C.732) ──
  // 전투 화면 전체를 덮는 투명 덮개(누름을 삼킨다) + 스킬창 위 '자동 진행 중' [중지]. 스킬창·머리 버튼·내 쪽(해방 버튼)은 inert + 흐림.
  // 기기 버튼(▲▼✓◀)·PC 단축키는 맨 위 레이어(이 덮개) 안에서만 움직이므로 [중지] 하나만 고를 수 있고, 뒤로(◀)는 아무것도 안 한다
  if (opts.autoRun) {
    const onStop = opts.autoRun.onStop;
    const lock = el('div', 'bha-battle-autolock');
    lock.dataset.autoRun = 'battle';
    // C.864 (사용자 2026-12-14 "걸을때랑 전투때 자동 진행중 창을 바꾸지 말고, 그냥 걸을 때 보여주는 자동 진행중 그거 그대로"): 걷기와 같은 창(autoRunVeil) — 어두운 막 + 가운데 창
    const blocksOf = opts.autoRun.blocks ?? (() => true);
    const veil = autoRunVeil({
      blocks: blocksOf,
      onBlocks: (on) => opts.autoRun?.onBlocks?.(on),
      onStop: () => {
        if (!ctx.autoOn) return;
        ctx.releaseAutoLock();
        window.clearTimeout(ctx.autoResultTimer);
        onStop();
        ctx.overlayEl?.querySelector<HTMLElement>('.bha-battle-ov__actions button')?.focus(); // 결과 창이 떠 있으면 사람이 누른다
      },
    });
    const stopBtn = veil.stopBtn;
    stopBtn.dataset.devStart = 'auto-run';
    lock.append(veil.root);
    const locked: HTMLElement[] = [controls, bar, units];
    for (const n of locked) n.inert = true;
    app.classList.add('is-autorun');
    app.append(lock);
    const offLock = registerLayer(lock, () => {}); // 뒤로 = 아무것도 안 함 (잠금은 [중지]로만 푼다)
    ctx.releaseAutoLock = () => {
      ctx.releaseAutoLock = () => undefined;
      ctx.autoOn = false;
      offLock();
      lock.remove();
      app.classList.remove('is-autorun');
      for (const n of locked) n.inert = false;
    };
  }
}
