// C.909 측정 (검수490 10번 — 1챕터 화별 보스방 적·1-1 보스방 전투 시간): 갓 1단계 새 몸(흡수 없음 / 앞 스테이지 이어 깨기)이 1-1~1-4 보스방 전투를 몇 초에 끝내고 몇 % 이기나.
// 실행: npx vite-node scripts/c909-ch1-boss.ts [-- --n=40]
import { createExpedition, playExpedition } from '../src/engine/expedition';
const expeditionGold = (e: { goldLoot?: { amount: number }[] }) => (e.goldLoot ?? []).reduce((a, x) => a + x.amount, 0);
import { newSaveData, nextRunId } from '../src/game';
const args = process.argv.slice(2).join(' ');
const N = Number(/--n=(\d+)/.exec(args)?.[1] ?? 40);
const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);
for (const id of ['1-1', '1-2', '1-3', '1-4']) {
  const t: number[] = []; const g: number[] = []; const gw: number[] = []; let won = 0; let n = 0; let foe = '';
  for (let c = 0; c < N; c++) {
    const s = newSaveData('hollow', 0);
    const exp = createExpedition({ factionId: 'hollow', seed: 5000 + c * 7919, runId: nextRunId(s), hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto: true } });
    playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', absorbWanted: () => true });
    (exp.endReason === 'map-clear' ? gw : g).push(expeditionGold(exp));
    const last = exp.battles[exp.battles.length - 1];
    const atBoss = exp.endReason === 'map-clear' || (exp.battles.length > 0 && exp.stage?.boss);
    if (!last || !atBoss) continue;
    n++; foe = `${last.enemyId}(${last.enemyClass})`;
    t.push(last.durationSeconds ?? 0); if (last.won) won++;
  }
  console.log(`${id} 보스방 ${foe} · 도달 ${n}/${N} · 승 ${n ? Math.round((won / n) * 100) : 0}% · 평균 ${avg(t).toFixed(1)}초 · 골드 클리어 ${avg(gw).toFixed(0)} / 패배 ${avg(g).toFixed(0)}`);
}
