// 화면 흐름: 종족 선택 → 둥지 → 원정(12칸 길) → 전투 → 원정 결과 → 둥지. DOM/CSS 만 쓴다.
// 화면 텍스트는 FactionConfig·데이터 스킨에서 읽고, 종족 id 로 분기하지 않는다.
// 본문은 src/ui/app/ 에 구역별로 나뉘어 있다 (C.940 — 어느 화면이 어느 파일인지는 docs/code-map.md). 여기는 켜는 순서만 정한다.
import { installAdventure } from './app/adventure';
import { installAscension } from './app/ascension';
import { installBack } from './app/back';
import { installBattle } from './app/battle';
import { installBoot } from './app/boot';
import { installCloud } from './app/cloud';
import { installCore } from './app/core';
import type { AppCtx } from './app/ctx';
import { installExpedition } from './app/expedition';
import { installGrowth } from './app/growth';
import { installGuides } from './app/guides';
import { installHome } from './app/home';
import { installLife } from './app/life';
import { installRank } from './app/rank';
import { installRecover } from './app/recover';
import { installSave } from './app/save';
import { installShell } from './app/shell';
import { installSpecial } from './app/special';
import { installTestArena } from './app/testArena';
import { installTitle } from './app/title';
import { installTutorialSkip } from './app/tutorialSkip';

export function startApp(host: HTMLElement): void {
  const ctx = { host } as AppCtx; // 나머지는 아래 install* 이 채운다
  installCore(ctx);
  // 화면 흐름 함수들 — 함수·첫 값만 채우고 아무것도 실행하지 않는다 (서로 순서 무관)
  installRecover(ctx);
  installGuides(ctx);
  installTitle(ctx);
  installHome(ctx);
  installGrowth(ctx);
  installAdventure(ctx);
  installSpecial(ctx);
  installBattle(ctx);
  installExpedition(ctx);
  installTestArena(ctx);
  installRank(ctx);
  installAscension(ctx);
  // 여기부터는 타이머·이벤트를 건다 — 순서를 바꾸지 않는다
  installLife(ctx);
  installShell(ctx);
  installTutorialSkip(ctx);
  installCloud(ctx);
  installSave(ctx);
  installBack(ctx);
  installBoot(ctx);
}
