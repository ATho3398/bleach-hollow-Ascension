// 고유 무기 (GDD 9-1 v6.269, C.583 → v6.297 부위 4개 C.595 — 사용자 2026-11-30 "무기는 각 고유 무기 들고있는거고. 장비에서 무기는 누르면 능력 옵션으로 띄워라 …
// 무기 강화랑 각인석 만들거니까 구현해놓고. 붕옥처럼 무기만 따로 강화할 수 잇는거임. 대신 강화는 골드랑 따로 있는 재화로 하고, 각인석은 별개임. 박아두고 쓰는.").
// 무기는 장비 아이템이 아니라 그 트랙 캐릭터에 붙은 고유 무기다(진화·환생에도 남음). 종족 무관 — 이름은 종족 설정 weaponName·refineStoneName, 수치는 balance.ts provisional.weapon.
// 여기는 상태·비용·효과 계산만 — 세이브 기록·런 로그는 src/weapon.ts 가 한다.
import { BALANCE } from '../config/balance';
import { GEAR_GRADES, isGearGrade, type GearGrade } from '../data/gear';
import { refStatOf } from './evolution/evolution';
import type { UniqueFx } from '../data/uniqueFx';
import type { CarrySource } from './gear';

const W = BALANCE.provisional.weapon;

/** 무기 부위 4개 (GDD 9-1 v6.297, C.595 — 사용자 2026-12-01 "손잡이, 코등이, 칼날, 각인 이렇게 4개로 나누고"): 화면 순서 = 손잡이·코등이·칼날·각인.
 *  키는 엔진 공통, 표시 이름은 종족 설정 weaponParts. 효과(provisional, v6.376): 손잡이 = 공격속도·블록속도 · 코등이 = 메인 블록 확률 · 칼날 = 내 피해 % · 각인 = 각인석 칸 */
//  C.796 (GDD 9-1 — 사용자 2026-12-10 "각인 슬롯 자체는 강화 없애. 아예 시스템상 없애."): 강화 부위 = 손잡이·코등이·칼날 3개. 각인 = 강화 없는 칸 3개(처음부터 열림).
export const WEAPON_PARTS = ['handle', 'guard', 'blade'] as const;
export type WeaponPart = (typeof WEAPON_PARTS)[number];
/** 무기 화면 자리 4개 = 강화 부위 3 + 각인 칸 (이름 = 종족 설정 weaponParts) */
export const WEAPON_SPOTS = [...WEAPON_PARTS, 'engrave'] as const;
export type WeaponSpot = (typeof WEAPON_SPOTS)[number];

/** 트랙 칸 weapon (세이브 형식 105 → 132): 부위 3개 강화 단계(0~maxLevel) + 각인 칸(늘 engraveSlots 칸, 빈 칸 null) */
export interface WeaponState {
  parts: Record<WeaponPart, number>;
  engraves: (string | null)[];
}
/** 옛 무기 모양 (형식 105~131): 각인 부위 강화 단계가 있던 때 — 옛 세이브 변환만 쓴다 */
export interface OldWeaponState {
  parts: Record<WeaponSpot, number>;
  engraves: (string | null)[];
}
/** 각인 칸 수 (강화 없이 처음부터 전부 열림) */
export const ENGRAVE_SLOTS: number = W.engraveSlots;

export function newWeaponState(): WeaponState {
  return { parts: { handle: 0, guard: 0, blade: 0 }, engraves: Array.from({ length: ENGRAVE_SLOTS }, () => null) };
}

/** 각인석 효과 6종 (C.661, GDD 9-1 v6.388 — 사용자 2026-12-05 "무기 각인도 만들자. 일단 공속, 블속, 깡 힘, 깡 지능, 깡 속성, 내 블록 확률 증가 만들어."):
 *  공격속도 · 블록속도 · 힘 · 지능(고정값, 노력치 밖 몫 — 속도는 C.646 끝 0.3초·1초) · 속성(지금 진화체 속성의 속성 피해 %) · 블록(메인 블록 확률 %p, 코등이와 같은 보정 칸). 값 = balance weapon.engrave[효과][등급] */
//  C.995 (GDD 9-1 — 사용자 2026-12-29 "타일이랑 각인석 종류 더 만들어. … 같은 효과가 수치만 다른 식이면 안돼"): 발동형 12종 추가 — 하는 일은 고유 효과 장치(data/uniqueFx · combat/legendUnique)가 맡는다
export const ENGRAVE_EFFECTS = ['aspd', 'bspd', 'atk', 'int', 'element', 'blockShare',
  'startBlock', 'opener', 'hitHeal', 'critNext', 'alternate', 'chainShield', 'hurtBlock', 'lowTaken', 'voidGauge', 'releaseHeal', 'winCondition', 'goldGain'] as const;
export type EngraveEffect = (typeof ENGRAVE_EFFECTS)[number];

/** 발동형 각인석: 값 v → 고유 효과 한 줄 (여기 없는 효과 = 능력치·속성·메인 블록 확률). 같은 각인석 여러 개 = 확률·수치 합, 시간·보호막은 새로 켜질 뿐 안 겹친다(compileUnique) */
const FX = W.engraveFx;
const ENGRAVE_FX: Partial<Record<EngraveEffect, (v: number) => UniqueFx>> = {
  startBlock: (pct) => ({ kind: 'startBlock', pct }),
  opener: (pct) => ({ kind: 'opener', pct, seconds: FX.openerSeconds }),
  hitHeal: (pct) => ({ kind: 'hitHeal', pct, heal: FX.hitHealPct }),
  critNext: (pct) => ({ kind: 'critNext', pct }),
  alternate: (pct) => ({ kind: 'alternate', pct }),
  chainShield: (pct) => ({ kind: 'chainShield', chain: FX.shieldChain, pct, seconds: FX.shieldSeconds }),
  hurtBlock: (pct) => ({ kind: 'hurtBlock', pct }),
  lowTaken: (pct) => ({ kind: 'lowTaken', at: FX.lowTakenAt, pct }),
  voidGauge: (amount) => ({ kind: 'voidGauge', amount }),
  releaseHeal: (pct) => ({ kind: 'releaseHeal', pct }),
  winCondition: (amount) => ({ kind: 'winCondition', amount }),
  goldGain: (pct) => ({ kind: 'goldGain', pct }),
};
/** 이 각인석의 고유 효과 (능력치형이면 null) */
export function engraveFx(id: string): UniqueFx | null {
  const p = parseEngraveId(id);
  return p ? ENGRAVE_FX[p.effect]?.(engraveValue(id)) ?? null : null;
}
const isEngraveEffect = (v: unknown): v is EngraveEffect => typeof v === 'string' && (ENGRAVE_EFFECTS as readonly string[]).includes(v);
const ENGRAVE_PREFIX = 'eg:';
/** 각인석 id = 'eg:<효과>:<등급>' (등급 = 장비 등급 4단계) · 강화한 것 = 'eg:<효과>:<등급>:<강화 1~최대>' (C.796 — 강화 0 은 옛 id 그대로라 옛 세이브가 그대로 읽힌다) */
export const engraveId = (effect: EngraveEffect, grade: GearGrade, plus = 0): string => `${ENGRAVE_PREFIX}${effect}:${grade}${plus > 0 ? `:${plus}` : ''}`;
/** 각인석 강화 최대 (+3) */
export const ENGRAVE_PLUS_MAX: number = W.engravePlus.max;
/** 모든 각인석 id (효과 × 등급, 강화 0) */
export const ENGRAVE_IDS: readonly string[] = ENGRAVE_EFFECTS.flatMap((e) => GEAR_GRADES.map((g) => engraveId(e, g)));

export function parseEngraveId(id: unknown): { effect: EngraveEffect; grade: GearGrade; plus: number } | null {
  if (typeof id !== 'string' || !id.startsWith(ENGRAVE_PREFIX)) return null;
  const [effect, grade, up, ...rest] = id.slice(ENGRAVE_PREFIX.length).split(':');
  if (rest.length || !isEngraveEffect(effect) || !isGearGrade(grade)) return null;
  if (up === undefined) return { effect, grade, plus: 0 };
  const plus = /^[1-9]\d*$/.test(up) ? Number(up) : 0;
  if (plus < 1 || plus > ENGRAVE_PLUS_MAX) return null;
  return { effect, grade, plus };
}
export const isEngraveId = (id: unknown): id is string => parseEngraveId(id) !== null;

/** 옛 각인석 id(형식 112 전 — 'eg:<옛 장비 특수 효과 id>:<등급>')의 등급. 옛 것이 아니면 null (마이그레이션: 같은 등급 새 각인석 무작위) */
export function oldEngraveGrade(id: unknown): GearGrade | null {
  if (typeof id !== 'string' || !id.startsWith(ENGRAVE_PREFIX) || parseEngraveId(id) !== null) return null;
  const parts = id.slice(ENGRAVE_PREFIX.length).split(':');
  return parts.length === 2 && isGearGrade(parts[1]) ? parts[1] : null;
}

/** 각인석 효과 값 (등급 순서 칸) × 강화(+n 마다 기본 값의 engravePlus.rate 만큼 — 정수 효과는 반올림하되 강화마다 적어도 +1, 비율 효과(블록)는 소수 4자리) */
export function engraveValue(id: string): number {
  const p = parseEngraveId(id);
  if (!p) return 0;
  const base = W.engrave[p.effect]?.[GEAR_GRADES.indexOf(p.grade)] ?? 0;
  if (p.plus <= 0 || base <= 0) return base;
  const v = base * (1 + W.engravePlus.rate * p.plus);
  return base < 1 ? Math.round(v * 10000) / 10000 : Math.max(base + p.plus, Math.round(v));
}

/** 각인석 강화 다음 단계 비용 (최대면 null): 골드·제련석 = engravePlus.cost[다음 단계] × 등급 배율 (C.796 — 사용자 2026-12-10 "각인은 좀 후반 콘텐츠로 할거라 강화에 재화 존나많이 들게", 수치 provisional) */
export function engravePlusCost(id: string): { gold: number; stones: number } | null {
  const p = parseEngraveId(id);
  if (!p || p.plus >= ENGRAVE_PLUS_MAX) return null;
  const k = W.engravePlus.gradeMult[GEAR_GRADES.indexOf(p.grade)] ?? 1;
  return { gold: Math.round((W.engravePlus.cost.gold[p.plus] ?? 0) * k), stones: Math.round((W.engravePlus.cost.stones[p.plus] ?? 0) * k) };
}
/** 강화 +1 한 각인석 id (최대·모르는 id 면 null) */
export function engravePlusNext(id: string): string | null {
  const p = parseEngraveId(id);
  return p && p.plus < ENGRAVE_PLUS_MAX ? engraveId(p.effect, p.grade, p.plus + 1) : null;
}

/** 각인석 합성 재료 수 (같은 등급 3개) */
export const ENGRAVE_FUSE_COUNT: number = W.engraveFuse.count;
/** 그 등급 각인석 합성 정보 (전설 = 윗등급 없음 null): 성공 확률 · 골드 · 나오는 등급 */
export function engraveFuseInfo(grade: GearGrade): { chance: number; gold: number; to: GearGrade } | null {
  const i = GEAR_GRADES.indexOf(grade);
  const to = GEAR_GRADES[i + 1];
  if (i < 0 || !to) return null;
  return { chance: W.engraveFuse.chance[i] ?? 0, gold: W.engraveFuse.gold[i] ?? 0, to };
}
/** 합성 재료가 맞나: 같은 등급 각인석 ENGRAVE_FUSE_COUNT 개(효과는 달라도 됨) · 강화 0 · 전설 아님. 맞으면 그 등급 */
export function engraveFuseGrade(mats: readonly string[]): GearGrade | null {
  if (mats.length !== ENGRAVE_FUSE_COUNT) return null;
  const ps = mats.map(parseEngraveId);
  const g = ps[0]?.grade;
  if (!g || !ps.every((p) => p !== null && p.grade === g && p.plus === 0) || !engraveFuseInfo(g)) return null;
  return g;
}
/** 합성 굴림 (C.796 — 사용자 2026-12-10 "아래등급 각인석 3개 합성하면 확률로 윗등급 각인석 뜸"): 성공 = 윗등급 각인석 1개(효과 = 재료 셋 중 하나 — 셋이 같으면 그 효과),
 *  실패 = 재료 셋 중 하나만 돌아온다(provisional). 재료가 안 맞으면 null */
export function rollEngraveFuse(mats: readonly string[], rand: () => number): { success: boolean; out: string } | null {
  const g = engraveFuseGrade(mats);
  const info = g ? engraveFuseInfo(g) : null;
  if (!g || !info) return null;
  const success = rand() < info.chance;
  const pick = mats[Math.min(mats.length - 1, Math.floor(rand() * mats.length))]!;
  return { success, out: success ? engraveId(parseEngraveId(pick)!.effect, info.to) : pick };
}

const clampLevel = (v: unknown, max: number = W.maxLevel): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
/** 옛 10강 시절(형식 126 전) 단계 → 지금 단계 배율 (C.748, GDD 9-1 v6.478 100강) */
export const WEAPON_LEVEL_SCALE_126 = 10;
/** 옛 10강 시절의 최대·각인 칸 단계 (형식 104 옛 무기 변환은 이 값으로 옛 단계를 만들고, 형식 126 변환이 ×10 한다) */
const OLD_MAX = 10;
const OLD_SLOT_LEVELS: readonly number[] = [1, 5, 10];

/** 저장된 무기 정리: 부위 3개 단계 0~최대, 각인 칸 = 늘 ENGRAVE_SLOTS 칸(모르는 각인석은 빈 칸). 옛 각인 부위 단계(parts.engrave)는 읽지 않는다(변환 SAVE_MIGRATIONS[131] 이 재화로 돌려줌).
 *  옛 모양(형식 104 { level, engraves })이 오면 옛 무기 변환(legacyWeapon)으로 — 넘친 각인석은 버리지 않게 변환(SAVE_MIGRATIONS[104])이 먼저 가방으로 돌린다 */
export function sanitizeWeapon(raw: unknown): WeaponState {
  let r = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  if (!isRec(r.parts) && 'level' in r) r = scaleWeaponLevels(legacyWeapon(r).weapon, WEAPON_LEVEL_SCALE_126) as unknown as Record<string, unknown>; // 변환을 건너뛴 옛 모양 = 옛 단계 → 지금 단계
  const pr = isRec(r.parts) ? r.parts : {};
  const parts = Object.fromEntries(WEAPON_PARTS.map((p) => [p, clampLevel(pr[p])])) as Record<WeaponPart, number>;
  const src = Array.isArray(r.engraves) ? r.engraves : [];
  const engraves = Array.from({ length: ENGRAVE_SLOTS }, (_, i) => (isEngraveId(src[i]) ? (src[i] as string) : null));
  return { parts, engraves };
}

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 옛 무기(형식 104 { level, engraves }) → 부위 4개 (GDD 9-1 v6.297 ④): 옛 강화 단계 → 칼날, 박혀 있던 각인석 → 각인 부위 칸(앞에서부터 채움),
 *  각인 부위 단계 = 박힌 수만큼 칸을 여는 최소 단계(slotLevels), 칸보다 많으면 남는 것은 overflow(가방으로). 손잡이·코등이 = 0 */
export function legacyWeapon(raw: Record<string, unknown>): { weapon: OldWeaponState; overflow: string[] } {
  // 옛 10강 단계로 만든다 (C.748: 형식 126 변환이 뒤에서 ×10)
  const blade = clampLevel(raw.level, OLD_MAX);
  const stones = (Array.isArray(raw.engraves) ? raw.engraves : []).filter(isEngraveId) as string[];
  const keep = stones.slice(0, OLD_SLOT_LEVELS.length);
  const engrave = keep.length > 0 ? OLD_SLOT_LEVELS[keep.length - 1]! : 0;
  const weapon: OldWeaponState = { parts: { handle: 0, guard: 0, blade, engrave }, engraves: [] };
  weapon.engraves = Array.from({ length: OLD_SLOT_LEVELS.filter((l) => engrave >= l).length }, (_, i) => keep[i] ?? null);
  return { weapon, overflow: stones.slice(keep.length) };
}

/** 부위 단계 × k (형식 126 → 127, C.748 100강: 옛 +n = 새 +10n — 효과·각인 칸이 같은 자리). 각인 칸 배열은 그대로(열린 칸 수가 같다) */
export function scaleWeaponLevels(w: OldWeaponState, k: number): OldWeaponState {
  return { parts: Object.fromEntries(WEAPON_SPOTS.map((p) => [p, clampLevel(w.parts[p] * k)])) as Record<WeaponSpot, number>, engraves: [...w.engraves] };
}

/** 0 → level 누적 비용 (C.748 100강 — 단계 비용이 다음 단계에 비례하는 곡선, 0→maxLevel 합 = costTotal): round(총비용 × n(n+1)/2 ÷ (max(max+1)/2)) */
export function weaponCostTo(level: number): { gold: number; stones: number } {
  const n = Math.max(0, Math.min(W.maxLevel, Math.floor(level)));
  const f = (n * (n + 1)) / (W.maxLevel * (W.maxLevel + 1));
  return { gold: Math.round(W.costTotal.gold * f), stones: Math.round(W.costTotal.stones * f) };
}

/** 부위 하나의 다음 강화 비용 (최대면 null): 누적 비용의 차이 (네 부위 같은 식 — 총합이 정확히 costTotal, 앞 단계 제련석 0 인 칸 있음) */
export function weaponEnhanceCost(level: number): { gold: number; stones: number } | null {
  if (level >= W.maxLevel) return null;
  const a = weaponCostTo(level), b = weaponCostTo(level + 1);
  return { gold: b.gold - a.gold, stones: b.stones - a.stones };
}

/** from → to 누적 비용 (일괄 강화, GDD 9-1 v6.504): weaponEnhanceCost 를 from..to-1 한 번씩 더한 것과 같다(누적 비용의 차이 — 망원 합). to ≤ from 이면 0 */
export function weaponCostBetween(from: number, to: number): { gold: number; stones: number } {
  if (to <= from) return { gold: 0, stones: 0 };
  const a = weaponCostTo(from), b = weaponCostTo(to);
  return { gold: b.gold - a.gold, stones: b.stones - a.stones };
}

/** 가진 골드·재료로 갈 수 있는 최고 단계 (일괄 강화 상한, 종족 무관): level 부터 +1 씩, 누적 비용이 가진 것 안인 데까지 · 최대 maxLevel. 한 단계도 못 가면 level 그대로 */
export function weaponMaxReachable(level: number, have: { gold: number; stones: number }): number {
  let t = Math.max(0, Math.floor(level));
  while (t < W.maxLevel) {
    const c = weaponCostBetween(level, t + 1);
    if (c.gold > have.gold || c.stones > have.stones) break;
    t++;
  }
  return t;
}

export type WeaponStatLine = Partial<Record<'aspd' | 'bspd' | 'blockShare' | 'damage', number>>;
type EvoRef = { tierIndex: number; formId: string | null };

/** 부위 하나의 효과 줄 (level = 미리보기 단계, GDD 9-1 v6.376 사용자 2026-12-05 "무기 강화는 손잡이=공속, 블속, 코등이 물마크확, 칼날=물마뎀 강화로 ㄱㄱ"):
 *  손잡이 = 공격속도·블록속도 각각 round(기준 능력치 × speedPerLevel × 단계) — 노력치 밖 몫(장비와 같이 gearSpeedStats, GDD 7절 v6.373 0.3초·1초 끝) ·
 *  코등이 = 메인 블록 확률 +blockSharePerLevel × 단계(다른 칸 몫 → 메인 블록 몫, 장비·특성과 같은 합계 칸 — GDD 7-6 v6.380 사용자 "장착한 블록 확률 증가 … 코등이도 효과 이거로 바꾸고") ·
 *  칼날 = 내 피해 +damagePerLevel × 단계(물리·특수 피해 모두 — 내 공격 피해 배율) */
export function weaponPartStats(part: WeaponPart, level: number, evo: EvoRef, factionId: string): WeaponStatLine {
  void factionId;
  const n = clampLevel(level);
  if (n <= 0) return {};
  if (part === 'handle') {
    const v = Math.max(1, Math.round(refStatOf(Math.max(0, evo.tierIndex)) * W.speedPerLevel * n));
    return { aspd: v, bspd: v };
  }
  if (part === 'guard') return { blockShare: Math.round(W.blockSharePerLevel * n * 10000) / 10000 };
  if (part === 'blade') return { damage: Math.round(W.damagePerLevel * n * 10000) / 10000 };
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

/** 전투 합계에 넣을 무기 몫 (gear carryOfItems 에 장비와 같이 넘긴다): 한 줄 = 손잡이 속도 + 코등이 장착 블록 몫 + 칼날 피해 배율 + 박은 각인석(속도·힘·지능 = 능력치, 블록 = 장착 블록 몫, 속성 = ownElement %) */
export function weaponCarryItems(w: WeaponState, evo: EvoRef, factionId: string): CarrySource[] {
  const { damage, blockShare, ...st } = weaponStats(w, evo, factionId);
  const stats: CarrySource['stats'] = { ...st };
  let share = blockShare ?? 0;
  let element = 0;
  const fx: UniqueFx[] = [];
  for (const id of w.engraves) {
    const p = id ? parseEngraveId(id) : null;
    if (!p || !id) continue;
    const v = engraveValue(id);
    const f = engraveFx(id);
    if (f) fx.push(f);
    else if (p.effect === 'blockShare') share += v;
    else if (p.effect === 'element') element += v;
    else stats[p.effect as 'aspd' | 'bspd' | 'atk' | 'int'] = (stats[p.effect as 'aspd' | 'bspd' | 'atk' | 'int'] ?? 0) + v;
  }
  if (!Object.values(stats).some((v) => v) && !damage && !share && !element && !fx.length) return [];
  return [{ stats, flat: true, plus: 0, special: null, ...(damage ? { damage } : {}), ...(share ? { blockShare: Math.round(share * 10000) / 10000 } : {}), ...(element ? { ownElement: element } : {}), ...(fx.length ? { fx } : {}) }];
}

/** 각인석 등급 굴림용 — 장비 등급표(gear.dropGrades)를 그대로 쓰고 효과는 모두 고르게 */
export function rollEngrave(grade: GearGrade, rand: () => number): string {
  const e = ENGRAVE_EFFECTS[Math.min(ENGRAVE_EFFECTS.length - 1, Math.floor(rand() * ENGRAVE_EFFECTS.length))]!;
  return engraveId(e, grade);
}
