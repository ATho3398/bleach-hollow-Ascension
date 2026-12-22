// 평타·펫 공격·육체 블록

import type { StatId } from '../../../data/schema';
import { createRng, nextFloat } from '../../rng';
import { t4BasicPost, t4BasicPre, t4CritPerChance, t4DoubleHit, t4PetHit } from '../trait4';
import { evoBasicPost, evoBasicPre, evoStat } from '../evoUnique';
import type { CombatParams } from './paramTypes';
import type { CombatState } from './stateTypes';
import { ABILITY_SEED_SALT, CX, PLAYER_BASIC_CATEGORY, emit, ticksOf } from './base';
import { fitMotion, hitDelayTicks } from './motion';
import { basicPowerOf, currentAttackSeconds, stanceBasicPowerOf } from './stats';
import { drawBasic } from './pool';
import { hogyokuAddOf, plainHitMultiplier, playerCritChanceOf, playerHit, playerHitMultiplier, proc, unitDamage } from './damage';
import { inputTickLead } from './tickLead';
import { dealDamage, strike } from './hits';
import { spawn, spawnEvoDraw } from './spawns';
import { kitAfterBasic, kitBasicShot } from './kit';
import { stanceAfterBasic, stanceBasicShot, stanceClones } from './stance';

/** 추가 평타 (GDD v6.055 7절): 능력으로 '평타를 한 번 더' — 타이머를 거치지 않으므로 상한과 무관. 평타 타이머는 그대로 */
export function extraBasicAttack(s: CombatState): void {
  if (s.status !== 'playing') return;
  basicAttack(s);
}

/** 평타 피해 시각(초)·재생 배율 (GDD 7-2 '빠른 간격의 모션', C.448): 지금 평타 간격이 모션보다 짧으면 빨리 감고 앞을 잘라 남은 모션의 타격 프레임에 */
function basicHitDelayOf(s: CombatState): { delay: number; rate: number } {
  const p = s.params;
  const m = p.motion;
  if (!m || s.script) return { delay: p.hitDelay.basic, rate: 1 };
  const hit = p.hitDelay.basic;
  const fit = fitMotion({ total: Math.max(m.basic.total, hit), hit }, currentAttackSeconds(s), m.fastMax);
  return { delay: fit.hitIn, rate: fit.rate };
}

/** 평타 한 번 (자동 공격 또는 기합으로 바로): 물공 배율·두 번 때림 → 피해 → 버프 소모 → 물살·충전 → 연타 */
export function basicAttack(s: CombatState): void {
  const p = s.params;
  const a = p.abilityEffects;
  // 진화체 고유 능력 평타 직전 (GDD 8-7 1차, C.499): 충전 쓰기·이번 평타 배율·치명 확정·방어 무시
  const evo = evoBasicPre(s);
  // 특수 평타 (C.514 석양홍 basicShot): 속성·능력치 분류를 바꾸고 피해 ×mult — 없으면 평타 그대로
  const evoShot = evo?.shot;
  const basicEls = evoShot?.element ? [evoShot.element] : p.playerElements;
  // 평타 = 공격력 ÷ 적 방어, 내 캐릭터 속성 (GDD 20-3 v3.6, 141장 1)
  const hit = playerHitMultiplier(s, basicEls, evoShot?.category ?? PLAYER_BASIC_CATEGORY, evo?.ignore ?? 0);
  // 충전 평타·마무리 평타 (GDD 12-4 v6.069 이치고 월아천충·최후의 월아천충): 배율과 이름 — 게이지·스택 처리는 kitAfterBasic
  const shot = kitBasicShot(s) ?? stanceBasicShot(s);
  // 자세 평타 배율 (C.460): 대도 스택·유지 보너스·고정 간격 초과 공속 · 발도(shot) / 천쇄참월 기본 강화(shot)
  // 4단계 특성 시뮬레이션 (trait-sim-1204): 이번 평타 배율·치명 +·치명 피해 +
  const t4p = s.t4 ? t4BasicPre(s, CX.attackSecondsStatMin, currentAttackSeconds(s)) : null;
  const base = unitDamage(p) * p.attackPowerMultiplier * hit.mult * basicPowerOf(s) * (shot?.power ?? 1) * stanceBasicPowerOf(s) * (1 + (evo?.mult ?? 0)) * (evoShot?.mult ?? 1) * (t4p?.mult ?? 1);
  // 전광 (뇌 블록): 두 번 때림, 각 each. 타격마다 따로 치명 판정
  const flash = (s.flashHits ?? 0) > 0 && p.physBlock?.effect === 'flash' ? { n: 2, each: p.physBlock.each } : { n: 1, each: 1 };
  // 마무리 평타 연출 (C.473, GDD 12-4 v6.102 최후의 월아천충): 피해는 몸 동작의 타격 시각에, 그동안 무적·정지 (빨리 감기 없음)
  const cine = shot?.final ? p.kit?.mastery?.cine : undefined;
  const bd = cine ? { delay: cine.hitSeconds, rate: 1 } : basicHitDelayOf(s);
  if (cine && s.kit) {
    s.kit.cine = { start: s.tick, hit: s.tick + hitDelayTicks(p, cine.hitSeconds) + inputTickLead, end: s.tick + Math.max(hitDelayTicks(p, cine.hitSeconds), ticksOf(p, cine.seconds)) + inputTickLead };
    emit(s, { kind: 'kit-cine', seconds: cine.seconds, hitSeconds: cine.hitSeconds });
  }
  let last = 0;
  let lastCrit = false;
  if (s.t4 && t4p) s.t4.critDmgNow = t4p.critDmg + t4CritPerChance(s, playerCritChanceOf(s, t4p.crit, false));
  // 실수 (C.643 실패형 둔도 '평타가 빗나감'): 피해 없이 넘어간다 — '실수!' 글자는 규칙 발동 글자, 평타 횟수·카운터는 그대로 센다
  for (let k = 0; k < (evo?.miss ? 0 : flash.n); k++) {
    const { damage: dmg0, crit, elem } = playerHit(s, base * flash.each, false, basicEls, t4p?.crit ?? 0);
    const damage = dmg0 > 0 ? dmg0 + hogyokuAddOf(s, PLAYER_BASIC_CATEGORY, flash.each * (shot?.power ?? 1)) : dmg0; // 붕옥 데미지 (C.679)
    last = damage;
    lastCrit = lastCrit || crit;
    const shotFx = evoShot ? { evoShot: evoShot.name, ...(evoShot.element ? { evoShotElement: evoShot.element } : {}), ...(evoShot.fx ? { evoShotFx: evoShot.fx } : {}) } : {};
    strike(s, bd.delay, { target: 'enemy', amount: damage, event: { kind: 'player-attack', damage, matchup: hit.matchup, crit, elem, ...(bd.rate !== 1 ? { rate: bd.rate } : {}), ...(shot?.name ? { kitShot: shot.name, ...(shot.final ? { kitFinisher: true } : {}) } : {}), ...(cine ? { kitMotion: cine.motion } : {}), ...shotFx }, finisher: { kind: 'basic-attack', traitId: null, element: null, matchup: hit.matchup }, elements: [...basicEls], basic: true });
    if (s.status !== 'playing') return;
  }
  if (s.evo) s.evo.forceCrit = false;
  if (s.t4) {
    s.t4.critDmgNow = 0;
    const ex = t4BasicPost(s, last, lastCrit, (f) => { s.player.attackTimer = f(s.player.attackTimer); });
    if (ex > 0) { emit(s, { kind: 'evo-proc', text: s.t4.procName || '특성', damage: ex }); dealDamage(s, ex, { kind: 'basic-attack', traitId: null, element: null }); }
    if (s.status !== 'playing') return;
  }
  // 혈쇄참월 분신 (C.460): 같은 피해로 한 대씩 같이 친다
  stanceClones(s, last, bd.delay, hit.matchup);
  if (s.status !== 'playing') return;
  // 진화체 고유 능력 평타 뒤 (GDD 8-7 1차, C.499): 평타 n대 카운터·분신·불칼·회복 등
  evoBasicPost(s, evo, last);
  if (s.status !== 'playing') return;
  kitAfterBasic(s, shot);
  stanceAfterBasic(s);
  if (s.status !== 'playing') return;
  // 버프 소모: 다음 평타 n회 버프는 1회씩, 바위 자세 쌓임은 한 번에, 두 번 때림은 1회
  if (s.basicBuffs) {
    for (const b of s.basicBuffs) b.hits--;
    s.basicBuffs = s.basicBuffs.filter((b) => b.hits > 0);
  }
  if (s.stoneStance) s.stoneStance.stacked = 0;
  if ((s.flashHits ?? 0) > 0) s.flashHits!--;
  if (a.current) s.currentHits = (s.currentHits ?? 0) + 1;
  s.basicCount = (s.basicCount ?? 0) + 1;
  if (s.script) s.script.hits++;
  // 충전 (뇌 특성): 평타 n회마다 블록 1개가 바로 (기본 풀 추첨, 바가 가득이거나 봉인 중이면 없음)
  if (a.charge && a.charge > 0 && s.basicCount % a.charge === 0 && s.sealTicks === 0) {
    const e = drawBasic(s);
    if (e && spawn(s, 'skill', e.source.id, e.family)) proc(s, 'charge');
  }
  // 연타 (뇌, GDD 39장): 같은 위력으로 한 번 더 — 연타는 다시 연타하지 않는다
  const dh = (a.doubleHit ?? 0) + (s.t4 ? t4DoubleHit(s) : 0);
  if (dh && nextFloat((s.abilityRng ??= createRng((s.seed ^ ABILITY_SEED_SALT) >>> 0))) < dh) {
    proc(s, 'doubleHit', last);
    strike(s, bd.delay, { target: 'enemy', amount: last, event: { kind: 'player-attack', damage: last, matchup: hit.matchup, ...(bd.rate !== 1 ? { rate: bd.rate } : {}) }, finisher: { kind: 'basic-attack', traitId: null, element: null, matchup: hit.matchup }, elements: [...p.playerElements], basic: true });
  }
}

/** 펫 공격 한 번 (GDD 241-D 4): 기본 공격 1회 × fraction, 속성 없는 상성(방어만). 치명·물공 버프 없음 */
export function petAttack(s: CombatState, pa: NonNullable<CombatParams['petAttack']>, second = false): void {
  const damage = unitDamage(s.params) * pa.fraction * plainHitMultiplier(s) * (s.params.evo ? 1 + evoStat(s, 'petPower') : 1);
  if (damage <= 0) return;
  emit(s, { kind: 'pet-attack', petId: pa.petId, damage, ...(second ? { second: true } : {}) });
  s.petDealt = (s.petDealt ?? 0) + Math.min(damage, Math.max(0, s.enemy.hp));
  dealDamage(s, damage, { kind: 'pet', traitId: null, element: null });
  if (s.t4) t4PetHit(s);
}
/** 펫 능력치 버프가 곱하는 능력치 */
const PET_BUFF_STATS: Partial<Record<string, readonly StatId[]>> = { atk: ['atk'], int: ['int'] }; // 솔리타 힘 · 챠피 지능 (C.659)
/** 펫 능력치 버프 켜기·끄기: 전투 복사본 능력치(와 해방 전 값)에 곱하고 나눈다 — 해방 ×배율과 순서가 섞여도 끝나면 원래 값 (C.645 규칙) */
function petBuffStats(s: CombatState, on: boolean): void {
  const pb = s.params.petBuff;
  const keys = pb ? PET_BUFF_STATS[pb.kind] : undefined;
  if (!pb || !keys || !s.petBuff || s.petBuff.statOn === on) return;
  const m = on ? 1 + pb.value : 1 / (1 + pb.value);
  const base = s.liberation.base?.stats;
  for (const k of keys) {
    s.player.stats[k] *= m;
    if (base) base[k] *= m;
  }
  s.petBuff.statOn = on;
}

/** 펫 고유 특성 한 틱 (C.650): 주기마다 버프 켜기(능력치·속도·받는 피해) 또는 회복 — 유지 시간이 지나면 끈다 */
export function petBuffTick(s: CombatState): void {
  const pb = s.params.petBuff;
  if (!pb) return;
  const b = (s.petBuff ??= { timer: ticksOf(s.params, pb.first), left: 0, statOn: false, procs: 0 });
  if (b.left > 0 && --b.left <= 0) {
    petBuffStats(s, false);
    emit(s, { kind: 'pet-buff-end', petId: pb.petId, buff: pb.kind });
  }
  if (--b.timer > 0) return;
  b.timer = Math.max(1, ticksOf(s.params, pb.every));
  b.procs++;
  if (pb.kind === 'heal') {
    // 지옥나비 (C.659): n초마다 최대 체력 × m 회복 (회복력 공통 특성 ×)
    const heal = Math.min(s.player.maxHp - s.player.hp, s.player.maxHp * pb.value * (1 + (s.params.petTraits?.heal ?? 0)));
    if (heal > 0) s.player.hp += heal;
    emit(s, { kind: 'pet-buff', petId: pb.petId, buff: pb.kind, value: pb.value, seconds: 0, heal: Math.max(0, heal) });
    return;
  }
  if (pb.kind === 'spawn') {
    // 요루이치 (C.659): n초마다 블록 1개 — 평소 출현표에서 뽑는다(폭주 블록 제외). 바가 가득이면 이번 차례는 없음
    if (spawnEvoDraw(s)) emit(s, { kind: 'pet-buff', petId: pb.petId, buff: pb.kind, value: 1, seconds: 0 });
    return;
  }
  if (pb.kind === 'shield' || pb.kind === 'echo') {
    // 까마귀 방어막(1개까지) · 미역대사 따라 쓰기 횟수(cap 까지 쌓임) (C.659)
    const cap = Math.max(1, pb.cap ?? 1);
    if ((b.stacks ?? 0) >= cap) return;
    b.stacks = (b.stacks ?? 0) + 1;
    emit(s, { kind: 'pet-buff', petId: pb.petId, buff: pb.kind, value: b.stacks, seconds: 0 });
    return;
  }
  b.left = Math.max(1, ticksOf(s.params, pb.duration));
  petBuffStats(s, true);
  emit(s, { kind: 'pet-buff', petId: pb.petId, buff: pb.kind, value: pb.value, seconds: pb.duration });
}

/** 물공 블록을 썼을 때의 효과 (기본 공격 블록이 물공 블록일 때만). 체인이어도 한 번 */
export function applyPhysBlock(s: CombatState): void {
  const pb = s.params.physBlock;
  if (!pb || s.status !== 'playing') return;
  const t = (sec: number) => ticksOf(s.params, sec);
  switch (pb.effect) {
    case 'stoneStance':
      s.stoneStance = { ticks: t(pb.seconds), stacked: s.stoneStance?.stacked ?? 0 };
      proc(s, 'stoneStance');
      break;
    case 'knockback':
      (s.basicBuffs ??= []).push({ hits: pb.hits, bonus: pb.bonus });
      s.knockbackTicks = Math.max(s.knockbackTicks ?? 0, t(pb.seconds));
      proc(s, 'knockback');
      break;
    case 'wave':
      s.basicHaste = { ticks: t(pb.seconds), haste: pb.haste };
      // 지금 기다리는 간격도 바로 줄인다
      s.player.attackTimer = Math.max(1, Math.round(s.player.attackTimer * (1 - pb.haste)));
      proc(s, 'wave');
      break;
    case 'flash':
      s.flashHits = pb.hits;
      proc(s, 'flash');
      break;
    case 'shout':
      proc(s, 'shout');
      s.player.attackTimer = t(currentAttackSeconds(s));
      extraBasicAttack(s);
      break;
    case 'ember':
      break;
  }
}
