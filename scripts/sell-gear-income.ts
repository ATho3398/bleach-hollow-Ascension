// 장비를 전부 팔았을 때의 골드 (GDD 5-7): 하루 대기 보상 · 직접 모험 1시간, 옛 판매가(15·40·100·250) → 지금. 봇 = 새 세이브(c840-idle-ratio 와 같음), 시간 = 걷기 + 전투(1배).
// 실행: npx vite-node scripts/sell-gear-income.ts [-- --n=60]
import { BALANCE } from '../src/config/balance';
import { createExpedition, goldAvailable, playExpedition } from '../src/engine/expedition';
import { sellGold } from '../src/engine/gear';
import { newSaveData } from '../src/game';

const N = Number(/--n=(\d+)/.exec(process.argv.slice(2).join(' '))?.[1] ?? 60);
const OLD: Record<string, number> = { normal: 15, rare: 40, epic: 100, legendary: 250 };
const P = BALANCE.provisional;
const NOW = (g: string): number => sellGold({ grade: g as 'normal' });

const D = P.gear.dropGrades.normal!;
const avg = (f: (g: string) => number, accessory: boolean): number => {
  const armor = Object.entries(D).reduce((a, [g, w]) => a + (w / 100) * f(g), 0);
  return accessory ? (armor + f('normal')) / 2 : armor; // 해방 뒤 절반은 장신구(늘 노말)
};
for (const rate of [P.idle.rateMin, P.idle.rateMax]) for (const acc of [false, true]) {
  const n = 24 * rate * P.idle.fullHour.gear;
  console.log(`대기 24시간 교감 ${rate === 1 ? '최대' : '0'} ${acc ? '해방 뒤' : '해방 전'}: 장비 ${n.toFixed(1)}개 · ${Math.round(n * avg((g) => OLD[g]!, acc))} → ${Math.round(n * avg(NOW, acc))} (대기 골드 ${Math.round(24 * rate * P.idle.fullHour.gold)})`);
}
for (const id of ['1-1', '1-3', '1-5', '2-1']) {
  let sec = 0, gold = 0;
  const c: Record<string, number> = {};
  for (let i = 0; i < N; i++) {
    const s = newSaveData('hollow', 0);
    const exp = createExpedition({ factionId: 'hollow', seed: 9100 + i * 37, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto: true }, gearDrops: true });
    playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', minContinueHp: P.autoRun.returnHpBelow });
    sec += exp.elapsedSeconds + exp.battles.reduce((a, b) => a + (b.durationSeconds ?? 0), 0);
    gold += goldAvailable(exp);
    for (const f of exp.gearFinds ?? []) c[f.roll.grade] = (c[f.roll.grade] ?? 0) + 1;
  }
  const h = sec / 3600;
  const sum = (f: (g: string) => number): number => Math.round(Object.entries(c).reduce((a, [g, n]) => a + n * f(g), 0) / h);
  console.log(`모험 1시간 ${id} (${h.toFixed(1)}시간 측정): ${JSON.stringify(Object.fromEntries(Object.entries(c).map(([g, n]) => [g, +(n / h).toFixed(1)])))} · ${sum((g) => OLD[g]!)} → ${sum(NOW)} (모험 골드 ${Math.round(gold / h)})`);
}
