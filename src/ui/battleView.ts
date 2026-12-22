// 전투 화면 v3 (GDD 3-5, UI 디자인 U-2, R-2): 실시간 자동 전투 + 일자 8칸 스킬 블록 바. 원정과 연습이 같이 쓴다.
// 엔진 틱(0.1초)을 실시간 1배 고정으로 돌린다(배속은 C.118 에 삭제, GDD 62장). 클릭(같은 블록 위에서 누르고 뗌) = 블록 사용(붙은 같은 블록이 함께 발동해 체인).
// 블록 순서는 바꿀 수 없다(GDD 17-2): 나온 순서대로 쓴다. 클릭 판정은 여기서, 엔진은 use 결과만 받는다.
// 텍스트는 FactionConfig·데이터에서 읽고 종족 id 로 분기하지 않는다.
// 화면 모양(DOM·클래스)은 디자인 패키지 battle.html 을 따른다. 전투는 고정 틱으로 계속 갱신되므로 DOM 을 통째로 다시 만들지 않고
// 바뀐 곳만 갱신한다(블록은 uid 로 같은 요소를 계속 쓰고, 묶음·삽입 막대는 달라졌을 때만 바꾼다).
// 본문은 src/ui/battle/ 에 구역별로 나뉘어 있다 (C.935 — 어느 부분이 어느 파일인지는 docs/code-map.md).
import type { CombatState } from '../engine/combat';
import type { FactionConfig } from '../engine/faction';
import type { BattleCtx } from './battle/ctx';
import { setupField } from './battle/field';
import { setupFloats } from './battle/floats';
import { setupHud } from './battle/hud';
import { setupInput } from './battle/input';
import { startLoop } from './battle/loop';
import { setupPanel } from './battle/panel';
import { setupPause } from './battle/pause';
import { setupReact } from './battle/react';
import { setupScript } from './battle/script';
import { setupTray } from './battle/tray';
import type { BattleViewOptions } from './battle/options';

export { ITEM_URGE_HP, type BattleExit, type BattleViewBaseOptions, type BattleViewOptions } from './battle/options';
export { blockAbbr, blockName } from './battle/text';

export function battleView(root: HTMLElement, faction: FactionConfig, s: CombatState, opts: BattleViewOptions): void {
  const ctx = { root, faction, s, opts } as BattleCtx; // 나머지는 아래 setup* 이 차례로 채운다
  // 화면을 만들고 이벤트를 거는 순서 = 적힌 차례 — 바꾸지 않는다
  setupField(ctx);
  setupPanel(ctx);
  setupScript(ctx);
  setupPause(ctx);
  setupFloats(ctx);
  setupReact(ctx);
  setupTray(ctx);
  setupHud(ctx);
  setupInput(ctx);
  startLoop(ctx);
}
