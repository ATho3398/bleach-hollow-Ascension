// 뒤로 처리·첫 그리기·멈춤 신호 (맨 마지막) (expeditionView.ts 에서 나눔, C.940)

import { canReturnMidway, chooseReturn } from '../../engine/expedition';
import { confirmDialog } from '../confirmDialog';
import { onHold } from '../bha/hold';
import { onScreenBack } from '../bha/screenBack';
import { showToast } from '../bha/nest';
import type { ExpeditionCtx } from './ctx';

/** 뒤로 처리·첫 그리기·멈춤 신호 (맨 마지막) */
export function startExpedition(ctx: ExpeditionCtx): void {
  const { exp, h, pauseBtn, main } = ctx;
  // 뒤로 (GDD 128장 4, C.202 — 잠긴 원정 화면도 뒤로가 무언가 한다): 바퀴 끝 창 = 귀환 확인(기본 아니요) · 이벤트 창 = 지나가기 · 걷기 = 일시정지/재개
  onScreenBack({
    alive: () => !ctx.dead,
    mine: () => main.isConnected && !ctx.away,
    run: () => {
      if (exp.phase === 'nest-choice' && canReturnMidway(exp)) {
        confirmDialog({
          title: '지금 귀환', body: '지금 돌아가면 얻은 것을 모두 지킵니다', yes: '귀환', no: '계속 고르기', focusNo: true,
          onYes: () => {
            if (ctx.dead || exp.phase !== 'nest-choice') return;
            chooseReturn(exp);
            ctx.dispose();
            h.onEnded();
          },
        });
      } else if (exp.phase === 'event') {
        if (ctx.eventBack) ctx.eventBack();
        else if (ctx.isChestEvent()) return; // 보물 상자 연출 중: 결과 창이 뜨면 뒤로 = [확인]
        else showToast({ eyebrow: '안내', title: '둘 중 하나를 고르세요' });
      } else pauseBtn.click();
    },
  });

  ctx.render();
  ctx.resumeClock();
  if (ctx.isChestEvent()) ctx.startChest(); // 보물 상자 앞에서 다시 열린 화면(새로고침·이어하기): 조우부터 다시
  else ctx.autoChoose(); // 자동 진행 중 귀환/계속·이벤트 앞에서 다시 열린 화면 (C.732)

  let wasPaused = false;
  if (!ctx.dead) ctx.unhold = onHold((sig) => {
    if (ctx.dead || (!main.isConnected && !ctx.away)) return ctx.dispose();
    if (sig === 'hold') {
      if (ctx.held) return;
      ctx.held = true;
      wasPaused = ctx.paused;
      ctx.paused = true; // 모양도 일시정지로
      ctx.resumeClock();
      ctx.render();
    } else if (sig === 'release') {
      if (!ctx.held) return;
      ctx.held = false;
      ctx.paused = wasPaused;
      ctx.resumeClock();
      ctx.render();
    } else {
      ctx.dispose();
    }
  });
}
