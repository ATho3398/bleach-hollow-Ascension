// C.959 측정 (GDD 6-4 갈림길 골드): 스테이지를 끝까지 깬 한 판의 골드(전투·보스만 — 이벤트 골드 제외). 전투는 싸우지 않고 이긴 것으로 친다(몸 세기와 무관한 보상만 본다).
// 갈림길 골드 = 그 값의 약 10%(최소 25) → 챕터 표 balance tileVariants.events.crossroads.goldByChapter.
// 실행: npx vite-node scripts/c959-stage-gold.ts [-- --n=20]
import { STAGES } from '../src/data/adventure';
import { createExpedition, playExpedition } from '../src/engine/expedition';
import { newSaveData } from '../src/game';
import { BALANCE } from '../src/config/balance';

const N = Number(/--n=(\d+)/.exec(process.argv.slice(2).join(' '))?.[1] ?? 20);
const byChapter = new Map<number, number[]>();
for (const st of STAGES) {
  let gold = 0, clears = 0;
  for (let i = 0; i < N; i++) {
    const s = newSaveData('hollow', 0);
    const exp = createExpedition({ factionId: 'hollow', seed: 9100 + i * 37, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: st.id, diff: 'normal' }, branch: { auto: true } });
    let fights = 0;
    playExpedition(exp, { returnAfterLap: 1, playBattle: (b) => { const n = exp.goldLoot.length; void n; b.status = 'won'; fights++; } });
    if (exp.endReason !== 'map-clear' || fights === 0) continue;
    clears++;
    const events = exp.variantLog.events.reduce((a, e) => a + (e.choice === 'gold' ? BALANCE.provisional.tileVariants.events.crossroads.gold : Number(/^gold:(\d+)/.exec(e.choice)?.[1] ?? 0)), 0);
    gold += exp.goldLoot.reduce((a, g) => a + Math.max(0, g.amount), 0) - events;
  }
  const avg = clears ? Math.round(gold / clears) : 0;
  byChapter.set(st.chapter, [...(byChapter.get(st.chapter) ?? []), avg]);
  console.log(st.id, st.kind, `깬 판 ${clears}/${N}`, `골드 ${avg}`);
}
for (const [c, v] of byChapter) { const a = v.reduce((x, y) => x + y, 0) / v.length; console.log(`챕터 ${c}: 평균 ${Math.round(a)} (${Math.min(...v)}~${Math.max(...v)}) → 10% = ${Math.round(a / 10)}`); }
