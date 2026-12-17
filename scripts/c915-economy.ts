// C.915 측정 (GDD 4-5·5절·3-8 경제 재조정): 스토리 모험 1바퀴(스테이지 1판)에서 먹이가 1개 이상 나올 확률 · 바퀴당 골드 · 바퀴 시간 vs 대기 1시간 골드.
// 봇 = 새 세이브(갓 1단계) · 스테이지 노멀 · 바퀴 끝 귀환. 시간 = 걷기 + 전투(1배).
// 실행: npx vite-node scripts/c915-economy.ts [-- --n=200 --stages=1-1,1-3,2-1,3-1]
import { BALANCE } from '../src/config/balance';
import { createExpedition, playExpedition, goldAvailable } from '../src/engine/expedition';
import { newSaveData } from '../src/game';

const args = process.argv.slice(2).join(' ');
const N = Number(/--n=(\d+)/.exec(args)?.[1] ?? 200);
const STAGES = (/--stages=([\d,-]+)/.exec(args)?.[1] ?? '1-1,1-3,2-1,2-5,3-1').split(',');
const r2 = (x: number) => Math.round(x * 100) / 100;
const idleGoldPerHour = BALANCE.provisional.idle.fullHour.gold * BALANCE.provisional.idle.rateMax;
const rows: Record<string, unknown>[] = [];
let tLaps = 0, tWithFood = 0, tFood = 0, tGold = 0, tSec = 0;
for (const id of STAGES) {
  let laps = 0, withFood = 0, food = 0, gold = 0, sec = 0;
  for (let i = 0; i < N; i++) {
    const s = newSaveData('hollow', 0);
    const exp = createExpedition({ factionId: 'hollow', seed: 9100 + i * 37, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto: true }, gearDrops: true });
    playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', minContinueHp: BALANCE.provisional.autoRun.returnHpBelow });
    const l = Math.max(1, exp.stage?.run ?? exp.lapsCompleted);
    laps += l;
    food += exp.foodLoot.length;
    if (exp.foodLoot.length > 0) withFood++;
    gold += goldAvailable(exp);
    sec += exp.elapsedSeconds + exp.battles.reduce((a, b) => a + (b.durationSeconds ?? 0), 0);
  }
  tLaps += laps; tWithFood += withFood; tFood += food; tGold += gold; tSec += sec;
  rows.push({ stage: id, runs: N, foodRunPct: r2((withFood / N) * 100), foodPerLap: r2(food / laps), goldPerLap: Math.round(gold / laps), secPerLap: Math.round(sec / laps), lapInIdleHours: r2(gold / laps / idleGoldPerHour) });
}
console.log(JSON.stringify({ foodRate: BALANCE.provisional.expedition.foodRate, idleGoldPerHour, rows, total: { foodRunPct: r2((tWithFood / (N * STAGES.length)) * 100), foodPerLap: r2(tFood / tLaps), goldPerLap: Math.round(tGold / tLaps), lapInIdleHours: r2(tGold / tLaps / idleGoldPerHour) } }, null, 1));
