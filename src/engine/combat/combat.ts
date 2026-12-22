// 전투 v2: 실시간 자동 전투 + 스킬 블록 체인 (GDD 3-5). 종족 무관 순수 로직, 화면과 분리.
// 고정 틱(BALANCE.provisional.combat.tickSeconds) 시뮬레이션: createCombat(seed, setup) → step(state, input?) 반복.
// 같은 시드 + 같은 입력 기록 = 같은 결과. 상태는 평범한 객체(rng 포함)라 structuredClone 으로 복제할 수 있다.
// 화면은 step 을 실시간(1x/2x)으로 부르고, 테스트·봇은 헤드리스로 빠르게 돌린다.
// 실시간 전투 엔진의 입구 — 내용은 core/ 에 역할별로 나눠 두었다 (다른 파일은 여기나 combat/index 에서 import 한다).
// 무엇을 고치려면 어느 파일인지는 docs/code-map.md. core/ 안의 파일은 이 입구를 import 하지 않는다(순환 방지).

export {
  type BlockPoolParams, type PoolEntry, type CombatSkill, type FoeExecuteParams, type FamilyCombat, type ComboRule, type CombatParams,
  type CombatKitBlock, type CombatKit, type CombatStance, type CombatStanceKit, type KitFinisherCine, type HitDelayParams, type MotionSpec,
  type MotionParams, type MotionFit, type BattleItemEffect, type ActiveGearEffect, type PhysBlock, type ElemHit, type AbilityEffects,
  type AbilityProc, type BossSetup, type SpawnEntry,
} from './core/paramTypes';
export {
  type KitCombatState, type CombatInput, type CombatStatus, type LossReason, type Finisher, type HitCategory, type CombatEvent,
  type SwingHit, type PendingHit, type CombatState, type CombatScript, type LiberationState, type Dot, type CombatSetup, type BossState,
  type SpawnGaugeView,
} from './core/stateTypes';
export {
  BASIC_SKILL_ID, BASIC_GUARD_ID, BASIC_HEAL_ID, isBasicBlockId, KIT_TRAIT_PREFIX, kitBlockOf, ELEMENT_DAMAGE_IDS, zeroElementDamage,
  elementDamageBonus, ticksOf, LIBERATION_GAUGE_MAX, elapsedSeconds, timeLeftSeconds, PLAYER_BASIC_CATEGORY, PLAYER_BLOCK_CATEGORY,
  drainCombatEvents,
} from './core/base';
export { defaultCombatParams } from './core/params';
export { blockMotionTarget, blockMotionOf, fitMotion, motionSpecOf, hitDelayTicks, blockHitDelayOf, blockHitKey } from './core/motion';
export {
  kitEvadeBuffOn, kitEvadeBuffSecondsLeft, kitBare, kitRiskOf, kitMasteryOn, kitSecondOn, kitNextReleaseIsSecond, maxChain, chainCapOf,
  kitSpawnCutOf, kitCounterOpen, liberationActive, canLiberate, liberationUsedAt, withNormalHeavy, blockSealed, canGuard, canUseItem,
  itemUsesMaxOf, canUseGear, stanceOf, kitStanceBlockOf, kitStanceStackOf, canSwitchStance, stanceSwitchWaitOf, stanceHoldBonusOf,
  stanceCloneCountOf, stanceDrawPreviewOf, stanceBreakTakenOf, stanceLitCountOf, halted, kitCineOn,
} from './core/status';
export {
  tieredSpeedFactor, bodySpeedStatOf, refSpawnSeconds, statFactorMinOf, speedSeconds, speedFactorOf, blockSpeedFactorOf,
  baseSpawnSecondsOf, speedConvertGainOf, convertSpawnDivOf, spawnSecondsNow, uniformStats, playerStatsOf, enemyStatsOf, offenseStat,
  defenseStat, statRatio, playerAttackSecondsOf, attackSecondsNow, liberationSpawnSpeedOf, enemyAttackSecondsOf, basicPowerOf,
  blockElementOf, stanceBasicPowerOf, spawnGaugeOf,
} from './core/stats';
export {
  isFormBlockUse, physBodyOn, basicSources, blockSources, spawnSecondsOf, basicShareOf, basicSpawnSecondsOf, basicTimerPoolOf,
  physSpawnSecondsOf, normalSlotSkillOf, blockPoolOf, spawnRatesOf, spawnTableOf, hasOwnBlock, kitSkillOf, comboOf, sourceOf, voidChanceOf,
} from './core/pool';
export {
  foeHpBandMult, matchupMultiplier, enemyElements, skillMatchup, isEffective, tierEffect, blockEffect, liberationHit, blockDamage,
  kitDamageOf, kitWillFinish, kitMoveName, stanceMultiplier, critChanceOf, blockCritChanceOf, evoCritUpOf, playerCritChanceOf,
  abilityPowerOf, petElemBonus, enemyMatchup,
} from './core/damage';
export { grantExtraBlocks } from './core/spawns';
export { kitBasicShot } from './core/kit';
export { foeExecuteLineOf, foeExecuteRingOf, forfeitCombat } from './core/enemy';
export { extraBasicAttack } from './core/attack';
export { blockMotionBusy, applyInput } from './core/useBlock';
export { createCombat, liberationStartGaugeOf } from './core/create';
export { scriptLandHit, scriptSpawnBlock, scriptFillLiberation, scriptHeavyCast } from './core/script';
export { step, replayCombat } from './core/step';
import './core/evoApi';
export { evadeTotalOf } from './core/counter';
