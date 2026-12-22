// 자세(검은 뽑기·등불·분신) 동작

import type { Matchup } from '../../../data/elements';
import type { CombatState } from './stateTypes';
import { KIT_TRAIT_PREFIX, emit, kitBlockOf, ticksOf } from './base';
import { blockSealed, canSwitchStance, halted, liberationActive, stanceCloneCountOf, stanceLitCountOf, stanceOf, stanceReleaseOn } from './status';
import { currentAttackSeconds } from './stats';
import { endLiberation } from './gauge';
import { strike } from './hits';
import { updateCombos } from './spawns';
import { counterIfStance } from './counter';

/** 이번 평타의 자세 강화: 천쇄참월 중 = 기본 강화(이름 없음) · 발도 충전이 있으면 그 배율(발도 이름) */
export function stanceBasicShot(s: CombatState): { power: number; name: string; final: false } | null {
  const st = stanceOf(s);
  const k = s.kit;
  if (!st || !k) return null;
  if (st.lanterns && stanceReleaseOn(s)) return { power: st.lanterns.basicPower, name: '', final: false };
  if (st.draw && k.drawPower > 1) return { power: k.drawPower, name: st.draw.name, final: false };
  return null;
}

/** 지금 자세 스택 + n (상한·지속 갱신) */
export function addStanceStacks(s: CombatState, n: number): void {
  const sk = s.params.kit?.stance;
  const k = s.kit;
  if (!sk || !k || n <= 0) return;
  k.stanceStacks[k.stance] = Math.min(sk.stackMax, (k.stanceStacks[k.stance] ?? 0) + n);
  k.stanceUntil[k.stance] = s.tick + ticksOf(s.params, sk.stackSeconds);
}

/** 그 자세로 한 번 때렸다: 만해 밖 = 스택 +1, 만해 중 = 스택 −1 (0 이면 만해 풀림). 지속은 갱신 */
export function stanceHit(s: CombatState): void {
  const sk = s.params.kit?.stance;
  const k = s.kit;
  if (!sk || !k) return;
  if (stanceReleaseOn(s)) {
    k.stanceStacks[k.stance] = Math.max(0, (k.stanceStacks[k.stance] ?? 0) - 1);
    k.stanceUntil[k.stance] = s.tick + ticksOf(s.params, sk.stackSeconds);
    if (k.stanceStacks[k.stance]! <= 0) {
      k.modeExits++;
      endLiberation(s);
    }
    return;
  }
  addStanceStacks(s, 1);
}

/** 평타 뒤: 발도 충전 소모 · 스택 */
export function stanceAfterBasic(s: CombatState): void {
  if (!s.params.kit?.stance || !s.kit) return;
  s.kit.drawPower = 1;
  stanceHit(s);
}

/** 혈쇄참월 분신: 만해 중 평타마다 분신 수만큼 이 평타와 같은 피해로 한 대씩 (블록은 그대로) */
export function stanceClones(s: CombatState, damage: number, delay: number, mu: Matchup): void {
  if (!stanceReleaseOn(s) || damage <= 0) return;
  const n = stanceCloneCountOf(s);
  for (let i = 0; i < n; i++) {
    strike(s, delay, { target: 'enemy', amount: damage, event: { kind: 'player-attack', damage, matchup: mu, kitClone: true }, finisher: { kind: 'basic-attack', traitId: null, element: null, matchup: mu }, elements: [...s.params.playerElements], basic: true });
    if (s.status !== 'playing') return;
  }
}

/** 틱마다: 스택 지속 끝 · 대도 유지 · 패링 창이 닫혔는데 강공격이 안 왔으면 실패 */
export function stanceTick(s: CombatState): void {
  const sk = s.params.kit?.stance;
  const k = s.kit;
  if (!sk || !k) return;
  for (let i = 0; i < k.stanceStacks.length; i++) {
    if (k.stanceStacks[i]! > 0 && s.tick > k.stanceUntil[i]!) {
      k.stanceStacks[i] = 0;
      if (i === k.stance && stanceReleaseOn(s)) {
        k.modeExits++;
        endLiberation(s);
      }
    }
  }
  if (sk.stances[k.stance]?.hold) k.holdTicks++;
  if (k.parryOpen && s.guard.ticks <= 0) {
    k.parryOpen = false;
    k.parryFails++;
    emit(s, { kind: 'kit-parry', ok: false });
  }
}

/** 자세 바꾸기: 다음 자세로, 바의 자세 블록도 그 자세 블록으로(새 블록), 유지·발도 충전 0 */
export function switchStance(s: CombatState): boolean {
  if (!canSwitchStance(s)) return false;
  const p = s.params;
  const kit = p.kit!;
  const sk = kit.stance!;
  const k = s.kit!;
  const from = sk.stances[k.stance]!;
  k.stance = (k.stance + 1) % sk.stances.length;
  const to = sk.stances[k.stance]!;
  k.stanceReadyAt = s.tick + ticksOf(p, sk.switchSeconds);
  k.holdTicks = 0;
  k.draw = null;
  k.drawPower = 1;
  k.switches++;
  const toB = kit.blocks.find((b) => b.id === to.block);
  for (const b of [...s.tray, ...(s.useQueue ?? []).flatMap((r) => r.blocks)]) { // 예약해 둔 블록도 같이 (GDD 12-4 v6.668)
    if (b.traitId !== KIT_TRAIT_PREFIX + from.block) continue;
    b.traitId = KIT_TRAIT_PREFIX + to.block;
    b.uid = s.nextUid++; // 다른 블록이 됐다 — 화면이 새 블록으로 그린다
    if (toB?.solo) b.solo = true; else delete b.solo;
    delete b.lit;
  }
  // 평타 간격이 바뀐다 (대도 1초 고정 등): 기다리는 평타가 새 간격보다 길면 줄인다
  s.player.attackTimer = Math.min(s.player.attackTimer, ticksOf(p, currentAttackSeconds(s)));
  emit(s, { kind: 'kit-stance', stance: to.id, name: to.name });
  return true;
}

/** 발도 충전 시작: 바의 cell 번째 지금 자세 블록을 누르기 시작 (만해 중·공격 불가 중 아님) */
export function startDraw(s: CombatState, cell: number): boolean {
  const st = stanceOf(s);
  const k = s.kit;
  const b = s.tray[cell];
  if (!st?.draw || !k || k.draw || !b || b.traitId !== KIT_TRAIT_PREFIX + st.block || blockSealed(b) || halted(s) || liberationActive(s)) return false;
  k.draw = { uid: b.uid, startTick: s.tick };
  return true;
}

/** 발도 충전 떼기: 그 블록이 쓰이고 다음 평타 × (1 + (maxPower − 1) × 누른 시간 ÷ fullSeconds) · stackEverySeconds 마다 스택 +stacks */
export function releaseDraw(s: CombatState): boolean {
  const st = stanceOf(s);
  const k = s.kit;
  if (!st?.draw || !k?.draw) return false;
  const p = s.params;
  const held = Math.max(0, (s.tick - k.draw.startTick) * p.tickSeconds);
  const idx = s.tray.findIndex((b) => b.uid === k.draw!.uid);
  k.draw = null;
  if (idx < 0 || halted(s)) return false;
  const b = s.tray[idx]!;
  const kb = kitBlockOf(p, b.traitId);
  s.tray.splice(idx, 1);
  const id = b.traitId!;
  s.skillsUsed.push(id);
  s.blocksByTrait[id] = (s.blocksByTrait[id] ?? 0) + 1;
  s.blocksByChain[0]!++;
  const d = st.draw;
  k.drawPower = Math.max(k.drawPower, 1 + (d.maxPower - 1) * Math.min(1, held / Math.max(1e-6, d.fullSeconds)));
  addStanceStacks(s, Math.floor(held / d.stackEverySeconds + 1e-9) * d.stacks);
  emit(s, { kind: 'block', block: 'skill', traitId: id, family: null, element: null, matchup: 'neutral', role: 'attack', chain: 1, damage: 0, weak: false, heal: 0, guardSeconds: 0, bonus: null, kitName: d.name, kitFx: kb?.fx ?? '', kitCharge: Math.round(k.drawPower * 100) / 100 });
  updateCombos(s, null, 0);
  counterIfStance(s);
  return true;
}

/** 평타 시각에 아직 발도 충전 중 = 자세 무너짐: 그 평타 취소 · breakSeconds 동안 받는 피해 +breakTaken (블록은 그대로) */
export function drawOverheld(s: CombatState): boolean {
  const k = s.kit;
  if (!k?.draw) return false;
  const d = stanceOf(s)?.draw;
  k.draw = null;
  if (!d) return false;
  k.breaks++;
  k.brokenUntil = s.tick + ticksOf(s.params, d.breakSeconds);
  emit(s, { kind: 'kit-break', seconds: d.breakSeconds });
  return true;
}

/** 천쇄참월 회색 블록 불 켜기/끄기 (최대 max) */
export function toggleLantern(s: CombatState, index: number, max: number): boolean {
  const b = s.tray[index];
  if (!b) return false;
  if (b.lit) delete b.lit;
  else if (stanceLitCountOf(s) < max) b.lit = true;
  else return false;
  emit(s, { kind: 'kit-lantern', lit: stanceLitCountOf(s) });
  return true;
}

export function clearLanterns(s: CombatState): void {
  if (!s.tray.some((b) => b.lit)) return;
  for (const b of s.tray) delete b.lit;
  emit(s, { kind: 'kit-lantern', lit: 0 });
}
