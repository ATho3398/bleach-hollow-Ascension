// 시스템 적합성 점검 보조 (trait-sim-1204): 4단계 몸마다 특성이 기대는 장치가 있는지 — 평타·블록 피해·펫·처형선·스택·치명 확률(상한 70%)·평타/블록 간격(상한 0.3/1.0초).
// 실제 전투 몇 판으로 평타 수·블록 피해 합·스택 이름을 본다. 출력 = JSON (docs 표 재료)
import { writeFileSync } from 'node:fs';
import { ENEMIES } from '../../src/data/enemies';
import { createCombat, playCombatHuman, playerCritChanceOf, attackSecondsNow, spawnSecondsNow, type CombatState } from '../../src/engine/combat';
import { evoNoBasic } from '../../src/engine/combat/evoUnique';
import { enemyAtDifficulty, PEAK_DIFFICULTY, recommendedDifficulty } from '../../src/engine/difficulty';
import { evoProfileInvest, evoProfileTargets } from '../lib/evoProfile';
import { evoBodyParams } from '../lib/evoUniqueBalance';
import { maxInvest } from '../lib/peakDifficulty';
import { BALANCE } from '../../src/config/balance';

const OUT = process.argv.find((a) => a.startsWith('--out='))?.slice(6) ?? 'facts.json';
const POOL = ENEMIES.filter((e) => !e.testOnly && e.class === 'elite');
const out: unknown[] = [];
for (const t of evoProfileTargets()) {
  for (const [inv, star] of [['fresh', recommendedDifficulty(t.tier - 1)], ['full', PEAK_DIFFICULTY]] as const) {
    const p = evoBodyParams(t, true, true, star, inv === 'fresh' ? evoProfileInvest(t, 'none') : maxInvest(t));
    let basics = 0, blockDmg = 0, blocks = 0, petHits = 0, libTicks = 0, ticks = 0, stackMax = 0, minInt = 9, minSpawn = 9, critB = 0, critK = 0, critN = 0;
    const stackNames = new Set<string>();
    for (let i = 0; i < POOL.length; i++) {
      const s = createCombat(4242 + i, { enemy: enemyAtDifficulty(POOL[i]!, star), params: { ...p, playerStats: { ...p.playerStats! } } });
      playCombatHuman(s, {
        onStep: (x: CombatState) => {
          ticks++;
          if (x.liberation.ticksLeft > 0) libTicks++;
          minInt = Math.min(minInt, attackSecondsNow(x));
          minSpawn = Math.min(minSpawn, spawnSecondsNow(x));
          critB += playerCritChanceOf(x, 0, false); critK += playerCritChanceOf(x, 0, true); critN++;
          let n = 0;
          for (const [k, v] of Object.entries(x.evo?.stacks ?? {})) { if (v.n > 0) stackNames.add(k); n += Math.max(0, Math.floor(v.n)); }
          stackMax = Math.max(stackMax, n);
          for (const ev of x.events) {
            if (ev.kind === 'player-attack' && (ev as { landed?: boolean }).landed) basics++;
            if (ev.kind === 'block' && (ev as { landed?: boolean }).landed) { blocks++; blockDmg += (ev as { damage: number }).damage; }
            if (ev.kind === 'pet-attack') petHits++;
          }
        },
      });
    }
    out.push({
      formId: t.formId, factionId: t.factionId, category: t.category, inv, star, noBasic: evoNoBasic(p), hasPet: !!p.petAttack,
      execute: p.abilityEffects?.execute?.line ?? 0, basicsPerFight: basics / POOL.length, blocksPerFight: blocks / POOL.length, blockDmgPerBlock: blocks ? blockDmg / blocks : 0,
      petHitsPerFight: petHits / POOL.length, libShare: libTicks / Math.max(1, ticks), stackNames: [...stackNames], stackMax,
      critBasic: critB / critN, critBlock: critK / critN, critCap: BALANCE.provisional.combat.critChanceMax, minInterval: minInt, minSpawn,
      critBreak: !!p.evo?.ability.critBreak,
    });
  }
}
writeFileSync(OUT, JSON.stringify(out, null, 0));
for (const r of out as Record<string, unknown>[]) console.log(JSON.stringify(r));
