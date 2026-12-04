// 3단계 뇌 '연타' 바꿀 안 측정 (trait-sim-1204): 지금 = 평타 15% 한 번 더 / 바꿀 안 = 연격 6% + 평타 피해 +8%.
// 몸 = 3단계 뇌 진화체 × 종족, 권장 ★3, 기준 몸 = evoBodyParams(무투자·노력치만 2칸). 3단계 특성 연타(abilityEffects.doubleHit)를 0 으로 두고 trait4 로 두 안을 얹는다.
import { FORM_TABLE } from '../../src/data/evolution';
import { ENEMIES } from '../../src/data/enemies';
import { formCategoryOf } from '../../src/data/schema';
import { createCombat, elapsedSeconds, playCombatHuman, type CombatParams } from '../../src/engine/combat';
import type { T4Fx } from '../../src/engine/combat/trait4';
import { enemyAtDifficulty, recommendedDifficulty } from '../../src/engine/difficulty';
import { evoProfileInvest, type ProfileTarget } from '../lib/evoProfile';
import { evoBodyParams } from '../lib/evoUniqueBalance';
import { writeFileSync } from 'node:fs';

const OUT = process.argv.find((a) => a.startsWith('--out='))?.slice(6) ?? 'yeonta.json';
const POOL = ENEMIES.filter((e) => !e.testOnly);
const form = FORM_TABLE.find((f) => f.id === 't3:thunder')!;
const variants: { id: string; fx: T4Fx[] | null }[] = [
  { id: 'none', fx: null },
  { id: 'now', fx: [{ kind: 'doubleHit', chance: 0.15 }] },
  { id: 'new', fx: [{ kind: 'doubleHit', chance: 0.06 }, { kind: 'basicPct', bonus: 0.08 }] },
];
const out: unknown[] = [];
for (const factionId of ['hollow', 'shinigami']) {
  const t: ProfileTarget = { formId: form.id, factionId, tier: 3, category: formCategoryOf(form, factionId) ?? 'physical', element: 'thunder', usesPet: false, exempt: null, hasAbility: false, goal: null };
  const star = recommendedDifficulty(2);
  for (const inv of ['none', 'both'] as const) {
    for (const v of variants) {
      const r = { n: { g: 0, w: 0, secs: 0 }, e: { g: 0, w: 0, secs: 0 } };
      const base = evoBodyParams(t, true, false, star, evoProfileInvest(t, inv));
      const params: Partial<CombatParams> = { ...base, abilityEffects: { ...base.abilityEffects!, doubleHit: 0 }, ...(v.fx ? { trait4: { fx: v.fx, conds: { bond: true, condition: true, full: true, risk: 50 } } } : {}) };
      for (const [cls, key, n] of [['normal', 'n', 4], ['elite', 'e', 10]] as const) {
        POOL.filter((e) => e.class === cls).forEach((b, ei) => {
          for (let k = 1; k <= n; k++) {
            const end = playCombatHuman(createCombat(97000 + ei * 211 + k * 37, { enemy: enemyAtDifficulty(b, star), params: { ...params, playerStats: { ...params.playerStats! } } }));
            r[key].g++;
            if (end.status === 'won') { r[key].w++; r[key].secs += elapsedSeconds(end); }
          }
        });
      }
      out.push({ factionId, inv, variant: v.id, star, had: base.abilityEffects?.doubleHit ?? 0, r });
      process.stderr.write(`${factionId} ${inv} ${v.id} n ${(r.n.secs / r.n.w).toFixed(2)} e ${(r.e.secs / r.e.w).toFixed(2)} win e ${(r.e.w / r.e.g * 100).toFixed(0)}% (3단계 연타 원래 ${base.abilityEffects?.doubleHit})\n`);
    }
  }
}
writeFileSync(OUT, JSON.stringify(out));
