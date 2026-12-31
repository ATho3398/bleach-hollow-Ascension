// 타격 반영 — 적·나 체력 깎기, 상태 이상, 가시·펫 막기, 날아가는 타격(strike)

import { getElement } from '../../../data/elements';
import { uniqueAbsorb, uniqueExtraRate, uniqueInvulnerable, uniqueOnHit, uniqueOnHurt, uniqueOnWin, uniqueSurvive } from '../legendUnique';
import { t4AbsorbShield, t4AfterFoeHp, t4EnemySwing, t4Hurt, t4Incoming, t4Revive } from '../trait4';
import { evoDamageAdjust, evoHpFloor, evoOnShield, evoOnHurt } from '../evoUnique';
import type { BossState, CombatState, Finisher, PendingHit, SwingHit } from './stateTypes';
import { elementDamageBonus, emit, hasEffect, ticksOf } from './base';
import { hitDelayTicks } from './motion';
import { kitBare, kitCineOn, stanceBreakTakenOf } from './status';
import { enemyAttackSecondsOf, petBuffOn } from './stats';
import { evoElementDamageParams, extraDamageRateOf, petElemBonus, proc } from './damage';
import { inputTickLead } from './tickLead';
import { addGauge } from './gauge';

/** 되갚기: 받은 피해를 쌓고, 최대 체력 × threshold 에 닿으면 쌓인 양 × ret 를 적에게 */
function applyThorns(s: CombatState, taken: number): void {
  const t = s.params.abilityEffects.thorns;
  if (!t || taken <= 0 || s.status !== 'playing') return;
  s.thornsStored = (s.thornsStored ?? 0) + taken;
  if (s.thornsStored < s.player.maxHp * t.threshold) return;
  const damage = s.thornsStored * t.ret;
  s.thornsStored = 0;
  proc(s, 'thorns', damage);
  dealDamage(s, damage, { kind: 'reflect', traitId: null, element: null });
  // 굳은 주먹 (GDD 49장 흙 특성): 되갚기가 터지면 다음 평타 n회 피해 +
  const hf = s.params.abilityEffects.hardFist;
  if (hf && s.status === 'playing') {
    (s.basicBuffs ??= []).push({ hits: hf.hits, bonus: hf.bonus });
    proc(s, 'hardFist');
  }
}

/** 예약된 피해를 넣는다 (GDD 214장): 사건을 landed 로 다시 내고 피해·맞힌 뒤 효과. 이미 끝난 전투면 버린다 */
function landHit(s: CombatState, h: PendingHit): void {
  if (s.status !== 'playing') return;
  // 마무리 평타 연출 중 무적 (C.473): 이미 날아오던 적 공격도 피해 0
  if (h.target === 'player' && (kitCineOn(s) || uniqueInvulnerable(s))) h = { ...h, amount: 0, reflected: 0, event: 'damage' in h.event ? ({ ...h.event, damage: 0 } as SwingHit) : h.event };
  h = petWard(s, h);
  emit(s, { ...h.event, landed: true });
  if (h.target === 'enemy') {
    dealDamage(s, h.amount, h.finisher ?? { kind: 'basic-attack', traitId: null, element: null });
    if (h.elements) onHit(s, 'enemy', h.elements, h.amount, h.basic);
    uniqueOnHit(s, h);
    if (h.echo) petEcho(s, h.echo);
    if (h.extra) extraHit(s, h.extra, h.basic === true, h.finisher);
  } else hitPlayer(s, h);
}

/** 추가 데미지 한 번 (C.672): 별도 사건 extra-hit(화면에 숫자 하나 더) + 피해. 맞힌 뒤 효과(onHit 흡혈·독)·추가 데미지는 다시 부르지 않는다 */
function extraHit(s: CombatState, amount: number, basic: boolean, finisher: Finisher | undefined): void {
  if (s.status !== 'playing' || amount <= 0) return;
  emit(s, { kind: 'extra-hit', damage: amount, basic });
  s.extraDealt = (s.extraDealt ?? 0) + Math.min(amount, Math.max(0, s.enemy.hp));
  dealDamage(s, amount, finisher ?? { kind: 'basic-attack', traitId: null, element: null });
}

/** 까마귀 공격 무시 방어막 (C.659): 적 일반 공격 1번을 통째로 막는다(강공격·반격·졸개·지속 피해는 못 막음) — 닿기 직전, 표시 숫자도 0 */
function petWard<T extends Omit<PendingHit, 'atTick'>>(s: CombatState, h: T): T {
  if (h.target !== 'player' || h.event.kind !== 'enemy-attack' || h.amount <= 0 || s.params.petBuff?.kind !== 'shield' || (s.petBuff?.stacks ?? 0) <= 0) return h;
  s.petBuff!.stacks!--;
  emit(s, { kind: 'pet-ward', petId: s.params.petBuff.petId, damage: h.amount });
  return { ...h, amount: 0, reflected: 0, event: { ...h.event, damage: 0 } as SwingHit };
}

/** 미역대사 따라 쓰기 피해 (C.659): 별도 이펙트 사건 pet-echo + 펫 피해 (블록 연출은 따라 하지 않는다) */
function petEcho(s: CombatState, amount: number): void {
  if (s.status !== 'playing' || amount <= 0) return;
  const pb = s.params.petBuff;
  emit(s, { kind: 'pet-echo', petId: pb?.petId ?? '', damage: amount });
  s.petDealt = (s.petDealt ?? 0) + Math.min(amount, Math.max(0, s.enemy.hp));
  dealDamage(s, amount, { kind: 'pet', traitId: null, element: null });
}

/** 적 공격이 나에게 닿는다: 반사 → 피해 → 흡혈·독 → 초월자 반격 창 (GDD 12-4 v6.048 경화수월 — 적 공격을 받은 뒤 창 안에 쓰면 반격) */
function hitPlayer(s: CombatState, h: Omit<PendingHit, 'atTick'>): void {
  const before = s.player.hp;
  if (h.reflected && h.reflected > 0) dealDamage(s, h.reflected, { kind: 'reflect', traitId: null, element: null });
  if (s.t4 && (h.event.kind === 'enemy-attack' || h.event.kind === 'heavy-hit' || h.event.kind === 'counter')) t4EnemySwing(s);
  if (h.amount > 0 && (h.event.kind === 'enemy-attack' || h.event.kind === 'heavy-hit' || h.event.kind === 'counter')) uniqueOnHurt(s);
  takeDamage(s, h.amount, h.event.kind === 'heavy-hit');
  if (h.elements) onHit(s, 'player', h.elements, h.amount);
  const kb = s.params.kit?.blocks.find((b) => b.counter);
  const k = s.kit;
  const ev = h.event.kind;
  if (!kb?.counter || !k || s.status !== 'playing' || !(ev === 'enemy-attack' || ev === 'heavy-hit' || ev === 'counter')) return;
  k.counterUntil = s.tick + ticksOf(s.params, kb.counter.windowSeconds);
  k.counterLost = Math.max(0, before - s.player.hp);
  emit(s, { kind: 'kit-window', seconds: kb.counter.windowSeconds });
}

/** 피해가 0 이어도 모션이 있는 공격 (GDD 224장, C.367): 막아 낸 적 공격·강공격·반격 — '막기' 표시도 그 모션의 타격 순간에 */
const swingsAtZero = (e: SwingHit): boolean => (e.kind === 'enemy-attack' || e.kind === 'heavy-hit' || e.kind === 'counter') && e.guarded;

/** 공격 한 번 (GDD 214장, C.357): 발동은 지금, 피해는 delaySeconds 뒤 틱에. 지연 0·피해 0(막아 낸 적 공격 제외, 224장)·각본 마무리 체인(holdHit)은 지금 바로(옛 동작) */
export function strike(s: CombatState, delaySeconds: number, h: Omit<PendingHit, 'atTick'>): void {
  // 펫 공통 특성 '속성 피해 +' (C.650): 내 공격의 속성(여럿이면 가장 큰 값) — 피해와 표시 숫자 같이
  //  + 영혼 펫 '모든 속성 강화' 버프(C.659): 켜진 동안 속성이 있는 내 공격 전부 +값
  const pe = h.target === 'enemy' && h.elements?.length ? petElemBonus(s.params, h.elements) + (petBuffOn(s, 'allelem') ? s.params.petBuff!.value : 0) : 0;
  if (pe > 0) h = { ...h, amount: h.amount * (1 + pe), event: 'damage' in h.event ? ({ ...h.event, damage: (h.event as { damage: number }).damage * (1 + pe) } as SwingHit) : h.event };
  // 미역대사 따라 쓰기 (C.659): 내가 블록을 쓰면(피해가 있는 블록) 쌓인 횟수 1을 써서 그 블록 피해 × 값을 펫이 같이 넣는다 — 블록이 닿을 때
  const pbk = s.params.petBuff;
  if (pbk?.kind === 'echo' && h.target === 'enemy' && h.event.kind === 'block' && h.amount > 0 && (s.petBuff?.stacks ?? 0) > 0 && !s.script) {
    s.petBuff!.stacks!--;
    h = { ...h, echo: h.amount * pbk.value };
  }
  // 추가 데미지 (GDD 7-3 v6.399, C.672): 내 일반 공격(basic)·블록 타의 최종 피해 × 비율 — 닿는 순간 따로 한 번 더
  const xr = h.target === 'enemy' && h.amount > 0 && !s.script ? extraDamageRateOf(s.params, h) + uniqueExtraRate(s, h) : 0;
  if (xr > 0) h = { ...h, extra: h.amount * xr };
  const d = s.script?.holdHit || (h.amount <= 0 && !swingsAtZero(h.event)) ? 0 : hitDelayTicks(s.params, delaySeconds);
  if (d <= 0) {
    h = petWard(s, h);
    emit(s, h.event);
    if (h.target === 'enemy') {
      dealDamage(s, h.amount, h.finisher ?? { kind: 'basic-attack', traitId: null, element: null });
      if (h.elements) onHit(s, 'enemy', h.elements, h.amount, h.basic);
      uniqueOnHit(s, h);
      if (h.echo) petEcho(s, h.echo);
      if (h.extra) extraHit(s, h.extra, h.basic === true, h.finisher);
    } else hitPlayer(s, h);
    return;
  }
  const atTick = s.tick + d + inputTickLead;
  emit(s, { kind: 'swing', hit: h.event, atTick });
  (s.pendingHits ??= []).push({ ...h, atTick });
}

/** 이 틱에 맞는 예약 피해를 순서대로 넣는다 */
export function landDueHits(s: CombatState): void {
  const list = s.pendingHits;
  if (!list || list.length === 0) return;
  const due = list.filter((h) => h.atTick <= s.tick);
  if (due.length === 0) return;
  s.pendingHits = list.filter((h) => h.atTick > s.tick);
  for (const h of due) {
    landHit(s, h);
    if (s.status !== 'playing') return;
  }
}

export function dealDamage(s: CombatState, amount: number, finisher: Finisher): void {
  if (s.status !== 'playing') return;
  if (s.script?.holdHit) {
    // 각본 마무리 체인 (GDD 146장): 동작·스킬 연출이 닿을 때까지 피해를 맡겨 둔다
    const h = s.script.held;
    s.script.held = { amount: (h?.amount ?? 0) + amount, finisher };
    return;
  }
  // 처형을 막혀 스턴인 적 (GDD 8-8 v6.160 ④, C.531): 스턴 동안 받는 피해 ×배율
  if ((s.enemy.stunTicks ?? 0) > 0 && s.params.foeExecute) amount *= s.params.foeExecute.stunTakenMult;
  // 처형 '소멸선' (GDD 8-8, C.499): 처형선 아래 평타 = 처형, 강적·보스는 그 아래에서 모든 피해 ×배율
  if (s.params.abilityEffects.execute) amount = evoDamageAdjust(s, amount, finisher.kind === 'basic-attack');
  // 해방 게이지 (95장 B2): 실제로 깎은 체력(졸개 몫 포함, 넘친 피해 제외) ÷ 적 최대 체력
  if (amount > 0 && s.enemy.maxHp > 0) addGauge(s, (Math.min(amount, s.enemy.hp + (s.boss?.minion?.hp ?? 0)) / s.enemy.maxHp) * s.params.liberationGaugePerDealt);
  // 졸개 (보스 기믹 summon): 내 피해를 먼저 받는 방패. 넘친 피해는 보스에게 간다
  const minion = s.boss?.minion;
  if (minion) {
    const absorbed = Math.min(amount, minion.hp);
    minion.hp -= absorbed;
    amount -= absorbed;
    if (minion.hp <= 0) {
      s.boss!.minion = null;
      s.boss!.minionKills = (s.boss!.minionKills ?? 0) + 1;
      emit(s, { kind: 'minion-down' });
    }
    if (amount <= 0) return;
  }
  // 각본 전투: 마무리 단계(lethal) 전에는 적이 쓰러지지 않는다
  s.enemy.hp = Math.max(s.script && !s.script.lethal ? Math.min(s.enemy.hp, 1) : 0, s.enemy.hp - amount);
  if (s.enemy.hp <= 0 && s.params.enemyImmortal) s.enemy.hp = s.enemy.maxHp; // 테스트 모드 무적 (C.457): 허수아비처럼 다시 가득
  if (s.enemy.hp <= 0) {
    s.status = 'won';
    s.finisher = finisher;
    uniqueOnWin(s);
    emit(s, { kind: 'end', status: 'won' });
    return;
  }
  if (s.t4) t4AfterFoeHp(s);
  if (s.boss) updateBossPhase(s, s.boss);
}

/** 보스 페이즈 (GDD 25-3): 체력이 구간 아래로 내려가면 다음 페이즈로 (한 번에 여러 구간을 넘으면 마지막 것). 기본 공격 간격 배율이 바뀐다 */
function updateBossPhase(s: CombatState, b: BossState): void {
  const ratio = s.enemy.hp / s.enemy.maxHp;
  let phase = b.phase;
  b.setup.phases.forEach((ph, i) => {
    if (ratio <= ph.belowHpFraction && i + 2 > phase) phase = i + 2;
  });
  if (phase === b.phase) return;
  b.phase = phase;
  b.attackMult = b.setup.phases[phase - 2]!.attackSecondsMult;
  // 다음 기본 공격도 새 간격을 넘지 않게
  s.enemy.attackTimer = Math.min(s.enemy.attackTimer, ticksOf(s.params, enemyAttackSecondsOf(s.params, s.enemy.def.pattern) * b.attackMult));
  emit(s, { kind: 'boss-phase', phase });
  // 기믹 element (GDD 35장): 페이즈마다 보스 속성이 바뀐다 — 상성(내 블록·적 공격)은 바뀐 속성으로 본다. 능력치는 그대로
  const next = b.setup.gimmick === 'element' ? b.setup.elementShifts?.[phase - 2] : undefined;
  if (next && next !== s.enemy.def.element) {
    s.enemy.def = { ...s.enemy.def, element: next };
    emit(s, { kind: 'boss-element', element: next });
  }
}

/** 공격자 속성의 맞힌 뒤 효과 (GDD 20-2): 혈 = 준 피해 일부 회복, 독 = 지속 피해. 내 공격(target enemy)과 적 공격(target player) 모두 */
function onHit(s: CombatState, target: 'enemy' | 'player', elements: readonly string[], damage: number, basic = false): void {
  const p = s.params;
  if (damage <= 0 || s.status !== 'playing') return;
  // 4단계 한 줄 특성 '흡혈 +' (GDD 8-7 2차 추파카브라, C.515): 내 공격은 속성과 상관없이 그 비율만큼 더 (혈이면 혈 흡혈에 더함)
  const evoDrain = target === 'enemy' ? p.abilityEffects.evoDrain ?? 0 : 0;
  const blood = hasEffect(elements, 'drain');
  if (blood || evoDrain > 0) {
    const who = target === 'enemy' ? s.player : s.enemy;
    // 피 냄새 (GDD 49장): 넉백 중인 적에게 내 평타 흡혈 ×배율
    const scent = basic && target === 'enemy' && (s.knockbackTicks ?? 0) > 0 ? p.abilityEffects.bloodScent ?? 1 : 1;
    // 한 전투 흡혈 합계 상한 (C.53): 최대 체력 × drainCapFraction 까지만
    const room = Math.max(0, who.maxHp * p.drainCapFraction - (who.drained ?? 0));
    const heal = Math.min(who.maxHp - who.hp, damage * ((blood ? p.drainFraction * scent : 0) + evoDrain), room);
    if (heal > 0) {
      who.hp += heal;
      who.drained = (who.drained ?? 0) + heal;
      emit(s, { kind: 'drain', target: target === 'enemy' ? 'player' : 'enemy', heal });
    }
  }
  if (hasEffect(elements, 'poison')) {
    const victim = target === 'enemy' ? s.enemy : s.player;
    const ticks = ticksOf(p, p.poisonSeconds);
    const left = victim.dot ? victim.dot.ticks * victim.dot.perTick : 0;
    const up = target === 'enemy' ? 1 + (p.abilityEffects.evoPoisonDot ?? 0) : 1; // 4단계 특성 '독 지속 피해 +' (C.515 비보라)
    const dotElement = elements.find((e) => getElement(e).effect === 'poison');
    // 독 지속 피해는 속성 피해를 받지 않는다 (GDD 7-5 v6.395 — 독 칸이 생겨도 그대로): 내 공격이면 그 피해에 붙은 속성 피해 배율을 걷어 내고 건다
    const elem = target === 'enemy' ? elementDamageBonus(p.evo ? evoElementDamageParams(s) : p, elements) : null;
    const base = elem ? damage / (1 + elem.pct / 100) : damage;
    victim.dot = { ticks, perTick: (left + base * p.poisonFraction * up) / ticks, ...(dotElement ? { element: dotElement } : {}) };
  }
}

export function takeDamage(s: CombatState, amount: number, heavy = false): void {
  if (s.status !== 'playing') return;
  if (kitCineOn(s) || uniqueInvulnerable(s)) return; // 마무리 평타 연출 중 무적 (C.473, GDD 12-4 v6.102) · 전설 의혼환 무적
  if (amount > 0 && s.t4) amount = t4Incoming(s, amount);
  if (amount > 0) {
    // 바위 자세 (GDD 49장 흙 블록): 받는 피해 감소 + 맞을 때마다 다음 평타 보너스 쌓기
    const st = s.stoneStance;
    const pb = s.params.physBlock;
    if (st && st.ticks > 0 && pb?.effect === 'stoneStance') {
      amount *= 1 - pb.takenReduction;
      st.stacked = Math.min(pb.max, st.stacked + pb.perHit);
    }
    // 자세 무너짐 (GDD 12-4 천년혈전 발도, C.460): 그 동안 받는 피해 +breakTaken
    const bt = stanceBreakTakenOf(s);
    if (bt > 0) amount *= 1 + bt;
    // 장비 발동 방패 (GDD 105장 수정 4)
    const g = s.params.activeGear;
    if (s.gearShieldTicks > 0 && g?.effect === 'shield') amount *= 1 - g.reduction;
    // 펫 (C.650): 공통 특성 '받는 피해 −' · 고유 버프 '받는 피해 감소'(켜진 동안)
    const pt = s.params.petTraits?.taken ?? 0;
    if (pt > 0) amount *= 1 - pt;
    // 물살: 내가 맞으면 연속 평타 수가 0 으로
    if (s.params.abilityEffects.current) s.currentHits = 0;
    s.damageTaken = (s.damageTaken ?? 0) + amount;
    // 해방 게이지 (95장 B2): 받은 피해(보호막에 막힌 몫 포함) ÷ 내 최대 체력
    if (s.player.maxHp > 0) addGauge(s, (amount / s.player.maxHp) * s.params.liberationGaugePerTaken);
  }
  if (s.t4) amount = t4AbsorbShield(s, amount);
  if (s.ufx) amount = uniqueAbsorb(s, amount); // 각인석 3체인 보호막
  if (s.player.shield && s.player.shield > 0) {
    const absorbed = Math.min(s.player.shield, amount);
    s.player.shield -= absorbed;
    amount -= absorbed;
    // 진화체 고유 능력 보호막 (GDD 8-7 1차, C.499): 막은 양·깨짐 규칙
    if (s.evo) {
      evoOnShield(s, absorbed, s.player.shield <= 0, heavy);
      if (s.status !== 'playing') return;
    }
  }
  const hpBefore = s.player.hp;
  // 각본 전투는 지지 않는다 (체력 1 아래로 안 내려감) · 진화체 해방 중 체력 하한 (GDD 8-7 1차 주홍장, C.499)
  const evoFloor = s.evo ? evoHpFloor(s) : 0;
  s.player.hp = Math.max(s.script ? Math.min(s.player.hp, 1) : evoFloor > 0 ? Math.min(s.player.hp, evoFloor) : 0, s.player.hp - amount);
  if (s.player.hp <= 0) uniqueSurvive(s); // 전설 의혼환: 쓰러질 공격을 버팀 — 다른 되살아나기보다 먼저
  const last = s.params.abilityEffects.lastStand;
  if (s.player.hp <= 0 && last && !s.lastStandUsed) {
    s.lastStandUsed = true;
    s.player.hp = s.player.maxHp * last;
    proc(s, 'lastStand');
  }
  if (s.player.hp <= 0 && s.t4 && !s.script) t4Revive(s);
  // 깨져라, 경화수월 (GDD 12-4 v6.048): 초월자 되살아나기 — 전투당 1회. 각본 전투는 원래 지지 않는다
  const rv = s.params.kit?.revive;
  if (s.player.hp <= 0 && rv && s.kit && !s.kit.revived && !s.script && !kitBare(s)) {
    s.kit.revived = true;
    s.kit.revives++;
    s.player.hp = s.player.maxHp * rv.hpFraction;
    emit(s, { kind: 'kit-line', text: rv.line, tone: 'revive' });
  }
  // 펫 공통 특성 부활 (GDD 9-4 v6.377, C.650): 전투마다 1회, 최대 체력 × 그 값으로 일어난다
  const prv = s.params.petTraits?.revive ?? null;
  if (s.player.hp <= 0 && prv && !s.petRevived && !s.script) {
    s.petRevived = true;
    s.player.hp = s.player.maxHp * prv;
    emit(s, { kind: 'pet-revive', heal: s.player.hp });
  }
  if (s.player.hp > 0) applyThorns(s, amount);
  if (s.t4) s.t4.hpLost += Math.max(0, hpBefore - s.player.hp);
  if (s.t4 && s.player.hp > 0) t4Hurt(s, amount);
  // 진화체 고유 능력 '받은 피해' (GDD 8-7 2차 추파카브라, C.515): 실제로 잃은 체력
  if (s.evo && s.player.hp > 0) evoOnHurt(s, hpBefore - s.player.hp, heavy);
  if (s.player.hp <= 0) {
    s.status = 'lost';
    s.lossReason = 'hp';
    emit(s, { kind: 'end', status: 'lost' });
  }
}
