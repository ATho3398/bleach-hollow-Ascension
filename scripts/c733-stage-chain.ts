// C.733 측정: 새 몸 하나로 1-1 부터 차례로(깰 때까지 다시, 기록은 recordExpedition) — 스테이지마다 클리어까지 모험 수·모험 한 번 분. 실행: npx vite-node scripts/c733-stage-chain.ts
import { createExpedition, playExpedition } from '../src/engine/expedition';
import { newSaveData, recordExpedition, nextRunId } from '../src/game';
import { STAGES } from '../src/data/adventure';
const N = 40, upto = 8;
const res: Record<string, { tries: number[]; mins: number[] }> = {};
for (let c = 0; c < N; c++) {
  const s = newSaveData('hollow', 0);
  let seed = 1000 + c * 7777;
  for (const st of STAGES.slice(0, upto)) {
    const r = (res[`${st.id}(${st.steps}걸음)`] ??= { tries: [], mins: [] });
    let t = 0;
    for (; t < 15; t++) {
      s.nest.hunger = 0; s.nest.condition = 100;
      const exp = createExpedition({ factionId: 'hollow', seed: seed++, runId: nextRunId(s), hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: st.id, diff: 'normal' }, branch: { auto: true } });
      playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', minContinueHp: 0.3 });
      r.mins.push((exp.elapsedSeconds + exp.battles.reduce((a, b) => a + (b.durationSeconds ?? 0), 0)) / 60);
      recordExpedition(s, exp, Date.now());
      if (exp.endReason === 'map-clear') break;
    }
    r.tries.push(t + 1);
  }
}
for (const [k, v] of Object.entries(res)) console.log(k, 'avg tries', (v.tries.reduce((a, b) => a + b, 0) / v.tries.length).toFixed(2), 'max', Math.max(...v.tries), 'avg min/모험', (v.mins.reduce((a, b) => a + b, 0) / v.mins.length).toFixed(1));
