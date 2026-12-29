// 한 틱 진행 — advanceTick·step·replayCombat

import { detachBrink } from '../detachFx';
import { hasSpecialActions } from '../../../data/enemies';
import { uniqueTick } from '../legendUnique';
import { t4FoeIntervalMult, t4FoeStunned, t4ShieldExpire, t4SpawnMult, t4Tick } from '../trait4';
import { evoStat, evoTick, evoFoeSlowSkip, evoNoBasic, evoResting } from '../evoUnique';
import type { CombatInput, CombatSetup, CombatState } from './stateTypes';
import { emit, shownCat, ticksOf } from './base';
import { canLiberate, halted, kitCineOn, liberationActive, trayFull } from './status';
import { currentAttackSeconds, enemyAttackSecondsOf, spawnIntervalOf } from './stats';
import { enemyAttackCat, enemyDamage, enemyElements, enemyMatchup, guardReductionOf, rollCrit } from './damage';
import { setInputTickLead } from './tickLead';
import { endLiberation } from './gauge';
import { dealDamage, landDueHits, strike, takeDamage } from './hits';
import { grantExtraBlocks, grantUniqueBlocks, spawnFromTable, spawnOwnBlock } from './spawns';
import { evaded } from './counter';
import { kitDrainSpend } from './kit';
import { drawOverheld, stanceTick } from './stance';
import { bossGimmick, foeExecuteTick, heavyWindup, holdExecution, resolveHeavy, shuffleTray, startAction } from './enemy';
import { basicAttack, petAttack, petBuffTick } from './attack';
import { advanceBlockMotion, applyInput, blockMotionBusy, chargeButtons } from './useBlock';
import { createCombat } from './create';

/** 한 틱 진행: 버프 → 안개 섞기 → 블록 생성 → 내 기본 공격 → 적 행동 → 시간 제한 */
function advanceTick(s: CombatState): void {
  const p = s.params;
  const t = (sec: number) => ticksOf(p, sec);
  s.tick++;
  // 예약된 피해 (GDD 214장): 발동 뒤 타격 지연이 지난 공격이 지금 맞는다
  landDueHits(s);
  if (s.status !== 'playing') return;
  // 마무리 평타 연출 끝 (C.473, GDD 12-4 v6.102): 동작이 끝나면 두 번째 해방이 풀린다
  if (s.kit?.cine && s.tick >= s.kit.cine.end) {
    s.kit.cine = null;
    endLiberation(s);
  }
  /** 연출 중이면 적·펫·보스 기믹이 멈춘다 (내 쪽은 halted) */
  const cineHold = kitCineOn(s);
  if (s.guard.ticks > 0 && --s.guard.ticks === 0) s.guard.reflect = 0;
  if (s.t4) { t4Tick(s); t4ShieldExpire(s); }
  if (s.detach) detachBrink(s, () => grantExtraBlocks(s, p.trayCapacity));
  if (s.stunTicks && s.stunTicks > 0) s.stunTicks--;
  stanceTick(s);
  if (s.status !== 'playing') return;
  uniqueTick(s, () => spawnOwnBlock(s), (n) => grantUniqueBlocks(s, n));
  chargeButtons(s);
  if (!s.liberation.endless) {
    if (s.liberation.ticksLeft === 1) endLiberation(s);
    else if (s.liberation.ticksLeft > 1) s.liberation.ticksLeft--;
  }
  // 게이지 소모형 첫 해방(각호고, GDD 12-4 v6.070): 주기마다 게이지 −tickCost — 0 이면 풀림
  const rdr = p.kit?.riskDrain;
  if (rdr && s.kit && !s.kit.second && s.liberation.endless && liberationActive(s) && rdr.tickCost > 0 && --s.kit.drainTimer <= 0) {
    s.kit.drainTimer = t(rdr.tickSeconds);
    kitDrainSpend(s, rdr.tickCost);
    if (s.status !== 'playing') return;
  }
  // 리스크 소모형 해방 준비 알림 (GDD 12-4 v6.050): 문턱을 넘는 순간 한 번
  if (s.kit && s.params.kit?.riskRelease) {
    const ready = canLiberate(s);
    if (ready && !s.kit.readyShown) emit(s, { kind: 'liberation-ready' });
    s.kit.readyShown = ready;
  }
  if (s.sealTicks > 0) s.sealTicks--;
  for (const b of s.tray) if (b.sealTicks && b.sealTicks > 0) b.sealTicks--;
  // 진화체 고유 능력 시간 (GDD 8-7 1차, C.499): 시간 스택·버프 끝, every·timer 규칙
  if (s.evo) {
    evoTick(s);
    if (s.status !== 'playing') return;
  }
  // 물공 블록 지속 효과 (GDD 49장): 바위 자세 · 평타 가속
  if (s.stoneStance && s.stoneStance.ticks > 0 && --s.stoneStance.ticks === 0) s.stoneStance.stacked = 0;
  if (s.basicHaste && s.basicHaste.ticks > 0) s.basicHaste.ticks--;
  // 독 지속 피해 (GDD 20-2)
  if (s.enemy.dot) {
    const d = s.enemy.dot;
    // 진화체 고유 능력 '독 지속 피해 +' (C.638 칠보단혼사 혼독): 틱마다 곱함
    const per = d.perTick * (s.params.evo ? 1 + Math.max(0, evoStat(s, 'poisonDotPower')) : 1);
    emit(s, { kind: 'dot', target: 'enemy', damage: per });
    if (--d.ticks <= 0) s.enemy.dot = null;
    dealDamage(s, per, { kind: 'dot', traitId: null, element: null, ...(d.element ? { dotElement: d.element } : {}) });
    if (s.status !== 'playing') return;
  }
  if (s.player.dot) {
    const d = s.player.dot;
    emit(s, { kind: 'dot', target: 'player', damage: d.perTick });
    if (--d.ticks <= 0) s.player.dot = null;
    takeDamage(s, d.perTick);
    if (s.status !== 'playing') return;
  }
  if (!s.script && p.trayShuffleSeconds > 0 && --s.shuffleTimer <= 0) {
    s.shuffleTimer = t(p.trayShuffleSeconds);
    shuffleTray(s);
  }
  // 블록 생성 (GDD 84장 6번, C.136): 타이머 하나가 다 되면 출현표에서 하나를 뽑는다. 바가 가득 차거나 봉인 중이거나 막기 중(84장 2번)이면 타이머가 멈춘다.
  // 해방 중(GDD 83장)에는 해방 표(장착 블록, 공허 없음)를 해방 생성 배율만큼 빠른 간격으로
  if (!s.script && s.sealTicks === 0 && !halted(s) && !trayFull(s) && --s.spawnTimer <= 0) {
    s.spawnTimer = t(spawnIntervalOf(s) * (s.t4 ? t4SpawnMult(s) : 1));
    spawnFromTable(s);
  }
  if (s.boss && !cineHold) bossGimmick(s, s.boss);
  // 내 자동 기본 공격: 막기 중(GDD 84장 2번)에는 멈춘다
  // 각본 마무리 체인이 날아가는 동안(피해를 맡겨 둔 동안)도 멈춘다 (GDD 146장)
  // 블록 몸동작 (GDD 7-2 '모션 중엔 평타 없음', C.448): 블록 모션이 재생 중이거나 줄을 서 있으면 평타 타이머가 멈추고, 끝나면 다시 돈다
  advanceBlockMotion(s);
  // 일반 공격 없는 몸 (C.638 사신 한매): 평타 타이머가 돌지 않는다
  if (!evoNoBasic(p) && !halted(s) && !evoResting(s) && !s.script?.held && !blockMotionBusy(s) && --s.player.attackTimer <= 0) {
    s.player.attackTimer = t(currentAttackSeconds(s));
    // 발도 충전 중 평타 시각을 넘김 = 자세 무너짐 (C.460): 이 평타 취소
    if (!drawOverheld(s)) basicAttack(s);
    if (s.status !== 'playing') return;
  }
  // 펫 공격 (GDD 241-D 4): 내 막기·기절과 상관없이 제 간격으로. 각본(튜토리얼) 전투는 쉼
  const pa = p.petAttack;
  if (pa && !s.script && !cineHold) {
    s.petTimer ??= t(pa.seconds);
    if (--s.petTimer <= 0) {
      s.petTimer = t(pa.seconds);
      petAttack(s, pa);
      if (s.status !== 'playing') return;
    }
  }
  // 펫 고유 특성 (C.650): 주기 버프·회복. 각본 전투는 쉼
  if (p.petBuff && !s.script && !cineHold) {
    petBuffTick(s);
    if (s.status !== 'playing') return;
  }
  // 2번째 칸 펫 (GDD 8-7 1차 추성, C.506): 제 간격으로 같이 공격 — 첫 공격은 반 간격 늦게(두 마리가 겹쳐 치지 않게)
  const pa2 = p.petAttack2;
  if (pa2 && !s.script && !cineHold) {
    s.petTimer2 ??= t(pa2.seconds * 1.5);
    if (--s.petTimer2 <= 0) {
      s.petTimer2 = t(pa2.seconds);
      petAttack(s, pa2, true);
      if (s.status !== 'playing') return;
    }
  }
  // 적: 시전 중이면 강공격 대기, 아니면 기본 공격 + 패턴의 특수 행동(강공격 예고 / 봉인 / 방어 자세)
  const e = s.enemy;
  const pattern = e.def.pattern;
  const attackTicks = t(enemyAttackSecondsOf(p, pattern) * (s.boss?.attackMult ?? 1) * (s.t4 ? t4FoeIntervalMult(s) : 1));
  if (!cineHold && e.stance && --e.stance.ticks <= 0) {
    e.stance = null;
    emit(s, { kind: 'stance-end' });
  }
  // 넉백 (GDD 49장 혈 블록): 적의 공격·시전·특수 행동 타이머가 모두 멈춘다
  // 빔이 이미 나가는 중(heavy-windup 뒤)이면 넉백도 강공격 판정을 늦추지 않는다 — 빔이 닿는 순간 = 판정 (GDD 245장 3)
  if (s.t4 && t4FoeStunned(s)) {
    // 4단계 특성 시뮬레이션 몰아붙이기 경직: 적 타이머 멈춤
    holdExecution(s);
  } else if (cineHold) {
    // 마무리 평타 연출 (C.473): 적의 모든 타이머가 멈춘다 (무적이라 결과는 같고, 연출 뒤 적이 몰아치지 않게)
    holdExecution(s);
  } else if ((e.stunTicks ?? 0) > 0) {
    // 처형을 막혀 스턴 (GDD 8-8 v6.160 ④, C.531): 공격·시전·특수 행동 타이머가 모두 멈춘다
    e.stunTicks!--;
    holdExecution(s);
  } else if (foeExecuteTick(s)) {
    // 처형 시도 중 (C.531): 원이 줄어드는 동안 적은 처형만 노린다 — 다른 공격·행동 타이머 멈춤
    if (s.status !== 'playing') return;
  } else if ((s.knockbackTicks ?? 0) > 0 && !e.cast?.windup) {
    s.knockbackTicks!--;
  } else if (e.cast) {
    if ((s.knockbackTicks ?? 0) > 0) s.knockbackTicks!--;
    // 일반 적 강공격 (GDD 7-10 v6.614, C.901): 예고 중에도 일반 공격 타이머가 흐른다(0 이 되면 착탄 뒤 첫 틱에 친다)
    const keepTimer = !!pattern && 'keepAttackTimer' in pattern && !!pattern.keepAttackTimer;
    if (keepTimer && e.attackTimer > 1) e.attackTimer--;
    if (--e.cast.ticks <= 0) {
      const more = e.cast.hitsLeft;
      const wound = !!e.cast.windup;
      e.cast = null;
      resolveHeavy(s, wound, more);
      if (s.status === 'playing' && more > 0 && pattern?.kind === 'heavy-chain') {
        const total = t(pattern.followCastSeconds);
        e.cast = { ticks: total, total, hitsLeft: more - 1 };
        emit(s, { kind: 'heavy-cast', seconds: pattern.followCastSeconds });
        heavyWindup(s);
      } else {
        if (!keepTimer) e.attackTimer = attackTicks;
        if (hasSpecialActions(pattern)) e.actionTimer = t(pattern.everySeconds);
      }
    } else heavyWindup(s);
  } else if (!s.script && !p.enemyPassive) {
    // 각본 전투는 적 일반 공격·특수 행동이 없다 (테스트 모드 '공격 안 함'도 같다, C.457) — 강공격은 각본이 시전시킨다 (GDD 123장 5)
    // 적 공격 속도 − (GDD 8-7 2차 토르멘타 자기장, C.515): 시계가 (1 − 값) 빠르기로 — 이번 틱은 안 감
    if (!(s.evo && evoFoeSlowSkip(s)) && --e.attackTimer <= 0) {
      e.attackTimer = attackTicks;
      if (!evaded(s)) {
        const crit = rollCrit(s, 'enemy');
        // 기본 공격 피해 배율 (C.306, GDD 193장 1): 적 등급별 — 강공격·반격·졸개(105장 '최대 체력 약 20%')는 그대로
        const cat = enemyAttackCat(s);
        const raw = enemyDamage(s, e.def.attackInAttacks, cat) * (p.attackScale[e.def.class] ?? 1) * (p.enemyHitPacing ?? 1) * (crit ? p.critMultiplier : 1);
        const guarded = s.guard.ticks > 0;
        const damage = raw * (1 - guardReductionOf(s));
        strike(s, p.hitDelay.enemy, { target: 'player', amount: damage, event: { kind: 'enemy-attack', damage, guarded, matchup: enemyMatchup(s), crit, cat: shownCat(cat) }, elements: enemyElements(e.def) });
      }
    }
    if (hasSpecialActions(pattern) && s.status === 'playing' && --e.actionTimer <= 0) startAction(s, pattern);
  }
  if (s.status === 'playing' && s.tick >= t(p.timeLimitSeconds)) {
    s.status = 'lost';
    s.lossReason = 'timeout';
    emit(s, { kind: 'end', status: 'lost' });
  }
}

/** 입력(없음/하나/여럿)을 적용하고 한 틱 진행한다. 각 입력이 받아들여졌는지 돌려준다 */
export function step(s: CombatState, input?: CombatInput | CombatInput[] | null): boolean[] {
  if (s.status !== 'playing') return [];
  const list = input ? (Array.isArray(input) ? input : [input]) : [];
  setInputTickLead(1);
  let accepted: boolean[];
  try {
    accepted = list.map((x) => applyInput(s, x));
  } finally {
    setInputTickLead(0);
  }
  if (s.status === 'playing') advanceTick(s);
  if (s.status !== 'playing') endLiberation(s); // 해방 중에 전투가 끝나도 풀리며 리스크가 오른다
  return accepted;
}

/** 같은 시드 + 입력 기록으로 처음부터 다시 돌린다 (결정성 확인·리플레이) */
export function replayCombat(seed: number, setup: CombatSetup, inputs: { tick: number; input: CombatInput }[]): CombatState {
  const s = createCombat(seed, setup);
  let i = 0;
  while (s.status === 'playing') {
    const now: CombatInput[] = [];
    while (i < inputs.length && inputs[i]!.tick === s.tick) now.push(inputs[i++]!.input);
    step(s, now);
    s.events.length = 0;
  }
  return s;
}
