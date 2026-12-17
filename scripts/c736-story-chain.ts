// C.736 측정 (GDD 6-17 v6.466 스토리 모험 고정 맵): 갓 1단계 새 몸 N명이 1-1 부터 차례로(깰 때까지 다시, 기록 = recordExpedition, 자동 30% 귀환 규칙).
// 스테이지마다 첫 시도 클리어율 · 클리어까지 모험 수 · 모험 한 번 분(걷기 + 전투) · 클리어한 모험 분. 실행: npx vite-node scripts/c736-story-chain.ts [-- --n=30 --upto=11]
import { BALANCE } from '../src/config/balance';
import { createExpedition, playExpedition } from '../src/engine/expedition';
import { newSaveData, recordExpedition, nextRunId } from '../src/game';
import { STAGES } from '../src/data/adventure';
const args = process.argv.slice(2).join(' ');
const N = Number(/--n=(\d+)/.exec(args)?.[1] ?? 30);
const UPTO = Number(/--upto=(\d+)/.exec(args)?.[1] ?? 11);
const res: Record<string, { first: number; tries: number[]; mins: number[]; clearMins: number[]; walk: number[]; fights: number[]; tier: number[] }> = {};
for (let c = 0; c < N; c++) {
  const s = newSaveData('hollow', 0);
  let seed = 1000 + c * 7777;
  for (const st of STAGES.slice(0, UPTO)) {
    const r = (res[`${st.id}(${st.steps}걸음)`] ??= { first: 0, tries: [], mins: [], clearMins: [], walk: [], fights: [], tier: [] });
    let t = 0;
    for (; t < 15; t++) {
      s.nest.hunger = 0; s.nest.condition = 100;
      const exp = createExpedition({ factionId: 'hollow', seed: seed++, runId: nextRunId(s), hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: st.id, diff: 'normal' }, branch: { auto: true } });
      playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', minContinueHp: BALANCE.provisional.autoRun.returnHpBelow });
      const min = (exp.elapsedSeconds + exp.battles.reduce((a, b) => a + (b.durationSeconds ?? 0), 0)) / 60;
      r.mins.push(min); r.walk.push(exp.elapsedSeconds / 60); r.fights.push(exp.battles.length); r.tier.push(s.evolution.tierIndex + 1);
      recordExpedition(s, exp, Date.now());
      if (exp.endReason === 'map-clear') { r.clearMins.push(min); if (t === 0) r.first++; break; }
    }
    r.tries.push(t + 1);
  }
}
const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);
console.log(`n=${N} 스테이지 | 첫 시도 클리어 | 평균 모험 수 | 모험 1번 분 | 클리어 모험 분 | 걷기 분 | 전투 수 | 출발 단계`);
for (const [k, v] of Object.entries(res)) console.log(k, `${Math.round((v.first / N) * 100)}%`, avg(v.tries).toFixed(2), avg(v.mins).toFixed(1), avg(v.clearMins).toFixed(1), avg(v.walk).toFixed(1), avg(v.fights).toFixed(1), avg(v.tier).toFixed(1));
