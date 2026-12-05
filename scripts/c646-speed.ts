// C.646 속도 두 단계 (GDD 7절 v6.373) 봇: 4단계 35몸 × (갓 4단계 몸 = 무투자 ★4 / 다 키운 몸 = 최대치 ★5)
// 평타·블록 간격 분포(전투 시작 평소 값, 해방 전 몸) + 처치 시간·승률(★4 무투자 · ★4 최대치 · ★5 최대치, 일반·강적·보스)
import { createCombat, attackSecondsNow, spawnSecondsNow } from '../src/engine/combat';
import { enemyAtDifficulty } from '../src/engine/difficulty';
import { ENEMIES } from '../src/data/enemies';
import { evoProfileTargets, evoProfileInvest } from './lib/evoProfile';
import { evoBodyParams, median } from './lib/evoUniqueBalance';
import { maxInvest, measurePeakBody, PEAK_CATEGORIES, PEAK_CATEGORY_NAMES } from './lib/peakDifficulty';

const targets = evoProfileTargets();
const e0 = ENEMIES.find((e) => e.class === 'normal' && !e.testOnly)!;
const dist = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const q = (f: number) => s[Math.min(s.length - 1, Math.floor(f * (s.length - 1)))]!; return `최소 ${s[0]!.toFixed(2)} · 25% ${q(0.25).toFixed(2)} · 중앙 ${q(0.5).toFixed(2)} · 75% ${q(0.75).toFixed(2)} · 최대 ${s[s.length - 1]!.toFixed(2)}`; };
for (const [name, inv, star] of [['갓 4단계 몸(무투자 ★4)', 'none', 4], ['다 키운 몸(최대치 ★5)', 'max', 5], ['다 키운 몸 + 블록속도 999(★5)', 'maxb', 5]] as const) {
  const atk: number[] = []; const spn: number[] = [];
  for (const t of targets) {
    const params = evoBodyParams(t, true, false, star, inv === 'none' ? evoProfileInvest(t, 'none') : maxInvest(t));
    if (inv === 'maxb' && params.playerStats) params.playerStats.bspd = 999;
    const s = createCombat(1, { enemy: enemyAtDifficulty(e0, star), params: { ...params } });
    atk.push(attackSecondsNow(s)); spn.push(spawnSecondsNow(s));
  }
  const at = (v: number) => atk.filter((x) => x <= v + 1e-9).length;
  console.log(`${name} ${targets.length}몸 — 평타 ${dist(atk)} (0.30초 ${at(0.3)}몸 · 0.50초 이하 ${at(0.5)}몸)`);
  console.log(`   블록 ${dist(spn)} (1.00초 ${spn.filter((x) => x <= 1 + 1e-9).length}몸 · 1.70초 이하 ${spn.filter((x) => x <= 1.7 + 1e-9).length}몸)`);
}
if (process.argv.includes('--fights')) {
  const seeds = { n: 1, e: 2, b: 3 };
  for (const [name, inv, star] of [['★4 무투자', 'none', 4], ['★4 최대치', 'max', 4], ['★5 최대치', 'max', 5]] as const) {
    const rows = targets.map((t) => ({ t, r: measurePeakBody(t, star, inv, seeds) }));
    for (const c of PEAK_CATEGORIES) {
      const sub = rows.filter((x) => x.t.category === c);
      const cell = (k: 'n' | 'e' | 'b') => `${(median(sub.map((x) => x.r[k].win)) * 100).toFixed(0)}% ${median(sub.map((x) => x.r[k].secs)).toFixed(1)}초`;
      console.log(`${name} ${PEAK_CATEGORY_NAMES[c]}(${sub.length}): 일반 ${cell('n')} · 강적 ${cell('e')} · 보스 ${cell('b')}`);
    }
  }
}
