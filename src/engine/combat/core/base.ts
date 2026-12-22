// 전투 공통 상수·id·작은 판정 (밸런스 줄임말 CX·EL·LB·BP, 틱·체인·속성 피해 표)

import { BALANCE } from '../../../config/balance';
import { getElement, NORMAL_ELEMENT, PLAYER_ELEMENT_IDS } from '../../../data/elements';
import type { AttackCategory } from '../../../data/schema';
import type { CombatKitBlock, CombatParams, ElemHit } from './paramTypes';
import type { CombatEvent, CombatState, HitCategory } from './stateTypes';

export const CX = BALANCE.provisional.combat;
export const EL = BALANCE.provisional.elements;
export const LB = BALANCE.provisional.liberation;
export const BP = BALANCE.provisional.blockPool;

/** 기본 공격 블록 특성 id (GDD 44장: 기본 블록 5종 중 공격 3종 — 블록마다 계열을 가진다) */
export const BASIC_SKILL_ID = 'basic-skill';
/** 기본 막기·회복 블록 특성 id (GDD 44장: 장착 흡수 특성과 상관없이 늘 풀에 있다) */
export const BASIC_GUARD_ID = 'basic-guard';
export const BASIC_HEAL_ID = 'basic-heal';
const BASIC_IDS: readonly string[] = [BASIC_SKILL_ID, BASIC_GUARD_ID, BASIC_HEAL_ID];

/** 기본 블록(흡수 특성이 아닌 블록)인가 */
export function isBasicBlockId(id: string | null | undefined): boolean {
  return id != null && BASIC_IDS.includes(id);
}

/** 초월자 전용 블록의 바 블록 traitId 앞머리 (traitId = 'kit:<블록 id>') */
export const KIT_TRAIT_PREFIX = 'kit:';

/** 바 블록 → 초월자 전용 블록 정의 (아니면 undefined) */
export function kitBlockOf(p: Pick<CombatParams, 'kit'>, traitId: string | null | undefined): CombatKitBlock | undefined {
  if (!p.kit || !traitId || !traitId.startsWith(KIT_TRAIT_PREFIX)) return undefined;
  const id = traitId.slice(KIT_TRAIT_PREFIX.length);
  return p.kit.blocks.find((b) => b.id === id);
}

/** 속성 피해 칸 (GDD 7-5 v6.395, 사용자 2026-12-07 "혈독허랑 요일던전은 추천대로해" — 옛 48장 '특수 속성은 칸이 없다' 폐기): 내가 쓰는 속성 8종 전부
 *  (노멀 + 원소 4 + 혈·독·허무 — 데이터 elements.json, 적 전용 속성 제외). 혈·독·허무 공격도 자기 칸을 받는다(독 지속 피해·반사·되갚기·폭주 블록은 playerHit 을 지나지 않아 그대로 제외) */
export const ELEMENT_DAMAGE_IDS: readonly string[] = PLAYER_ELEMENT_IDS;

/** 속성 피해 칸 모두 0 */
export function zeroElementDamage(): Record<string, number> {
  return Object.fromEntries(ELEMENT_DAMAGE_IDS.map((id) => [id, 0]));
}

/** 이 공격이 받는 속성 피해 (GDD 48장 2·7번 → 7-5 v6.395): 속성이 없으면 무속성(노멀) 칸. 혈·독·허무도 자기 칸(옛 '특수 속성은 받지 않는다' 폐기).
 *  융합(속성 2개)은 각 속성 값의 1/2 씩 더한다(속성 N개 = 각 1/N). 받을 칸이 없거나 합이 0 이면 null */
export function elementDamageBonus(p: Pick<CombatParams, 'elementDamage'>, elements: readonly string[]): ElemHit | null {
  const els = elements.length > 0 ? elements : [NORMAL_ELEMENT];
  const ids = els.filter((id) => ELEMENT_DAMAGE_IDS.includes(id));
  const pct = ids.reduce((sum, id) => sum + (p.elementDamage?.[id] ?? 0) / els.length, 0);
  return ids.length > 0 && pct !== 0 ? { ids, pct } : null;
}
export const shownCat = (c: AttackCategory): HitCategory | undefined => (c === 'mixed' ? undefined : c);

export function ticksOf(p: CombatParams, seconds: number): number {
  return Math.max(1, Math.round(seconds / p.tickSeconds));
}

/** 특수 속성 효과가 있는가 */
export function hasEffect(elements: readonly string[], effect: 'drain' | 'poison'): boolean {
  return elements.some((e) => getElement(e).effect === effect);
}

// ── 해방 (GDD 83장: 영력 해방 · 레스렉시온/만해, 옛 저장형 필살기 게이지) ──

/** 해방 게이지 상한 */
export const LIBERATION_GAUGE_MAX = LB.gaugeMax;

export function elapsedSeconds(s: CombatState): number {
  return s.tick * s.params.tickSeconds;
}

export function timeLeftSeconds(s: CombatState): number {
  return Math.max(0, s.params.timeLimitSeconds - elapsedSeconds(s));
}

/** 내 공격이 쓰는 능력치 분류 (GDD 141장 1, 126-1 확정 ③): 평타(·장비) = 공격력 ÷ 적 방어, 블록 공격 전부(흡수·기본 공격 블록·콤보·공허·해방) = 특공 ÷ 적 정신력.
 *  블록의 계열 분류(category)는 데이터에 남지만 내 피해 계산엔 쓰지 않는다. 적이 주는 피해는 적 분류 그대로 */
export const PLAYER_BASIC_CATEGORY: AttackCategory = 'physical';
export const PLAYER_BLOCK_CATEGORY: AttackCategory = 'special';

/** 치명타 난수 시드 섞기 값 (주 난수와 다른 수열) */
export const CRIT_SEED_SALT = 0x9e3779b9;
/** 특성 난수 시드 섞기 값 */
export const ABILITY_SEED_SALT = 0x7f4a7c15;

export function emit(s: CombatState, e: CombatEvent): void {
  s.events.push(e);
}

export function drainCombatEvents(s: CombatState): CombatEvent[] {
  return s.events.splice(0, s.events.length);
}
