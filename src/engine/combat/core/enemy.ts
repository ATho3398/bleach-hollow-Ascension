// 적 행동 — 강공격·반격·처형·보스 기믹·회피

import { canFoeExecute } from '../../../data/elements';
import type { EnemyPattern } from '../../../data/schema';
import { nextInt } from '../../rng';
import { uniqueHeavyMult } from '../legendUnique';
import type { BossSetup, CombatParams } from './paramTypes';
import type { BossState, CombatState } from './stateTypes';
import { PLAYER_BASIC_CATEGORY, emit, shownCat, ticksOf } from './base';
import { hitDelayTicks } from './motion';
import { lanternTakenOf, stanceLitCountOf, stanceOf, stanceReleaseOn } from './status';
import { enemyAttackCat, enemyDamage, enemyElements, enemyMatchup, guardReductionOf, heavyOrderOf, hogyokuAddOf, playerHit, playerHitMultiplier, rollCrit, unitDamage } from './damage';
import { inputTickLead } from './tickLead';
import { strike, takeDamage } from './hits';
import { evaded } from './counter';
import { addStanceStacks, clearLanterns } from './stance';

/** 첫 기믹까지의 간격(초): 기믹 종류마다 */
export function gimmickEverySeconds(b: BossSetup): number {
  return b.gimmick === 'summon' && b.summon ? b.summon.everySeconds : b.sealEverySeconds;
}

/** 보스 기믹 seal (GDD 25-3): 간격마다 봉인 안 된 블록 cells 개를 골라 봉인한다. 바가 비어 있으면 블록이 생길 때까지 다음 틱에 다시 본다 */
export function bossGimmick(s: CombatState, b: BossState): void {
  if (b.setup.gimmick === 'summon') return bossSummon(s, b);
  if (b.setup.gimmick !== 'seal') return; // element 는 페이즈가 바뀔 때(updateBossPhase), reflect 는 종류 자리만 (GDD 25-7)
  if (--b.gimmickTimer > 0) return;
  const free = s.tray.filter((x) => !(x.sealTicks && x.sealTicks > 0));
  if (free.length === 0) {
    b.gimmickTimer = 1;
    return;
  }
  b.gimmickTimer = ticksOf(s.params, b.setup.sealEverySeconds);
  for (let k = 0; k < b.setup.sealCells && free.length > 0; k++) {
    const blk = free.splice(nextInt(s.rng, free.length), 1)[0]!;
    blk.sealTicks = ticksOf(s.params, b.setup.sealSeconds);
    b.seals++;
    emit(s, { kind: 'cell-seal', uid: blk.uid, seconds: b.setup.sealSeconds });
  }
}

/** 보스 기믹 summon (GDD 35장): 간격마다 졸개 1마리(한 번에 1마리만 — 있으면 그 차례는 건너뛴다). 졸개는 살아 있는 동안 작은 공격을 한다(막기로 경감) */
function bossSummon(s: CombatState, b: BossState): void {
  const sm = b.setup.summon;
  if (!sm) return;
  const m = b.minion;
  if (m && !s.params.enemyPassive && --m.attackTimer <= 0) {
    m.attackTimer = ticksOf(s.params, sm.attackSeconds);
    if (!evaded(s)) {
      const raw = enemyDamage(s, sm.attackInAttacks);
      const guarded = s.guard.ticks > 0;
      const damage = raw * (1 - guardReductionOf(s));
      emit(s, { kind: 'minion-attack', damage, guarded });
      takeDamage(s, damage);
      if (s.status !== 'playing') return;
    }
  }
  if (--b.gimmickTimer > 0) return;
  b.gimmickTimer = ticksOf(s.params, sm.everySeconds);
  if (b.minion) return;
  // 졸개 체력 = 기본 공격 N회 분량 (보스 체력과 같은 식, CLAUDE.md 규칙 3)
  const p = s.params;
  const hp = sm.hpInAttacks * p.hpAttackScale * p.playerAttackDamage * p.growthMultiplier * p.hpScale;
  b.minion = { hp, maxHp: hp, attackTimer: ticksOf(p, sm.attackSeconds) };
  b.summons = (b.summons ?? 0) + 1;
  emit(s, { kind: 'boss-summon', hp });
}

/**
 * 강공격 빔 발사 준비 (GDD 245장 3): 예고가 끝나기 hitDelay.heavy(빔 모션이 닿는 데 걸리는 시간) 전에 'heavy-windup' 을 한 번 낸다.
 * 화면은 그때 모션을 시작해 예고가 끝나는 틱에 빔이 닿고, 엔진은 그 틱에 바로 판정한다(막기 중이면 그 순간 막힘). 예고가 더 짧으면 예고 시작에 바로
 */
export function heavyWindup(s: CombatState): void {
  const c = s.enemy.cast;
  if (!c || c.windup || c.ticks <= 0) return;
  if (c.ticks > hitDelayTicks(s.params, s.params.hitDelay.heavy)) return;
  c.windup = true;
  emit(s, { kind: 'heavy-windup', atTick: s.tick + c.ticks }); // 남은 틱마다 한 번씩 줄어 0 이 되는 틱 = 판정 틱
}

/** 패링 성공: 막기 창 닫힘·게이지 다시 가득 · 스택 +stacks(+ 불 1개당 perStacks) · 적 행동 정지 stunSeconds(+ 불 1개당 perStun) · 방어 무시 피해 × power(× (1 + 불 1개당 perPower)) · 불 꺼짐 */
function parrySuccess(s: CombatState): void {
  const st = stanceOf(s);
  const pr = st?.parry;
  const k = s.kit;
  if (!st || !pr || !k) return;
  const p = s.params;
  k.parryOpen = false;
  k.parries++;
  s.guard.ticks = 0;
  s.guardGauge = 1;
  const ln = st.lanterns && stanceReleaseOn(s) ? st.lanterns : null;
  const lit = ln ? stanceLitCountOf(s) : 0;
  addStanceStacks(s, pr.stacks + (ln ? ln.perStacks * lit : 0));
  s.knockbackTicks = Math.max(s.knockbackTicks ?? 0, ticksOf(p, pr.stunSeconds + (ln ? ln.perStun * lit : 0)));
  emit(s, { kind: 'kit-parry', ok: true });
  const hit = playerHitMultiplier(s, p.playerElements, PLAYER_BASIC_CATEGORY, pr.ignoreDefense);
  const { damage: dmg0, crit, elem } = playerHit(s, unitDamage(p) * p.attackPowerMultiplier * hit.mult * pr.power * (1 + (ln ? ln.perPower * lit : 0)), false, p.playerElements);
  const damage = dmg0 > 0 ? dmg0 + hogyokuAddOf(s, PLAYER_BASIC_CATEGORY, pr.power) : dmg0; // 붕옥 데미지 (C.679)
  clearLanterns(s);
  strike(s, 0, { target: 'enemy', amount: damage, event: { kind: 'player-attack', damage, matchup: hit.matchup, crit, elem, kitShot: pr.name }, finisher: { kind: 'basic-attack', traitId: null, element: null, matchup: hit.matchup }, elements: [...p.playerElements], basic: true });
}

export function shuffleTray(s: CombatState): void {
  const t = s.tray;
  // 고정 특수 블록 (GDD 8-7 1차 공화 공허 블록, C.499)은 제자리 — 나머지 칸끼리만 섞는다 (고정이 없으면 옛 순서 그대로)
  const free = t.map((b, i) => (b.fixed ? -1 : i)).filter((i) => i >= 0);
  for (let k = free.length - 1; k > 0; k--) {
    const i = free[k]!;
    const j = free[nextInt(s.rng, k + 1)]!;
    [t[i], t[j]] = [t[j]!, t[i]!];
  }
  emit(s, { kind: 'shuffle' });
}

/** 강공격 착탄: 막기 상태면 크게 줄고(막기 성공), 반사 효과가 있으면 막은 피해를 돌려준다.
 *  GDD 245장 3: 예고가 끝나는 이 틱에 바로 판정·피해(옛 hitDelay.heavy 만큼 뒤 착탄 삭제). 빔 모션은 heavy-windup 때 시작했으므로 그랬으면 사건은 landed */
export function resolveHeavy(s: CombatState, wound = false, chainLeft = 0): void {
  const pattern = s.enemy.def.pattern;
  const sc = s.script;
  if (sc) {
    // 각본 전투 (GDD 123장 5): 강공격 패턴이 없는 적도 각본이 시전시킨다. 못 막으면 체력을 leaveHpFraction 만 남긴다
    sc.heavyHits++;
    const guarded = s.guard.ticks > 0;
    if (guarded) s.guardSuccesses++;
    const damage = guarded ? 0 : Math.max(0, s.player.hp - s.player.maxHp * sc.leaveHpFraction);
    strike(s, 0, { target: 'player', amount: damage, event: { kind: 'heavy-hit', damage, guarded, reflected: 0, matchup: enemyMatchup(s), crit: false, ...(wound ? { landed: true } : {}) }, elements: enemyElements(s.enemy.def) });
    return;
  }
  if (!pattern || !('heavyInAttacks' in pattern)) return;
  if (evaded(s)) return;
  const crit = rollCrit(s, 'enemy');
  const cat = enemyAttackCat(s, heavyOrderOf(s, chainLeft));
  let damage = enemyDamage(s, pattern.heavyInAttacks * (pattern.kind === 'heavy-chain' ? s.params.heavyChainHitMultiplier : s.params.heavyHitMultiplier), cat) * (crit ? s.params.critMultiplier : 1);
  const guarded = s.guard.ticks > 0;
  // 패링 성공 (GDD 12-4 천년혈전, C.460): 피해 0 · 스택 · 적 자세 무너짐 · 방무 피해
  if (guarded && s.kit?.parryOpen) {
    strike(s, 0, { target: 'player', amount: 0, event: { kind: 'heavy-hit', damage: 0, guarded: true, reflected: 0, matchup: enemyMatchup(s), crit, cat: shownCat(cat), ...(wound ? { landed: true } : {}) }, elements: enemyElements(s.enemy.def) });
    s.guardSuccesses++;
    parrySuccess(s);
    return;
  }
  // 천쇄참월 불 켠 블록 (C.460): 강공격에 맞으면 1개당 받는 피해 + (막기로 막아도 맞은 몫에) — 뒤에 모두 꺼짐
  if (!guarded) damage *= lanternTakenOf(s);
  damage *= uniqueHeavyMult(s);
  let reflected = 0;
  if (guarded) {
    const blocked = damage * guardReductionOf(s, true);
    damage -= blocked;
    s.guardSuccesses++;
    reflected = blocked * s.guard.reflect;
  }
  strike(s, 0, { target: 'player', amount: damage, event: { kind: 'heavy-hit', damage, guarded, reflected, matchup: enemyMatchup(s), crit, cat: shownCat(cat), ...(wound ? { landed: true } : {}) }, elements: enemyElements(s.enemy.def), reflected });
  if (!guarded) clearLanterns(s);
}

/** 패턴의 특수 행동 하나를 시작한다 (종류별 일반 처리, 적 id 분기 없음) */
export function startAction(s: CombatState, pattern: Extract<EnemyPattern, { everySeconds: number }>): void {
  const e = s.enemy;
  const t = (sec: number) => ticksOf(s.params, sec);
  if (pattern.kind === 'stance') {
    e.stance = { ticks: t(pattern.stanceSeconds) };
    e.actionTimer = t(pattern.everySeconds);
    emit(s, { kind: 'stance', seconds: pattern.stanceSeconds });
    return;
  }
  const action = pattern.kind === 'heavy-seal' ? pattern.sequence[e.actionIndex % pattern.sequence.length]! : 'heavy';
  // 첫 강공격 (GDD 121장 11): 막기 게이지가 처음 가득 차기 전에는 미룬다 — 다음 틱에 다시 굴림
  if (action === 'heavy' && !s.guardFilled) {
    e.actionTimer = 1;
    return;
  }
  e.actionIndex++;
  if (action === 'heavy') {
    const total = t(pattern.castSeconds);
    e.cast = { ticks: total, total, hitsLeft: pattern.kind === 'heavy-chain' ? pattern.hits - 1 : 0 };
    emit(s, { kind: 'heavy-cast', seconds: pattern.castSeconds });
    heavyWindup(s);
  } else if (pattern.kind === 'heavy-seal') {
    s.sealTicks = Math.max(s.sealTicks, t(pattern.sealSeconds));
    emit(s, { kind: 'seal', seconds: pattern.sealSeconds });
    e.actionTimer = t(pattern.everySeconds);
  }
}

// ── 허무 적의 처형 (GDD 8-8 v6.160 ④, C.531) ──

/** 처형 막기 판정 폭(틱): 원이 닿는 틱 ± 이 값. 0.1초 틱에서 ±0.15초 = ±1틱(입력이 틱 경계로 올림돼 실제 폭 약 0.3초) */
function executeWindowTicks(p: CombatParams): number {
  return Math.max(0, Math.floor((p.foeExecute?.windowSeconds ?? 0) / p.tickSeconds + 1e-9));
}

/** 지금 적이 나를 처형할 수 있는 선 (내 최대 체력 비율): 처형하는 속성 적(속성 데이터 foeExecute)만, 적 등급별. 아니면 0 */
export function foeExecuteLineOf(s: Pick<CombatState, 'params' | 'enemy' | 'boss' | 'script'>): number {
  const fx = s.params.foeExecute;
  if (!fx || s.script || s.params.enemyPassive || !canFoeExecute(enemyElements(s.enemy.def))) return 0;
  return fx.hpLine[s.boss && !s.boss.setup?.rule ? 'boss' : s.enemy.def.class] ?? 0;
}

/** 지금 처형 시도 중인가 — 화면·봇용: 원이 닿는 틱과 판정 폭(틱) */
export function foeExecuteRingOf(s: Pick<CombatState, 'execution' | 'params'>): { startTick: number; hitTick: number; windowTicks: number } | null {
  const r = s.execution?.ring;
  return r ? { ...r, windowTicks: executeWindowTicks(s.params) } : null;
}

/** 적이 멈춘 틱(경직·마무리 연출): 처형 원도 같이 멈춘다 — 판정 틱이 절대값이라 그만큼 민다 */
export function holdExecution(s: CombatState): void {
  const ring = s.execution?.ring;
  if (!ring) return;
  ring.startTick++;
  ring.hitTick++;
}

/** 매 틱(적 차례): 처형 시도 중이면 놓쳤는지 보고(true = 적은 이번 틱 다른 행동 없음), 아니면 내 체력이 선 이하이고 주기가 됐을 때 새 시도를 연다.
 *  강공격 시전 중에는 열지 않는다(그 시전이 끝난 뒤) */
export function foeExecuteTick(s: CombatState): boolean {
  const fx = s.params.foeExecute;
  if (!fx) return false;
  const x = s.execution;
  if (x?.ring) {
    if (s.tick > x.ring.hitTick + executeWindowTicks(s.params)) failExecution(s);
    return true;
  }
  const line = foeExecuteLineOf(s);
  if (line <= 0 || s.enemy.cast || s.player.hp > s.player.maxHp * line) return false;
  if (x && s.tick < x.nextTick) return false;
  const hitTick = s.tick + ticksOf(s.params, fx.ringSeconds);
  s.execution = { ring: { startTick: s.tick, hitTick }, nextTick: s.tick + ticksOf(s.params, fx.everySeconds), attempts: (x?.attempts ?? 0) + 1, blocked: x?.blocked ?? 0 };
  emit(s, { kind: 'foe-execute', seconds: fx.ringSeconds, atTick: hitTick, windowSeconds: fx.windowSeconds });
  return true;
}

/** 일시정지 [그만두기]로 나감 = 패배와 같게 (GDD 7절 v6.544 '모든 전투에 복귀', provisional): 따로 정한 복귀 규칙이 없는 전투(번호 쟁탈전·아란칼화)용.
 *  체력은 그대로, 패배 사유 없음(lossReason null = 스스로 나감). 기록 쪽은 quit = true 로 사망 판정을 하지 않는다(C.835). 이미 끝난 전투는 그대로 둔다 */
export function forfeitCombat(s: CombatState): void {
  if (s.status !== 'playing') return;
  s.status = 'lost';
  s.lossReason = null;
  emit(s, { kind: 'end', status: 'lost' });
}

/** 처형당했다 (못 맞춤·안 누름): 패배 — 사망 없음 원칙대로 패배 귀환 (되살아남·체력 하한도 처형은 못 막는다) */
function failExecution(s: CombatState): void {
  if (s.execution) s.execution.ring = null;
  emit(s, { kind: 'foe-execute-end', ok: false, damage: 0, stunSeconds: 0 });
  s.player.hp = 0;
  s.status = 'lost';
  s.lossReason = 'executed';
  emit(s, { kind: 'end', status: 'lost' });
}

/** 처형 막기 입력: 판정 안이면 막는다 — 그 적 일반 공격 1번 × blockedDamage 만큼만 받고(체력 1 하한), 적은 stunSeconds 스턴. 판정 밖이면 처형당한다. 시도 중이 아니면 거절 */
export function guardExecution(s: CombatState): boolean {
  const fx = s.params.foeExecute;
  const x = s.execution;
  if (!fx || !x?.ring) return false;
  const now = s.tick + inputTickLead;
  if (Math.abs(now - x.ring.hitTick) > executeWindowTicks(s.params)) {
    failExecution(s);
    return true;
  }
  x.ring = null;
  x.blocked++;
  const e = s.enemy;
  const raw = enemyDamage(s, e.def.attackInAttacks, enemyAttackCat(s)) * (s.params.attackScale[e.def.class] ?? 1) * fx.blockedDamage;
  const damage = Math.max(0, Math.min(raw, s.player.hp - 1));
  s.player.hp -= damage;
  s.damageTaken = (s.damageTaken ?? 0) + damage;
  e.stunTicks = ticksOf(s.params, fx.stunSeconds);
  emit(s, { kind: 'foe-execute-end', ok: true, damage, stunSeconds: fx.stunSeconds });
  return true;
}
