// 고유 무기 (GDD 9-1 v6.269, C.5WW — 사용자 2026-11-30 "무기는 각 고유 무기 들고있는거고. 장비에서 무기는 누르면 능력 옵션으로 띄워라 …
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

/** 트랙 칸 weapon (세이브 형식 104): 강화 단계 + 각인 칸(칸 수 = 강화 단계로 열린 만큼, 빈 칸 null) */
export interface WeaponState {
  level: number;
  engraves: (string | null)[];
}

export function newWeaponState(): WeaponState {
  return { level: 0, engraves: [] };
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

/** 강화 단계에서 열린 각인 칸 수 */
export function engraveSlotsAt(level: number): number {
  return W.slotLevels.filter((l) => level >= l).length;
}

const clampLevel = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(W.maxLevel, Math.floor(v))) : 0);

/** 저장된 무기 정리: 단계 0~최대, 각인 칸 = 열린 칸 수(모르는 각인석은 빈 칸) */
export function sanitizeWeapon(raw: unknown): WeaponState {
  const r = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const level = clampLevel(r.level);
  const src = Array.isArray(r.engraves) ? r.engraves : [];
  const engraves = Array.from({ length: engraveSlotsAt(level) }, (_, i) => (isEngraveId(src[i]) ? (src[i] as string) : null));
  return { level, engraves };
}

/** 다음 강화 비용 (최대면 null): 골드 goldPer × 다음 단계 · 제련석 stonesPer × 다음 단계 */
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

/** 무기 능력치 줄 (강화 단계 · 지금 단계 기준 능력치): 합 = round(기준 능력치 × statPerLevel × 단계), 물리 = 힘 · 특수 = 지능 · 혼합 = 반씩(힘이 올림). level 을 주면 그 단계(미리보기) */
export function weaponStats(w: Pick<WeaponState, 'level'>, evo: { tierIndex: number; formId: string | null }, factionId: string, level = w.level): { atk?: number; int?: number } {
  const n = clampLevel(level);
  if (n <= 0) return {};
  const total = Math.max(1, Math.round(refStatOf(Math.max(0, evo.tierIndex)) * W.statPerLevel * n));
  const t = weaponStatType(evo.formId, factionId);
  if (t === 'physical') return { atk: total };
  if (t === 'special') return { int: total };
  const atk = Math.ceil(total / 2);
  return total - atk > 0 ? { atk, int: total - atk } : { atk };
}

/** 전투 합계에 넣을 무기 몫 (gear carryOfItems 에 장비와 같이 넘긴다): 능력치 줄 하나 + 박은 각인석마다 특수 효과 하나 */
export function weaponCarryItems(w: WeaponState, evo: { tierIndex: number; formId: string | null }, factionId: string): Pick<GearItem, 'stats' | 'plus' | 'special'>[] {
  const out: Pick<GearItem, 'stats' | 'plus' | 'special'>[] = [];
  const st = weaponStats(w, evo, factionId);
  if (st.atk || st.int) out.push({ stats: { ...st }, plus: 0, special: null });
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
