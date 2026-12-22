// 각본 전투(튜토리얼)가 쓰는 동작

import type { CombatState } from './stateTypes';
import { LIBERATION_GAUGE_MAX, emit, ticksOf } from './base';
import { liberationActive } from './status';
import { dealDamage } from './hits';
import { spawn } from './spawns';
import { heavyWindup } from './enemy';

/** 각본 마무리 체인 착탄 (GDD 146장): 맡겨 둔 피해를 지금 넣는다(쓰러질 수 있다). 맡긴 것이 없으면 false */
export function scriptLandHit(s: CombatState): boolean {
  const sc = s.script;
  const h = sc?.held;
  if (!sc || !h || s.status !== 'playing') return false;
  sc.held = null;
  sc.lethal = true;
  emit(s, { kind: 'script-impact', damage: h.amount });
  dealDamage(s, h.amount, h.finisher);
  return true;
}

/** 각본 전투 (GDD 123장 5): 스킬 블록 하나를 바 끝에 놓는다. 바가 가득이면 false */
export function scriptSpawnBlock(s: CombatState, traitId: string, family: string | null): boolean {
  return spawn(s, 'skill', traitId, family);
}

/** 각본 전투 해방 안내 (GDD 241-B 1): 해방 게이지를 가득 채운다 (각본 전투는 게이지가 저절로 차지 않는다). 해방이 꺼져 있으면 아무것도 안 함 */
export function scriptFillLiberation(s: CombatState): void {
  if (!s.params.liberationEnabled || liberationActive(s)) return;
  s.liberation.gauge = LIBERATION_GAUGE_MAX;
  emit(s, { kind: 'liberation-ready' });
}

/** 각본 전투 (GDD 123장 5): 적이 지금 강공격을 시전한다 (예고 seconds 초) */
export function scriptHeavyCast(s: CombatState, seconds: number): void {
  const total = ticksOf(s.params, seconds);
  s.enemy.cast = { ticks: total, total, hitsLeft: 0 };
  emit(s, { kind: 'heavy-cast', seconds });
  heavyWindup(s);
}
