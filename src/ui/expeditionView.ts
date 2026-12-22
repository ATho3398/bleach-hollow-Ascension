// 원정 화면 (GDD 1장, 2-1, 6장, 17-1): 캐릭터가 왼쪽을 향해 걷는 화면 + 위에 얹는 상태 줄·조우 알림, 둥지 칸에서 귀환 선택·타일 배치 팝업. (U-4 → R-1)
// 시간(칸당 5초, 1x/2x/4x)은 여기서 돌리고, 규칙은 engine/expedition 이 정한다. 12칸 길·칸 번호·바퀴는 엔진 안에만 있고 걷는 화면에는 보이지 않는다.
// 화면 DOM 은 한 번 만들고 상태가 바뀔 때마다 제자리에서 고친다.
// 본문은 src/ui/expedition/ 에 구역별로 나뉘어 있다 (C.940 — docs/code-map.md).
import type { ExpeditionState } from '../engine/expedition';
import type { FactionConfig } from '../engine/faction';
import { setupChest } from './expedition/chest';
import { setupClock } from './expedition/clock';
import type { ExpeditionCtx } from './expedition/ctx';
import { setupHud } from './expedition/hud';
import type { ExpeditionViewHandlers } from './expedition/options';
import { setupPaint } from './expedition/paint';
import { setupPause } from './expedition/pause';
import { setupSheets } from './expedition/sheets';
import { startExpedition } from './expedition/start';
import { setupSteps } from './expedition/steps';

export { setSpeed, type ExpeditionViewHandlers } from './expedition/options';

export function expeditionView(root: HTMLElement, faction: FactionConfig, exp: ExpeditionState, h: ExpeditionViewHandlers, startMsg = ''): void {
  const ctx = { root, faction, exp, h, startMsg } as ExpeditionCtx; // 나머지는 아래 setup* 이 차례로 채운다
  // 화면을 만들고 이벤트를 거는 순서 = 적힌 차례 — 바꾸지 않는다
  setupClock(ctx);
  setupSteps(ctx);
  setupHud(ctx);
  setupPause(ctx);
  setupPaint(ctx);
  setupSheets(ctx);
  setupChest(ctx);
  startExpedition(ctx);
}
