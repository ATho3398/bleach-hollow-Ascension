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
  /** 슬롯(BALANCE.absorb.slotCount 칸). 장착한 특성 id 또는 null */
  slots: (string | null)[];
  /** 장착한 순서 (C.47, 세이브 형식 14): 마지막이 가장 최근. 진화 속성·분류가 동률이면 최근 장착을 따른다 (GDD 20-5). 옛 세이브는 슬롯 순서로 채운다 */
  equipOrder?: string[];
  /** 속성 강화 횟수 (C.136, GDD 84장 8번, 세이브 형식 40): 속성 id → 그 속성 적을 흡수한 횟수(상한 없이 센다). 효과는 enhanceLevel 이 상한(100)에서 자른다 */
  enhance?: Record<string, number>;
  /** 1번 칸 잠금 블록 = 지금 진화체 고유 블록 (C.798, GDD 8-7 v6.522 — 사용자 2026-12-10 "그 진화체 메인블록은 못빼게 하자"). 있으면 slots[0] === main, 빼기·바꾸기 불가.
   *  흡수 블록이면 owned 에도 있다. 노멀 진화체는 그 계열 노멀 블록(t-normal-x — 기본 블록이라 owned 에는 없음)이 여기 들어가 다른 진화체처럼 출현표 몫을 받는다. 없으면 1번 칸 자유 */
  main?: string;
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

/** 그 속성 공격 특성 블록 위력 배율: 1 + enhanceAttackBonus(단계). 노멀은 기본 공격 블록에도 (buildCombatParams basicAttackEnhance) */
export function enhanceAttackMultiplier(b: Pick<BuildState, 'enhance'>, element: string): number {
  return 1 + enhanceAttackBonus(enhanceLevel(b, element));
}

/** 기본 공격 블록 위력 배율 (C.147 노멀 강화 + C.184 GDD 111장 3): 노멀 강화 배율 × (1 + basicPerEmptySlot × 빈 본체 칸) — 빈 칸 몫은 노멀 강화 1↑일 때만 */
export function basicAttackMultiplier(b: Pick<BuildState, 'enhance' | 'slots'>): number {
  const lv = enhanceLevel(b, NORMAL_ELEMENT);
  const empty = lv > 0 ? b.slots.filter((id) => id === null).length : 0;
  return enhanceAttackMultiplier(b, NORMAL_ELEMENT) * (1 + EH.basicPerEmptySlot * empty);
}

/** 기본 막기·회복 블록 위력 배율: 1 + min(guardHealMax, guardHealPerLevel × 모든 속성 단계 합) */
export function enhanceGuardHealMultiplier(b: Pick<BuildState, 'enhance'>): number {
  const sum = Object.keys(b.enhance ?? {}).reduce((a, el) => a + enhanceLevel(b, el), 0);
  return 1 + Math.min(EH.guardHealMax, EH.guardHealPerLevel * sum);
}

export function newBuild(): BuildState {
  return { owned: [], slots: Array.from({ length: BALANCE.absorb.slotCount }, () => null), equipOrder: [], enhance: {} };
}

export function cloneBuild(b: BuildState): BuildState {
  return { owned: [...b.owned], slots: [...b.slots], equipOrder: [...(b.equipOrder ?? [])], enhance: { ...(b.enhance ?? {}) }, ...(b.main ? { main: b.main } : {}) };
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

export function emptySlot(b: BuildState): number {
  return b.slots.indexOf(null);
}

export function isFull(b: BuildState): boolean {
  return emptySlot(b) < 0;
}

/** 노멀 skill 특성인가 (GDD 111장 1, C.184): 노멀 조·탄·교는 기본 블록 하나가 그 역할이라 슬롯·보유에 들지 않는다 */
export function isBasicBlockTrait(traitId: string): boolean {
  const t = TRAITS.find((x) => x.id === traitId);
  return t !== undefined && t.kind === 'skill' && t.element === NORMAL_ELEMENT;
}

/** 그 특성 블록을 이미 가졌나 (GDD 111장 1): 보유 목록에 있거나 노멀 skill 특성(기본 블록) — 고르면 새 블록 없이 그 속성 강화만 */
export function ownsTraitBlock(b: Pick<BuildState, 'owned'>, traitId: string): boolean {
  return b.owned.includes(traitId) || isBasicBlockTrait(traitId);
}

/** 보유·슬롯·장착 순서에서 노멀 skill 특성을 뺀다 (GDD 111장 2 — 옛 세이브·테스트 패널 정리). 슬롯 칸은 비운다 */
export function dropBasicBlockTraits(b: BuildState): void {
  const keep = (id: unknown): boolean => typeof id !== 'string' || !isBasicBlockTrait(id) || (id === b.main && b.slots[0] === id); // 노멀 진화체 메인 블록(1번 칸)은 둔다 (C.798)
  b.owned = b.owned.filter(keep);
  b.slots = b.slots.map((id) => (id !== null && !keep(id) ? null : id));
  b.equipOrder = (b.equipOrder ?? []).filter(keep);
}

/** 얻은 특성을 어디에 넣나: 빈 슬롯/교체할 슬롯 번호, 'owned' = 보유 목록에만(슬롯 그대로 — 둥지에서 장착, GDD 193장 13), 없으면 포기 */
export type GainPlace = number | null | 'owned';

/** 새 특성을 얻는다: 보유 목록에 더하고, 빈 슬롯이 있으면 장착, 가득 차 있으면 replaceSlot 의 특성과 교체(옛 특성은 보유에 남음). 교체 슬롯이 없으면 포기(얻지 않음).
 *  replaceSlot = 'owned' 면 슬롯은 건드리지 않고 보유 목록에만 넣는다 (GDD 193장 13 [보유에만 넣기] — 흡수 규칙·수치는 교체와 같다). (해방 블록 슬롯은 C.167 에 폐지 — GDD 98장 B) */
export function gainTrait(b: BuildState, traitId: string, replaceSlot?: GainPlace): BuildResult {
  // 적 전용 속성 블록은 어떤 길로도 얻지 못한다 (C.516 장치 — 지금 적 전용 속성 없음, 허무 블록은 C.531 부터 흡수로 얻는다)
  const t = getTrait(traitId);
  if (!isPlayerTrait(t)) return { ok: false, reason: `${elementName(t.element, '*')} 블록은 얻을 수 없습니다` };
  // 칸·보유에는 공격 블록만 (C.755, GDD 8-3 v6.485 — 패시브·외형 파츠는 어떤 길로도 넣지 않는다)
  if (!isSlotBlockTrait(traitId)) return { ok: false, reason: '공격 블록만 칸에 넣습니다' };
  if (t.formOnly) return { ok: false, reason: '진화체 전용 블록입니다' }; // C.808: 1번 칸 지급(syncFormMain)으로만
  if (ownsTraitBlock(b, traitId)) return { ok: false, reason: isBasicBlockTrait(traitId) ? '기본 블록이 그 역할입니다' : '이미 가진 블록입니다' };
  if (b.main && replaceSlot === 0) return { ok: false, reason: MAIN_LOCKED };
  if (replaceSlot === 'owned') {
    b.owned.push(traitId);
    return { ok: true };
  }
  const free = emptySlot(b);
  if (free >= 0) {
    b.owned.push(traitId);
    b.slots[free] = traitId;
    noteEquip(b, traitId);
    return { ok: true };
  }
  if (replaceSlot === undefined || replaceSlot === null) return { ok: false, reason: '슬롯이 가득 찼습니다(교체할 슬롯을 고르거나 포기합니다)' };
  if (!Number.isInteger(replaceSlot) || replaceSlot < 0 || replaceSlot >= b.slots.length) return { ok: false, reason: '없는 슬롯입니다' };
  b.owned.push(traitId);
  b.slots[replaceSlot] = traitId;
  noteEquip(b, traitId);
  return { ok: true };
}

/** 1번 칸 잠금 블록을 빼거나 바꾸려 할 때 (C.798) */
export const MAIN_LOCKED = '진화체 메인 블록은 뺄 수 없습니다';

/** 이 칸이 잠긴 메인 칸인가 (C.798) */
export function isMainSlot(b: Pick<BuildState, 'main' | 'slots'>, slot: number): boolean {
  return slot === 0 && !!b.main && b.slots[0] === b.main;
}

/** 가진 블록 전부(보유 + 칸 — 칸의 노멀 메인 블록 포함), 중복 없음 (C.798 진화 판정 = 가진 블록 전부, 사용자 2026-12-10 "가진 블록 전부로 판정") */
export function heldBlockIds(b: Pick<BuildState, 'owned' | 'slots'>): string[] {
  const out: string[] = [];
  for (const id of [...b.slots, ...b.owned]) if (id && !out.includes(id)) out.push(id);
  return out;
}

/** 가진 블록 전부의 속성별 개수 (C.798 진화 판정) */
export function heldElementCounts(b: Pick<BuildState, 'owned' | 'slots'>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of heldBlockIds(b)) {
    const e = getTrait(id).element;
    out[e] = (out[e] ?? 0) + 1;
  }
  return out;
}

/** 가진 공격 블록 전부의 분류별 개수 (C.798 진화 판정) */
export function heldCategoryCounts(b: Pick<BuildState, 'owned' | 'slots'>, factionId: string): Record<AttackCategory, number> {
  const out: Record<AttackCategory, number> = { physical: 0, special: 0, mixed: 0 };
  for (const id of heldBlockIds(b)) {
    const t = getTrait(id);
    if (t.kind === 'skill' && t.role === 'attack' && t.family) out[familyCategory(factionId, t.family)]++;
  }
  return out;
}

/** 둥지 슬롯 정리: 보유한 특성을 슬롯에 장착(이미 다른 슬롯에 있으면 그 칸은 비운다). traitId null 이면 비움 */
export function setSlot(b: BuildState, slot: number, traitId: string | null): BuildResult {
  if (!Number.isInteger(slot) || slot < 0 || slot >= b.slots.length) return { ok: false, reason: '없는 슬롯입니다' };
  if (b.main && (slot === 0 || traitId === b.main)) return { ok: false, reason: MAIN_LOCKED };
  if (traitId === null) {
    b.slots[slot] = null;
    return { ok: true };
  }
  if (!b.owned.includes(traitId)) return { ok: false, reason: '가지고 있지 않은 블록입니다' };
  if (!isSlotBlockTrait(traitId)) return { ok: false, reason: '공격 블록만 칸에 넣습니다' };
  const at = b.slots.indexOf(traitId);
  if (at >= 0) b.slots[at] = null;
  b.slots[slot] = traitId;
  noteEquip(b, traitId);
  return { ok: true };
}

/** 슬롯 안 속성별 특성 개수 */
export function elementCounts(b: BuildState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of b.slots) {
    if (!id) continue;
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

/** 장착한 공격 특성의 분류별 개수 (GDD 20-5 아란칼 분류) */
export function categoryCounts(b: BuildState, factionId: string): Record<AttackCategory, number> {
  const out: Record<AttackCategory, number> = { physical: 0, special: 0, mixed: 0 };
  for (const id of b.slots) {
    if (!id) continue;
    const t = getTrait(id);
    if (t.kind === 'skill' && t.role === 'attack' && t.family) out[familyCategory(factionId, t.family)]++;
  }
  return out;
}

/** 장착한 skill 특성 → 블록 생성원 목록 (슬롯 순서). 속성 보너스: 완성된 속성의 블록 위력 +50% (피해·막기 지속·회복량 모두). 분류는 종족 설정 계열에서 */
export function equippedSkills(b: BuildState, factionId?: string): CombatSkill[] {
  return skillsOf(b, b.slots, factionId);
}

function skillsOf(b: BuildState, ids: readonly (string | null)[], factionId?: string): CombatSkill[] {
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
    attackPowerMultiplier: pm.attackPower,
    attackSpeedMultiplier: pm.attackSpeed,
    damageTakenMultiplier: pm.damageTaken,
    blockSpawnMultiplier: pm.blockSpawn,
    attackSecondsCut: passiveSecondsCuts(b).attack,
    spawnSecondsCut: passiveSecondsCuts(b).spawn,
    critChance: BALANCE.provisional.combat.critChance + critChanceBonus(b),
    blockCritChance: BALANCE.provisional.combat.blockCritChance + critChanceBonus(b),
    guardHealEnhance: enhanceGuardHealMultiplier(b),
    basicAttackEnhance: basicAttackMultiplier(b),
  };
}
