// C.840 측정 (GDD 3-8 대기 보상 비율): 직접 모험 1시간에 얻는 양(골드·걸음·노력치·먹이·장비) vs 대기 1시간 지급량.
// 봇 = 새 세이브(갓 1단계) · 스테이지 여러 개 노멀 · 바퀴 끝 자동 규칙(체력 30% 아래 귀환). 시간 = 걷기 + 전투(1배).
// 실행: npx vite-node scripts/c840-idle-ratio.ts [-- --n=60 --stages=1-1,1-3,1-5]
import { BALANCE } from '../src/config/balance';
import { createExpedition, playExpedition, goldAvailable } from '../src/engine/expedition';
import { newSaveData } from '../src/game';
import { idleYield } from '../src/engine/idle';

const args = process.argv.slice(2).join(' ');
const N = Number(/--n=(\d+)/.exec(args)?.[1] ?? 60);
const STAGES = (/--stages=([\d,-]+)/.exec(args)?.[1] ?? '1-1,1-3,1-5,2-1').split(',');
const r2 = (x: number) => Math.round(x * 100) / 100;

let sec = 0, gold = 0, steps = 0, ev = 0, food = 0, gear = 0, laps = 0;
for (const id of STAGES) {
  for (let i = 0; i < N; i++) {
    const s = newSaveData('hollow', 0);
    const st0 = s.evolution.steps;
    const ev0 = Object.values(s.evolution.ev).reduce((a, b) => a + (b ?? 0), 0);
    const exp = createExpedition({ factionId: 'hollow', seed: 9100 + i * 37, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto: true }, gearDrops: true });
    playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', minContinueHp: BALANCE.provisional.autoRun.returnHpBelow });
    sec += exp.elapsedSeconds + exp.battles.reduce((a, b) => a + (b.durationSeconds ?? 0), 0);
    gold += goldAvailable(exp);
    steps += exp.evolution.steps - st0;
    ev += Object.values(exp.evolution.ev).reduce((a, b) => a + (b ?? 0), 0) - ev0;
    food += exp.foodLoot.length;
    gear += (exp.gearFinds ?? []).length;
    laps += exp.stage?.run ?? exp.lapsCompleted;
  }
}
const h = sec / 3600;
const direct = { laps: laps / h, steps: steps / h, gold: gold / h, ev: ev / h, food: food / h, gear: gear / h };
const out: Record<string, unknown> = { n: N, stages: STAGES, hours: r2(h) };
out.direct = Object.fromEntries(Object.entries(direct).map(([k, v]) => [k, r2(v)]));
for (const rate of [BALANCE.provisional.idle.rateMin, BALANCE.provisional.idle.rateMax]) {
  const y = idleYield(1, rate);
  const raw = BALANCE.provisional.idle.fullHour;
  out[`idle@${rate}`] = Object.fromEntries((['laps', 'steps', 'gold', 'ev', 'food', 'gear'] as const).map((k) => [k, { perHour: r2(raw[k] * rate), floor1h: y[k], ratio: r2((raw[k] * rate) / (direct[k] || NaN)) }]));
}
console.log(JSON.stringify(out, null, 1));
