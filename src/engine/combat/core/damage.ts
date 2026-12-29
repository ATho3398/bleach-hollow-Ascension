// 피해 계산 — 상성·배율·블록 피해·치명타 (체력은 깎지 않는다)

import { detachBlockHit, detachDealtMult, detachTakenMult } from '../detachFx';
import { BALANCE } from '../../../config/balance';
import { matchup, weaknessesOf, type Matchup } from '../../../data/elements';
import type { AttackCategory, ChainBonus, EnemyDef, Stats } from '../../../data/schema';
import { createRng, nextFloat } from '../../rng';
import { newPrdCounters, prdRoll } from '../prd';
import type { Block } from '../tray';
import { uniqueDealtMult, uniqueMatchup, uniquePowerNow, uniqueTakenMult } from '../legendUnique';
import { t4CritDmgNow, t4DealtMult, t4FoeDamageMult } from '../trait4';
import { evoChainMultOf, evoChainTierOf, evoStat, evoBasicCritNow, evoCritBreakOn, evoStatByElement, evoPrismElement } from '../evoUnique';
import type { AbilityProc, CombatKitBlock, CombatParams, CombatSkill, ElemHit } from './paramTypes';
import type { CombatState, PendingHit } from './stateTypes';
import { BASIC_SKILL_ID, CRIT_SEED_SALT, CX, PLAYER_BASIC_CATEGORY, PLAYER_BLOCK_CATEGORY, elapsedSeconds, elementDamageBonus, emit, isBasicBlockId, kitBlockOf } from './base';
import { kitBare, kitCounterOpen, kitEvadeBuffOn, kitMasteryOn } from './status';
import { statRatio } from './stats';
import { comboOf, physBodyOn, sourceOf, temperamentOf } from './pool';

/** 적 체력 구간 배율 (GDD 8-8 v6.162): 비율(0~1)이 above 초과인 첫 구간. 구간이 없거나 못 찾으면 마지막 구간(없으면 1) */
export function foeHpBandMult(bands: readonly { above: number; mult: number }[] | undefined, hpFraction: number): number {
  if (!bands || bands.length === 0) return 1;
  return (bands.find((b) => hpFraction > b.above) ?? bands[bands.length - 1]!).mult;
}

export function matchupMultiplier(p: Pick<CombatParams, 'strongMultiplier' | 'weakMultiplier'>, m: Matchup): number {
  return m === 'strong' ? p.strongMultiplier : m === 'weak' ? p.weakMultiplier : 1;
}


/** 적의 속성 (목록) */
export function enemyElements(def: EnemyDef): string[] {
  return [def.element];
}

/** 내 공격 1단위(기본 공격 1회) 피해: 육성·환경 반영 */
export function unitDamage(p: CombatParams): number {
  return p.playerAttackDamage * p.growthMultiplier * p.playerPowerMultiplier;
}

/** 붕옥 데미지 몫 (GDD 12-3 v6.406, C.679 — 기본 피해 기준 덧셈): 위력 power × 기본 공격 1회분 × 능력치 비(방어 무시 없음) × 분류 배율 × 붕옥 비율.
 *  상성·속성 피해·치명·증가 데미지·버프는 곱하지 않는다. 각본 전투·붕옥 0 이면 0 */
export function hogyokuAddOf(s: CombatState, cat: AttackCategory, power: number): number {
  const p = s.params;
  const r = p.hogyokuDamage ?? 0;
  if (r <= 0 || power <= 0 || s.script) return 0;
  return power * unitDamage(p) * statRatio(attackerStatsOf(s, cat), s.enemy.stats, cat, 0) * (p.categoryPower[cat] ?? 1) * r;
}

/** 이 블록의 상성 (속성 없는 블록은 neutral) */
export function skillMatchup(s: CombatState, skill: CombatSkill): Matchup {
  return skill.element ? matchup([skill.element], enemyElements(s.enemy.def)) : 'neutral';
}

/** 흡수 조건을 채우는 우위 공격인가 (GDD 20-2, C.47): 상성 우위. 그 적에게 약점 속성이 아예 없으면(노멀·특수 속성 적) 아무 스킬 블록이나 우위로 친다 */
export function isEffective(s: CombatState, skill: CombatSkill): boolean {
  if (weaknessesOf(enemyElements(s.enemy.def)).length === 0) return !isBasicBlockId(skill.id);
  return skillMatchup(s, skill) === 'strong';
}

/** 내 공격의 상성·능력치 비·분류 배율을 곱한 배율 (속성 = 공격 속성 목록, 비면 상성 없음) */
export function playerHitMultiplier(s: CombatState, elements: readonly string[], cat: AttackCategory, ignore = 0): { mult: number; matchup: Matchup } {
  const p = s.params;
  const m = elements.length > 0 ? matchup(elements, enemyElements(s.enemy.def)) : 'neutral';
  const mm = m === 'weak' && p.abilityEffects.noWeak ? 1 : matchupMultiplier(uniqueMatchup(p), m); // 전설 메달리온 = 내가 주는 피해만
  let ign = Math.max(ignore, p.abilityEffects.ignoreDefense ?? 0);
  // 적 마법방어 − (GDD 8-7 2차 토르멘타 강화 자기장, C.515): 블록 피해(정신력) 쪽만, 다른 방어 무시와 곱으로 겹친다
  const magicCut = cat === 'special' && p.evo ? Math.min(0.95, Math.max(0, evoStat(s, 'foeMagicDefCut'))) : 0;
  if (magicCut > 0) ign = 1 - (1 - ign) * (1 - magicCut);
  return { mult: statRatio(attackerStatsOf(s, cat), s.enemy.stats, cat, ign) * mm * p.categoryPower[cat], matchup: m };
}

/** 내 공격 능력치 (GDD 8-7 1차, C.499 천평환): 진화체 고유 능력 offenseBasic/offenseBlock(1 = 공격력·지능 중 높은 쪽, 2 = 평균)이 특성 offenseMax 보다 우선. 없으면 그대로 */
function attackerStatsOf(s: CombatState, cat: AttackCategory): Stats {
  const up = uniquePowerNow(s); // 전설 은밀기동 각반: 회피 뒤 힘 +
  const st = up > 0 ? { ...s.player.stats, atk: s.player.stats.atk * (1 + up) } : s.player.stats;
  if (cat === 'mixed') return st;
  const own = s.params.evo ? evoStat(s, cat === 'physical' ? 'offenseBasic' : 'offenseBlock') : 0;
  const mode = own >= 2 ? 'avg' : own >= 1 || s.params.abilityEffects.offenseMax ? 'max' : null;
  if (!mode) return st;
  const v = mode === 'max' ? Math.max(st.atk, st.int) : (st.atk + st.int) / 2;
  return cat === 'physical' ? { ...st, atk: v } : { ...st, int: v };
}

/** 계열 단계 기술(위력 배율·추가 효과): 종족 설정에서 온 계열 표가 있으면 그것, 없으면 체인 배율 + 특성의 체인 추가 효과 (chain = 1~3) */
export function tierEffect(p: CombatParams, skill: CombatSkill, chain: number): { multiplier: number; bonus: ChainBonus | null } {
  chain = Math.min(chain, p.chainMultipliers.length); // 체인 상한 넘기기(C.514 현음 4·5체인)는 맨 위 단계 기술 위에 배율을 곱한다 — 단계 기술·추가 효과는 맨 위 단계
  const fam = skill.family ? p.families[skill.family]?.tiers[chain - 1] : undefined;
  if (fam) return { multiplier: fam.multiplier, bonus: fam.bonus ?? null };
  return { multiplier: p.chainMultipliers[chain - 1] ?? 1, bonus: chain >= p.chainBonusFromChain ? skill.chainBonus : null };
}

/** 스킬 블록 위력 배율: 속성 보너스 × 단계 기술 배율(체인 배율을 이어받음) × 상성(강 ×1.2 / 약 ×0.85) × 자기 속성 보정 × 능력치 비(특공 ÷ 정신력) × 분류 배율.
 *  chain = 함께 발동하는 블록 수(1~3), 바에 있는 블록 하나만 볼 때는 1. weak = 흡수 조건의 우위 공격인가 */
export function blockEffect(s: CombatState, b: Block, chain = 1): { skill: CombatSkill; mult: number; weak: boolean; matchup: Matchup; stab: boolean } | null {
  if (b.kind !== 'skill') return null;
  const src = sourceOf(s.params, b.traitId);
  if (!src) return null;
  // 기본 블록은 블록마다 계열을 가진다 (GDD 20장 v5.4): 그 계열 단계 기술(특공)·체인 기록·콤보가 그 계열로 나간다. 위력(powerInAttacks)·분류·속성은 기본 블록 값
  const skill0 = src.id === BASIC_SKILL_ID && b.family && !src.family ? { ...src, family: b.family } : src;
  // 속성이 바뀌는 전용 블록 (C.808 히든 완성형): 쓰는 순간의 속성으로 상성·자기 속성 보정
  const skill = skill0.prism ? { ...skill0, element: evoPrismElement(s) ?? b.element ?? skill0.element } : skill0;
  const hit = playerHitMultiplier(s, skill.element ? [skill.element] : [], PLAYER_BLOCK_CATEGORY);
  const stab = skill.element !== null && s.params.playerElements.includes(skill.element);
  // 진화체 체인 배율 덮어쓰기 (GDD 8-7 1차 니에블라, C.499): 공격 블록만
  // 체인 상한 넘기기 (C.514 현음): 단계 수를 넘는 체인 = 맨 위 단계 기술 배율 × 그 단계 mult
  const topTier = Math.min(chain, s.params.chainMultipliers.length);
  const over = chain > topTier && s.params.evo ? evoChainTierOf(s, chain)?.mult ?? 1 : 1;
  const chainMult = ((s.params.evo && skill.role === 'attack' ? evoChainMultOf(s, topTier) : null) ?? tierEffect(s.params, skill, topTier).multiplier) * over;
  // 적 체력 구간 강화 (GDD 8-8 v6.162 진화 전 허무 블록, C.531): 적 체력이 낮을수록 세다
  const band = skill.foeHpBands && s.enemy.maxHp > 0 ? foeHpBandMult(skill.foeHpBands, s.enemy.hp / s.enemy.maxHp) : 1;
  const mult = skill.powerMultiplier * chainMult * hit.mult * (stab ? s.params.stabMultiplier : 1) * band;
  return { skill, mult, weak: isEffective(s, skill), matchup: hit.matchup, stab };
}

/** 해방 블록 (GDD 22-5): 내 캐릭터 속성 · 진화체 분류의 큰 한 방. 상성·능력치 비·분류 배율·자기 속성 보정. weak = 흡수 조건의 우위 공격(스킬 블록과 같은 규칙) */
export function liberationHit(s: CombatState): { mult: number; matchup: Matchup; weak: boolean; element: string | null } {
  const p = s.params;
  const els = p.playerElements;
  const hit = playerHitMultiplier(s, els, PLAYER_BLOCK_CATEGORY);
  const weak = weaknessesOf(enemyElements(s.enemy.def)).length === 0 || hit.matchup === 'strong';
  return { mult: hit.mult * p.stabMultiplier, matchup: hit.matchup, weak, element: els[0] ?? null };
}

/** 속성 없는 큰 블록(필살·공허·콤보·저장 필살)의 능력치 비: 블록 공격이라 특공 */
export function plainHitMultiplier(s: CombatState): number {
  return playerHitMultiplier(s, [], PLAYER_BLOCK_CATEGORY).mult;
}

/** 이 블록을 지금 쓰면 줄 피해 (봇·화면 예고용) */
export function blockDamage(s: CombatState, b: Block, chain = 1): number {
  const p = s.params;
  const guardPose = stanceMultiplier(s);
  if (b.kind === 'void') return p.voidPowerInAttacks * unitDamage(p) * plainHitMultiplier(s) * guardPose;
  if (b.kind === 'combo') return (comboOf(p, b.traitId)?.powerInAttacks ?? 0) * unitDamage(p) * plainHitMultiplier(s) * guardPose;
  if (b.kind === 'liberation') return p.liberationPowerInAttacks * unitDamage(p) * liberationHit(s).mult * guardPose;
  const kb = b.kind === 'skill' ? kitBlockOf(p, b.traitId) : undefined;
  if (kb) return kitDamageOf(s, kb, chain, kitWillFinish(s, kb, chain), !!kb.counter && kitCounterOpen(s));
  const e = blockEffect(s, b, chain);
  return e ? e.skill.powerInAttacks * e.mult * unitDamage(p) * guardPose : 0;
}

/** 전용 블록 피해 (치명·특성 배율 전): 마무리 기술이면 finisherPower, 아니면 power × 체인 단계 배율 — × 강화 × 기본 공격 1회분 × 능력치 비 × 방어 자세, 반격이면 × damageMult */
export function kitDamageOf(s: CombatState, kb: CombatKitBlock, chain: number, finisher = false, counter = false): number {
  const p = s.params;
  const tier = kb.tiers[Math.min(kb.tiers.length, Math.max(1, chain)) - 1] ?? 1;
  const base = finisher && kb.stack ? kb.stack.finisherPower : kb.power * tier;
  return base * kb.mult * unitDamage(p) * plainHitMultiplier(s) * stanceMultiplier(s) * (counter && kb.counter ? kb.counter.damageMult : 1);
}

/** 이 체인이 마무리 기술(흑관 등)이 되는가: 스택 장치 블록의 최대 체인 + 스택 가득 */
export function kitWillFinish(s: Pick<CombatState, 'kit' | 'params' | 'liberation'>, kb: CombatKitBlock, chain: number): boolean {
  return !!kb.stack && !!s.kit && chain >= kb.tiers.length && s.kit.stack >= kb.stack.full && !kitBare(s);
}

/** 전용 블록 기술 이름 (체인·마무리 기술) */
export function kitMoveName(s: Pick<CombatState, 'kit' | 'params' | 'liberation'>, kb: CombatKitBlock, chain: number): string {
  if (kitWillFinish(s, kb, chain)) return kb.stack!.finisherName;
  return kb.tierNames[Math.min(kb.tierNames.length, Math.max(1, chain)) - 1] ?? kb.name;
}

/** 방어 자세 중이면 내 블록 피해 배율(<1), 아니면 1 */
export function stanceMultiplier(s: CombatState): number {
  const pat = s.enemy.def.pattern;
  return s.enemy.stance && pat?.kind === 'stance' ? pat.blockDamageMultiplier : 1;
}

/** 내 평타 치명 확률 (C.63 → C.220 평타 치명): 기본 + 특성 합, 0 ~ 상한 */
export function critChanceOf(p: CombatParams): number {
  return Math.min(p.critChanceMax, Math.max(0, p.critChance));
}

/** 내 블록 치명 확률 (GDD 126-1 확정 ②, C.220): 블록 치명 기본 + 특성 합, 0 ~ 블록 상한 (블록 보정 가산 전). 옛 상태는 평타 값 */
export function blockCritChanceOf(p: CombatParams): number {
  return Math.min(p.blockCritChanceMax ?? p.critChanceMax, Math.max(0, p.blockCritChance ?? p.critChance));
}

/** 진화체 치명 확률 + (평타 / block = 블록): trait = 4단계 한 줄 특성(evoCrit·evoBlockCrit), ability = 고유 능력(능력치 crit·blockCrit·이번 평타 basicCrit).
 *  둘 다 치명 상한(70%) 안에서 더한다 — 고유 능력에 critBreak 표시가 있을 때만 ability 몫이 상한을 넘는다(GDD 7-4 v6.182, C.529) */
export function evoCritUpOf(s: CombatState, block = false): { trait: number; ability: number } {
  const p = s.params;
  const trait = block ? p.abilityEffects.evoBlockCrit ?? 0 : p.abilityEffects.evoCrit ?? 0;
  const ability = !p.evo ? 0 : block ? evoStat(s, 'blockCrit') : evoStat(s, 'crit') + evoBasicCritNow(s);
  return { trait, ability };
}

/** 치명 확률 (GDD 7-4 v6.182, C.529): 기본 + 특성 + 가산(bonus) + 진화체 특성·능력(evoBonus = 이번 블록 능력 치명 +) 합, 0 ~ 상한(70%, 물 치명 특성만 상한 + 그 값).
 *  고유 능력 critBreak 가 켜져 있으면(늘 / 조건이 참인 동안) 능력 몫(ability + evoBonus)만 상한 위에 얹는다(최대 evoAbilityCaps.critBreakMax = 100%) */
export function playerCritChanceOf(s: CombatState, bonus = 0, block = false, evoBonus = 0): number {
  const p = s.params;
  const cap = block ? p.blockCritChanceMax ?? p.critChanceMax : p.critChanceMax;
  const base = (block ? blockCritChanceOf(p) : critChanceOf(p)) + bonus;
  const up = evoCritUpOf(s, block);
  const ability = up.ability + evoBonus;
  if (evoCritBreakOn(s)) return Math.max(0, Math.min(Math.max(cap, BALANCE.provisional.evoAbilityCaps.critBreakMax), Math.min(cap, base + up.trait) + ability));
  return Math.max(0, Math.min(cap, base + up.trait + ability));
}

/** 치명타 판정 한 번: 맞으면 횟수를 세고 true. 확률 0 이면 난수를 쓰지 않는다. block = 블록 공격(블록 치명), bonus = 블록 공격 치명 가산(GDD 84장 3번), evoBonus = 진화체 고유 능력 이번 블록 치명 + */
export function rollCrit(s: CombatState, who: 'player' | 'enemy', bonus = 0, block = false, evoBonus = 0): boolean {
  if (s.script) return false; // 각본 전투는 난수 없이 (GDD 123장 5)
  const p = s.params;
  if (who === 'player' && kitEvadeBuffOn(s)) bonus += p.kit!.evadeBuff!.critChance; // 회피 치명 버프 (GDD 12-4 v6.066)
  // 진화체 고유 능력 치명 확정 (GDD 8-7 1차 백랑파 등): 이번 평타
  if (who === 'player' && !block && s.evo?.forceCrit) {
    s.crits = (s.crits ?? 0) + 1;
    (s.prd ??= newPrdCounters()).basicCrit = 0; // 확정 발동도 발동 — PRD 횟수 0 (GDD 7-4 v6.360)
    return true;
  }
  // 진화체 특성·고유 능력 치명 + (GDD 8-7 1차, C.499): 상한 70% 안 — 돌파는 critBreak 능력만 (GDD 7-4 v6.182, C.529)
  const chance = who === 'enemy' ? Math.min(p.critChanceMax, Math.max(0, p.enemyCritChance)) : playerCritChanceOf(s, bonus, block, evoBonus);
  if (chance <= 0) return false;
  s.critRng ??= createRng((s.seed ^ CRIT_SEED_SALT) >>> 0);
  // PRD (GDD 7-4 v6.360): 판정 종류마다 횟수 따로 — 판정 확률 = C(지금 확률) × (안 터진 횟수 + 1). 난수는 판정마다 한 번(같은 시드 = 같은 결과)
  const prd = (s.prd ??= newPrdCounters());
  const key = who === 'enemy' ? 'enemyCrit' : block ? 'blockCrit' : 'basicCrit';
  const crit = s.critRng;
  const r = prdRoll(prd[key], chance, () => nextFloat(crit));
  prd[key] = r.fails;
  if (!r.hit) return false;
  if (who === 'player') s.crits = (s.crits ?? 0) + 1;
  else s.enemyCrits = (s.enemyCrits ?? 0) + 1;
  return true;
}

/** 확정 치명 (탈착 특성 '전투 첫 블록'): 굴리지 않고 세기만. 확정도 발동이라 PRD 횟수 0 (GDD 7-4 v6.360). 각본 전투는 치명 없음 */
function sureCrit(s: CombatState, block: boolean): boolean {
  if (s.script) return false;
  s.crits = (s.crits ?? 0) + 1;
  (s.prd ??= newPrdCounters())[block ? 'blockCrit' : 'basicCrit'] = 0;
  return true;
}

/** 내 공격 피해에 치명타를 굴린다: 피해가 있을 때만 */
function playerCrit(s: CombatState, damage: number, bonus = 0, block = false, evoBonus = 0, sure = false): { damage: number; crit: boolean } {
  if (damage <= 0 || !(sure ? sureCrit(s, block) : rollCrit(s, 'player', bonus, block, evoBonus))) return { damage, crit: false };
  const extra = (kitEvadeBuffOn(s) ? s.params.kit!.evadeBuff!.critDamage : 0) + (s.params.evo ? evoStat(s, 'critDmg') + (block ? s.evo?.critDmgNow ?? 0 : 0) : 0) + (s.params.abilityEffects.evoCritDmg ?? 0) + (s.t4 ? t4CritDmgNow(s) : 0) + (s.params.detach?.critDmg ?? 0); // 회피 치명 버프 치명 피해 +30% (GDD 12-4 v6.066) · 진화체 고유 능력 치명 피해 + (C.499)
  return { damage: damage * (s.params.critMultiplier + extra), crit: true };
}

// ── 진화체 특성 (C.89, GDD 39장): 효과 종류별 공통 처리. 수치는 params.abilityEffects ──

/** 특성 발동 한 번 세기 + 화면 사건 */
export function proc(s: CombatState, effect: AbilityProc, damage = 0): void {
  const m = (s.abilityProcs ??= {});
  m[effect] = (m[effect] ?? 0) + 1;
  emit(s, { kind: 'ability', effect, damage });
}

/** 시간이 갈수록 오르는 보너스: everySeconds 마다 +per, 최대 max */
function rampBonus(s: CombatState, r: { per: number; everySeconds: number; max: number } | undefined): number {
  return r ? Math.min(r.max, r.per * Math.floor(elapsedSeconds(s) / r.everySeconds)) : 0;
}

/** 특성이 내 공격 피해에 곱하는 배율 (피의 갈증·부식·억눌린 힘·폭주(호로화)·사냥꾼). block = 블록 공격이면 균형도 */
export function abilityPowerOf(s: CombatState, block: boolean): number {
  const a = s.params.abilityEffects;
  const hpRatio = s.player.hp / Math.max(1e-6, s.player.maxHp);
  let m = 1;
  if (block && a.blockPower) m *= 1 + a.blockPower;
  if (a.bloodlust) m *= 1 + a.bloodlust.max * Math.min(1, Math.max(0, (1 - hpRatio) / Math.max(1e-6, 1 - a.bloodlust.fullAt)));
  m *= 1 + rampBonus(s, a.corrode);
  m *= 1 + rampBonus(s, a.rampUp);
  if (a.desperate && hpRatio < a.desperate.below) m *= 1 + a.desperate.bonus;
  if (a.eliteSlayer && (s.enemy.def.class === 'elite' || s.boss)) m *= 1 + a.eliteSlayer;
  if (a.mutation) m *= 1 + a.mutation.dealt;
  return m * detachDealtMult(s);
}

/** 내 공격 피해: 특성 배율 → 블록 플레이 보정(GDD 84장 3번, 물공 몸 아님)·평타형 대가(물공 몸, C.142) → 속성 피해(GDD 48장, elements = 공격 속성, 비면 무속성) → 치명타(블록은 치명 가산). 반사·독·공허 블록은 이 길을 지나지 않는다 */
export function playerHit(s: CombatState, damage: number, block: boolean, elements: readonly string[], extraCrit = 0, evoCrit = 0): { damage: number; crit: boolean; elem?: ElemHit } {
  const p = s.params;
  const elem = elementDamageBonus(p.evo ? evoElementDamageParams(s) : p, elements);
  // 블록 플레이 보정은 블록형 몸만 (평타형 = 물공 몸은 블록이 평타를 돕는 몸이라 없음 — 84장 3번 "평타캐보다"), 물공 몸은 대신 평타형 대가(C.142)
  // C.757 (마스터AW A ②): 평타형 대가·블록 플레이 보정 제외는 진화체 고유 블록을 가졌을 때만 — 얻는 것이 없으면 대가도 없다(대응 블록 없는 물리 몸 = 보통 몸)
  const physOn = physBodyOn(p);
  const blockPlay = block && !physOn;
  const blockMult = block ? (p.blockDamageMultiplier ?? 1) * (blockPlay ? (p.blockPlayDamage ?? 1) : 1) : 1;
  const physMult = physOn ? (p.physBlock?.damage ?? 1) : 1;
  // 무월수련 동안 주는 피해 × (GDD 12-4 v6.074 — 수련 게이지 모드, 두 번째 해방 전)
  const masteryMult = p.kit?.mastery && kitMasteryOn(s) && !s.kit?.second ? p.kit.mastery.damageMult : 1;
  // 진화체 고유 능력 주는 피해 + (GDD 8-7 1차, C.499: 화상·호로화 게이지 비례 등)
  const evoDealt = p.evo ? 1 + evoStat(s, 'dealt') : 1;
  const dt = damage > 0 ? detachBlockHit(s, block) : { mult: 1, crit: false }; // 탈착 특성: 3체인 + · 전투 첫 블록
  const hit = playerCrit(s, damage * dt.mult * (s.t4 ? t4DealtMult(s, block) : 1) * abilityPowerOf(s, block) * blockMult * physMult * masteryMult * evoDealt * uniqueDealtMult(s, block) * (elem ? 1 + elem.pct / 100 : 1), (blockPlay ? (p.blockPlayCrit ?? 0) : 0) + extraCrit, block, evoCrit, dt.crit);
  return elem ? { ...hit, elem } : hit;
}

/** 진화체 속성 피해 + (C.643 아르코이리스 주속성): 속성 피해 칸(%)에 고유 능력 elementDamage 를 더한 표 — 없으면 params 그대로 */
export function evoElementDamageParams(s: CombatState): Pick<CombatParams, 'elementDamage'> {
  const add = evoStatByElement(s, 'elementDamage');
  const keys = Object.keys(add);
  if (keys.length === 0) return s.params;
  const out: Record<string, number> = { ...s.params.elementDamage };
  for (const k of keys) out[k] = (out[k] ?? 0) + add[k]! * 100; // 능력 값은 비율, 속성 피해 칸은 %
  return { elementDamage: out };
}

/** 펫 공통 특성 속성 피해 + (이 공격 속성들 가운데 가장 큰 값, 없으면 0) */
export function petElemBonus(p: Pick<CombatParams, 'petTraits'>, elements: readonly string[]): number {
  const el = p.petTraits?.elem;
  if (!el) return 0;
  return elements.reduce((m, e) => Math.max(m, el[e] ?? 0), 0);
}

/** 추가 데미지 비율 (C.672): 내 일반 공격 타(basic) = basic, 블록 타(block 사건) = block, 그 밖(펫·반사·되갚기·분신 등) 0 */
export function extraDamageRateOf(p: CombatParams, h: Omit<PendingHit, 'atTick'>): number {
  const x = p.extraDamage ?? CX.extraDamage;
  if (h.basic && h.event.kind === 'player-attack') return Math.max(0, x.basic);
  if (h.event.kind === 'block') return Math.max(0, x.block);
  return 0;
}

/** 진화체 블록 피해 배율 (GDD 8-7 1차, C.499): 1 + 고유 능력 blockPower + 이 블록 blockMult + 4단계 특성 n체인 위력 */
export function evoBlockMultOf(s: CombatState, chain: number, ctx: { mult: number } | null): number {
  const cp = s.params.abilityEffects.chainPower?.filter((x) => x.chain === chain).reduce((a, x) => a + x.bonus, 0) ?? 0;
  return 1 + (s.params.evo ? evoStat(s, 'blockPower') : 0) + (ctx?.mult ?? 0) + cp;
}

/** 평타 1회분 피해 단위 (특성 배율·치명 전): 공격력 ÷ 적 방어 × 내 속성 상성 × 기본 공격 배율 */
export function evoBasicUnitOf(s: CombatState, ignore = 0): number {
  const p = s.params;
  return unitDamage(p) * p.attackPowerMultiplier * playerHitMultiplier(s, p.playerElements, PLAYER_BASIC_CATEGORY, ignore).mult;
}

/** 성향·강화 보정 (옛 막기·회복 블록 세기 → GDD 105장 수정: 막기 = 게이지 차는 속도, 회복 = 회복 소모품 회복량) */
export function roleBoostOf(p: CombatParams, role: 'guard' | 'heal'): number {
  const m = temperamentOf(p);
  return ((role === 'guard' ? m.guard : m.heal) / m.attack) * (p.guardHealEnhance ?? 1);
}

/** 적의 공격 상성 (적 속성 → 내 속성) */
export function enemyMatchup(s: CombatState): Matchup {
  return matchup(enemyElements(s.enemy.def), s.params.playerElements);
}

/** 적 공격 피해 (GDD 20-3): 기본 공격 N회 분량 × 흔들림 × 받는 피해 배율 × 능력치 비(적 → 나, 적 분류) × 상성 × 분류별 받는 피해 */
/**
 * 이번 적 공격의 분류 (GDD v6 7-10, 보관본 245장 11 정정): 공격마다 데이터로 — 일반 공격·반격 = attackCategory, 강공격 = pattern.heavyCategories[순번].
 * 없으면 그 적 category 를 물려받는다(물리 적 = 전부 물리, 특수 적 = 전부 특수). mixed 면 physicalShare(없으면 balance mixedPhysicalShare) 비율로 굴린다. 적 id 분기 없음
 */
export function enemyAttackCat(s: CombatState, heavyOrder: number | null = null): AttackCategory {
  const def = s.enemy.def;
  const pat = def.pattern;
  const list = heavyOrder !== null && pat && 'heavyCategories' in pat ? pat.heavyCategories : undefined;
  const c = (heavyOrder !== null ? list?.[heavyOrder] : def.attackCategory) ?? def.category;
  if (c !== 'mixed') return c;
  return nextFloat(s.rng) < (def.physicalShare ?? CX.mixedPhysicalShare) ? 'physical' : 'special';
}

/** 이번 강공격의 한 주기 안 순번(0부터): 연속 강공격 = 몇 번째 타, 강공격·봉인 번갈아 = 순서 속 몇 번째 강공격 */
export function heavyOrderOf(s: CombatState, chainLeft: number): number {
  const pat = s.enemy.def.pattern;
  if (pat?.kind === 'heavy-chain') return Math.max(0, pat.hits - 1 - chainLeft);
  if (pat?.kind === 'heavy-seal') {
    const at = (s.enemy.actionIndex - 1 + pat.sequence.length) % pat.sequence.length;
    return Math.max(0, pat.sequence.slice(0, at + 1).filter((a) => a === 'heavy').length - 1);
  }
  return 0;
}

export function enemyDamage(s: CombatState, inAttacks: number, cat: AttackCategory = s.enemy.def.category): number {
  const p = s.params;
  const jitter = 1 + (nextFloat(s.rng) * 2 - 1) * p.enemyDamageVariance;
  const els = enemyElements(s.enemy.def);
  const ratio = statRatio(s.enemy.stats, s.player.stats, cat);
  const em = enemyMatchup(s);
  const mm = em === 'strong' && p.abilityEffects.noWeak ? 1 : matchupMultiplier(p, em);
  const mutation = 1 - (p.abilityEffects.mutation?.taken ?? 0);
  return inAttacks * p.playerAttackDamage * jitter * p.damageTakenMultiplier * ratio * mm * p.categoryTaken[cat] * mutation * uniqueTakenMult(s) * (s.t4 ? t4FoeDamageMult(s) : 1) * detachTakenMult(s);
}

/** 지금 막기 상태의 경감 (GDD 105장 수정 v5.233): 강공격 = 완전히 막음, 일반 공격 = 경감 없음 */
export function guardReductionOf(s: CombatState, heavy = false): number {
  return s.guard.ticks > 0 && heavy ? 1 : 0;
}
