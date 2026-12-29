// 전투 결과 → 런 로그 BattleRecord (GDD 9장, CLAUDE.md 규칙 4). 매치3 시절 필드는 0/빈 값으로 채워 호환한다
import { canAbsorb } from '../absorb/offer';
import { emptyLegacyMatches, type BattleRecord } from '../runLog';
import { elapsedSeconds, liberationUsedAt, zeroElementDamage, type CombatState } from './combat';
import { evoProcsOf } from './evoUnique';

export interface BattleContext {
  factionId: string;
  /** 원정 밖(전투 연습)은 0 */
  runId?: number;
  lap?: number;
  tierIndex?: number;
}

export function buildBattleRecord(s: CombatState, ctx: BattleContext): BattleRecord {
  return {
    runId: ctx.runId ?? 0,
    lap: ctx.lap ?? 0,
    turns: 0,
    matchesByRole: emptyLegacyMatches(),
    won: s.status === 'won',
    skillsUsed: [...s.skillsUsed],
    enemyClass: s.enemy.def.class,
    tierIndex: ctx.tierIndex ?? 0,
    enemyId: s.enemy.def.id,
    factionId: ctx.factionId,
    seed: s.seed,
    riskGained: s.riskGained,
    absorbGained: 0,
    lossReason: s.lossReason,
    durationSeconds: Math.round(elapsedSeconds(s) * 10) / 10,
    blocksByTrait: { ...s.blocksByTrait },
    blocksByChain: [...s.blocksByChain],
    chain3Count: s.chain3Count,
    chainsByFamily: Object.fromEntries(Object.entries(s.chainsByFamily).map(([k, v]) => [k, [...v] as [number, number, number]])),
    combosTriggered: 0, // 콤보 블록은 C.989 에 삭제 (GDD 7-7 v6.703) — 필드는 옛 기록 호환으로 남긴다
    comboBlocksUsed: 0,
    guardSuccesses: s.guardSuccesses,
    voidUsed: s.voidUsed,
    specialUsed: false, // SP 필살 블록은 C.118 에 삭제 (GDD 66장) — 런 로그 필드는 옛 기록 호환으로 남긴다
    finisherKind: s.finisher?.kind ?? null,
    finisherTraitId: s.finisher?.traitId ?? null,
    finisherElement: s.finisher?.element ?? null,
    absorbable: canAbsorb(s),
    storedUsed: 0, // 저장형 필살기는 C.134 에 삭제 (GDD 83장) — 런 로그 필드는 구조 유지
    storedWasted: 0,
    liberationUsed: s.liberation.usedAtTick !== null,
    liberationAt: liberationUsedAt(s),
    liberationUses: s.liberation.uses,
    liberationChains: s.liberation.chains,
    crits: s.crits ?? 0,
    enemyCrits: s.enemyCrits ?? 0,
    abilityProcs: { ...s.abilityProcs, ...evoProcsOf(s) }, // 진화체 고유 능력 발동 = evo:<글자> (GDD 8-7 1차, C.499)
    elementDamage: { ...zeroElementDamage(), ...s.params.elementDamage },
    startHp: Math.round(Math.min(1, Math.max(0, s.params.playerStartHpFraction)) * 1000) / 1000,
    itemUsed: s.itemUsed,
    ...((s.itemUses ?? 0) > 1 ? { itemUses: s.itemUses } : {}),
    ...(s.params.petAttack ? { pet: { id: s.params.petAttack.petId, dealt: Math.round(s.petDealt ?? 0), buffs: s.petBuff?.procs ?? 0, ...(s.petRevived ? { revived: true } : {}) } } : {}), // 펫 (C.650)
    gearUses: s.inputs.filter((x) => x.input.type === 'gear').length,
    ...(s.status === 'won' && s.finisher?.kind === 'dot' && s.finisher.dotElement ? { dotKill: s.finisher.dotElement } : {}), // 지속 피해로 처치 (GDD 8-5 v6.164 독 진화 조건, C.532)
    ...(s.execution && s.execution.attempts > 0 ? { foeExecutes: { attempts: s.execution.attempts, blocked: s.execution.blocked } } : {}),
    ...(s.kit && s.params.kit ? { kit: { id: s.params.kit.id, counters: s.kit.counters, finishers: s.kit.finishers, revives: s.kit.revives, ...(s.params.kit.riskRelease || s.params.kit.riskDrain ? { modeEnters: s.kit.modeEnters, modeExits: s.kit.modeExits, riskSpent: s.kit.riskSpent } : {}), ...(s.params.kit.mastery ? { secondEnters: s.kit.secondEnters, finals: s.kit.finals } : {}),
      ...(s.params.kit.mode ? { mode: s.params.kit.mode } : {}),
      ...(s.params.kit.stance ? { modeEnters: s.kit.modeEnters, modeExits: s.kit.modeExits, stanceSwitches: s.kit.switches, parries: s.kit.parries, parryFails: s.kit.parryFails, breaks: s.kit.breaks } : {}) } } : {}),
  };
}
