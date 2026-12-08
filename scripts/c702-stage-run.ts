// C.702 측정 (GDD 6-17 v6.430 끝방 보스 회차 확률): 1-1 일반, 갓 1단계 몸(새 세이브) 봇 — 한 회차 시간(끝방까지, 보스 없음/있음)·보스 승률 ·
// 회차 확률표로 '보스까지 평균 회차·분' 계산. 실행: npx vite-node scripts/c702-stage-run.ts [-- --n=40 --stage=1-1]
import { createExpedition, playExpedition } from '../src/engine/expedition';
import { newSaveData } from '../src/game';
import { bossChanceOfRun } from '../src/engine/adventure';

const args = process.argv.slice(2).join(' ');
const N = Number(/--n=(\d+)/.exec(args)?.[1] ?? 40);
const STAGE = /--stage=([\d-]+)/.exec(args)?.[1] ?? '1-1';

function run(seed: number, runNo: number) {
  const s = newSaveData('hollow', 0);
  const exp = createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: STAGE, diff: 'normal', run: runNo }, branch: { auto: false } });
  playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb' });
  return { sec: exp.elapsedSeconds, battleSec: exp.battles.reduce((a, b) => a + (b.durationSeconds ?? 0), 0), reason: exp.endReason, boss: exp.stage?.boss === true, battles: exp.battles.length, elites: exp.battles.filter((b) => b.enemyClass === 'elite').length };
}
const stat = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN;
const noBoss = Array.from({ length: N }, (_, i) => run(1000 + i, 1));
const withBoss = Array.from({ length: N }, (_, i) => run(5000 + i, 8));
const reached = noBoss.filter((r) => r.reason === 'returned');
const bossWin = withBoss.filter((r) => r.reason === 'map-clear').length / withBoss.length;
// 보스까지 평균 회차 (확률표 · 보스 승률 = 이긴 회차만 클리어로 — 지면 그 회차는 다음으로)
let pNone = 1, eRuns = 0;
for (let k = 1; k <= 40; k++) { const p = bossChanceOfRun(k) * (reached.length / N) * bossWin; eRuns += k * pNone * p; pNone *= 1 - p; }
console.log(JSON.stringify({
  stage: STAGE, n: N,
  run1: { endReasons: Object.fromEntries([...new Set(noBoss.map((r) => r.reason))].map((x) => [x, noBoss.filter((r) => r.reason === x).length])), avgMin: +(stat(noBoss.map((r) => r.sec)) / 60).toFixed(2), avgBattleMin: +(stat(noBoss.map((r) => r.battleSec)) / 60).toFixed(2), avgBattles: +stat(noBoss.map((r) => r.battles)).toFixed(1), avgElites: +stat(noBoss.map((r) => r.elites)).toFixed(1), minElites: Math.min(...noBoss.map((r) => r.elites)) },
  run8: { bossWinRate: +bossWin.toFixed(2), avgMin: +(stat(withBoss.map((r) => r.sec)) / 60).toFixed(2), avgBattleMin: +(stat(withBoss.map((r) => r.battleSec)) / 60).toFixed(2) },
  expectedRunsToBossClear: +eRuns.toFixed(2),
  expectedMinutesToBossClear: +(eRuns * stat(noBoss.map((r) => r.sec + r.battleSec)) / 60).toFixed(1),
}, null, 2));
