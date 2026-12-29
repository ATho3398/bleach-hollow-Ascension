// 탈착 특성 (GDD 5-6, C.227 → 티어 4개·16종 사용자 2026-12-22): 진화 특성(147장, 영구)과 따로, 뽑기 상점에서 뽑아 빈 특성 칸에 끼우고 방에서 빼는 특성.
// 보유 = 공유 자원 shared.traits(종류마다 개수·강화), 끼운 것 = 트랙의 특성 칸 AbilityLoadout.detached(진화 특성과 같은 칸 수를 나눠 쓴다).
// 진화 특성이 들어올 칸이 없으면 진화 특성이 우선 — 끼운 탈착 특성 하나(마지막에 끼운 것)가 보유 목록으로 빠진다. 원정 중에는 끼우기·빼기 잠금(화면).
// 이름·티어는 src/data/traitShop/traits.json, 효과는 BALANCE.provisional.traitShop, 강화·판매가는 traitEnhance (provisional). 종족 분기 없음.
import { BALANCE } from '../config/balance';
import raw from '../data/traitShop/traits.json';
import { GEAR_GRADES, type GearGrade } from '../data/gear';
import { statName } from '../data/elements';
import type { StatId } from '../data/schema';
import { rollTier } from './gachaTier';
import type { DetachCombat } from './combat/detachFx';
import type { AbilityLoadout } from './evolution/formAbilities';

/** 특성 티어 1~4 = 등급 색 노말·레어·영웅·전설 (사용자 2026-12-22 "특성도 티어를 둘건데 한 4개로") */
export type DetachTier = 1 | 2 | 3 | 4;
export const DETACH_TIERS: readonly DetachTier[] = [1, 2, 3, 4];
export const tierGrade = (t: DetachTier): GearGrade => GEAR_GRADES[t - 1]!;

/** 효과 수치 (balance provisional.traitShop). 조건부 효과는 combat/detachFx.ts DetachCombat 과 같은 모양 */
export interface DetachNums extends DetachCombat {
  /** 능력치 고정값 + (1티어 버리는 결과). 노력치 상한 밖 — 장비 능력치와 같은 자리 */
  stat?: { id: StatId; add: number };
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
  if (!v) throw new Error(`traitShop: ${t.id} 의 효과가 balance 에 없다`);
  return { id: t.id, name: t.name, tier: t.tier, ...v };
});

export function getDetachTrait(id: string): DetachTraitDef | undefined {
  return DETACH_TRAITS.find((t) => t.id === id);
}

/** 티어 안의 특성 */
export const detachOfTier = (tier: number): readonly DetachTraitDef[] => DETACH_TRAITS.filter((t) => t.tier === tier);

/** 특성 하나 뽑기 (중복으로 나온다): 티어(balance gacha.traitTiers) → 그 티어에서 같은 확률 (rand 두 번). minTier = 10회 확정 하한 */
export function rollDetachTrait(rand: () => number, minTier = 1): string {
  const list = detachOfTier(rollTier(BALANCE.provisional.gacha.traitTiers, rand, minTier));
  return list[Math.min(list.length - 1, Math.floor(rand() * list.length))]!.id;
}

// ── 가진 특성 (사용자 2026-12-22 "+1 강화할 때 재료가 같은 특성 이랑 골드"): 종류마다 개수 + 본체 하나의 강화 ──

/** n = 가진 수(본체 포함) · plus = 본체 강화 0~maxPlus. 강화한 본체·끼운 본체는 재료·한꺼번에 팔기에서 빠진다 */
export interface TraitStack { n: number; plus: number }
export type TraitBag = Record<string, TraitStack>;
const TE = () => BALANCE.provisional.traitEnhance;

/** 가진 종류 id (특성 표 순서) */
export const ownedTraits = (bag: Readonly<TraitBag>): string[] => DETACH_TRAITS.filter((t) => (bag[t.id]?.n ?? 0) > 0).map((t) => t.id);
export const traitCount = (bag: Readonly<TraitBag>): number => Object.values(bag).reduce((a, s) => a + s.n, 0);
export const traitPlus = (bag: Readonly<TraitBag>, id: string): number => bag[id]?.plus ?? 0;
/** 강화 재료로 쓸 수 있는 수 = 본체 하나를 뺀 나머지 */
export const traitSpare = (bag: Readonly<TraitBag>, id: string): number => Math.max(0, (bag[id]?.n ?? 0) - 1);

export function addTrait(bag: TraitBag, id: string): void {
  const s = bag[id];
  bag[id] = s ? { ...s, n: s.n + 1 } : { n: 1, plus: 0 };
}

/** 저장된 값 정리: 아는 id · 1개 이상 · 강화 0~최대 */
export function sanitizeTraitBag(raw: unknown): TraitBag {
  const out: TraitBag = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  for (const [id, v] of Object.entries(raw as Record<string, Partial<TraitStack> | null>)) {
    const n = Math.floor(Number(v?.n));
    if (!getDetachTrait(id) || !(n >= 1) || !Number.isFinite(n)) continue;
    out[id] = { n, plus: Math.max(0, Math.min(TE().maxPlus, Math.floor(Number(v?.plus)) || 0)) };
  }
  return out;
}

/** 다음 강화 값(골드). 최대면 null */
export function traitEnhanceCost(t: Pick<DetachTraitDef, 'tier'>, plus: number): number | null {
  return plus >= TE().maxPlus ? null : TE().gold[t.tier]! * (plus + 1);
}

/** 강화를 못 하는 이유 한 줄. 되면 null */
export function traitEnhanceLock(bag: Readonly<TraitBag>, id: string, gold: number): string | null {
  const t = getDetachTrait(id);
  if (!t || !bag[id]) return '가지고 있지 않습니다';
  const cost = traitEnhanceCost(t, bag[id].plus);
  if (cost === null) return '최대 강화입니다';
  if (traitSpare(bag, id) < 1) return '같은 특성이 1개 더 필요합니다';
  return gold < cost ? `골드 ${cost - gold} 부족` : null;
}

/** 판매가: 티어 값. 강화한 본체 = 들어간 특성 수만큼(골드는 돌려받지 않는다) */
export const traitSellPrice = (t: Pick<DetachTraitDef, 'tier'>, plus = 0): number => TE().sell[t.tier]! * (1 + plus);

/** +plus 강화한 수치: 단계마다 기본의 rate 만큼. 발동형은 조건·횟수가 아니라 피해·주기·회복이 는다 */
export function detachAt(t: DetachTraitDef, plus: number): DetachTraitDef {
  if (plus <= 0) return t;
  const k = 1 + TE().rate * plus;
  const up = (x: number): number => Math.round(x * k * 1e4) / 1e4;
  const o: DetachTraitDef = { ...t };
  for (const key of ['dealt', 'taken', 'maxHp', 'blockCrit', 'aspd', 'bspd', 'strong', 'chain3', 'critDmg', 'evade'] as const) if (t[key] !== undefined) o[key] = up(t[key]!);
  if (t.stat) o.stat = { ...t.stat, add: t.stat.add + Math.max(plus, Math.round(t.stat.add * TE().rate * plus)) };
  if (t.opener) o.opener = { ...t.opener, dealt: up(t.opener.dealt) };
  if (t.lowTaken) o.lowTaken = { ...t.lowTaken, cut: up(t.lowTaken.cut) };
  if (t.flow) o.flow = { every: Math.round((t.flow.every / k) * 10) / 10 };
  if (t.first) o.first = { mult: 1 + up(t.first.mult - 1) };
  if (t.brink) o.brink = { ...t.brink, heal: (t.brink.heal ?? 0) + TE().brinkHeal * plus };
  return o;
}

/** 이름 + 강화 ('빠른 손 +2') */
export const detachName = (t: Pick<DetachTraitDef, 'name'>, plus = 0): string => (plus > 0 ? `${t.name} +${plus}` : t.name);

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
const MINUS = '−';

/** 효과 한 줄 (text-style 수치 줄): "주는 피해 +5%" */
export function detachEffectText(t: Partial<DetachNums>): string {
  const parts: string[] = [];
  if (t.stat) parts.push(`${statName(t.stat.id, '')} +${t.stat.add}`);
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
  if (t.first) parts.push(`전투 첫 블록은 반드시 치명, 피해 ${Math.round(t.first.mult * 100) / 100}배`);
  if (t.brink) parts.push(`체력 ${pct(t.brink.below)} 이하가 되면 블록 칸이 가득 참${t.brink.heal ? `, 체력 ${pct(t.brink.heal)} 회복` : ''}(전투당 1번)`);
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
  if (detachedOf(l).includes(id)) return '이미 착용했습니다';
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
  if (l.detachPlus) {
    delete l.detachPlus[id];
    if (Object.keys(l.detachPlus).length === 0) delete l.detachPlus;
  }
  return true;
}

/** 끼운 특성의 강화를 가진 목록(bag)과 맞춘다 — 전투는 loadout 만 읽는다. 끼우기·강화·불러오기 뒤에 부른다 */
export function syncDetachPlus(l: Pick<AbilityLoadout, 'detached' | 'detachPlus'>, bag: Readonly<TraitBag>): void {
  const up = Object.fromEntries(detachedOf(l).flatMap((id) => (traitPlus(bag, id) > 0 ? [[id, traitPlus(bag, id)]] : [])));
  if (Object.keys(up).length > 0) l.detachPlus = up;
  else delete l.detachPlus;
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
export interface DetachTotals { dealt: number; taken: number; maxHp: number; blockCrit: number; aspd: number; bspd: number; stats: Partial<Record<StatId, number>>; combat: DetachCombat }
const COMBAT_KEYS = ['strong', 'opener', 'chain3', 'critDmg', 'evade', 'lowTaken', 'flow', 'first', 'brink'] as const satisfies readonly (keyof DetachCombat)[];
export function detachTotals(ids: readonly string[], plus: Readonly<Record<string, number>> = {}): DetachTotals {
  const t: DetachTotals = { dealt: 0, taken: 0, maxHp: 0, blockCrit: 0, aspd: 0, bspd: 0, stats: {}, combat: {} };
  for (const id of ids) {
    const def = getDetachTrait(id);
    if (!def) continue;
    const d = detachAt(def, plus[id] ?? 0);
    if (d.stat) t.stats[d.stat.id] = (t.stats[d.stat.id] ?? 0) + d.stat.add;
    for (const k of ['dealt', 'taken', 'maxHp', 'blockCrit', 'aspd', 'bspd'] as const) t[k] += d[k] ?? 0;
    for (const k of COMBAT_KEYS) if (d[k] !== undefined) Object.assign(t.combat, { [k]: d[k] });
  }
  return t;
}
