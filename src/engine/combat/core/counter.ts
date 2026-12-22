// 회피와 반격 자세

import { nextFloat } from '../../rng';
import { newPrdCounters, prdRoll } from '../prd';
import type { CombatParams } from './paramTypes';
import type { CombatState } from './stateTypes';
import { emit, shownCat, ticksOf } from './base';
import { kitBare } from './status';
import { enemyAttackCat, enemyDamage, enemyElements, enemyMatchup, guardReductionOf, rollCrit } from './damage';
import { strike } from './hits';

/** 이 전투의 회피 확률 합: 폭주·장비·전설·칭호·초월자(evadeChance) + 탈착 특성(잔걸음 등) */
export const evadeTotalOf = (p: Pick<CombatParams, 'evadeChance' | 'detach'>): number => p.evadeChance + (p.detach?.evade ?? 0);

/** 회피 (GDD 101장 4번, 폭주): 적 공격 한 번을 통째로 피했는가. 피했으면 'evade' 이벤트 (확률 0 이면 난수를 쓰지 않는다) */
export function evaded(s: CombatState): boolean {
  if (kitBare(s)) return false; // 융합 중 회피 없음 (GDD 12-4 v6.052)
  const chance = evadeTotalOf(s.params);
  if (chance <= 0) return false;
  // PRD (GDD 7-4 v6.360): 회피도 횟수로 — 판정 확률 = C(회피 확률) × (안 피한 횟수 + 1)
  const prd = (s.prd ??= newPrdCounters());
  const r = prdRoll(prd.evade, chance, () => nextFloat(s.rng));
  prd.evade = r.fails;
  if (!r.hit) return false;
  s.evades = (s.evades ?? 0) + 1;
  const eb = s.params.kit?.evadeBuff;
  if (eb && s.kit) {
    // 회피 치명 버프 (GDD 12-4 v6.066): 지금부터 seconds 동안 — 다시 회피하면 새로 셈
    s.kit.evadeBuffUntil = s.tick + ticksOf(s.params, eb.seconds);
    s.kit.evadeBuffs++;
  }
  emit(s, { kind: 'evade' });
  return true;
}

/** 방어 자세 중 블록을 쓰면 반격을 받는다 (막기 상태면 기본 공격처럼 경감). 적이 이미 쓰러졌으면 없다 */
export function counterIfStance(s: CombatState): void {
  const pattern = s.enemy.def.pattern;
  if (!s.enemy.stance || pattern?.kind !== 'stance' || s.status !== 'playing') return;
  if (evaded(s)) return;
  const crit = rollCrit(s, 'enemy');
  const cat = enemyAttackCat(s);
  const raw = enemyDamage(s, pattern.counterInAttacks, cat) * (crit ? s.params.critMultiplier : 1);
  const guarded = s.guard.ticks > 0;
  const damage = raw * (1 - guardReductionOf(s));
  strike(s, s.params.hitDelay.counter, { target: 'player', amount: damage, event: { kind: 'counter', damage, guarded, matchup: enemyMatchup(s), crit, cat: shownCat(cat) }, elements: enemyElements(s.enemy.def) });
}
