// 초월자 키트 — 해방 시작·끝, 숙련, 키트 블록 사용

import { STAT_IDS } from '../../../data/schema';
import { chainGroup } from '../tray';
import { evoReleaseSecondsOf, evoReleaseStart } from '../evoUnique';
import type { CombatKit, CombatKitBlock, CombatParams } from './paramTypes';
import type { CombatState, KitCombatState } from './stateTypes';
import { KIT_TRAIT_PREFIX, LB, PLAYER_BLOCK_CATEGORY, emit, kitBlockOf, ticksOf } from './base';
import { blockHitDelayOf } from './motion';
import { canLiberate, kitBare, kitCounterOpen, liberationActive, maxChain, stanceOf } from './status';
import { hogyokuAddOf, kitDamageOf, kitMoveName, kitWillFinish, playerHit } from './damage';
import { addGauge, endLiberation, kitSwapTray, newKitState } from './gauge';
import { strike } from './hits';
import { grantExtraBlocks, grantLiberationBlocks, updateCombos } from './spawns';
import { counterIfStance } from './counter';
import { releaseDraw, stanceHit, toggleLantern } from './stance';

/** 초월자 전용 블록 쓰기 (GDD 12-4 v6.048, C.441): 체인(solo 면 혼자) → 반격(창 안이면 피해·치명 가산·손실 체력 회복·즉시 1개) / 스택(최대 체인마다 +1, 가득이면 마무리 기술 + 적 공격 불능) */
export function useKitBlock(s: CombatState, index: number, kb: CombatKitBlock): boolean {
  const p = s.params;
  const k = (s.kit ??= newKitState(p));
  // 자세 모드 (C.460): 천쇄참월 회색 블록 = 불 켜기/끄기 · 발도 블록 = 누르지 않고 바로 뗀 발도(누른 시간 0)
  const st = stanceOf(s);
  if (st && kb.id === st.block) {
    if (st.lanterns && liberationActive(s)) return toggleLantern(s, index, st.lanterns.max);
    if (st.draw) {
      k.draw = { uid: s.tray[index]!.uid, startTick: s.tick };
      return releaseDraw(s);
    }
  }
  const group = kb.solo ? [index] : chainGroup(s.tray, index, s.useChain ?? Math.min(maxChain(p), kb.tiers.length)); // 예약 묶음은 예약한 크기 (C.610)
  const chain = group.length;
  if (s.detach) s.detach.chain = chain;
  s.tray.splice(group[0]!, chain);
  const id = KIT_TRAIT_PREFIX + kb.id;
  for (let n = 0; n < chain; n++) s.skillsUsed.push(id);
  s.blocksByTrait[id] = (s.blocksByTrait[id] ?? 0) + chain;
  s.blocksByChain[chain - 1]!++;
  if (chain >= p.chainMultipliers.length) s.chain3Count++;
  addGauge(s, kb.chainGauge ? kb.chainGauge[Math.min(kb.chainGauge.length, chain) - 1] ?? 0 : p.liberationGaugePerBlock * chain + (p.liberationChainBonus[chain - 1] ?? 0));
  if (liberationActive(s)) s.liberation.chains++;
  // 충전 블록 (GDD 12-4 v6.069 월아천충): 피해 없이 다음 평타 충전 + 체인 수, 해방 밖이면 게이지 −체인별 값, 수련 모드면 수련 + 블록 1개당
  if (kb.chargeShot) {
    k.charges += chain;
    const ms = p.kit?.mastery;
    if (p.kit?.riskDrain && k.risk <= 0) {
      if (ms) kitMasteryGain(s, ms.perBlock * chain);
    } else if (p.kit?.riskDrain && kb.chainRiskCost && !liberationActive(s)) kitDrainSpend(s, kb.chainRiskCost[Math.min(kb.chainRiskCost.length, chain) - 1] ?? 0);
    emit(s, { kind: 'block', block: 'skill', traitId: id, family: null, element: null, matchup: 'neutral', role: 'attack', chain, damage: 0, weak: false, heal: 0, guardSeconds: 0, bonus: null, kitName: kb.name, kitFx: kb.fx, kitCharge: k.charges });
    updateCombos(s, null, 0);
    counterIfStance(s);
    return true;
  }
  const counter = !!kb.counter && kitCounterOpen(s);
  const finisher = kitWillFinish(s, kb, chain);
  const name = kitMoveName(s, kb, chain);
  const { damage: dmg0, crit } = playerHit(s, kitDamageOf(s, kb, chain, finisher, counter), true, [], counter ? kb.counter!.critBonus : 0);
  const damage = dmg0 > 0 ? dmg0 + hogyokuAddOf(s, PLAYER_BLOCK_CATEGORY, finisher && kb.stack ? kb.stack.finisherPower : kb.power) : dmg0; // 붕옥 데미지 (C.679)
  let heal = 0;
  if (counter && kb.counter) {
    k.counters++;
    k.counterUntil = -1;
    emit(s, { kind: 'kit-line', text: kb.counter.line, tone: 'counter' });
    heal = Math.min(Math.max(0, s.player.maxHp - s.player.hp), k.counterLost * kb.counter.healLostFraction * kb.mult);
    if (heal > 0) {
      s.player.hp += heal;
      emit(s, { kind: 'drain', target: 'player', heal });
    }
  }
  // 붕옥 블록 (GDD 12-4 v6.052): 패널티 없이 게이지 +riskGain (최대 limit)
  const rr = p.kit?.riskRelease;
  if (kb.voidSlot?.riskGain && rr) {
    const before = k.risk;
    k.risk = Math.min(rr.limit, k.risk + kb.voidSlot.riskGain * chain);
    if (k.risk !== before) emit(s, { kind: 'kit-risk', spent: before - k.risk, risk: k.risk });
  }
  if (kb.stack && chain >= kb.tiers.length && !kitBare(s)) {
    if (finisher) {
      k.stack = 0;
      k.finishers++;
      // 공격 불능 = 적 행동 타이머 정지 (넉백과 같은 장치, GDD 7-10 상태 이상)
      s.knockbackTicks = Math.max(s.knockbackTicks ?? 0, ticksOf(p, kb.stack.enemyStunSeconds));
    } else k.stack = Math.min(kb.stack.full, k.stack + 1);
    emit(s, { kind: 'kit-stack', stack: k.stack, full: kb.stack.full });
  }
  strike(s, blockHitDelayOf(p, null, chain), { target: 'enemy', amount: damage, event: { kind: 'block', block: 'skill', traitId: id, family: null, element: null, matchup: 'neutral', role: 'attack', chain, damage, weak: false, heal, guardSeconds: 0, bonus: null, crit, kitName: name, kitFx: kb.fx, kitCounter: counter, kitFinisher: finisher }, finisher: { kind: 'skill', traitId: id, element: null, family: null, weak: false, matchup: 'neutral' } });
  // 반격 뒤 같은 블록 즉시 1개는 삭제 (GDD 12-4 v6.050 — 사용자 2026-11-13)
  // 프라고르 (GDD 12-4 v6.052): 해방 중 1블록마다 게이지 −riskCost (최소 floor), 문턱 밑으로 떨어지면 풀린다
  if (kb.riskCost && rr && liberationActive(s) && s.liberation.endless) kitModeSpend(s, kb.riskCost * chain);
  if (st && kb.id === st.block) stanceHit(s); // 자세 블록 공격도 그 자세로 때린 것 (C.460)
  updateCombos(s, null, 0);
  counterIfStance(s);
  return true;
}

/** 해방 지속(초): 진화체 예외 → 기본, 전설·칭호가 준 초를 더함 */
const releaseSecondsOf = (p: CombatParams): number => ((p.liberationUnique ? evoReleaseSecondsOf(p) : null) ?? p.liberationSeconds) + (p.unique?.releaseSeconds ?? 0);

/** 해방 시작 (GDD 83장): 지속 동안 생성 타이머가 빨리 돈다(나오는 블록은 평소 출현표 그대로, 106장 4). 고유 효과(레스렉시온/만해)면
 *  전 능력치 ×배율(체력은 최대 체력과 함께 늘어난 만큼 채운다) + 공격 속도·블록 생성 배율. 게이지는 0 이 된다 */
export function liberate(s: CombatState): boolean {
  if (!canLiberate(s)) return false;
  const p = s.params;
  const lb = s.liberation;
  if (lb.usedAtTick === null) lb.usedAtTick = s.tick;
  lb.uses++;
  lb.gauge = 0;
  if (s.script) lb.scripted = true;
  const rr = p.kit?.riskRelease;
  // 게이지 모드 (GDD 12-4 v6.052 붕옥 융합): 지속 시간 없음 — 프라고르를 쓸 때마다 게이지가 깎이고 문턱 밑이면 풀림. 융합하면 스택은 사라진다(releaseBare)
  if (rr) {
    lb.endless = true;
    lb.ticksLeft = 1;
    s.kit ??= newKitState(p);
    s.kit.modeEnters++;
    if (p.kit?.releaseBare && s.kit.stack > 0) {
      s.kit.stack = 0;
      s.kit.counterUntil = -1;
    }
  } else if (p.kit?.stance) {
    // 자세 모드 (C.460): 지속 시간 없음 — 때릴 때마다 지금 자세 스택 −1, 0 이면 풀림
    lb.endless = true;
    lb.ticksLeft = 1;
    const k = (s.kit ??= newKitState(p));
    k.modeEnters++;
    k.draw = null;
    k.drawPower = 1;
    k.stanceUntil[k.stance] = s.tick + ticksOf(p, p.kit.stance.stackSeconds);
  } else if (p.kit?.riskDrain) {
    // 게이지 소모형 (GDD 12-4 v6.069): 지속 시간 없음. 게이지 0(수련 가득)이면 두 번째 해방(무월), 아니면 첫 해방(각호고)
    lb.endless = true;
    lb.ticksLeft = 1;
    const k = (s.kit ??= newKitState(p));
    if (k.risk <= 0 && p.kit.mastery) {
      k.second = true;
      k.finalStack = 0;
      k.secondEnters++;
    } else {
      k.modeEnters++;
      k.drainTimer = ticksOf(p, p.kit.riskDrain.tickSeconds);
    }
  } else lb.ticksLeft = ticksOf(p, releaseSecondsOf(p)); // 진화체 해방 지속 예외 (GDD 8-7 1차 주홍장, C.499)
  lb.spawnAcc = 0;
  lb.nextSlot = 0;
  if (p.liberationUnique) {
    lb.base = { stats: { ...s.player.stats }, maxHp: s.player.maxHp };
    for (const k of STAT_IDS) s.player.stats[k] *= p.liberationStatMultiplier;
    const grownHp = s.player.maxHp * (p.liberationStatMultiplier - 1);
    s.player.maxHp += grownHp;
    s.player.hp += grownHp;
    // 지금 기다리는 평타 간격도 공격 속도만큼 줄인다
    s.player.attackTimer = Math.max(1, Math.round(s.player.attackTimer / p.liberationAttackSpeed));
  }
  const endlessLib = !!rr || !!p.kit?.riskDrain || !!p.kit?.stance;
  const relName = s.kit?.second ? p.kit!.mastery!.releaseName : stanceOf(s)?.releaseName;
  emit(s, { kind: 'liberate', seconds: endlessLib ? 0 : releaseSecondsOf(p), // 실제 지속 = 위 ticksLeft 와 같은 값 (C.508 점검B 4 — 주홍장 예외)
    unique: p.liberationUnique, ...(endlessLib ? { endless: true } : {}), ...(relName ? { name: relName } : {}) });
  kitSwapTray(s, true);
  grantLiberationBlocks(s, LB.instantBlocks);
  // 진화체 레스렉시온/만해 시작 규칙 (GDD 8-7 1차, C.499)
  if (s.evo && p.liberationUnique) evoReleaseStart(s);
  return true;
}

/** 게이지 모드 중 게이지 소모 (GDD 12-4 v6.052 붕옥 융합 — 프라고르 1블록마다): 게이지 −cost(floor 밑으로 안 감), minRisk 밑이면 해방이 풀린다 */
function kitModeSpend(s: CombatState, cost: number): void {
  const rr = s.params.kit?.riskRelease;
  const k = s.kit;
  if (!rr || !k || !s.liberation.endless || !liberationActive(s)) return;
  const next = Math.max(rr.floor, k.risk - cost);
  const spent = k.risk - next;
  k.risk = next;
  k.riskSpent += spent;
  emit(s, { kind: 'kit-risk', spent, risk: k.risk });
  if (k.risk < rr.minRisk) {
    k.modeExits++;
    endLiberation(s);
  }
}

// ── 게이지 소모형 (GDD 12-4 v6.069 이치고 — 호로화·월아천충·각호고·무월수련·무월). 엔진은 장치(riskDrain·mastery·chargeShot·chainRiskCost·chainGauge)만 본다 ──

/** 이번 평타가 충전 평타·마무리 평타인가 (부작용 없음 — 소모는 kitAfterBasic). 마무리 = 두 번째 해방 중 스택 가득: 기본 공격 × (finisherPower + 바의 충전 블록 수 × finisherPerBlock) */
export function kitBasicShot(s: CombatState): { power: number; name: string; final: boolean } | null {
  const kit = s.params.kit;
  const k = s.kit;
  if (!kit || !k) return null;
  const ms = kit.mastery;
  if (ms && k.second && k.finalStack >= ms.stacks) {
    const n = s.tray.filter((b) => !!kitBlockOf(s.params, b.traitId)?.chargeShot).length;
    return { power: ms.finisherPower + n * ms.finisherPerBlock, name: ms.finisherName, final: true };
  }
  if (k.charges > 0) {
    const cs = kit.blocks.find((b) => b.chargeShot)?.chargeShot;
    if (cs) return { power: cs.power, name: cs.name, final: false };
  }
  return null;
}

/** 평타 뒤 (GDD 12-4 v6.069): 충전 1 소모 · 첫 해방(각호고) 중이면 충전 평타마다 게이지 −shotCost · 수련 모드면 수련 +perBasic · 두 번째 해방 중이면 스택 +1 · 마무리를 쐈으면 정리 */
export function kitAfterBasic(s: CombatState, shot: { final: boolean } | null): void {
  const kit = s.params.kit;
  const k = s.kit;
  if (!kit || !k) return;
  kitDrainAfterBasic(s, kit, k, shot);
  // 평타 n대마다 전용 블록 1개 추가 (GDD 12-4 v6.070): 출현표에서, 생성 타이머와 무관 (마무리 평타가 바를 비운 뒤)
  if (kit.bonusBlockEvery && kit.bonusBlockEvery > 0 && ++k.basics % kit.bonusBlockEvery === 0 && s.sealTicks === 0 && s.status === 'playing') grantExtraBlocks(s, 1);
}

function kitDrainAfterBasic(s: CombatState, kit: CombatKit, k: KitCombatState, shot: { final: boolean } | null): void {
  if (!kit.riskDrain) return;
  const ms = kit.mastery;
  if (shot?.final && ms) {
    // 최후의 월아천충: 바의 충전 블록 소모 → 두 번째 해방이 풀리고 게이지 limit · 수련 0
    s.tray = s.tray.filter((b) => !kitBlockOf(s.params, b.traitId)?.chargeShot);
    k.finals++;
    k.finalStack = 0;
    // 연출이 있으면(C.473) 자막은 화면이 연출 시각에 띄우고, 두 번째 해방은 연출이 끝날 때 풀린다(advanceTick) — 몸 그림이 동작 도중 바뀌지 않게
    if (!ms.cine) {
      emit(s, { kind: 'kit-line', text: `${ms.finisherName}!`, tone: 'finisher' });
      endLiberation(s);
    }
    k.risk = kit.riskDrain.limit;
    k.mastery = 0;
    k.charges = 0;
    emit(s, { kind: 'kit-risk', spent: -kit.riskDrain.limit, risk: k.risk });
    return;
  }
  const wasEmpty = k.risk <= 0; // 게이지를 0 으로 만든 평타는 수련에 안 친다 (그 다음부터)
  if (shot) {
    k.charges = Math.max(0, k.charges - 1);
    if (liberationActive(s) && s.liberation.endless && !k.second) kitDrainSpend(s, kit.riskDrain.shotCost);
  }
  if (!ms) return;
  if (k.second) {
    if (k.finalStack < ms.stacks) {
      k.finalStack++;
      emit(s, { kind: 'kit-stack', stack: k.finalStack, full: ms.stacks });
    }
  } else if (wasEmpty) kitMasteryGain(s, ms.perBasic);
}

/** 게이지 소모 (0 밑으로 안 감): 0 이 되면 첫 해방이 풀리고(해방 중이면) 수련 게이지로 바뀐다 */
export function kitDrainSpend(s: CombatState, cost: number): void {
  const k = s.kit;
  if (!k || cost <= 0 || k.risk <= 0) return;
  const next = Math.max(0, k.risk - cost);
  const spent = k.risk - next;
  k.risk = next;
  k.riskSpent += spent;
  emit(s, { kind: 'kit-risk', spent, risk: k.risk });
  if (k.risk <= 0) {
    k.mastery = 0;
    if (liberationActive(s) && s.liberation.endless && !k.second) {
      k.modeExits++;
      endLiberation(s);
    }
  }
}

/** 수련 게이지 + (가득에서 멈춤, 가득이 되는 순간 해방 준비 알림) */
function kitMasteryGain(s: CombatState, v: number): void {
  const ms = s.params.kit?.mastery;
  const k = s.kit;
  if (!ms || !k || k.second || k.risk > 0 || k.mastery >= ms.full || v <= 0) return;
  k.mastery = Math.min(ms.full, k.mastery + v);
  if (k.mastery >= ms.full && s.status === 'playing') emit(s, { kind: 'liberation-ready' });
}
