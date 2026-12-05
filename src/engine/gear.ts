// 장비 (GDD 91장 v5.187 확정, C.150 가칭·provisional): 칸 5개(무기·방어구·신발·장신구 1·2), 등급 4(노말·레어·영웅·전설), 골드 강화 +1~+5(실패 없음).
// 종족 무관 — 칸 이름은 종족 설정 gearSlotNames, 수치는 balance.ts provisional.gear. 진화·환생·트랙 바꿈에도 그대로(세이브 shared.gear, 공용 보관함).
// 여기는 상태·굴림·효과 계산만 — 세이브 기록·런 로그는 game.ts·inventory.ts·shop.ts 가 한다.
import { BALANCE } from '../config/balance';
import { STAT_IDS, type StatId, type Stats } from '../data/schema';
import {
  GEAR_GRADES, GEAR_ITEM_KINDS, GEAR_KINDS, GEAR_LEGEND_KINDS, isGearItemKind, GEAR_SLOT_KIND, GEAR_SLOTS, GEAR_SPECIALS, getGearLegend, getGearSpecial, isGearGrade, isGearKind, isGearSlot, legendsOfKind, slotsForKind,
  type GearGrade, type GearKind, type GearLegendDef, type GearSlot, type GearSpecialEffect,
} from '../data/gear';
import type { CombatParams } from './combat/combat';
import { refStatOf } from './evolution/evolution';

const GX = BALANCE.provisional.gear;
const STAR_MAX = BALANCE.provisional.stats.tierTotals.length;

/** 장비 능력치 줄 키: 능력치 7종 + 치명(확률) */
export type GearStat = StatId | 'crit';
const GEAR_STATS: readonly GearStat[] = [...STAT_IDS, 'crit'];

/** 장비 한 개 (만들 때 굴린 값이 고정된다). plus = 강화 단계 */
export interface GearItem {
  uid: string;
  kind: GearKind;
  grade: GearGrade;
  /** 얻은 원정 ★ (값의 바탕 = 그 ★ 기준 능력치) */
  star: number;
  /** 강화 0 일 때의 능력치 줄 (치명은 확률 0~1) */
  stats: Partial<Record<GearStat, number>>;
  /** 특수 효과 (영웅만 — 전설 능력은 [미정], GDD 9-1 v6.268) */
  special: { id: string; value: number } | null;
  plus: number;
  gotAt: number;
  /** 고정 이름 (낡은 장비 등, GDD 243장 3). 없으면 '등급 + 종류 이름' */
  name?: string;
  /** 전설 = 이름 있는 장비 id (GDD 9-1 v6.268, gear.json legends). 이름은 데이터에서 — 전설 등급만 */
  legend?: string;
}

/** 슬롯 공유 장비 상태 (세이브 shared.gear, 형식 44) */
export interface GearState {
  items: GearItem[];
  equipped: Record<GearSlot, string | null>;
  /** 다음 uid 번호 */
  nextId: number;
}

/** 전투에 싣는 장착 장비 합계 (원정 출발 때 복사, 등급전·탑·연습은 그때그때) */
export interface GearCarry {
  stats: Partial<Record<StatId, number>>;
  crit: number;
  /** 계열 id → 그 계열 블록 피해 + 비율 */
  family: Record<string, number>;
  elite: number;
  critDamage: number;
  shield: number;
  /** 내 피해 + 비율 (고유 무기 칼날, GDD 9-1 v6.376) — 물리·특수 모두. 옛 원정 중간 저장엔 없음(= 0) */
  damage?: number;
  /** 장착 블록 몫 보정 합 (GDD 7-6 v6.380: 기본 공격 블록 몫 → 장착 블록 몫, %p) — 원천 합산(지금 = 무기 코등이, 장비 옵션·특성도 이 칸). 옛 저장엔 없음 = 0 */
  blockShare?: number;
  /** 전투 [장비] 버튼 발동 효과 (GDD 105장 수정 4): 칸 순서로 첫 발동 장비 하나. 없으면 null */
  active: { id: string; effect: 'activeShield' | 'activeBurst'; value: number } | null;
}

/** 새로 굴린 장비 (uid 없음 — 보관함에 넣을 때 붙는다) */
export type GearRoll = Omit<GearItem, 'uid' | 'plus' | 'gotAt'>;

export function newGearState(): GearState {
  return { items: [], equipped: { weapon: null, armor: null, shoes: null, acc1: null, acc2: null, acc3: null }, nextId: 1 };
}

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const clampStar = (v: unknown): number => Math.min(STAR_MAX, Math.max(1, nonNeg(v) || 1));

/** 저장된 장비 상태 정리: 모르는 종류·깨진 값은 버리고, 없는 장비·칸에 안 맞는 장비를 낀 칸은 비운다 */
export function sanitizeGear(raw: unknown): GearState {
  const r = isRec(raw) ? raw : {};
  const out = newGearState();
  const seen = new Set<string>();
  for (const v of Array.isArray(r.items) ? r.items : []) {
    // 아이템이 아닌 종류(무기 — GDD 9-1 v6.269 고유 무기)는 버린다: 옛 무기 아이템은 형식 103 → 104 변환이 골드로 바꿔 둔다
    if (!isRec(v) || typeof v.uid !== 'string' || seen.has(v.uid) || !isGearKind(v.kind) || !isGearItemKind(v.kind) || !isGearGrade(v.grade)) continue;
    const stats: Partial<Record<GearStat, number>> = {};
    if (isRec(v.stats)) for (const k of GEAR_STATS) {
      const n = v.stats[k];
      if (typeof n === 'number' && Number.isFinite(n) && n > 0) stats[k] = n;
    }
    const sp = isRec(v.special) && typeof v.special.id === 'string' && getGearSpecial(v.special.id) && typeof v.special.value === 'number' && Number.isFinite(v.special.value)
      ? { id: v.special.id, value: v.special.value } : null;
    seen.add(v.uid);
    const lg = v.grade === 'legendary' && typeof v.legend === 'string' ? getGearLegend(v.legend) : undefined;
    out.items.push({
      uid: v.uid, kind: v.kind, grade: v.grade, star: clampStar(v.star), stats, special: sp, plus: Math.min(GX.maxPlus, nonNeg(v.plus)), gotAt: nonNeg(v.gotAt),
      ...(typeof v.name === 'string' && v.name.length > 0 ? { name: v.name.slice(0, 20) } : {}),
      ...(lg && lg.kind === v.kind ? { legend: lg.id } : {}),
    });
    if (out.items.length >= GX.cap) break;
  }
  const eq = isRec(r.equipped) ? r.equipped : {};
  const used = new Set<string>();
  for (const s of GEAR_SLOTS) {
    const uid = eq[s];
    const it = typeof uid === 'string' ? out.items.find((i) => i.uid === uid) : undefined;
    if (it && it.kind === GEAR_SLOT_KIND[s] && !used.has(it.uid)) {
      out.equipped[s] = it.uid;
      used.add(it.uid);
    }
  }
  const maxNum = Math.max(0, ...out.items.map((i) => Number(i.uid.replace(/^g/, '')) || 0));
  out.nextId = Math.max(nonNeg(r.nextId), maxNum + 1, 1);
  return out;
}

const pickOf = <T>(list: readonly T[], rand: () => number): T => list[Math.min(list.length - 1, Math.floor(rand() * list.length))]!;

/** 등급 굴림: 가중표(%) */
export function rollGrade(weights: Record<string, number>, rand: () => number): GearGrade {
  const total = GEAR_GRADES.reduce((a, g) => a + (weights[g] ?? 0), 0);
  let r = rand() * total;
  for (const g of GEAR_GRADES) {
    const w = weights[g] ?? 0;
    if (r < w) return g;
    r -= w;
  }
  return 'normal';
}

/** 능력치 한 줄 값 (강화 0): ★ 기준 능력치 × 등급 비율 × 종류 가중. 치명 줄은 등급 확률 */
export function gearLineValue(kind: GearKind, grade: GearGrade, star: number, stat: GearStat): number {
  if (stat === 'crit') return GX.critLine[grade]!;
  return Math.max(1, Math.round(refStatOf(clampStar(star) - 1) * GX.lineFrac[grade]! * GX.kinds[kind]!.weight));
}

/** 특수 효과 값 (영웅 = [0], 전설 = [1]). 노말·레어는 없음 */
export function specialValue(effect: GearSpecialEffect, grade: GearGrade): number {
  const row = GX.special[effect];
  return row ? (grade === 'legendary' ? row[1] : row[0]) : 0;
}

/** 전설(이름 장비) 하나의 굴림 값: 데이터의 능력치 줄 × 전설 등급 비율, 특수 효과 없음(능력 [미정], GDD 9-1 v6.268) */
export function legendRoll(def: GearLegendDef, star: number): GearRoll {
  const st = clampStar(star);
  const stats: Partial<Record<GearStat, number>> = {};
  for (const k of def.stats) stats[k as GearStat] = gearLineValue(def.kind, 'legendary', st, k as GearStat);
  return { kind: def.kind, grade: 'legendary', star: st, stats, special: null, legend: def.id };
}

/** 전설이 뽑혔을 때 (GDD 9-1 v6.268·v6.269): 그 종류의 이름 장비 중 무작위. 이름 장비가 없는 종류(무기 — 고유 무기 개편 전까지 남은 무기 아이템)면 이름 장비가 있는 종류 중에서 다시 뽑는다(provisional) */
export function pickLegend(kind: GearKind | undefined, rand: () => number): GearLegendDef | null {
  if (GEAR_LEGEND_KINDS.length === 0) return null;
  const k = kind && legendsOfKind(kind).length > 0 ? kind : pickOf(GEAR_LEGEND_KINDS, rand);
  return pickOf(legendsOfKind(k), rand);
}

/** 장비 하나를 굴린다: 종류(없으면 무작위)·등급·★. 장신구 줄 수 1~2, 영웅은 특수 효과 1줄. 전설 = 이름 장비(legend 를 주면 그것) */
export function rollGear(o: { kind?: GearKind; grade: GearGrade; star: number; legend?: string }, rand: () => number): GearRoll {
  if (o.grade === 'legendary') {
    const fixed = o.legend ? getGearLegend(o.legend) : undefined;
    const def = fixed ?? pickLegend(o.kind ?? pickOf(GEAR_ITEM_KINDS, rand), rand);
    if (def) return legendRoll(def, o.star);
  }
  // 종류 = 아이템 종류 중(무기는 고유 무기라 아이템이 아님 — GDD 9-1 v6.269). 무기를 주면 그대로(옛 세이브 변환·밸런스 계산용)
  const kind = o.kind ?? pickOf(GEAR_ITEM_KINDS, rand);
  const star = clampStar(o.star);
  const K = GX.kinds[kind]!;
  const [lo, hi] = K.lines;
  const n = lo + Math.min(hi - lo, Math.floor(rand() * (hi - lo + 1)));
  const pool = [...K.pool] as GearStat[];
  const stats: Partial<Record<GearStat, number>> = {};
  for (let i = 0; i < n && pool.length > 0; i++) {
    const at = Math.min(pool.length - 1, Math.floor(rand() * pool.length));
    const stat = pool.splice(at, 1)[0]!;
    stats[stat] = gearLineValue(kind, o.grade, star, stat);
  }
  let special: GearRoll['special'] = null;
  if (o.grade === 'epic') {
    const def = pickOf(GEAR_SPECIALS, rand);
    special = { id: def.id, value: specialValue(def.effect, o.grade) };
  }
  return { kind, grade: o.grade, star, stats, special };
}

/** 옛 전설(이름 없는 '전설 + 종류', GDD 9-1 v6.268 이전) 한 개를 새 규칙으로 바꾼다 (세이브 형식 102 → 103 · 원정 중간 저장 드롭도).
 *  같은 종류 이름 장비가 있으면 그 중 무작위(능력치 줄은 그 이름 장비 것으로 다시 — ★ 그대로), 없으면(무기) 같은 종류 영웅으로 다시 굴림(provisional — 무기 아이템 → 골드는 고유 무기 개편 때).
 *  uid·강화(plus)·얻은 때·착용 칸은 손대지 않는다. 바꿨으면 true. 이미 이름 장비이거나 전설이 아니면 그대로 */
export function convertOldLegendary(rec: Record<string, unknown>, rand: () => number): boolean {
  if (rec.grade !== 'legendary' || !isGearKind(rec.kind)) return false;
  if (typeof rec.legend === 'string' && getGearLegend(rec.legend)?.kind === rec.kind) return false;
  const star = clampStar(rec.star);
  const pool = legendsOfKind(rec.kind);
  const roll = pool.length > 0 ? legendRoll(pickOf(pool, rand), star) : rollGear({ kind: rec.kind, grade: 'epic', star }, rand);
  rec.kind = roll.kind;
  rec.grade = roll.grade;
  rec.star = roll.star;
  rec.stats = { ...roll.stats };
  rec.special = roll.special ? { ...roll.special } : null;
  if (roll.legend) rec.legend = roll.legend;
  else delete rec.legend;
  return true;
}

/** 강화 배율: 1 + plusStep × 단계 */
export function plusMult(plus: number): number {
  return 1 + GX.plusStep * Math.max(0, Math.min(GX.maxPlus, plus));
}

/** 강화가 입혀진 능력치 줄. 치명은 확률 그대로 곱, 나머지는 반올림하되 단계마다 최소 +1 (작은 값이 반올림으로 안 오르는 것을 막는다). plus 를 주면 그 단계로 셈한다(미리보기) */
export function gearStatsOf(it: Pick<GearItem, 'stats' | 'plus'>, plus = it.plus): Partial<Record<GearStat, number>> {
  const out: Partial<Record<GearStat, number>> = {};
  const n = Math.max(0, Math.min(GX.maxPlus, plus));
  const k = plusMult(n);
  for (const s of GEAR_STATS) {
    const v = it.stats[s];
    if (v === undefined) continue;
    out[s] = s === 'crit' ? Math.round(v * k * 10000) / 10000 : Math.max(Math.round(v * k), v + n);
  }
  return out;
}

/** 다음 강화 비용 (최대면 null) */
export function enhanceCost(it: Pick<GearItem, 'grade' | 'plus'>): number | null {
  return it.plus >= GX.maxPlus ? null : GX.enhanceCost[it.grade]! * (it.plus + 1);
}

/** 판매 골드 */
export function sellGold(it: Pick<GearItem, 'grade'>): number {
  return GX.sellGold[it.grade]!;
}

export function findGear(state: GearState, uid: string): GearItem | undefined {
  return state.items.find((i) => i.uid === uid);
}

/** 이 장비를 낀 칸 (안 꼈으면 null) */
export function equippedSlotOf(state: GearState, uid: string): GearSlot | null {
  return GEAR_SLOTS.find((s) => state.equipped[s] === uid) ?? null;
}

/** 보관함이 가득 찼나 */
export function gearFull(state: GearState): boolean {
  return state.items.length >= GX.cap;
}

/** 보관함에 넣는다. 가득이면 null (부르는 쪽이 골드로 바꾼다) */
export function grantGear(state: GearState, roll: GearRoll, at: number): GearItem | null {
  if (gearFull(state)) return null;
  const it: GearItem = { ...roll, stats: { ...roll.stats }, special: roll.special ? { ...roll.special } : null, uid: `g${state.nextId++}`, plus: 0, gotAt: at };
  state.items.push(it);
  return it;
}

/** 끼운다. slot 을 안 주면 그 종류의 빈 칸(없으면 첫 칸). 다른 칸에 끼워져 있으면 옮긴다. 성공하면 끼운 칸 */
export function equipGear(state: GearState, uid: string, slot?: GearSlot): GearSlot | null {
  const it = findGear(state, uid);
  if (!it) return null;
  const slots = slotsForKind(it.kind);
  const to = slot ?? slots.find((s) => state.equipped[s] === null) ?? slots[0]!;
  if (!isGearSlot(to) || GEAR_SLOT_KIND[to] !== it.kind) return null;
  if (state.equipped[to] === uid) return null;
  const from = equippedSlotOf(state, uid);
  if (from) state.equipped[from] = null;
  state.equipped[to] = uid;
  return to;
}

/** 칸을 비운다. 비어 있었으면 false */
export function unequipGear(state: GearState, slot: GearSlot): boolean {
  if (!state.equipped[slot]) return false;
  state.equipped[slot] = null;
  return true;
}

/** 강화 +1 (돈 확인은 부르는 쪽). 최대면 null, 성공하면 새 단계 */
export function enhanceGear(state: GearState, uid: string): number | null {
  const it = findGear(state, uid);
  if (!it || it.plus >= GX.maxPlus) return null;
  it.plus++;
  return it.plus;
}

/** 판다 (낀 장비는 못 판다). 성공하면 받은 골드 */
export function sellGearItem(state: GearState, uid: string): number | null {
  const at = state.items.findIndex((i) => i.uid === uid);
  if (at < 0 || equippedSlotOf(state, uid)) return null;
  const [it] = state.items.splice(at, 1);
  return sellGold(it!);
}

/** 빈 합계 */
export function emptyCarry(): GearCarry {
  return { stats: {}, crit: 0, family: {}, elite: 0, critDamage: 0, shield: 0, damage: 0, blockShare: 0, active: null };
}

/** 합계에 넣는 한 줄 = 장비(능력치·강화·특수 효과) + 고유 무기 칼날의 피해 배율(damage, GDD 9-1 v6.376) */
export type CarryItem = Pick<GearItem, 'stats' | 'plus' | 'special'> & { damage?: number; blockShare?: number };

/** 장비 목록 → 전투 합계 */
export function carryOfItems(items: readonly CarryItem[]): GearCarry {
  const c = emptyCarry();
  for (const it of items) {
    if (it.damage) c.damage = (c.damage ?? 0) + it.damage;
    if (it.blockShare) c.blockShare = (c.blockShare ?? 0) + it.blockShare;
    const st = gearStatsOf(it);
    for (const s of STAT_IDS) if (st[s]) c.stats[s] = (c.stats[s] ?? 0) + st[s]!;
    if (st.crit) c.crit += st.crit;
    const def = it.special ? getGearSpecial(it.special.id) : undefined;
    if (!def || !it.special) continue;
    if (def.effect === 'family' && def.family) c.family[def.family] = (c.family[def.family] ?? 0) + it.special.value;
    else if (def.effect === 'elite') c.elite += it.special.value;
    else if (def.effect === 'critDamage') c.critDamage += it.special.value;
    else if (def.effect === 'shield') c.shield += it.special.value;
    else if ((def.effect === 'activeShield' || def.effect === 'activeBurst') && !c.active) c.active = { id: def.id, effect: def.effect, value: it.special.value };
  }
  return c;
}

/** 지금 낀 장비 합계 (없으면 null — 전투에 아무것도 안 싣는다) */
export function gearCarry(state: GearState): GearCarry | null {
  const items = GEAR_SLOTS.map((s) => state.equipped[s]).filter((u): u is string => u !== null).map((u) => findGear(state, u)).filter((i): i is GearItem => i !== undefined);
  return items.length > 0 ? carryOfItems(items) : null;
}

/** 전투 파라미터에 장비를 싣는다 (applyEvolutionToParams 뒤): 능력치 더함 · 치명 확률 더함 · 계열 블록 피해 · 치명 피해 · 시작 보호막.
 *  strong = 강적·보스 상대(특수 효과 elite). carry 가 없으면 그대로 */
export function applyGearToParams(params: Partial<CombatParams>, carry: GearCarry | null | undefined, strong = false): void {
  if (!carry) return;
  const CX = BALANCE.provisional.combat;
  if (params.playerStats) {
    const st: Stats = { ...params.playerStats };
    for (const s of STAT_IDS) if (carry.stats[s]) st[s] += carry.stats[s]!;
    params.playerStats = st;
    // 속도 두 단계 (GDD 7절 v6.373): 장비 속도 능력치는 노력치 밖 몫 — 몸 능력치 곡선 끝(0.5초·1.7초)을 넘을 수 있다
    const g = params.gearSpeedStats ?? { aspd: 0, bspd: 0 };
    params.gearSpeedStats = { aspd: g.aspd + (carry.stats.aspd ?? 0), bspd: g.bspd + (carry.stats.bspd ?? 0) };
  }
  if (carry.crit > 0) {
    params.critChance = (params.critChance ?? CX.critChance) + carry.crit;
    params.blockCritChance = (params.blockCritChance ?? CX.blockCritChance) + carry.crit; // 치명 두 값 (C.220): 장비 치명은 둘 다
  }
  if (carry.critDamage > 0) params.critMultiplier = (params.critMultiplier ?? CX.critMultiplier) + carry.critDamage;
  if (carry.shield > 0) params.startShieldFraction = (params.startShieldFraction ?? 0) + carry.shield;
  const a = carry.active;
  if (a) params.activeGear = a.effect === 'activeShield' ? { id: a.id, effect: 'shield', seconds: GX.activeShieldSeconds, reduction: a.value } : { id: a.id, effect: 'burst', powerInAttacks: a.value };
  if ((carry.blockShare ?? 0) > 0) params.equippedBlockShareBonus = (params.equippedBlockShareBonus ?? 0) + carry.blockShare!; // 장착 블록 몫 보정 (GDD 7-6 v6.380)
  if ((carry.damage ?? 0) > 0) params.playerPowerMultiplier = (params.playerPowerMultiplier ?? 1) * (1 + carry.damage!); // 무기 칼날 = 내 피해 + (물리·특수, GDD 9-1 v6.376)
  if (strong && carry.elite > 0) params.playerPowerMultiplier = (params.playerPowerMultiplier ?? 1) * (1 + carry.elite);
  if (params.families) {
    const fams = { ...params.families };
    for (const [f, v] of Object.entries(carry.family)) {
      const fam = fams[f];
      if (fam && v > 0) fams[f] = { tiers: fam.tiers.map((t) => ({ ...t, multiplier: t.multiplier * (1 + v) })) };
    }
    params.families = fams;
  }
}

/** 그 단계 평균 장비 (balance:check 참고 줄, GDD 91장 7번 → 241-D 2 장신구 3칸): 아이템 5칸 refLoadout 등급·강화, ★ = 권장(단계 + 1). 장신구 = 정신력 + 치명. 특수 효과 없음(레어).
 *  무기 몫 = 고유 무기 부위 셋을 weapon.refLevel 단계씩(GDD 9-1 v6.376): 손잡이 공격속도·블록속도 · 코등이 장착 블록 몫 · 칼날 내 피해 %. 각인석 없음(레어 줄에 특수 효과 없음과 같게) */
export function referenceLoadout(tierIndex: number): GearCarry {
  const star = Math.min(STAR_MAX, tierIndex + 1);
  const grade = GX.refLoadout.grade as GearGrade;
  const mk = (kind: GearKind, stats: GearStat[]) => ({ stats: Object.fromEntries(stats.map((s) => [s, gearLineValue(kind, grade, star, s)])), plus: GX.refLoadout.plus, special: null });
  const W = BALANCE.provisional.weapon;
  const ref = refStatOf(Math.max(0, tierIndex));
  const speed = Math.max(1, Math.round(ref * W.speedPerLevel * W.refLevel));
  const wr = BALANCE.provisional.unlocks.weapon;
  const weaponOn = 'tierIndex' in wr && tierIndex >= wr.tierIndex; // 무기는 4단계부터 (GDD 9-1 v6.298) — 그 전 단계 봇은 무기 몫 0
  const weaponLine: CarryItem = { stats: weaponOn ? { aspd: speed, bspd: speed } : {}, plus: 0, special: null, ...(weaponOn ? { damage: W.damagePerLevel * W.refLevel, blockShare: W.blockSharePerLevel * W.refLevel } : {}) };
  return carryOfItems([weaponLine, mk('armor', ['hp', 'def']), mk('shoes', ['aspd']), mk('accessory', ['spr', 'crit']), mk('accessory', ['spr', 'crit']), mk('accessory', ['spr', 'crit'])]);
}

/** 장비 세기 점수 (GDD 108장 4번 자동 착용 비교, C.179 provisional): 능력치 줄을 '그 줄의 노말 ★1 값' 몇 배인지로 더한다(종류가 달라도 같은 눈금).
 *  특수 효과는 줄 하나로 친다. 같은 종류끼리만 비교한다 */
export function gearScore(it: Pick<GearItem, 'kind' | 'stats' | 'plus' | 'special'>): number {
  const st = gearStatsOf(it);
  let s = 0;
  for (const k of GEAR_STATS) {
    const v = st[k];
    if (v) s += v / gearLineValue(it.kind, 'normal', 1, k);
  }
  return s + (it.special ? 1 : 0);
}

/** 자동 착용 계획 (GDD 108장 4번): 빈 칸은 가장 센 것, 찬 칸은 더 센 것이 있을 때만 바꾼다. 같은 장비를 두 칸에 쓰지 않는다. [칸, uid] 목록 */
export function autoEquipPlan(state: GearState): [GearSlot, string][] {
  const out: [GearSlot, string][] = [];
  const used = new Set(GEAR_SLOTS.map((s) => state.equipped[s]).filter((u): u is string => u !== null));
  for (const s of GEAR_SLOTS) {
    const cur = state.equipped[s] ? findGear(state, state.equipped[s]!) : undefined;
    const best = state.items.filter((i) => i.kind === GEAR_SLOT_KIND[s] && !used.has(i.uid)).sort((a, b) => gearScore(b) - gearScore(a))[0];
    if (!best || (cur && gearScore(best) <= gearScore(cur))) continue;
    used.add(best.uid);
    out.push([s, best.uid]);
  }
  return out;
}
