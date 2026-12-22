// 튜토리얼 건너뛰기 버튼 (app.ts 에서 나눔, C.936)

import { dismissAllTutorials } from '../tutorialOverlay';
import { tutorialFinished, tutorialInProgress as tutorialRunning } from '../../game';
import { skipTutorial } from '../../tutorialSkip';
import { confirmDialog } from '../confirmDialog';
import { getOverlayHost } from '../bha/overlayHost';
import { button } from '../bha/dom';
import { tutorialDoneHere } from '../../saveSlots';
import { showToast } from '../bha/nest';
import type { AppCtx } from './ctx';

/** 튜토리얼 건너뛰기 버튼 */
export function installTutorialSkip(ctx: AppCtx): void {
  const { store, nav, root } = ctx;
  // ── 튜토리얼 건너뛰기 (GDD 13-1 v6.334 — 사용자 2026-12-02 "한 계정에서, 첫 튜토 끝내면, 그 이후로 새 슬롯으로 만들어도 튜토리얼 건너뛸 수 있게 해. 튜토리얼 건너뛰기 버튼 만들어서,
  //    건너뛰기 누르면 정말 건너뛰겠습니까? 하고, 튜토에서 얻는 보상은 그대로 주셈.", C.623): 이 기기에서 튜토리얼을 한 번 마쳤으면(슬롯 공용 기록) 새 슬롯의 튜토리얼 동안
  //    방·월드맵·온천 화면 왼쪽 아래에 [튜토리얼 건너뛰기]. 첫 모험(원정·각본 전투) 동안은 없다 — 돌아온 회복 안내 때 다시 보인다. 종족·이름·성별(세이브가 생기기 전)엔 없음
  const TUTORIAL_SKIP_SCREENS = new Set(['room', 'worldmap', 'spa']);
  ctx.tutSkipBtn = null;
  const canSkipTutorial = (): boolean => !!ctx.save && ctx.slot !== 0 && !ctx.activeExp && !ctx.save.activeExpedition && tutorialRunning(ctx.save) && !tutorialFinished(ctx.save) && tutorialDoneHere(store); // 마친 세이브에 남은 옛 안내 차례로는 안 뜬다 (C.631)
  const askSkipTutorial = (): void => void confirmDialog({
    title: '튜토리얼 건너뛰기',
    body: '정말 건너뛰겠습니까? 튜토리얼에서 얻는 것(능력치 +3·구급상자·치료제·식량 등)은 그대로 받습니다.',
    yes: '건너뛰기', no: '취소',
    onNo: () => { if (ctx.tutSkipBtn) ctx.tutSkipBtn.hidden = false; },
    onYes: () => {
      if (!ctx.save || !canSkipTutorial()) return;
      skipTutorial(ctx.save, Date.now());
      ctx.persist();
      // 떠 있던 튜토리얼 카드·강조를 치우고(가드도 같이 풀린다) 끝까지 한 방으로 다시 연다
      dismissAllTutorials(); // 기기 등록·입력 막기까지 같이 푼다 (C.682 — 옛: 카드만 문서에서 지워 뒤로가 새로 고침 전까지 막혔다)
      for (const n of document.querySelectorAll('.bha-tut')) n.remove(); // 다른 길로 그린 안내 카드(남은 것)
      for (const n of document.querySelectorAll('.bha-tut-shape')) n.classList.remove('bha-tut-shape');
      ctx.enterSlot(ctx.slot);
      showToast({ eyebrow: '튜토리얼', title: '튜토리얼을 건너뛰었습니다', meta: '튜토리얼에서 얻는 것은 모두 받았습니다.' }, 0, 3200);
    },
  });
  // 버튼은 튜토리얼 카드 레이어와 같은 곳(덮개 칸)에 그 위로 — 카드 레이어가 화면 전체를 덮어 방 안에 두면 눌리지 않는다. 확인 창이 떠 있는 동안은 숨긴다
  const tickTutorialSkip = (): void => {
    const host = getOverlayHost();
    if (!root.querySelector(':scope > .bha-stage > .bha-app') || !TUTORIAL_SKIP_SCREENS.has(nav.top?.id ?? '') || !canSkipTutorial()) {
      ctx.tutSkipBtn?.remove();
      ctx.tutSkipBtn = null;
      return;
    }
    if (ctx.tutSkipBtn && ctx.tutSkipBtn.parentElement === host) {
      host.append(ctx.tutSkipBtn); // 새로 뜬 안내 카드 레이어보다 뒤(위)에
      return;
    }
    ctx.tutSkipBtn?.remove();
    ctx.tutSkipBtn = button({ label: '튜토리얼 건너뛰기', icon: 'i-chevron-right', size: 'small', onClick: () => {
      if (ctx.tutSkipBtn) ctx.tutSkipBtn.hidden = true;
      askSkipTutorial();
    } });
    ctx.tutSkipBtn.classList.add('bha-tutskip');
    ctx.tutSkipBtn.dataset.tutSkip = ''; // 튜토리얼 입력 막기에서 빠진다 (tutorialOverlay tutorialAllows)
    host.append(ctx.tutSkipBtn);
  };
  new MutationObserver(() => tickTutorialSkip()).observe(root, { childList: true, subtree: false });
  // 안내 카드 레이어가 새로 붙으면 버튼을 그 위로 (덮개 칸 = 기기 LCD 창 또는 body)
  new MutationObserver((recs) => { if (ctx.tutSkipBtn && recs.some((r) => [...r.addedNodes].some((n) => n !== ctx.tutSkipBtn && n instanceof HTMLElement && n.classList.contains('bha-tut')))) tickTutorialSkip(); }).observe(document.body, { childList: true, subtree: true });

  Object.assign(ctx, { canSkipTutorial, tickTutorialSkip } satisfies Partial<AppCtx>);
}
