// 탈착 특성 (GDD 5-6, C.227 → 티어 4개·16종 사용자 2026-12-22): 진화 특성(147장, 영구)과 따로, 뽑기 상점에서 뽑아 빈 특성 칸에 끼우고 방에서 빼는 특성.
// 보유 = 공유 자원 shared.traits(한 번 사면 계속, 중복 구매 없음), 끼운 것 = 트랙의 특성 칸 AbilityLoadout.detached(진화 특성과 같은 칸 수를 나눠 쓴다).
// 진화 특성이 들어올 칸이 없으면 진화 특성이 우선 — 끼운 탈착 특성 하나(마지막에 끼운 것)가 보유 목록으로 빠진다. 원정 중에는 끼우기·빼기 잠금(화면).
// 이름·티어는 src/data/traitShop/traits.json, 가격·효과는 BALANCE.provisional.traitShop (provisional). 종족 분기 없음.
import { BALANCE } from '../config/balance';
import raw from '../data/traitShop/traits.json';
import { GEAR_GRADES, type GearGrade } from '../data/gear';
import type { DetachCombat } from './combat/detachFx';
import type { AbilityLoadout } from './evolution/formAbilities';

/** 특성 티어 1~4 = 등급 색 노말·레어·영웅·전설 (사용자 2026-12-22 "특성도 티어를 둘건데 한 4개로") */
export type DetachTier = 1 | 2 | 3 | 4;
export const DETACH_TIERS: readonly DetachTier[] = [1, 2, 3, 4];
export const tierGrade = (t: DetachTier): GearGrade => GEAR_GRADES[t - 1]!;

/** 효과 수치 (balance provisional.traitShop). 조건부 효과는 combat/detachFx.ts DetachCombat 과 같은 모양 */
export interface DetachNums extends DetachCombat {
  price: number;
  /** 주는 피해 + */
  dealt?: number;
  /** 받는 피해 − */
  taken?: number;
  /** 최대 체력 + */
  maxHp?: number;
  /** 블록 치명 확률 +%p (상한 70% 안) */
  blockCrit?: number;
  /** 공격속도 + (간격 ÷ (1 + 값)) */
  aspd?: number;
  /** 블록속도 + */
  bspd?: number;
}
export interface DetachTraitDef extends DetachNums { id: string; name: string; tier: DetachTier }

export const DETACH_TRAITS: readonly DetachTraitDef[] = (raw.traits as { id: string; name: string; tier: DetachTier }[]).map((t) => {
  const v = BALANCE.provisional.traitShop[t.id];
  if (!v) throw new Error(`traitShop: ${t.id} 의 가격·효과가 balance.ts 에 없다`);
  return { id: t.id, name: t.name, tier: t.tier, ...v };
});

export function getDetachTrait(id: string): DetachTraitDef | undefined {
  return DETACH_TRAITS.find((t) => t.id === id);
}

/** 특성 뽑기 티어 확률 (0~1): 아직 없는 특성(pool)이 있는 티어끼리 balance gacha.traitTiers 비율대로 — 다 모은 티어의 몫은 남은 티어가 나눠 가진다 */
export function traitTierOdds(pool: readonly string[]): Partial<Record<DetachTier, number>> {
  const W = BALANCE.provisional.gacha.traitTiers;
  const live = DETACH_TIERS.filter((t) => pool.some((id) => getDetachTrait(id)?.tier === t));
  const sum = live.reduce((a, t) => a + W[t]!, 0);
  return Object.fromEntries(live.map((t) => [t, W[t]! / sum]));
}

/** 특성 하나 뽑기: 티어 → 그 티어의 남은 특성끼리 같은 확률 (rand 두 번). 풀이 비었으면 null */
export function rollDetachTrait(pool: readonly string[], rand: () => number): string | null {
  const odds = Object.entries(traitTierOdds(pool));
  if (odds.length === 0) return null;
  let r = rand();
  let tier = Number(odds[odds.length - 1]![0]);
  for (const [t, p] of odds) {
    if (r < p!) { tier = Number(t); break; }
    r -= p!;
  }
  const left = pool.filter((id) => getDetachTrait(id)?.tier === tier);
  return left[Math.min(left.length - 1, Math.floor(rand() * left.length))]!;
}

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const MINUS = '−';

/** 효과 한 줄 (text-style 수치 줄): "주는 피해 +5%" */
export function detachEffectText(t: Partial<DetachNums>): string {
  const parts: string[] = [];
  if (t.dealt) parts.push(`주는 피해 +${pct(t.dealt)}`);
  if (t.taken) parts.push(`받는 피해 ${MINUS}${pct(t.taken)}`);
  if (t.maxHp) parts.push(`최대 체력 +${pct(t.maxHp)}`);
  if (t.blockCrit) parts.push(`블록 치명 확률 +${pct(t.blockCrit)}p`);
  if (t.aspd) parts.push(`공격속도 +${pct(t.aspd)}`);
  if (t.bspd) parts.push(`블록속도 +${pct(t.bspd)}`);
  if (t.strong) parts.push(`강적·보스에게 주는 피해 +${pct(t.strong)}`);
  if (t.opener) parts.push(`전투 시작 ${t.opener.seconds}초 동안 주는 피해 +${pct(t.opener.dealt)}`);
  if (t.chain3) parts.push(`3체인 피해 +${pct(t.chain3)}`);
  if (t.critDmg) parts.push(`치명 피해 +${pct(t.critDmg)}`);
  if (t.evade) parts.push(`회피 확률 +${pct(t.evade)}p`);
  if (t.lowTaken) parts.push(`체력 ${pct(t.lowTaken.below)} 이하면 받는 피해 ${MINUS}${pct(t.lowTaken.cut)}`);
  if (t.flow) parts.push(`블록 ${t.flow.every}개를 쓸 때마다 고유 블록 1개 생성`);
  if (t.first) parts.push(`전투 첫 블록은 반드시 치명, 피해 ${t.first.mult}배`);
  if (t.brink) parts.push(`체력 ${pct(t.brink.below)} 이하가 되면 블록 칸이 가득 참(전투당 1번)`);
  return parts.join(' · ');
}

/** 칸에 끼운 탈착 특성 id */
export function detachedOf(l: Pick<AbilityLoadout, 'detached'> | undefined): string[] {
  return l?.detached ?? [];
}

/** 쓴 칸 = 진화 특성 + 탈착 특성 */
export function usedAbilitySlots(l: Pick<AbilityLoadout, 'owned' | 'detached'>): number {
  return Object.keys(l.owned).length + detachedOf(l).length;
}

/** 끼울 수 없는 이유 한 줄. 끼울 수 있으면 null */
export function detachLock(l: AbilityLoadout, owned: readonly string[], id: string): string | null {
  if (!getDetachTrait(id)) return '모르는 특성입니다';
  if (!owned.includes(id)) return '가지고 있지 않습니다';
  if (detachedOf(l).includes(id)) return '이미 끼웠습니다';
  if (usedAbilitySlots(l) >= l.slots) return '빈 특성 칸이 없습니다';
  return null;
}

/** 빈 칸에 끼운다. 안 되면 false (아무것도 안 바뀜) */
export function equipDetach(l: AbilityLoadout, owned: readonly string[], id: string): boolean {
  if (detachLock(l, owned, id) !== null) return false;
  l.detached = [...detachedOf(l), id];
  return true;
}

/** 칸에서 뺀다 (보유 목록에는 남는다). 끼우지 않았으면 false */
export function unequipDetach(l: AbilityLoadout, id: string): boolean {
  const list = detachedOf(l);
  if (!list.includes(id)) return false;
  const rest = list.filter((x) => x !== id);
  if (rest.length > 0) l.detached = rest;
  else delete l.detached;
  return true;
}

/** 진화 특성이 들어올 칸을 만든다 (GDD 150장 3: 진화 특성 우선): 칸이 꽉 찼고 탈착 특성이 끼워져 있으면 마지막에 끼운 것을 뺀다. 뺀 id(없으면 null) */
export function makeRoomForEvolution(l: AbilityLoadout): string | null {
  const list = detachedOf(l);
  if (usedAbilitySlots(l) < l.slots || list.length === 0) return null;
  const out = list[list.length - 1]!;
  unequipDetach(l, out);
  return out;
}

/** 칸 수가 줄었거나 진화 특성이 늘어 넘치면 탈착 특성을 뒤에서부터 뺀다. 뺀 id 목록 */
export function trimDetached(l: AbilityLoadout): string[] {
  const out: string[] = [];
  while (detachedOf(l).length > 0 && usedAbilitySlots(l) > l.slots) {
    const id = makeRoomForEvolution(l);
    if (id === null) break;
    out.push(id);
  }
  return out;
}

/** 끼운 탈착 특성 효과 합: 상시 값 + 조건부 효과(combat — 특성마다 종류가 달라 그대로 모은다) */
export interface DetachTotals { dealt: number; taken: number; maxHp: number; blockCrit: number; aspd: number; bspd: number; combat: DetachCombat }
const COMBAT_KEYS = ['strong', 'opener', 'chain3', 'critDmg', 'evade', 'lowTaken', 'flow', 'first', 'brink'] as const satisfies readonly (keyof DetachCombat)[];
export function detachTotals(ids: readonly string[]): DetachTotals {
  const t: DetachTotals = { dealt: 0, taken: 0, maxHp: 0, blockCrit: 0, aspd: 0, bspd: 0, combat: {} };
  for (const id of ids) {
    const d = getDetachTrait(id);
    if (!d) continue;
    for (const k of ['dealt', 'taken', 'maxHp', 'blockCrit', 'aspd', 'bspd'] as const) t[k] += d[k] ?? 0;
    for (const k of COMBAT_KEYS) if (d[k] !== undefined) Object.assign(t.combat, { [k]: d[k] });
  }
  return t;
}
