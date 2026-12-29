// 흡수 빌드(특성 보유·슬롯) 순수 로직 (GDD 4장, 4-1). 종족 무관 — 이름·문구는 데이터/종족 설정에서 읽는다.
// 모두 임시 데이터(provisional)를 쓴다.

import { BALANCE } from '../../config/balance';
import { getTrait, isPlayerTrait, mergedTraitId, retiredKindElement, retiredRareElement, TRAITS } from '../../data/traits';
import { NORMAL_ELEMENT, elementName, isEnemyOnlyElement } from '../../data/elements';
import type { AttackCategory, ChainBonus, PassiveStat } from '../../data/schema';
import { getFaction } from '../../data/factions';
import type { CombatParams, CombatSkill, FamilyCombat } from '../combat/combat';
import { resolveMaxChain } from '../faction';

const AX = BALANCE.provisional.absorb;

/** 보유 특성과 슬롯. 저장 구조(SaveData.build)이자 원정 중 사본이다 */
export interface BuildState {
  /** 지금 가진 모든 특성 id (장착 여부 무관, 중복 없음) */
  owned: string[];
  /** 칸: 서브 slotCount 칸(노멀 자리), 메인 블록이 있으면 맨 앞에 메인 칸 하나 더. 장착한 특성 id 또는 null */
  slots: (string | null)[];
  /** 장착한 순서 (C.47, 세이브 형식 14): 마지막이 가장 최근. 진화 속성·분류가 동률이면 최근 장착을 따른다 (GDD 20-5). 옛 세이브는 슬롯 순서로 채운다 */
  equipOrder?: string[];
  /** 속성 강화 횟수 (C.136, GDD 84장 8번, 세이브 형식 40): 속성 id → 그 속성 적을 흡수한 횟수(상한 없이 센다). 효과는 enhanceLevel 이 상한(100)에서 자른다 */
  enhance?: Record<string, number>;
  /** 1번 칸 잠금 블록 = 지금 진화체 고유 블록 (C.798, GDD 8-7 v6.522 — 사용자 2026-12-10 "그 진화체 메인블록은 못빼게 하자"). 있으면 slots[0] === main, 빼기·바꾸기 불가.
   *  흡수 블록이면 owned 에도 있다. 노멀 진화체는 그 계열 노멀 블록(t-normal-x — 기본 블록이라 owned 에는 없음)이 여기 들어가 다른 진화체처럼 출현표 몫을 받는다. 없으면 1번 칸 자유 */
  main?: string;
  /** '빈 블록'(등장 안 함 블록, GDD 8-3)을 끼운 칸 번호. 안 끼웠으면 없음. 가졌는지는 세이브 공유 칸(shared.blankBlock)이 안다 — 보유·블록 수·강화 어디에도 세지 않는다 */
  blank?: number;
}

const EH = AX.enhance;

/** 속성 강화 효과 단계: min(흡수 횟수, 상한 100) */
export function enhanceLevel(b: Pick<BuildState, 'enhance'>, element: string): number {
  return Math.min(EH.max, Math.max(0, Math.floor(b.enhance?.[element] ?? 0)));
}

/** 속성 강화 +1 (흡수할 때): 상한 뒤에도 횟수는 센다. 새 횟수를 돌려준다 */
export function addEnhance(b: BuildState, element: string): number {
  const m = (b.enhance ??= {});
  m[element] = (m[element] ?? 0) + 1;
  return m[element]!;
}

/** 적 전용 속성 블록·강화를 뺀다 (C.516 장치 — 세이브 마이그레이션): 보유·슬롯·장착 순서에서 빼고(슬롯 칸은 비운다),
 *  그 속성 강화 n 은 노멀 강화에 +n 으로 합친다. 뺀 블록 수를 돌려준다. 지금 적 전용 속성이 없어 아무것도 빼지 않는다 — 허무는 C.531(GDD 8-8 v6.160)에 되돌림 */
export function dropEnemyOnlyTraits(b: BuildState): number {
  const keep = (id: unknown): boolean => typeof id !== 'string' || !TRAITS.some((t) => t.id === id) || isPlayerTrait(getTrait(id));
  const dropped = new Set([...b.owned, ...b.slots].filter((id): id is string => id !== null && !keep(id)));
  b.owned = b.owned.filter(keep);
  b.slots = b.slots.map((id) => (id !== null && !keep(id) ? null : id));
  b.equipOrder = (b.equipOrder ?? []).filter(keep);
  for (const el of Object.keys(b.enhance ?? {})) {
    if (!isEnemyOnlyElement(el)) continue;
    const n = b.enhance![el] ?? 0;
    delete b.enhance![el];
    if (n > 0) b.enhance![NORMAL_ELEMENT] = (b.enhance![NORMAL_ELEMENT] ?? 0) + n;
  }
  return dropped.size;
}

/** 삭제된 희귀 특성을 같은 속성 강화 1단계로 바꾼다 (C.213, GDD 136장 1 — 세이브 마이그레이션). 보유·슬롯·장착 순서에서 빼고(슬롯 칸은 비운다) 바꾼 수를 돌려준다 */
export function convertRetiredRareTraits(b: BuildState): number {
  const els = b.owned.map((id) => (typeof id === 'string' ? retiredRareElement(id) : null)).filter((e): e is string => e !== null);
  for (const el of els) addEnhance(b, el);
  const keep = (id: unknown): boolean => typeof id !== 'string' || retiredRareElement(id) === null;
  b.owned = b.owned.filter(keep);
  b.slots = b.slots.map((id) => (id !== null && !keep(id) ? null : id));
  b.equipOrder = (b.equipOrder ?? []).filter(keep);
  return els.length;
}

/** 블록 칸·보유에 들어가는 특성인가 (C.755, GDD 8-3 v6.485): 데이터에 있는 공격 블록(skill)만 — 패시브·외형 파츠 같은 skill 아닌 특성은 칸·보유에 넣지 않는다 */
export function isSlotBlockTrait(traitId: string): boolean {
  if (!TRAITS.some((x) => x.id === traitId) && mergedTraitId(traitId) === null) return false; // 모르는 id (지운 패시브·파츠 포함)
  return getTrait(traitId).kind === 'skill'; // 합친 블록의 옛 id(mergedTraitId)는 지금 블록으로 읽는다
}

/** 지운 패시브·외형 파츠(C.755)와 그 밖의 skill 아닌 특성을 칸·보유·장착 순서에서 빼고(슬롯 칸은 비운다), 하나당 그 속성 강화 +1 — 상한 100(이미 100 이상이면 그대로).
 *  노멀은 노멀 강화로(속성 분기 없음 — id 의 속성 그대로). 뺀 수를 돌려준다 (세이브 마이그레이션 SAVE_MIGRATIONS[126]) */
export function convertRetiredKindTraits(b: BuildState): number {
  const elementOf = (id: unknown): string | null => {
    if (typeof id !== 'string') return null;
    const gone = retiredKindElement(id);
    if (gone) return gone;
    const t = TRAITS.find((x) => x.id === id);
    return t && t.kind !== 'skill' ? t.element : null;
  };
  const ids = [...new Set([...b.owned, ...b.slots].filter((id): id is string => elementOf(id) !== null))];
  const m = (b.enhance ??= {});
  for (const id of ids) {
    const el = elementOf(id)!;
    const n = m[el] ?? 0;
    if (n < EH.max) m[el] = Math.min(EH.max, n + 1);
  }
  const keep = (id: unknown): boolean => elementOf(id) === null;
  b.owned = b.owned.filter(keep);
  b.slots = b.slots.map((id) => (id !== null && !keep(id) ? null : id));
  b.equipOrder = (b.equipOrder ?? []).filter(keep);
  return ids.length;
}

/** 강화 단계 → 공격 블록 위력 가산 (C.147): 앞 earlyLevels 단계는 earlyPerLevel, 그 뒤는 attackPerLevel */
export function enhanceAttackBonus(level: number): number {
  const lv = Math.min(EH.max, Math.max(0, Math.floor(level)));
  const early = Math.min(lv, EH.earlyLevels);
  return EH.earlyPerLevel * early + EH.attackPerLevel * (lv - early);
}

/** 그 속성 공격 특성 블록 위력 배율: 1 + enhanceAttackBonus(단계). 노멀 블록도 같은 식 */
export function enhanceAttackMultiplier(b: Pick<BuildState, 'enhance'>, element: string): number {
  return 1 + enhanceAttackBonus(enhanceLevel(b, element));
}

/** 기본 막기·회복 블록 위력 배율: 1 + min(guardHealMax, guardHealPerLevel × 모든 속성 단계 합) */
export function enhanceGuardHealMultiplier(b: Pick<BuildState, 'enhance'>): number {
  const sum = Object.keys(b.enhance ?? {}).reduce((a, el) => a + enhanceLevel(b, el), 0);
  return 1 + Math.min(EH.guardHealMax, EH.guardHealPerLevel * sum);
}

export function newBuild(): BuildState {
  const b: BuildState = { owned: [], slots: Array.from({ length: BALANCE.absorb.slotCount }, () => null), equipOrder: [], enhance: {} };
  tidySlots(b); // 처음부터 가진 노멀 블록 셋을 서브 칸에 하나씩
  return b;
}

export function cloneBuild(b: BuildState): BuildState {
  return { owned: [...b.owned], slots: [...b.slots], equipOrder: [...(b.equipOrder ?? [])], enhance: { ...(b.enhance ?? {}) }, ...(b.main ? { main: b.main } : {}), ...(b.blank !== undefined ? { blank: b.blank } : {}) };
}

/** 장착 순서 기록 갱신: 이 특성을 가장 최근으로 */
function noteEquip(b: BuildState, traitId: string): void {
  const order = (b.equipOrder ??= []).filter((id) => id !== traitId);
  order.push(traitId);
  b.equipOrder = order;
}

/** 장착한 특성의 최근 순번 (클수록 최근, 기록이 없으면 슬롯 순서) */
export function equipRecency(b: BuildState, traitId: string): number {
  const i = (b.equipOrder ?? []).indexOf(traitId);
  return i >= 0 ? 1000 + i : b.slots.indexOf(traitId);
}

export type BuildResult = { ok: true } | { ok: false; reason: string };

// ── 블록 칸 보기 (GDD 8-3): 메인 칸(진화체 고유 블록이 있을 때 slots[0]) + 서브 칸 3개. 서브 칸은 비지 않는다 — 블록은 다른 블록이나 빈 블록과 바꾸기만 한다 ──

/** 칸을 읽는 데 필요한 것만 */
export type SlotView = Pick<BuildState, 'slots' | 'main' | 'blank'>;

/** 처음부터 가진 노멀 블록 셋 (서브 칸 순서 — 데이터의 계열 순서, 종족 이름은 families). 없앨 수 없고 보유 목록(owned)에는 적지 않는다 — 가진 블록 수·진화 쏠림에 안 들어간다 */
export const SEAT_TRAIT_IDS: readonly string[] = TRAITS
  .filter((t) => t.kind === 'skill' && t.role === 'attack' && t.element === NORMAL_ELEMENT && !!t.family && !t.boss && !t.formOnly)
  .sort((x, y) => x.family!.localeCompare(y.family!)).map((t) => t.id);

/** 칸 하나에 지금 무엇이 있나: main = 메인 블록 · locked = 착용 불가(노멀 진화체의 원래 자리) · blank = 빈 블록 · block = 착용한 블록(노멀 포함) */
export type SlotKind = 'main' | 'locked' | 'blank' | 'block';

/** 이 서브 칸의 순서에 맞는 노멀 블록 id (메인 칸은 null) */
export function seatTraitId(b: SlotView, slot: number): string | null {
  return SEAT_TRAIT_IDS[slot - (isMainSlot(b, 0) ? 1 : 0)] ?? null;
}

export function slotKind(b: SlotView, slot: number): SlotKind {
  if (isMainSlot(b, slot)) return 'main';
  const seat = seatTraitId(b, slot);
  if (seat !== null && seat === b.main) return 'locked';
  return b.slots[slot] ? 'block' : 'blank';
}

/** 서브 칸에 착용한 노멀 블록 수 */
export function subNormalCount(b: SlotView): number {
  return b.slots.filter((id, i) => id !== null && !isMainSlot(b, i) && isBasicBlockTrait(id)).length;
}

/** 블록이 빨리 나오게 하는 '찬 칸' 수: 메인 + 착용한 블록(노멀 포함) + 착용 불가 자리. 빈 블록은 세지 않는다 — 그 칸의 몫만 나머지에 간다 */
export function filledSlotCount(b: SlotView): number {
  return b.slots.filter((_, i) => slotKind(b, i) !== 'blank').length;
}

/** 칸 수를 서브 slotCount 칸(+ 메인 칸)으로 맞춘다: 모자라면 노멀 블록으로 채우고, 넘치는 칸의 블록은 노멀이 있는 서브 칸으로, 없으면 보유로. 넘치는 칸의 빈 블록은 가방으로 */
export function fitSlots(b: BuildState): void {
  const n = BALANCE.absorb.slotCount + (isMainSlot(b, 0) ? 1 : 0);
  const over = b.slots.slice(n);
  b.slots = Array.from({ length: n }, (_, i) => b.slots[i] ?? null);
  tidySlots(b);
  for (const id of over) {
    if (!id || isBasicBlockTrait(id)) continue;
    if (!b.owned.includes(id)) b.owned.push(id);
    autoPlace(b, id);
  }
}

/** 칸 규칙에 어긋난 것을 푼다: 착용 불가 자리의 블록은 칸에서만 빼고(보유에는 남는다), 겹친 블록은 앞 칸만, 쓸 수 없는 칸의 빈 블록 표시는 지운다. 그래도 빈 서브 칸은 노멀 블록으로 — 그 자리 계열부터, 이미 착용했으면 남은 계열 */
export function tidySlots(b: BuildState): void {
  const locked = (i: number): boolean => slotKind(b, i) === 'locked';
  b.slots = b.slots.map((id, i) => (id === null || locked(i) || b.slots.indexOf(id) !== i ? null : id));
  if (b.blank !== undefined && (!Number.isInteger(b.blank) || b.slots[b.blank] !== null || locked(b.blank))) delete b.blank;
  const free = (id: string | null): id is string => id !== null && id !== b.main && !b.slots.includes(id);
  const holes = b.slots.flatMap((id, i) => (id === null && i !== b.blank && !locked(i) ? [i] : []));
  for (const i of holes) if (free(seatTraitId(b, i))) b.slots[i] = seatTraitId(b, i);
  for (const i of holes) b.slots[i] ??= SEAT_TRAIT_IDS.find(free) ?? null;
}

/** 새 블록이 저절로 들어갈 칸 = 노멀 블록을 착용한 서브 칸: 같은 계열 노멀 → 다른 노멀. 없으면 -1 */
export function normalSlotFor(b: SlotView, traitId?: string): number {
  const family = traitId ? getTrait(traitId).family ?? null : null;
  const free = b.slots.flatMap((id, i) => {
    if (id === null) return b.blank === i || slotKind(b, i) === 'locked' ? [] : [{ i, family: getTrait(seatTraitId(b, i) ?? SEAT_TRAIT_IDS[0]!).family }]; // 정리 중이라 아직 빈 칸
    return isMainSlot(b, i) || !isBasicBlockTrait(id) ? [] : [{ i, family: getTrait(id).family }];
  });
  return (free.find((c) => family && c.family === family) ?? free[0])?.i ?? -1;
}

/** 노멀 블록을 다 밀어냈나 — 새 블록이 저절로 들어갈 칸이 없다 */
export function isFull(b: SlotView): boolean {
  return normalSlotFor(b) < 0;
}

/** 노멀 블록인가 (GDD 8-3): 처음부터 가진 블록 */
export function isBasicBlockTrait(traitId: string): boolean {
  const t = TRAITS.find((x) => x.id === traitId);
  return t !== undefined && t.kind === 'skill' && t.element === NORMAL_ELEMENT;
}

/** 그 특성 블록을 이미 가졌나 (GDD 111장 1): 보유 목록에 있거나 처음부터 가진 노멀 블록 — 흡수에서 고르면 새 블록 없이 그 속성 강화만 */
export function ownsTraitBlock(b: Pick<BuildState, 'owned'>, traitId: string): boolean {
  return b.owned.includes(traitId) || isBasicBlockTrait(traitId);
}

/** 바꿔 착용할 수 있는 블록 전부: 흡수한 블록 + 처음부터 가진 노멀 블록 (메인 칸 블록은 빼고) */
export function wearableBlocks(b: Pick<BuildState, 'owned' | 'main'>): string[] {
  return [...SEAT_TRAIT_IDS, ...b.owned].filter((id) => id !== b.main);
}

/** 보유 목록에서 노멀 블록을 뺀다 (옛 세이브 정리) — 처음부터 가진 블록이라 적지 않는다 */
export function dropBasicBlockTraits(b: BuildState): void {
  b.owned = b.owned.filter((id) => typeof id !== 'string' || !isBasicBlockTrait(id));
}

/** 얻은 특성을 어디에 넣나: 교체할 슬롯 번호, 'owned' = 보유 목록에만(슬롯 그대로 — 둥지에서 장착, GDD 193장 13), 없으면 포기 */
export type GainPlace = number | null | 'owned';

/** 새 특성을 얻는다: 보유 목록에 더하고, 노멀 블록을 착용한 칸이 있으면 그 노멀과 교체, 없으면 replaceSlot 의 특성과 교체(옛 특성은 보유에 남음). 교체 슬롯이 없으면 포기(얻지 않음).
 *  replaceSlot = 'owned' 면 슬롯은 건드리지 않고 보유 목록에만 넣는다 (GDD 193장 13 [보유에만 넣기] — 흡수 규칙·수치는 교체와 같다). (해방 블록 슬롯은 C.167 에 폐지 — GDD 98장 B) */
export function gainTrait(b: BuildState, traitId: string, replaceSlot?: GainPlace): BuildResult {
  // 적 전용 속성 블록은 어떤 길로도 얻지 못한다 (C.516 장치 — 지금 적 전용 속성 없음, 허무 블록은 C.531 부터 흡수로 얻는다)
  const t = getTrait(traitId);
  if (!isPlayerTrait(t)) return { ok: false, reason: `${elementName(t.element, '*')} 블록은 얻을 수 없습니다` };
  // 칸·보유에는 공격 블록만 (C.755, GDD 8-3 v6.485 — 패시브·외형 파츠는 어떤 길로도 넣지 않는다)
  if (!isSlotBlockTrait(traitId)) return { ok: false, reason: '공격 블록만 칸에 넣습니다' };
  if (t.formOnly) return { ok: false, reason: '진화체 전용 블록입니다' }; // C.808: 1번 칸 지급(syncFormMain)으로만
  if (ownsTraitBlock(b, traitId)) return { ok: false, reason: isBasicBlockTrait(traitId) ? '처음부터 가진 블록입니다' : '이미 가진 블록입니다' };
  if (b.main && replaceSlot === 0) return { ok: false, reason: MAIN_LOCKED };
  if (replaceSlot === 'owned') {
    b.owned.push(traitId);
    return { ok: true };
  }
  const free = normalSlotFor(b, traitId);
  if (free >= 0) {
    b.owned.push(traitId);
    b.slots[free] = traitId;
    noteEquip(b, traitId);
    return { ok: true };
  }
  if (replaceSlot === undefined || replaceSlot === null) return { ok: false, reason: '블록 칸이 가득 찼습니다(교체할 칸을 고르거나 포기합니다)' };
  if (!Number.isInteger(replaceSlot) || replaceSlot < 0 || replaceSlot >= b.slots.length) return { ok: false, reason: '없는 블록 칸입니다' };
  if (slotKind(b, replaceSlot) === 'locked') return { ok: false, reason: SEAT_LOCKED };
  if (b.blank === replaceSlot) delete b.blank;
  b.owned.push(traitId);
  b.slots[replaceSlot] = traitId;
  noteEquip(b, traitId);
  return { ok: true };
}

/** 블록을 노멀 블록이 있는 칸에 저절로 착용한다 (이미 칸에 있거나 그런 칸이 없으면 그대로 — 보유에는 남는다). 착용한 칸, 없으면 -1 */
export function autoPlace(b: BuildState, traitId: string): number {
  if (b.slots.includes(traitId)) return -1;
  const i = normalSlotFor(b, traitId);
  if (i >= 0) b.slots[i] = traitId;
  return i;
}

/** 1번 칸 잠금 블록을 빼거나 바꾸려 할 때 (C.798) */
export const MAIN_LOCKED = '진화체 메인 블록은 바꿀 수 없습니다';

/** 노멀 진화체의 원래 노멀 자리(그 블록이 메인으로 옮겨 감)에 착용하려 할 때 */
export const SEAT_LOCKED = '이 자리의 노멀 블록이 메인으로 옮겨 가 쓸 수 없습니다';

/** 이 칸이 잠긴 메인 칸인가 (C.798) */
export function isMainSlot(b: Pick<BuildState, 'main' | 'slots'>, slot: number): boolean {
  return slot === 0 && !!b.main && b.slots[0] === b.main;
}

/** 가진 블록 전부(보유 + 칸), 중복 없음 — 노멀은 메인일 때만 (처음부터 가진 셋은 진화 판정에 안 센다, C.798 "가진 블록 전부로 판정") */
export function heldBlockIds(b: Pick<BuildState, 'owned' | 'slots' | 'main'>): string[] {
  const out: string[] = [];
  for (const id of [...b.slots, ...b.owned]) if (id && !out.includes(id) && (id === b.main || !isBasicBlockTrait(id))) out.push(id);
  return out;
}

/** 가진 블록 전부의 속성별 개수 (C.798 진화 판정) */
export function heldElementCounts(b: Pick<BuildState, 'owned' | 'slots' | 'main'>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of heldBlockIds(b)) {
    const e = getTrait(id).element;
    out[e] = (out[e] ?? 0) + 1;
  }
  return out;
}

/** 가진 공격 블록 전부의 분류별 개수 (C.798 진화 판정) */
export function heldCategoryCounts(b: Pick<BuildState, 'owned' | 'slots' | 'main'>, factionId: string): Record<AttackCategory, number> {
  const out: Record<AttackCategory, number> = { physical: 0, special: 0, mixed: 0 };
  for (const id of heldBlockIds(b)) {
    const t = getTrait(id);
    if (t.kind === 'skill' && t.role === 'attack' && t.family) out[familyCategory(factionId, t.family)]++;
  }
  return out;
}

/** 블록을 칸에 착용한다 = 그 칸의 블록과 바꾼다. 다른 칸에 있던 블록이면 두 칸이 자리를 바꾸고, 가방에 있던 블록이면 밀려난 블록이 가방으로. 비우기는 없다 */
export function setSlot(b: BuildState, slot: number, traitId: string): BuildResult {
  const r = swappable(b, slot);
  if (!r.ok) return r;
  if (traitId === b.main) return { ok: false, reason: MAIN_LOCKED };
  if (!ownsTraitBlock(b, traitId)) return { ok: false, reason: '가지고 있지 않은 블록입니다' };
  if (!isSlotBlockTrait(traitId)) return { ok: false, reason: '공격 블록만 칸에 넣습니다' };
  noteEquip(b, traitId);
  const at = b.slots.indexOf(traitId);
  if (at === slot) return { ok: true };
  if (at >= 0) b.slots[at] = b.slots[slot] ?? null;
  if (b.blank === slot) {
    if (at >= 0) b.blank = at;
    else delete b.blank;
  }
  b.slots[slot] = traitId;
  return { ok: true };
}

/** 빈 블록을 서브 칸의 블록과 바꾼다 (다른 칸에 있었으면 자리 바꿈). 가졌는지는 부르는 쪽이 본다 */
export function setBlank(b: BuildState, slot: number): BuildResult {
  const r = swappable(b, slot);
  if (!r.ok) return r;
  if (b.blank !== undefined && b.blank !== slot) b.slots[b.blank] = b.slots[slot] ?? null;
  b.slots[slot] = null;
  b.blank = slot;
  return { ok: true };
}

/** 블록을 바꿀 수 있는 칸인가 */
function swappable(b: BuildState, slot: number): BuildResult {
  if (!Number.isInteger(slot) || slot < 0 || slot >= b.slots.length) return { ok: false, reason: '없는 블록 칸입니다' };
  const kind = slotKind(b, slot);
  if (kind === 'main') return { ok: false, reason: MAIN_LOCKED };
  return kind === 'locked' ? { ok: false, reason: SEAT_LOCKED } : { ok: true };
}

/** 칸에 착용한 블록의 속성별 개수 (처음부터 가진 노멀은 빼고 — 메인이면 센다) */
export function elementCounts(b: Pick<BuildState, 'slots' | 'main'>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of b.slots) {
    if (!id || (id !== b.main && isBasicBlockTrait(id))) continue;
    const e = getTrait(id).element;
    out[e] = (out[e] ?? 0) + 1;
  }
  return out;
}

/** 계열의 공격 분류 (종족 설정 families[].category, GDD 20-1). 종족을 모르거나 계열이 없으면 혼합 */
export function familyCategory(factionId: string | undefined, family: string | null | undefined): AttackCategory {
  if (!factionId || !family) return 'mixed';
  return getFaction(factionId).families.find((f) => f.id === family)?.category ?? 'mixed';
}

/** 장착한 skill 특성 → 블록 생성원 목록 (슬롯 순서). 속성 보너스: 완성된 속성의 블록 위력 +50% (피해·막기 지속·회복량 모두). 분류는 종족 설정 계열에서 */
export function equippedSkills(b: BuildState, factionId?: string): CombatSkill[] {
  const skills = skillsOf(b, b.slots, factionId);
  if (b.main && isMainSlot(b, 0)) for (const s of skills) if (s.id === b.main) s.main = true;
  return skills;
}

function skillsOf(b: Pick<BuildState, 'enhance'>, ids: readonly (string | null)[], factionId?: string): CombatSkill[] {
  const out: CombatSkill[] = [];
  for (const id of ids) {
    if (!id) continue;
    const t = getTrait(id);
    if (t.kind !== 'skill' || !t.role || t.powerInAttacks === undefined) continue;
    // 공격 특성의 추가 효과는 계열 단계 기술로 옮겨 갔다 (②에서 엔진이 읽음). 그전까지는 기본 블록과 같은 추가 효과
    // 공격 블록 3단계 = 위력 배율만 (C.705 — 옛 기본 추가 효과 적 행동 지연 삭제): 막기·회복만 체인 추가 효과
    const chainBonus = t.chainBonus ?? BALANCE.provisional.combat.basicBlockChainBonus;
    out.push({
      id,
      element: t.element,
      category: familyCategory(factionId, t.family),
      role: t.role,
      family: t.family ?? null,
      powerInAttacks: t.powerInAttacks,
      chainBonus: chainBonus ? { ...chainBonus } as ChainBonus : null,
      // 속성 강화 (GDD 84장 8번 — 공격 특성만, 막기·회복 특성은 C.136 에 삭제). 같은 속성 3개 보너스는 C.150 에 삭제 (GDD 94장 B 후속)
      // 속성이 바뀌는 진화체 전용 블록(C.808): 강화 = enhanceFrom 속성 강화 단계의 평균
      powerMultiplier: t.prism ? 1 + enhanceAttackBonus(t.prism.enhanceFrom.reduce((a, el) => a + enhanceLevel(b, el), 0) / t.prism.enhanceFrom.length) : t.role === 'attack' ? enhanceAttackMultiplier(b, t.element) : 1,
      ...(t.prism ? { prism: true as const } : {}),
      // 적 체력 구간 강화 (GDD 8-8 v6.162 진화 전 허무 블록, C.531 — 특성 데이터 foeHpBands)
      ...(t.foeHpBands ? { foeHpBands: BALANCE.provisional.combat.foeHpBands } : {}),
    });
  }
  return out;
}

/** 이 블록의 실제 위력(일반 공격 n회분, 강화 포함) — 가방 카드·상세·착용 비교가 같이 쓴다 */
export function blockPowerInAttacks(b: Pick<BuildState, 'enhance'>, id: string): number {
  const s = skillsOf(b, [id])[0];
  return s ? s.powerInAttacks * (s.powerMultiplier ?? 1) : 0;
}

/** passive 특성: 기본 공격 위력·속도, 받는 피해, 블록 생성 속도 배율 (같은 값은 곱) */
export function passiveMultipliers(b: BuildState): Record<PassiveStat, number> {
  const m: Record<PassiveStat, number> = { attackPower: 1, attackSpeed: 1, damageTaken: 1, blockSpawn: 1 };
  for (const id of b.slots) {
    if (!id) continue;
    const t = getTrait(id);
    if (t.kind === 'passive' && t.passive?.multiplier !== undefined) m[t.passive.stat] *= t.passive.multiplier;
  }
  return m;
}

/** passive 속도 옵션 (GDD v6.055 8절, C.447): 간격 −n초 합 — attackSpeed = 평타, blockSpawn = 블록 생성 */
export function passiveSecondsCuts(b: BuildState): { attack: number; spawn: number } {
  const out = { attack: 0, spawn: 0 };
  for (const id of b.slots) {
    if (!id) continue;
    const p = getTrait(id).passive;
    if (!p?.secondsCut) continue;
    if (p.stat === 'attackSpeed') out.attack += p.secondsCut;
    else if (p.stat === 'blockSpawn') out.spawn += p.secondsCut;
  }
  return out;
}

/** 장착 특성의 치명타 확률 가산 합 (C.63 `critChance` 효과 키) */
export function critChanceBonus(b: BuildState): number {
  let sum = 0;
  for (const id of b.slots) if (id) sum += getTrait(id).critChance ?? 0;
  return sum;
}

/** 종족 설정의 계열 단계 기술 → 전투 엔진의 계열 표 (GDD 17-3). 엔진은 종족을 모르고 이 표만 읽는다 */
export function familyTable(factionId: string): Record<string, FamilyCombat> {
  const out: Record<string, FamilyCombat> = {};
  for (const f of getFaction(factionId).families) out[f.id] = { tiers: f.tiers.map((t) => ({ multiplier: t.multiplier })) }; // 단계 기술 = 위력 배율만 (C.705)
  return out;
}

/** 빌드 → 전투 파라미터 (장착 skill 특성 → 스킬 블록, passive → 자동 적용 배율, part → 영향 없음). factionId 가 있으면 그 종족의 계열 단계 기술을 싣는다 */
export function buildCombatParams(b: BuildState, factionId?: string): Partial<CombatParams> {
  const pm = passiveMultipliers(b);
  return {
    ...(factionId ? { families: familyTable(factionId), maxChain: resolveMaxChain(getFaction(factionId)) } : {}),
    skills: equippedSkills(b, factionId),
    basicFamilies: [], // 노멀 블록도 skills 로 들어간다
    filledSlots: filledSlotCount(b),
    subSeats: b.slots.filter((_, i) => !['main', 'locked'].includes(slotKind(b, i))).length,
    attackPowerMultiplier: pm.attackPower,
    attackSpeedMultiplier: pm.attackSpeed,
    damageTakenMultiplier: pm.damageTaken,
    blockSpawnMultiplier: pm.blockSpawn,
    attackSecondsCut: passiveSecondsCuts(b).attack,
    spawnSecondsCut: passiveSecondsCuts(b).spawn,
    critChance: BALANCE.provisional.combat.critChance + critChanceBonus(b),
    blockCritChance: BALANCE.provisional.combat.blockCritChance + critChanceBonus(b),
    guardHealEnhance: enhanceGuardHealMultiplier(b),
    basicAttackEnhance: enhanceAttackMultiplier(b, NORMAL_ELEMENT),
  };
}
