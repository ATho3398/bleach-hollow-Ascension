// 고유 무기 (GDD 9-1 v6.269, C.583 → v6.297 부위 4개 C.595 — 사용자 2026-11-30 "무기는 각 고유 무기 들고있는거고. 장비에서 무기는 누르면 능력 옵션으로 띄워라 …
// 무기 강화랑 각인석 만들거니까 구현해놓고. 붕옥처럼 무기만 따로 강화할 수 잇는거임. 대신 강화는 골드랑 따로 있는 재화로 하고, 각인석은 별개임. 박아두고 쓰는.").
// 무기는 장비 아이템이 아니라 그 트랙 캐릭터에 붙은 고유 무기다(진화·환생에도 남음). 종족 무관 — 이름은 종족 설정 weaponName·refineStoneName, 수치는 balance.ts provisional.weapon.
// 여기는 상태·비용·효과 계산만 — 세이브 기록·런 로그는 src/weapon.ts 가 한다.
import { BALANCE } from '../config/balance';
import { GEAR_GRADES, GEAR_SPECIALS, getGearSpecial, isActiveGearEffect, isGearGrade, type GearGrade, type GearSpecialDef } from '../data/gear';
import { formCategoryOf } from '../data/schema';
import { tryGetForm } from '../data/evolution';
import { refStatOf } from './evolution/evolution';
import type { GearItem } from './gear';

const W = BALANCE.provisional.weapon;

/** 무기 부위 4개 (GDD 9-1 v6.297, C.595 — 사용자 2026-12-01 "손잡이, 코등이, 칼날, 각인 이렇게 4개로 나누고"): 화면 순서 = 손잡이·코등이·칼날·각인.
 *  키는 엔진 공통, 표시 이름은 종족 설정 weaponParts. 효과(provisional): 칼날 = 힘/지능 · 손잡이 = 치명 확률 · 코등이 = 방어·정신력 · 각인 = 각인석 칸 */
export const WEAPON_PARTS = ['handle', 'guard', 'blade', 'engrave'] as const;
export type WeaponPart = (typeof WEAPON_PARTS)[number];
export const isWeaponPart = (v: unknown): v is WeaponPart => typeof v === 'string' && (WEAPON_PARTS as readonly string[]).includes(v);

/** 트랙 칸 weapon (세이브 형식 105): 부위마다 강화 단계(0~maxLevel) + 각인 칸(칸 수 = 각인 부위 단계로 열린 만큼, 빈 칸 null) */
export interface WeaponState {
  parts: Record<WeaponPart, number>;
  engraves: (string | null)[];
}

export function newWeaponState(): WeaponState {
  return { parts: { handle: 0, guard: 0, blade: 0, engrave: 0 }, engraves: [] };
}

/** 각인석 효과가 될 수 있는 특수 효과 = 옛 장비 특수 효과 중 발동 장비가 아닌 것 (계열 블록 피해·강적·보스 피해·치명 피해·시작 보호막) */
export const ENGRAVE_SPECIALS: readonly GearSpecialDef[] = GEAR_SPECIALS.filter((s) => !isActiveGearEffect(s.effect) && W.engrave[s.effect] !== undefined);
const ENGRAVE_PREFIX = 'eg:';
/** 각인석 id = 'eg:<특수 효과 id>:<등급>' (등급 = 장비 등급 4단계) */
export const engraveId = (specialId: string, grade: GearGrade): string => `${ENGRAVE_PREFIX}${specialId}:${grade}`;
/** 모든 각인석 id (효과 × 등급) */
export const ENGRAVE_IDS: readonly string[] = ENGRAVE_SPECIALS.flatMap((s) => GEAR_GRADES.map((g) => engraveId(s.id, g)));

export function parseEngraveId(id: unknown): { special: GearSpecialDef; grade: GearGrade } | null {
  if (typeof id !== 'string' || !id.startsWith(ENGRAVE_PREFIX)) return null;
  const [sp, grade, ...rest] = id.slice(ENGRAVE_PREFIX.length).split(':');
  const special = sp ? getGearSpecial(sp) : undefined;
  if (rest.length || !special || !isGearGrade(grade) || !ENGRAVE_SPECIALS.includes(special)) return null;
  return { special, grade };
}
export const isEngraveId = (id: unknown): id is string => parseEngraveId(id) !== null;

/** 각인석 효과 값 (등급 순서 칸) */
export function engraveValue(id: string): number {
  const p = parseEngraveId(id);
  if (!p) return 0;
  return W.engrave[p.special.effect]?.[GEAR_GRADES.indexOf(p.grade)] ?? 0;
}

/** 각인 부위 강화 단계에서 열린 각인 칸 수 */
export function engraveSlotsAt(level: number): number {
  return W.slotLevels.filter((l) => level >= l).length;
}

const clampLevel = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(W.maxLevel, Math.floor(v))) : 0);

/** 저장된 무기 정리: 부위 단계 0~최대, 각인 칸 = 각인 부위 단계로 열린 칸 수(모르는 각인석은 빈 칸).
 *  옛 모양(형식 104 { level, engraves })이 오면 옛 무기 변환(legacyWeapon)으로 — 넘친 각인석은 버리지 않게 변환(SAVE_MIGRATIONS[104])이 먼저 가방으로 돌린다 */
export function sanitizeWeapon(raw: unknown): WeaponState {
  const r = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  if (!isRec(r.parts) && 'level' in r) return legacyWeapon(r).weapon;
  const pr = isRec(r.parts) ? r.parts : {};
  const parts = Object.fromEntries(WEAPON_PARTS.map((p) => [p, clampLevel(pr[p])])) as Record<WeaponPart, number>;
  const src = Array.isArray(r.engraves) ? r.engraves : [];
  const engraves = Array.from({ length: engraveSlotsAt(parts.engrave) }, (_, i) => (isEngraveId(src[i]) ? (src[i] as string) : null));
  return { parts, engraves };
}

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 옛 무기(형식 104 { level, engraves }) → 부위 4개 (GDD 9-1 v6.297 ④): 옛 강화 단계 → 칼날, 박혀 있던 각인석 → 각인 부위 칸(앞에서부터 채움),
 *  각인 부위 단계 = 박힌 수만큼 칸을 여는 최소 단계(slotLevels), 칸보다 많으면 남는 것은 overflow(가방으로). 손잡이·코등이 = 0 */
export function legacyWeapon(raw: Record<string, unknown>): { weapon: WeaponState; overflow: string[] } {
  const blade = clampLevel(raw.level);
  const stones = (Array.isArray(raw.engraves) ? raw.engraves : []).filter(isEngraveId) as string[];
  const keep = stones.slice(0, W.slotLevels.length);
  const engrave = keep.length > 0 ? W.slotLevels[keep.length - 1]! : 0;
  const weapon = newWeaponState();
  weapon.parts.blade = blade;
  weapon.parts.engrave = engrave;
  weapon.engraves = Array.from({ length: engraveSlotsAt(engrave) }, (_, i) => keep[i] ?? null);
  return { weapon, overflow: stones.slice(keep.length) };
}

/** 부위 하나의 다음 강화 비용 (최대면 null): 골드 goldPer × 다음 단계 · 제련석 stonesPer × 다음 단계 (네 부위 같은 식 — 옛 무기 강화 비용식 그대로) */
export function weaponEnhanceCost(level: number): { gold: number; stones: number } | null {
  if (level >= W.maxLevel) return null;
  const n = level + 1;
  return { gold: W.goldPer * n, stones: W.stonesPer * n };
}

/** 무기 능력치 줄의 몸 타입 (GDD 9-1: 진화체 타입 따라 힘·지능, 혼합은 반씩) — 진화체 데이터(formCategoryOf), 타입 없는 진화체는 혼합 */
export function weaponStatType(formId: string | null, factionId: string): 'physical' | 'special' | 'mixed' {
  const form = formId ? tryGetForm(formId) : undefined;
  const c = form ? formCategoryOf(form, factionId) : undefined;
  return c === 'physical' || c === 'special' ? c : 'mixed';
}

export type WeaponStatLine = Partial<Record<'atk' | 'int' | 'def' | 'spr' | 'crit', number>>;
type EvoRef = { tierIndex: number; formId: string | null };

/** 칼날 능력치 줄 (옛 무기 강화 능력치 줄 그대로): 합 = round(기준 능력치 × statPerLevel × 단계), 물리 = 힘 · 특수 = 지능 · 혼합 = 반씩(힘이 올림) */
export function bladeStats(level: number, evo: EvoRef, factionId: string): { atk?: number; int?: number } {
  const n = clampLevel(level);
  if (n <= 0) return {};
  const total = Math.max(1, Math.round(refStatOf(Math.max(0, evo.tierIndex)) * W.statPerLevel * n));
  const t = weaponStatType(evo.formId, factionId);
  if (t === 'physical') return { atk: total };
  if (t === 'special') return { int: total };
  const atk = Math.ceil(total / 2);
  return total - atk > 0 ? { atk, int: total - atk } : { atk };
}

/** 부위 하나의 효과 줄 (level = 미리보기 단계): 칼날 = 힘/지능 · 손잡이 = 치명 확률(critPerLevel × 단계) · 코등이 = 방어·정신력 각각 round(기준 능력치 × guardPerLevel × 단계) · 각인 = 능력치 없음(칸만) */
export function weaponPartStats(part: WeaponPart, level: number, evo: EvoRef, factionId: string): WeaponStatLine {
  const n = clampLevel(level);
  if (n <= 0) return {};
  if (part === 'blade') return bladeStats(n, evo, factionId);
  if (part === 'handle') return { crit: Math.round(W.critPerLevel * n * 10000) / 10000 };
  if (part === 'guard') {
    const v = Math.max(1, Math.round(refStatOf(Math.max(0, evo.tierIndex)) * W.guardPerLevel * n));
    return { def: v, spr: v };
  }
  return {};
}

/** 무기 능력치 합 (부위 셋의 줄을 더함) */
export function weaponStats(w: Pick<WeaponState, 'parts'>, evo: EvoRef, factionId: string): WeaponStatLine {
  const out: WeaponStatLine = {};
  for (const p of WEAPON_PARTS) {
    for (const [k, v] of Object.entries(weaponPartStats(p, w.parts[p], evo, factionId)) as [keyof WeaponStatLine, number][]) out[k] = (out[k] ?? 0) + v;
  }
  return out;
}

/** 전투 합계에 넣을 무기 몫 (gear carryOfItems 에 장비와 같이 넘긴다): 능력치 줄 하나(칼날·손잡이·코등이 합) + 박은 각인석마다 특수 효과 하나 */
export function weaponCarryItems(w: WeaponState, evo: EvoRef, factionId: string): Pick<GearItem, 'stats' | 'plus' | 'special'>[] {
  const out: Pick<GearItem, 'stats' | 'plus' | 'special'>[] = [];
  const st = weaponStats(w, evo, factionId);
  if (Object.values(st).some((v) => v)) out.push({ stats: { ...st }, plus: 0, special: null });
  for (const id of w.engraves) {
    const p = id ? parseEngraveId(id) : null;
    if (p && id) out.push({ stats: {}, plus: 0, special: { id: p.special.id, value: engraveValue(id) } });
  }
  return out;
}

/** 각인석 등급 굴림용 — 장비 등급표(gear.dropGrades)를 그대로 쓰고 효과는 고르게 */
export function rollEngrave(grade: GearGrade, rand: () => number): string {
  const sp = ENGRAVE_SPECIALS[Math.min(ENGRAVE_SPECIALS.length - 1, Math.floor(rand() * ENGRAVE_SPECIALS.length))]!;
  return engraveId(sp.id, grade);
}
