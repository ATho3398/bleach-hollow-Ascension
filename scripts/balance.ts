// 밸런스 점검 (npm run balance, CI 는 --check 로 회귀 가드 판정)
// 구간 내용은 scripts/balance/ 에 나눠 두었다 — 어느 구간이 어느 파일인지는 docs/code-map.md.
// 시스템별 지표를 여기에 더한다. 가드를 어기면 --check 일 때 종료 코드 1. 새 구간 = args.ts 의 SECTIONS 한 줄 + 구간 함수 + 아래 호출 한 줄.
// 부르는 순서가 출력 순서다. campaign 은 뒤 구간이 쓰는 세이브를 만들므로 자리를 바꾸지 않는다.

import { runParallel } from './balance/parallel';
import { startLog } from './balance/log';
import { runCombat } from './balance/combat';
import { runAbsorb, runAbsorbableGuard, runExpedition } from './balance/expedition';
import { runBoss1, runVariants } from './balance/variants';
import { runCampaign } from './balance/campaign';
import { runBoss23, runBosses, runLiberation } from './balance/bosses';
import { runPolicy, runRebirth, runTree } from './balance/progress';
import { runAbilities, runEquiv, runEvoProfile, runEvoUnique, runPeak } from './balance/forms';
import { runPhys } from './balance/phys';
import { runDifficulty, runLaps } from './balance/difficulty';
import { runBranch, runGrounds } from './balance/grounds';
import { runLadder, runLeanings } from './balance/ladder';
import { runContent, runStory } from './balance/story';
import { runHogyoku } from './balance/hogyoku';
import { reportGuards } from './balance/guards';

await runParallel();
startLog();
runCombat();
runExpedition();
runAbsorb();
runVariants();
runBoss1();
runAbsorbableGuard();
runCampaign();
runBoss23();
runRebirth();
runPolicy();
runTree();
runEquiv();
runAbilities();
runEvoUnique();
runEvoProfile();
runPeak();
runPhys();
runDifficulty();
runLaps();
runBranch();
runGrounds();
runLiberation();
runBosses();
runLadder();
runStory();
runContent();
runLeanings();
runHogyoku();
reportGuards();
