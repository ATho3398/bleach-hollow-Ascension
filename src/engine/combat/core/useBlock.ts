// 블록·막기·아이템·장비 사용과 몸동작 예약, 입력 처리

import { detachAfterUse } from '../detachFx';
import { chainGroup, inTray, type Block } from '../tray';
import { uniqueBlockEnd, uniqueBlockStart, uniqueDealtMult } from '../legendUnique';
import { t4BasicPost, t4BasicPre, t4BlockCtx, t4BlockPost, t4BlockPre } from '../trait4';
import { evoGroupHardened, evoBlockPost, evoBlockPre, evoSpecialOf, evoStat, useEvoSpecial, evoChainLinkOf, evoNoBasic, evoResting, evoSpecialUsable, evoPrismNote } from '../evoUnique';
import type { CombatEvent, CombatInput, CombatState } from './stateTypes';
import { BASIC_GUARD_ID, CX, PLAYER_BASIC_CATEGORY, PLAYER_BLOCK_CATEGORY, emit, kitBlockOf, ticksOf } from './base';
import { blockHitDelayOf, blockHitKey, blockMotionOf } from './motion';
import { blockSealed, canGuard, canUseGear, canUseItem, chainCapOf, halted, liberationActive, maxChain, stanceOf } from './status';
import { blockElementOf, convertBlockPowerOf, currentAttackSeconds, spawnIntervalOf } from './stats';
import { comboOf, isFormBlockUse } from './pool';
import { abilityPowerOf, blockDamage, blockEffect, evoBasicUnitOf, evoBlockMultOf, hogyokuAddOf, liberationHit, playerHit, playerHitMultiplier, roleBoostOf, tierEffect, unitDamage } from './damage';
import { inputTickLead } from './tickLead';
import { addGauge } from './gauge';
import { dealDamage, strike } from './hits';
import { applyChainBonus, applyChainHaste, spawnFlowBlock, syncPrismBlocks, updateCombos } from './spawns';
import { counterIfStance } from './counter';
import { liberate, useKitBlock } from './kit';
import { releaseDraw, startDraw, switchStance } from './stance';
import { guardExecution } from './enemy';
import { applyPhysBlock } from './attack';

/** 블록 몸동작 시작 (GDD 7절 v6.295, C.603): 기준 길이 그대로(선딜·타격·후딜) — 줄 선 블록도 빨리 감기·앞 자르기 없음(옛 절충안 폐기) */
function startBlockMotion(s: CombatState, item: { id: number; key: string | null; chain: number; pressTick: number }, now: number): void {
  const p = s.params;
  const m = s.motion!;
  const spec = blockMotionOf(p, item.key, item.chain) ?? { total: 0, hit: 0 };
  // 장비 '모션 시간' −: 틱(0.1초) 올림에 작은 감소가 묻히지 않게 올림으로 더 쓴 몫을 다음 블록에서 뺀다 — 여러 블록 평균 = 정확한 길이
  const cut = (p.motion?.blockCut ?? 0) > 0;
  const want = spec.total / p.tickSeconds - (cut ? m.over ?? 0 : 0);
  const ticks = Math.max(1, Math.ceil(want - 1e-6));
  if (cut) m.over = Math.max(0, ticks - want);
  m.cur = { id: item.id, endTick: now + ticks, rate: 1 };
  emit(s, { kind: 'block-motion', id: item.id, rate: 1, trim: 0, hit: spec.hit, ...('hold' in spec && spec.hold ? { hold: spec.hold } : {}) });
}

/** 블록을 썼다: 몸동작 줄에 세운다 (GDD 7-2 절충안). 줄이 비었으면 바로 시작, 아니면 기다리고 — 재생 중인 모션은 남은 부분을 최대 배속으로. 각본 전투·motion 없는 params 는 안 함 */
function queueBlockMotion(s: CombatState, key: string | null, chain: number): number | null {
  const fm = s.params.motion?.fastMax;
  if (fm === undefined) return null;
  if (s.script) {
    // 각본(튜토리얼) 전투 (C.644, 사용자 2026-12-04 "모션중에 공격대기를 하지 말라니까? 걍 그동안 딜로스로 처리하랬잖아"): 몸동작 줄은 쓰지 않지만(화면이 블록 몸동작을 바로 재생)
    // 그 몸동작 길이 동안은 평타 타이머가 멈춘다 — 옛: 각본은 줄 밖이라 모션 중에도 평타가 쌓였다가 모션이 끝나자마자 몰아서 나왔다 (GDD 7-2 '모션 중엔 평타 없음')
    const spec = blockMotionOf(s.params, key, chain);
    if (spec) s.script.motionUntil = Math.max(s.script.motionUntil ?? 0, s.tick + inputTickLead + Math.max(1, Math.ceil(spec.total / s.params.tickSeconds - 1e-6)));
    return null;
  }
  if (!blockMotionOf(s.params, key, chain)) return null; // 몸동작 없는 몸(그림 한 장 — 길이 0): 줄에 안 섬 (GDD 7절 v6.106)
  const m = (s.motion ??= { cur: null, queue: [], seq: 0 });
  const now = s.tick + inputTickLead;
  const id = ++m.seq;
  if (m.cur && now >= m.cur.endTick) m.cur = null;
  const item = { id, key, chain, pressTick: now };
  if (!m.cur && m.queue.length === 0) {
    startBlockMotion(s, item, now);
    return id;
  }
  m.queue.push(item); // 줄 세우기는 블록 사용 자체(useQueue)가 맡아 여기는 거의 오지 않는다 — 와도 빨리 감기 없이 차례대로 (C.603)
  return id;
}

/** 틱마다: 끝난 모션을 내리고 줄 맨 앞을 시작한다. 몸동작이 비면 줄 선 블록(useQueue, 누른 순서)을 하나 쓴다 (GDD 7절 v6.295, C.603) */
export function advanceBlockMotion(s: CombatState): void {
  const m = s.motion;
  if (!m) return;
  if (m.cur && s.tick >= m.cur.endTick) m.cur = null;
  if (!m.cur && m.queue.length > 0) startBlockMotion(s, m.queue.shift()!, s.tick);
  const q = s.useQueue;
  while (q && q.length > 0 && !m.cur && m.queue.length === 0 && s.status === 'playing') {
    if (halted(s) || evoResting(s)) break; // 막기·경직·진화체 '쉼' 중엔 기다렸다가 풀리면
    useReserved(s, q.shift()!);
  }
}

/** 예약 묶음을 쓴다 (C.610): 바 맨 앞에 잠깐 넣고 그 묶음 크기만큼 체인으로 쓴다 — 블록 사용 규칙(특수 블록·체인·진화체 능력)은 바에서 누를 때와 같다.
 *  차례가 왔을 때 못 쓰게 됐으면(앞 블록이 저장량을 비워 꺼진 특수 블록 등) 바에 그대로 돌려놓는다 */
function useReserved(s: CombatState, r: { blocks: Block[] }): void {
  if (r.blocks.length === 0) return;
  s.tray.unshift(...r.blocks);
  s.useChain = r.blocks.length;
  useWithMotion(s, 0);
  delete s.useChain;
}

/** 이 칸을 쓰면 같이 쓰이는 칸들 (C.610 예약이 바에서 미리 빼 둘 묶음): 스킬 블록 = 체인 묶음(전용 블록은 그 단계 상한·단독), 그 밖 = 그 칸 하나. useBlock 의 묶음과 같은 규칙 */
function useGroupOf(s: CombatState, cell: number): number[] {
  const p = s.params;
  const b = s.tray[cell];
  if (!b || b.kind !== 'skill' || evoSpecialOf(p, b.traitId)) return [cell];
  const kb = kitBlockOf(p, b.traitId);
  if (kb) {
    const st = stanceOf(s);
    if (kb.solo || (st && kb.id === st.block)) return [cell];
    return chainGroup(s.tray, cell, Math.min(maxChain(p), kb.tiers.length));
  }
  return chainGroup(s.tray, cell, chainCapOf(s), evoChainLinkOf(p));
}

/** 블록 몸동작이 재생 중이거나 기다리는가 (GDD 7-2 '모션 중엔 평타 없음' — 모션 시간만, 이펙트 무관). 줄 선 블록(useQueue)도 기다리는 것 (C.603) */
export function blockMotionBusy(s: Pick<CombatState, 'motion'> & Partial<Pick<CombatState, 'useQueue' | 'script' | 'tick'>>): boolean {
  if (s.script?.motionUntil !== undefined && (s.tick ?? 0) < s.script.motionUntil) return true; // 각본 전투의 블록 몸동작 (C.644)
  return (!!s.motion && (!!s.motion.cur || s.motion.queue.length > 0)) || (s.useQueue?.length ?? 0) > 0;
}

/** 이 블록을 쓰면 몸동작 줄에 서나 (C.603): 각본 전투·몸동작 표 없음·공허·몸동작 없는 전용 블록(월아천충)·몸 그림 없는 몸(블록 몸동작 0)이면 아니다 — 그런 블록은 누르면 바로 */
function blockHasMotion(s: CombatState, b: Block): boolean {
  const p = s.params;
  if (s.script || !p.motion) return false;
  if (b.kind === 'void' || (b.kind === 'skill' && kitBlockOf(p, b.traitId)?.noMotion)) return false;
  return blockMotionOf(p, null, 1) !== null || Object.keys(p.motion.blockBy ?? {}).some((k) => blockMotionOf(p, k) !== null);
}


/** 블록 사용 + 몸동작 줄 (C.448): 이번 사용의 블록 사건(공허 제외)에 id 를 달고 몸동작을 시작한다 */
function useWithMotion(s: CombatState, cell: number): boolean {
  const from = s.events.length;
  const ok = useBlock(s, cell);
  if (!ok) return false;
  for (let i = from; i < s.events.length; i++) {
    const ev = s.events[i]!;
    const b = ev.kind === 'block' ? ev : ev.kind === 'swing' && ev.hit.kind === 'block' ? ev.hit : null;
    if (!b || b.block === 'void' || (b.block === 'skill' && kitBlockOf(s.params, b.traitId)?.noMotion)) continue; // 몸동작 없는 전용 블록(월아천충)은 줄에 안 섬 — 평타가 안 멈춘다 (GDD 12-4 v6.073)
    const id = queueBlockMotion(s, motionKeyOf(b), b.chain);
    if (id !== null) b.motionId = id;
    break;
  }
  return true;
}

/** 블록 사건 → 몸동작 키 (타격 지연 키와 같음): 콤보·해방 블록·공격 계열(계열:단계), 그 밖 null(기본값) */
function motionKeyOf(e: Extract<CombatEvent, { kind: 'block' }>): string | null {
  if (e.block === 'combo') return 'combo';
  if (e.block === 'liberation') return 'liberation';
  return blockHitKey(e.role === 'attack' ? e.family : null, e.chain);
}

/** 블록 사용 (클릭). 스킬 블록 = 붙어 있는 완전히 같은 블록이 함께 발동(체인) → 역할 효과 + 피해, 공허 = 큰 피해 + 리스크 상승 (SP 필살 블록은 C.118, 저장형 필살기는 C.134 에 삭제 — GDD 66·83장) */
/** 블록 쓰기 (바·예약 공통): 규칙은 useBlockNow, 탈착 특성(GDD 5-6)이 있으면 쓴 블록 수를 세어 '블록 n개마다 고유 블록' */
function useBlock(s: CombatState, index: number): boolean {
  const t = s.detach;
  if (!t) return useBlockNow(s, index);
  const before = s.tray.slice();
  t.chain = 0;
  t.special = !!evoSpecialOf(s.params, before[index]?.traitId);
  const ok = useBlockNow(s, index);
  t.chain = 0;
  t.special = false;
  if (ok) detachUsed(s, before);
  return ok;
}

/** 바에서 빠진 블록을 '쓴 블록'으로 센다 (끝없는 흐름이 만든 블록은 빼고) */
function detachUsed(s: CombatState, before: readonly Block[]): void {
  const left = new Set(s.tray.map((b) => b.uid));
  detachAfterUse(s, before.filter((b) => !b.flow && !left.has(b.uid)).length, () => spawnFlowBlock(s));
}

function useBlockNow(s: CombatState, index: number): boolean {
  if (!s.ufx) return useBlockInner(s, index);
  // 고유 효과 (다음 블록 강화 · 한 번 더 나감): 쓰기 직전·직후 두 지점
  const from = s.events.length;
  uniqueBlockStart(s);
  const ok = useBlockInner(s, index);
  if (ok) uniqueBlockEnd(s, from);
  else s.ufx.now = 0;
  return ok;
}

function useBlockInner(s: CombatState, index: number): boolean {
  const b = s.tray[index];
  if (!b) return false;
  // 공격 불가(막기·공허 경직) 동안에는 블록을 쓸 수 없다 (GDD 105장 1번) · 진화체 '쉼'(C.643 아라포 지침) 동안도
  if (halted(s) || evoResting(s)) return false;
  const p = s.params;
  if (b.kind === 'void') {
    s.tray.splice(index, 1);
    s.voidUsed++;
    s.riskGained += p.riskPerVoidBlock;
    addGauge(s, p.liberationGaugePerBlock);
    // 경직 (GDD 101장 추가 결정 2번): 막기처럼 기본 공격·블록 생성이 멈춘다 (히든 진화체는 voidStunSeconds 0)
    if (p.voidStunSeconds > 0) s.stunTicks = Math.max(s.stunTicks ?? 0, ticksOf(p, p.voidStunSeconds));
    const evo = evoBlockPre(s, { kind: 'void', element: 'void', chain: 1, block: b });
    const dmg0 = blockDamage(s, b) * abilityPowerOf(s, true) * uniqueDealtMult(s, true) * evoBlockMultOf(s, 1, evo);
    const damage = dmg0 > 0 ? dmg0 + hogyokuAddOf(s, PLAYER_BLOCK_CATEGORY, p.voidPowerInAttacks) : dmg0; // 붕옥 데미지 (C.679)
    emit(s, { kind: 'block', block: 'void', traitId: null, family: null, element: null, matchup: 'neutral', role: null, chain: 1, damage, weak: false, heal: 0, guardSeconds: 0, bonus: null });
    dealDamage(s, damage, { kind: 'void', traitId: null, element: null });
    evoBlockPost(s, evo, false, damage);
    updateCombos(s, null, 0);
    counterIfStance(s);
    return true;
  }
  if (b.kind === 'combo') {
    s.tray.splice(index, 1);
    s.comboBlocksUsed++;
    addGauge(s, p.liberationGaugePerBlock);
    const evo = evoBlockPre(s, { kind: 'combo', element: null, chain: 1, block: b });
    const { damage: dmg0, crit, elem } = playerHit(s, blockDamage(s, b) * evoBlockMultOf(s, 1, evo), true, [], 0, evo?.critBonus ?? 0);
    const damage = dmg0 > 0 ? dmg0 + hogyokuAddOf(s, PLAYER_BLOCK_CATEGORY, comboOf(p, b.traitId)?.powerInAttacks ?? 0) : dmg0; // 붕옥 데미지 (C.679)
    strike(s, blockHitDelayOf(p, 'combo'), { target: 'enemy', amount: damage, event: { kind: 'block', block: 'combo', traitId: b.traitId, family: null, element: null, matchup: 'neutral', role: null, chain: 1, damage, weak: false, heal: 0, guardSeconds: 0, bonus: null, crit, elem }, finisher: { kind: 'combo', traitId: b.traitId, element: null } });
    evoBlockPost(s, evo, crit, damage);
    updateCombos(s, null, 0);
    counterIfStance(s);
    return true;
  }
  if (b.kind === 'liberation') {
    s.tray.splice(index, 1);
    addGauge(s, p.liberationGaugePerBlock);
    const evo = evoBlockPre(s, { kind: 'liberation', element: p.playerElements[0] ?? null, chain: 1, block: b });
    const { damage: dmg0, crit, elem } = playerHit(s, blockDamage(s, b) * evoBlockMultOf(s, 1, evo), true, p.playerElements, 0, evo?.critBonus ?? 0);
    const damage = dmg0 > 0 ? dmg0 + hogyokuAddOf(s, PLAYER_BLOCK_CATEGORY, p.liberationPowerInAttacks) : dmg0; // 붕옥 데미지 (C.679)
    const hit = liberationHit(s);
    if (liberationActive(s)) s.liberation.chains++;
    strike(s, blockHitDelayOf(p, 'liberation'), { target: 'enemy', amount: damage, event: { kind: 'block', block: 'liberation', traitId: null, family: null, element: hit.element, matchup: hit.matchup, role: null, chain: 1, damage, weak: hit.weak, heal: 0, guardSeconds: 0, bonus: null, crit, elem }, finisher: { kind: 'liberation', traitId: null, element: hit.element, weak: hit.weak, matchup: hit.matchup }, elements: [...p.playerElements] });
    evoBlockPost(s, evo, crit, damage);
    updateCombos(s, null, 0);
    counterIfStance(s);
    return true;
  }
  // 진화체 특수 블록 (GDD 8-7 1차, C.499): 데이터 규칙(special)
  if (b.kind === 'skill' && evoSpecialOf(p, b.traitId)) return useEvoSpecial(s, index);
  const kb = b.kind === 'skill' ? kitBlockOf(p, b.traitId) : undefined;
  if (kb) return useKitBlock(s, index, kb);
  // 스킬 블록: 함께 발동하는 칸들이 모두 소모된다. 체인 단계 = 함께 쓰인 블록 수
  const group = chainGroup(s.tray, index, s.useChain ?? chainCapOf(s), evoChainLinkOf(p)); // 예약 묶음은 예약한 크기 그대로 (C.610) · 섞인 체인(C.638)
  const chain = group.length;
  // 섞인 체인 구성 (C.638 벽력화륜): 묶음 안 속성별 블록 수 — 규칙 거르기 mix
  const mix: Record<string, number> | undefined = p.evo?.ability.chainMix ? {} : undefined;
  if (mix) for (const i of group) { const el = blockElementOf(p, s.tray[i]!); if (el) mix[el] = (mix[el] ?? 0) + 1; }
  const usedEcho = group.some((i) => s.tray[i]?.echo);
  // 표식 블록 수 · 능력이 준 블록 (C.643 카사도르 사냥꾼 블록 · 센테야 반대 속성 블록)
  let marks: Record<string, number> | undefined;
  for (const i of group) {
    const m = s.tray[i]?.mark;
    if (!m) continue;
    marks ??= {};
    marks[m] = (marks[m] ?? 0) + 1;
    if (s.tray[i]!.markPlus) marks[`${m}+`] = (marks[`${m}+`] ?? 0) + 1;
  }
  const usedGift = group.some((i) => s.tray[i]?.gift);
  // 굳은 묶음 (C.514 만리장): 쓰기 전에 그 묶음이 굳었는지 본다
  const hardened = s.evo ? evoGroupHardened(s, group.map((i) => s.tray[i]!.uid)) : false;
  if (s.detach) s.detach.chain = chain;
  const t4ctx = s.t4 ? t4BlockCtx(s, group.map((i) => s.tray[i]!.uid)) : null;
  s.tray.splice(group[0]!, chain);
  const eff = blockEffect(s, b, chain);
  if (!eff) return true; // 생성원에 없는 블록(있을 수 없음)은 그냥 사라진다
  const { skill, weak, matchup: m } = eff;
  const id = skill.id;
  // 기록: 특성별·skillsUsed 는 소모된 블록 수, 체인별은 발동 횟수 (한 번 눌러 체인N = blocksByChain[N-1] + 1)
  for (let k = 0; k < chain; k++) s.skillsUsed.push(id);
  s.blocksByTrait[id] = (s.blocksByTrait[id] ?? 0) + chain;
  // 체인별 기록은 계열 단계 칸(1~3)까지 — 상한을 넘긴 체인(C.514 현음 4·5)은 맨 위 칸에 (발동 횟수는 고유 능력 글자로 따로)
  const chainSlot = Math.min(chain, s.blocksByChain.length);
  s.blocksByChain[chainSlot - 1]!++;
  if (skill.family) {
    const rec = (s.chainsByFamily[skill.family] ??= [0, 0, 0]);
    rec[Math.min(chain, rec.length) - 1]!++;
  }
  if (chain >= p.chainMultipliers.length) {
    s.chain3Count++;
    if (weak) s.weakChain3Count++;
  }
  addGauge(s, (p.liberationGaugePerBlock * chain + (p.liberationChainBonus[Math.min(chain, p.liberationChainBonus.length) - 1] ?? 0)) * (p.evo ? 1 + Math.max(-1, evoStat(s, 'releaseGauge')) : 1)); // 진화체 해방 게이지 + (C.643 프레네시)
  if (liberationActive(s)) s.liberation.chains++;
  // 막기·회복 블록은 생기지 않는다 (GDD 105장): 옛 상태에 남은 막기 블록은 막기 버튼과 같은 막기, 회복 블록은 피해만
  const heal = 0;
  let guardSeconds = 0;
  if (skill.role === 'guard') {
    guardSeconds = p.guardSeconds;
    s.guard.ticks = Math.max(s.guard.ticks, ticksOf(p, guardSeconds));
  }
  const bonus = tierEffect(p, skill, chain).bonus;
  if (bonus) applyChainBonus(s, bonus);
  // 진화체 고유 능력 블록 직전 (GDD 8-7 1차, C.499): 이 블록 피해 +·평타 n회분 더하기·치명 + / 4단계 특성 n체인 위력 +
  const evo = evoBlockPre(s, { kind: 'skill', element: blockElementOf(p, b), chain, block: b, echo: usedEcho, family: skill.family ?? null, hardened, ...(mix ? { mix } : {}), ...(marks ? { marks } : {}), ...(usedGift ? { gift: true } : {}) });
  // 실수 (C.643 실패형 chainCut): 피해만 체인 −n 으로 (1체인 이하 = 빗나감 — 피해 0). 체인 기록·효과는 쓴 체인 그대로
  const dmgChain = chain - (evo?.chainCut ?? 0);
  // 4단계 특성 시뮬레이션: 블록 배율·치명 +·치명 피해 +·더하는 피해 (공명 = 3체인 배율 ÷ 지금 체인 배율)
  const t4b = s.t4 ? t4BlockPre(s, chain, t4ctx, tierEffect(p, skill, Math.min(3, p.chainMultipliers.length)).multiplier / Math.max(1e-6, tierEffect(p, skill, Math.max(1, dmgChain)).multiplier)) : null;
  // 평타 없는 몸 (GDD 8-6 특성 대체 · 7-2 능력치 환산 C.655): 평타 효과를 블록에 — 평타 직전 효과를 이 블록에 곱한다(평타 피해 배율은 convertBlockPowerOf)
  const t4nb = s.t4 && evoNoBasic(p) ? t4BasicPre(s, CX.attackSecondsStatMin, currentAttackSeconds(s)) : null;
  if (t4b && t4nb) { t4b.mult *= t4nb.mult; t4b.crit += t4nb.crit; t4b.critDmg += t4nb.critDmg; }
  // 블록 피해 0 (피해 없는 블록): 블록 피해 강화는 다음 평타로
  if (s.t4 && t4b && (evo?.noDamage || dmgChain <= 0) && t4b.mult > 1) s.t4.carryBlockToBasic = Math.max(s.t4.carryBlockToBasic, t4b.mult - 1);
  const raw = dmgChain > 0 ? blockDamage(s, b, dmgChain) * evoBlockMultOf(s, dmgChain, evo) * (t4b?.mult ?? 1) * convertBlockPowerOf(s) + (evo?.flat ?? 0) * evoBasicUnitOf(s) + (t4b?.flat ?? 0) : 0;
  if (s.evo) s.evo.critDmgNow = evo?.critDmg ?? 0;
  if (s.t4) s.t4.critDmgNow = t4b?.critDmg ?? 0;
  // 피해 없는 블록 (GDD v6.133 '강화만', C.499): 효과(규칙)만 — 치명 판정도 없음
  const noDamage = !!evo?.noDamage || dmgChain <= 0;
  const { damage: dmg0, crit, elem } = noDamage ? { damage: 0, crit: false, elem: undefined } : playerHit(s, raw, true, skill.element ? [skill.element] : [], t4b?.crit ?? 0, evo?.critBonus ?? 0);
  const damage = dmg0 > 0 ? dmg0 + hogyokuAddOf(s, PLAYER_BLOCK_CATEGORY, skill.powerInAttacks) : dmg0; // 붕옥 데미지 (C.679): 1차 피해 = 블록 위력(체인 단계 배율 전)
  if (s.evo) s.evo.critDmgNow = 0;
  if (s.t4) s.t4.critDmgNow = 0;
  const family = skill.family ?? null;
  // 피해는 모션이 닿는 순간에 (GDD 214장): 계열·단계별 타격 지연. 피해 0(막기 블록 등)은 바로
  strike(s, blockHitDelayOf(p, blockHitKey(skill.role === 'attack' ? family : null, chain), chain), { target: 'enemy', amount: damage, event: { kind: 'block', block: 'skill', traitId: id, family, element: skill.element, matchup: m, role: skill.role, chain, damage, weak, heal, guardSeconds, bonus: bonus?.kind ?? null, crit, elem, ...(noDamage ? { noDamage: true } : {}) }, finisher: { kind: 'skill', traitId: id, element: skill.element, family, weak, matchup: m }, ...(skill.element ? { elements: [skill.element] } : {}) });
  // 단련 (GDD 49장 노멀 특성): 스킬 블록 1개마다 이번 전투 평타 +
  if (p.abilityEffects.tempering) s.temperingBlocks = (s.temperingBlocks ?? 0) + chain;
  // 물공 블록 효과 (GDD 49장): 기본 공격 블록이 물공 블록인 몸에서 그 블록을 썼을 때
  // C.757 (GDD 8-7 v6.487): 진화체 고유 블록(formBlock — 그 속성·계열 흡수 블록, 노멀 물리는 그 계열 기본 공격 블록) 하나만
  if (p.physBlock && skill.role === 'attack' && isFormBlockUse(p, id, b.family ?? skill.family, skill.element)) applyPhysBlock(s);
  // 진화체 고유 능력 블록 뒤 (치명·피해가 정해진 뒤 — 스택·버프·잔상 등)
  evoBlockPost(s, evo, crit, damage);
  if (s.evo) { evoPrismNote(s, blockElementOf(p, b)); syncPrismBlocks(s); } // 속성이 바뀌는 전용 블록(C.808): 바에 있는 것도 지금 속성으로
  if (s.status !== 'playing') return true;
  if (s.t4) {
    const ex = t4BlockPost(s, chain, damage, crit) + (t4nb ? t4BasicPost(s, damage, crit, () => undefined, true) : 0);
    if (ex > 0) { emit(s, { kind: 'evo-proc', text: s.t4.procName || '특성', damage: ex }); dealDamage(s, ex, { kind: 'skill', traitId: id, element: skill.element, family, weak, matchup: m }); }
    if (s.status !== 'playing') return true;
  }
  applyChainHaste(s, chain);
  updateCombos(s, skill.family ?? null, chain);
  counterIfStance(s);
  return true;
}

/** 막기 (GDD 105장 수정 v5.233): 게이지를 다 써서 guardSeconds 동안 강공격을 완전히 막는다(일반 공격 경감 없음). 막기 동안 공격 멈춤은 그대로 */
function useGuard(s: CombatState): boolean {
  if (!canGuard(s)) return false;
  const p = s.params;
  s.guardGauge = 0;
  // 패링 (GDD 12-4 천년혈전, C.460 — 자세 장치 parry): 막기 버튼 = 판정 창 windowSeconds 만 연다. 그 창에 강공격이 닿으면 패링 성공
  const pr = stanceOf(s)?.parry;
  const seconds = pr ? pr.windowSeconds : p.guardSeconds;
  s.guard.ticks = ticksOf(p, seconds);
  if (pr && s.kit) s.kit.parryOpen = true;
  emit(s, { kind: 'block', block: 'skill', traitId: BASIC_GUARD_ID, family: null, element: null, matchup: 'neutral', role: 'guard', chain: 1, damage: 0, weak: false, heal: 0, guardSeconds: seconds, bonus: null });
  return true;
}

/** 소모품 사용 (GDD 105장 수정 3): 회복 물건 = 최대 체력 × 비율 × 회복 보정, 각성 = 블록 생성 가속 */
function useItem(s: CombatState): boolean {
  if (!canUseItem(s)) return false;
  const it = s.params.battleItem!;
  s.itemUsed = true;
  s.itemUses = (s.itemUses ?? 0) + 1;
  let heal = 0;
  if (it.effect === 'heal') {
    heal = Math.min(s.player.maxHp - s.player.hp, s.player.maxHp * it.fraction * roleBoostOf(s.params, 'heal') * (1 + (s.params.petTraits?.heal ?? 0))); // 회복력 공통 특성 (C.650)
    s.player.hp += heal;
  } else {
    s.hasteTicks = ticksOf(s.params, it.seconds);
    s.spawnTimer = Math.min(s.spawnTimer, ticksOf(s.params, spawnIntervalOf(s)));
  }
  emit(s, { kind: 'item', id: it.id, effect: it.effect, heal });
  return true;
}

/** 장비 발동 (GDD 105장 수정 4): 방패 = 받는 피해 감소, 폭발 = 기본 공격 N회분 피해(평타처럼 상성·능력치 비·치명) */
function useGear(s: CombatState): boolean {
  if (!canUseGear(s)) return false;
  const p = s.params;
  const g = p.activeGear!;
  s.gearCooldown = ticksOf(p, p.gearCooldownSeconds);
  let damage = 0;
  if (g.effect === 'shield') s.gearShieldTicks = ticksOf(p, g.seconds);
  else {
    const hit = playerHitMultiplier(s, p.playerElements, PLAYER_BASIC_CATEGORY);
    damage = playerHit(s, unitDamage(p) * hit.mult * g.powerInAttacks, false, p.playerElements).damage;
  }
  emit(s, { kind: 'gear', id: g.id, effect: g.effect, damage });
  if (damage > 0) dealDamage(s, damage, { kind: 'gear', traitId: null, element: null });
  return true;
}

/** 막기 게이지·장비 쿨다운 (GDD 105장 수정): 막기 중이 아니면 게이지가 guardGaugeSeconds ÷ 보정 에 걸쳐 0 → 1 */
export function chargeButtons(s: CombatState): void {
  const p = s.params;
  if (s.guard.ticks <= 0 && s.guardGauge < 1) {
    const g = s.guardGauge + 1 / ticksOf(p, p.guardGaugeSeconds / roleBoostOf(p, 'guard'));
    s.guardGauge = g >= 1 - 1e-9 ? 1 : g; // 더하기 오차로 99.99…% 에 멈추지 않게
  }
  if (s.guardGauge >= 1) s.guardFilled = true;
  if (s.gearCooldown > 0) s.gearCooldown--;
  if (s.gearShieldTicks > 0) s.gearShieldTicks--;
  if (s.hasteTicks > 0) s.hasteTicks--;
}

/** 입력 하나 적용. 규칙에 맞지 않으면 false (상태 그대로) */
export function applyInput(s: CombatState, input: CombatInput): boolean {
  if (s.status !== 'playing') return false;
  if (s.script && !s.script.allow.includes(input.type)) return false;
  let ok = false;
  if (input.type === 'liberate') {
    ok = liberate(s);
  } else if (input.type === 'use') {
    const cell = input.uid !== undefined ? s.tray.findIndex((x) => x.uid === input.uid) : input.cell;
    const b = cell >= 0 && inTray(s.tray, cell) ? s.tray[cell] : undefined;
    if (!b || blockSealed(b)) ok = false;
    else if (s.params.useQueue && blockHasMotion(s, b) && blockMotionBusy(s)) {
      // 예약 (GDD 7절 v6.320, C.610): 누른 순간 그 사용이 쓸 블록 묶음(체인)을 바에서 빼서 순서대로 기억 — 빈 칸엔 바로 다른 블록이 생길 수 있다.
      // 앞 블록 후딜레이까지 끝나야 이 묶음이 시작(선딜레이부터). 옛 C.603: 바에 남겨 두고 줄 순서 숫자
      // 지금 못 쓰는 것(꺼진 특수 블록 · 진화체 '쉼')은 바로 누를 때처럼 거절 — 빼 두면 차례가 와도 못 써서 사라진다
      if (halted(s) || evoResting(s) || (evoSpecialOf(s.params, b.traitId) && !evoSpecialUsable(s, b))) ok = false;
      else {
        const group = useGroupOf(s, cell);
        const blocks = s.tray.slice(group[0]!, group[0]! + group.length);
        s.tray.splice(group[0]!, group.length);
        (s.useQueue ??= []).push({ blocks });
        emit(s, { kind: 'block-queue', uid: b.uid, order: s.useQueue.length });
        ok = true;
      }
    } else ok = useWithMotion(s, cell);
  } else if (input.type === 'guard') {
    ok = useGuard(s);
  } else if (input.type === 'item') {
    ok = useItem(s);
  } else if (input.type === 'gear') {
    ok = useGear(s);
  } else if (input.type === 'stance') {
    ok = switchStance(s);
  } else if (input.type === 'draw') {
    ok = startDraw(s, input.cell);
  } else if (input.type === 'draw-release') {
    const had = !!s.kit?.draw;
    const before = s.detach ? s.tray.slice() : null;
    ok = releaseDraw(s);
    if (ok && before) detachUsed(s, before); // 발도도 블록 1개를 쓴 것 (탈착 특성)
    if (!ok && had) s.inputs.push({ tick: s.tick, input }); // 거절돼도 충전은 풀렸다 — 기록해야 되풀이(7-1절)가 같다
  } else if (input.type === 'execute-guard') {
    ok = guardExecution(s);
  }
  if (ok) s.inputs.push({ tick: s.tick, input });
  return ok;
}
