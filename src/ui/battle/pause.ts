// 일시정지·앱 이탈·돌린 화면 (battleView.ts 에서 나눔, C.940)

import { GIVE_UP_TEXT } from '../../data/adventure';
import { giveUpPenaltyContent } from '../bha/expedition';
import { button, el } from '../bha/dom';
import { v2Svg } from '../bha/v2/components';
import { onHold } from '../bha/hold';
import { onAppAway } from '../bha/appAway';
import { settingsOverlay } from '../settingsView';
import { confirmDialog } from '../confirmDialog';
import { coverTutorials, registerLayer } from '../bha/overlayHost';
import { registerCancelHook } from '../bha/shortcuts';
import { battleBackHook } from '../bha/screenBack';
import type { BattleCtx } from './ctx';

/** 일시정지·앱 이탈·돌린 화면 */
export function setupPause(ctx: BattleCtx): void {
  const { s, opts, tray, stop, halted, pauseBtn, app, quit, showOverlay, hideOverlay, ovMark, syncPausedLook } = ctx;
  // ── 일시정지 ──
  /** 일시정지 창의 기기 레이어 등록을 푼다 (닫힐 때·그만둘 때) */
  let unregPause = (): void => undefined;
  const setPaused = (on: boolean) => {
    if (s.status !== 'playing' || ctx.overlayOpen) return;
    ctx.paused = on;
    ctx.attack.setPaused(halted());
    pauseBtn.replaceChildren(v2Svg(on ? 'i-play' : 'i-pause'));
    pauseBtn.setAttribute('aria-label', on ? '계속' : '일시정지');
    tray.root.classList.toggle('is-paused', on);
    syncPausedLook();
    unregPause();
    if (!on) return hideOverlay();
    // C.170 (GDD 100장 #7·#41): 버튼 한 줄 [계속][설정][그만두기] — 도움말은 머리 ? 아이콘. 뒤로(◀)·Esc = 계속 (기기 레이어로 등록)
    const inner = el('div', 'bha-battle-ov');
    const actions = el('div', 'bha-battle-ov__actions bha-battle-ov__actions--row');
    actions.append(button({ label: '계속', variant: 'primary', icon: 'i-play', onClick: () => setPaused(false) }));
    actions.append(button({ label: '설정', icon: 'i-settings', onClick: () => {
      if (ctx.overlayOpen) return;
      ctx.overlayOpen = true; // 설정 레이어가 열려 있는 동안도 전투는 멈춰 있다
      settingsOverlay(() => (ctx.overlayOpen = false));
    } }));
    if (opts.onQuit) actions.append(button({ label: '그만두기', variant: 'danger', icon: 'i-quit', onClick: () => quit(() => unregPause()) }));
    // C.172 (GDD 100장 v5.220): 원정 전투는 [귀환] — 걷기 중간 귀환과 같은 확인 창(기본 선택 = 귀환하기), 아니요면 일시정지 그대로
    // 도중 귀환이 없는 모험 전투 (C.862): [귀환] 자리에 [포기] — 같은 크기·위치. 확인 창 문구 provisional
    if (opts.onGiveUp) actions.append(button({ label: '포기', icon: 'i-quit', onClick: () => {
      if (ctx.overlayOpen) return;
      ctx.overlayOpen = true;
      // 문구 = 데이터 giveUp.json (C.878, provisional) + 컨디션 패널티 미리 보기
      confirmDialog({
        title: GIVE_UP_TEXT.title,
        body: GIVE_UP_TEXT.body,
        ...giveUpPenaltyContent(opts.giveUpCondition ?? 0),
        yes: GIVE_UP_TEXT.yes,
        no: GIVE_UP_TEXT.noBattle,
        focusNo: true,
        onYes: () => {
          ctx.overlayOpen = false;
          unregPause();
          stop();
          opts.onGiveUp?.();
        },
        onNo: () => (ctx.overlayOpen = false),
      });
    } }));
    if (opts.onReturn) actions.append(button({ label: '귀환', icon: 'i-return', onClick: () => {
      if (ctx.overlayOpen) return;
      ctx.overlayOpen = true;
      confirmDialog({
        title: '지금 귀환',
        body: opts.returnBody ?? '이 전투는 패배로 치지 않습니다. 이번 바퀴 완주 보상은 없습니다.',
        yes: '귀환하기',
        no: '계속 싸우기',
        onYes: () => {
          ctx.overlayOpen = false;
          unregPause();
          stop();
          opts.onReturn?.();
        },
        onNo: () => (ctx.overlayOpen = false),
      });
    } }));
    inner.append(ovMark('i-pause'), el('h2', 'bha-battle-ov__title', '일시정지'), actions); // 설명 줄 삭제 (C.704, 사용자 2026-12-08 "이거 설명 뺴고")
    // 튜토리얼 카드·강조 틀은 일시정지 창이 열려 있는 동안 숨는다 — [계속]/[설정]이 가리지 않게, [계속]이면 같은 단계 카드가 다시 뜬다 (GDD 194장 1·2)
    const ov = showOverlay(inner);
    const uncover = coverTutorials(ov);
    const off = registerLayer(ov, () => setPaused(false));
    unregPause = () => {
      unregPause = () => undefined;
      off();
      uncover();
    };
  };
  pauseBtn.onclick = () => setPaused(!ctx.paused);
  // 뒤로(◀·Esc·폰 뒤로) = 일시정지 (C.176, GDD 104장 7: 잠긴 화면에서 처음 화면 확인 대신). 일시정지 창이 열리면 그 창의 뒤로 = 계속
  // C.489: 화면을 떠난 전투(stop 없이 바꿔 끼움)는 멈추고 등록을 지운다 — 옛 코드는 뒤로를 계속 삼켜 수련장 입구에서 다시 못 나갔다
  registerCancelHook(battleBackHook({
    connected: () => app.isConnected,
    stopped: () => ctx.stopped,
    stop,
    busy: () => ctx.paused || ctx.overlayOpen || s.status !== 'playing',
    pause: () => setPaused(true),
    ...(opts.emptyFoe?.back ? { leave: opts.emptyFoe.back } : {}), // 수련장 빈 적 자리 뒤로 = 방 (C.534)
  }), { button: true, alive: () => app.isConnected });
  // 처음 화면 복귀 확인창(Q-3)이 열리면 전투를 멈추고, 아니요로 닫히면 우리가 멈춘 것만 풀어 준다
  let heldByApp = false;
  ctx.unhold = onHold((sig) => {
    if (!app.isConnected || ctx.stopped) return stop();
    if (sig === 'hold') {
      if (!ctx.paused && !ctx.overlayOpen && s.status === 'playing') {
        setPaused(true);
        heldByApp = true;
      }
    } else if (sig === 'release') {
      if (heldByApp && ctx.paused) setPaused(false);
      heldByApp = false;
    } else {
      stop();
      ctx.tutorial?.dismiss(); // 튜토리얼은 본 것으로 치지 않는다 (다음 첫 전투에서 다시)
      ctx.tutorial = null;
      ctx.scriptCard?.dismiss();
      ctx.scriptCard = null;
    }
  });
  // 앱 이탈 (GDD 119장 2): 홈키·앱 전환이면 일시정지 창을 띄운다. 돌아와도 자동으로 풀지 않는다(사용자가 [계속]).
  // 조우 연출·도움말이 덮고 있어 지금 못 멈추면 돌아왔을 때 멈춘다
  let awayPause = false;
  ctx.unaway = onAppAway((away) => {
    if (ctx.stopped || !app.isConnected) return ctx.unaway();
    if (s.status !== 'playing') return;
    const canPause = !ctx.paused && !ctx.overlayOpen;
    if (away) {
      if (canPause) setPaused(true);
      else awayPause = !ctx.paused; // 덮개가 닫힌 뒤 돌아오면 멈춘다
      return;
    }
    if (awayPause && canPause) setPaused(true);
    awayPause = false;
  });
}
