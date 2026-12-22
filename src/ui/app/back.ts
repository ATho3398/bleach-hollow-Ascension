// 돌려 이어 하기·처음 화면 확인·뒤로 버튼 (app.ts 에서 나눔, C.940)

import { confirmDialog } from '../confirmDialog';
import { signalHold } from '../bha/hold';
import { IDLE, rotateStep, type RotateEvent, type RotateState } from '../bha/rotateResume';
import { coverTutorials, getOverlayHost, registerLayer } from '../bha/overlayHost';
import { button, el } from '../bha/dom';
import type { AppCtx } from './ctx';

/** 돌려 이어 하기·처음 화면 확인·뒤로 버튼 */
export function installBack(ctx: AppCtx): void {
  const { nav, dev, root } = ctx;
  // ── 세로 전환 멈춤·가로 복귀 카운트다운 (Q-3): 전투·원정 중에 세로로 돌리면 멈추고, 가로로 돌아오면 3초 뒤 이어한다 ──
  ctx.rotate = IDLE;
  let rotateCard: { layer: HTMLElement; off: () => void; text: HTMLElement; actions: HTMLElement } | null = null;
  let rotateTimer: ReturnType<typeof setInterval> | undefined;

  function rotateEvent(ev: RotateEvent): void {
    if (ctx.confirmingTitle) return; // 처음 화면 확인창이 이미 게임을 멈추고 있다
    // 승패 창이 떠 있으면 멈출 것이 없다
    const inGame = !!root.querySelector('.bha-battle, .bha-exp') && !root.querySelector('.bha-battle-ov--win, .bha-battle-ov--lose');
    const r = rotateStep(ctx.rotate, ev, inGame);
    ctx.rotate = r.state;
    if (r.effect === 'hold') signalHold('hold');
    if (r.effect === 'release') signalHold('release');
    renderRotateCard();
  }

  function renderRotateCard(): void {
    clearInterval(rotateTimer);
    rotateTimer = undefined;
    if (ctx.rotate.phase === 'idle') {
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
    const resume = button({ label: ctx.rotate.phase === 'counting' ? '지금 계속' : '계속', variant: 'primary', onClick: () => rotateEvent('resume') });
    if (ctx.rotate.phase === 'counting') {
      c.text.textContent = `가로로 돌아왔습니다. ${ctx.rotate.left}초 뒤 이어서 합니다.`;
      c.actions.replaceChildren(button({ label: '취소', variant: 'ghost', onClick: () => rotateEvent('cancel') }), resume);
      rotateTimer = setInterval(() => rotateEvent('tick'), 1000);
    } else {
      c.text.textContent = ctx.rotate.phase === 'portrait' ? '세로로 돌려서 멈췄습니다. 가로로 돌리면 3초 뒤 이어합니다.' : '멈춰 있습니다. 준비되면 [계속]을 누르세요.';
      c.actions.replaceChildren(resume);
    }
  }

  // ── 처음 화면으로 돌아가기 (Q-3): 더보기 [처음 화면]·홈에서 뒤로(GDD 124장 1) → 확인 → 저장 → 시작 화면 ──
  function askReturnToTitle(): void {
    if (ctx.confirmingTitle || nav.top?.id === 'title') return;
    ctx.confirmingTitle = true;
    signalHold('hold'); // 전투·원정은 확인창이 떠 있는 동안 멈춘다
    const inExpedition = ctx.activeExp !== null && ctx.activeExp.phase !== 'ended';
    let uncover = (): void => undefined;
    confirmDialog({
      title: '처음 화면으로',
      body: inExpedition ? '싸우던 전투는 처음부터 다시 시작합니다.' : '', // 저장·이어하기 설명 삭제 (C.720 — 검수 1208 #9), 모험 중엔 잃는 것 한 줄만
      yes: '네', no: '아니요', focusNo: true, // 기본 선택 = 아니요 (GDD 124장 1)
      onYes: () => {
        ctx.confirmingTitle = false;
        uncover();
        signalHold('leave');
        if (ctx.activeExp && ctx.activeExp.phase !== 'ended' && ctx.activeExp.phase !== 'battle') ctx.saveProgress(ctx.activeExp); // 전투 직전 상태는 이미 저장돼 있다
        else ctx.persist();
        ctx.titleScreen();
      },
      onNo: () => {
        ctx.confirmingTitle = false;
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

  Object.assign(ctx, { rotateEvent, renderRotateCard, askReturnToTitle, armBackTrap } satisfies Partial<AppCtx>);
}
