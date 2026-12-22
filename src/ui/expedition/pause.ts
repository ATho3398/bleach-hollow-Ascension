// 일시정지 창·모험 중단·가방 버튼 (expeditionView.ts 에서 나눔, C.940)

import { GIVE_UP_TEXT } from '../../data/adventure';
import { abortExpedition, canReturnMidway, canGiveUpMidway, giveUpConditionLoss, canAbort, chooseReturn, setBranchAuto, setBranchAutoBlocks, branchAutoBlocksOn } from '../../engine/expedition';
import { button, el, icon, mountApp } from '../bha/dom';
import { autoRunVeil } from '../autoAbsorbView';
import { confirmDialog } from '../confirmDialog';
import { RAID_RETURN_TEXT } from '../labels';
import { giveUpPenaltyContent } from '../bha/expedition';
import { coverTutorials, registerLayer } from '../bha/overlayHost';
import type { ExpeditionCtx } from './ctx';

/** 일시정지 창·모험 중단·가방 버튼 */
export function setupPause(ctx: ExpeditionCtx): void {
  const { exp, h, root, clock, helpBtn, condChip, fullChip, riskChip, hpBox, slotsLine, chips, sceneWrap, banner } = ctx;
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
    ctx.paused = false;
    ctx.resumeClock();
    ctx.render();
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
          if (ctx.dead || exp.phase !== 'nest-choice') return;
          closePause();
          chooseReturn(exp);
          ctx.dispose();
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
        : { title: '지금 귀환', body: exp.raid ? RAID_RETURN_TEXT : '이번 바퀴 완주 보상은 없습니다', yes: '귀환하기', no: '계속 가기' }),
      onYes: () => {
        if (ctx.dead || !canAbort(exp)) return;
        closePause();
        abortExpedition(exp);
        ctx.dispose();
        h.onEnded();
      },
    });
  };
  const openPause = (): void => {
    if (pauseOv || ctx.dead) return;
    ctx.paused = true;
    ctx.resumeClock();
    ctx.render();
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
    if (!h.openBag || ctx.dead || !(exp.phase === 'moving' || exp.phase === 'rest')) return;
    const wasPaused = ctx.paused;
    ctx.paused = true;
    ctx.resumeClock();
    ctx.render();
    h.openBag(() => {
      ctx.paused = wasPaused;
      ctx.resumeClock();
      ctx.render();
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
    // 보물 상자 연출(다가옴·때리기·열림)은 같은 시계로 이어진다 — 지우면 결과 창이 영영 안 뜬다. 결과 창이 뜬 뒤에만 지운다
    if (exp.phase === 'nest-choice' || (exp.phase === 'event' && (ctx.chest === null || ctx.chest === 'result'))) clock.cancel(); // 걸어 둔 자동 고르기를 지운다 — 창이 떠서 사람이 고른다 (C.732)
    h.onSave();
    ctx.render();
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
    const wasPaused = ctx.paused;
    ctx.paused = true;
    ctx.resumeClock();
    h.openHelp(() => {
      ctx.paused = wasPaused;
      ctx.resumeClock();
      ctx.render();
    });
  };

  Object.assign(ctx, { pauseBtn, closePause, syncAbortBtn, bagBtn, mazeHud, sheetBox, veil, autoFade, main } satisfies Partial<ExpeditionCtx>);
}
