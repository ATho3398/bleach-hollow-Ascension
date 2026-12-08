// 장비 (GDD 9-1 v6.384 장비 개편 1차, 사용자 2026-12-05 — 수치 provisional): 칸 = 방어구·장신구 1·2·3(신발 삭제, 무기는 고유 무기).
// 노말~영웅 = 방어구 5종(물방·마방·양방·최대 체력·회피, 레어부터 체력 줄)·장신구 옵션 1줄, 특수 효과·강화 없음.
// 전설 = 이름 장비(제작으로만 — 대장장이는 2차): 기본 옵션 + 전설 특화 옵션(미구현) + 랜덤 옵션 1줄, 강화 +1~+5(골드 — 재료 강화는 2차).
// 종족 무관 — 칸 이름은 종족 설정 gearSlotNames, 수치는 balance.ts provisional.gear. 진화·환생·트랙 바꿈에도 그대로(세이브 shared.gear, 공용 보관함).
// 여기는 상태·굴림·효과 계산만 — 세이브 기록·런 로그는 game.ts·inventory.ts·shop.ts 가 한다.
import { BALANCE } from '../config/balance';
import { STAT_IDS, type StatId, type Stats } from '../data/schema';
import { NORMAL_ELEMENT, PLAYER_ELEMENT_IDS } from '../data/elements';
import {
  ARMOR_TYPES, GEAR_GRADES, GEAR_ITEM_KINDS, GEAR_SLOT_KIND, GEAR_SLOTS, getGearLegend, getGearSpecial, isGearGrade, isGearItemKind, isGearKind, isGearSlot, legendsOfKind, slotsForKind,
  type ArmorType, type GearGrade, type GearKind, type GearLegendDef, type GearSlot,
} from '../data/gear';
import type { CombatParams } from './combat/combat';
import { refStatOf } from './evolution/evolution';
import { createRng, nextFloat } from './rng';

const GX = BALANCE.provisional.gear;
const STAR_MAX = BALANCE.provisional.stats.tierTotals.length;

/** 장비 옵션에 붙는 능력치 5종 (속도는 무기 손잡이 몫 — 장신구 '각 스텟'에서 뺌, 기획 초안 3-1) */
export const GEAR_OPTION_STATS = ['hp', 'atk', 'int', 'def', 'spr'] as const satisfies readonly StatId[];
/** 속성 피해 옵션이 붙는 속성 = 전투 속성 피해 칸 8종(노멀·물·불·흙·뇌·혈·독·허무 — GDD 7-5 v6.395, 사용자 2026-12-07 "혈독허랑 요일던전은 추천대로해") */
export const GEAR_ELEMENT_IDS: readonly string[] = PLAYER_ELEMENT_IDS;

/** 장비 줄 키: 능력치 7종 · crit 치명 확률 · dodge 회피 · block 장착한 블록 등장 확률 · taken 받는 피해 − · allElem 모든 속성 피해 · el:<속성> 그 속성 피해 (확률·비율은 0~1) */
export type GearStat = StatId | 'crit' | 'dodge' | 'block' | 'taken' | 'allElem' | `el:${string}`;
export const isGearStat = (k: string): k is GearStat =>
  (STAT_IDS as readonly string[]).includes(k) || k === 'crit' || k === 'dodge' || k === 'block' || k === 'taken' || k === 'allElem' || (k.startsWith('el:') && GEAR_ELEMENT_IDS.includes(k.slice(3)));
/** 정수 능력치 줄인가 (아니면 확률·비율 줄) */
export const isIntStat = (k: string): k is StatId => (STAT_IDS as readonly string[]).includes(k);

/** 장신구 옵션 (노말~영웅 1줄, 전설 랜덤 옵션 풀): 능력치 5 · 올스탯 · 속성 피해 8 · 올속성 · 장착 블록 등장 확률 · 치명 */
export const ACC_OPTIONS: readonly string[] = [...GEAR_OPTION_STATS, 'allStat', ...GEAR_ELEMENT_IDS.map((e) => `el:${e}`), 'allElem', 'block', 'crit'];
/** 전설 방어구 랜덤 옵션 풀: 체력·방어·정신력 · 회피 · 받는 피해 − */
export const LEGEND_ARMOR_RANDOM: readonly string[] = ['hp', 'def', 'spr', 'dodge', 'taken'];

type Lines = Partial<Record<GearStat, number>>;

/** 장비 한 개 (만들 때 굴린 값이 고정된다). plus = 강화 단계(전설만) */
export interface GearItem {
  uid: string;
  kind: GearKind;
  grade: GearGrade;
  /** 얻은 원정 ★ (값의 바탕 = 그 ★ 기준 능력치) */
  star: number;
  /** 옵션 종류 — 방어구 = 5종(ArmorType) · 장신구 = ACC_OPTIONS 하나. 이름('레어 물방 방어구')에 쓴다. 전설은 없음 */
  opt?: string;
  /** 강화 0 일 때의 줄 (전설 = 기본 옵션) */
  stats: Lines;
  /** 전설 랜덤 옵션 1줄 (GDD 9-1 v6.384) */
  extra?: Lines;
  plus: number;
  gotAt: number;
  /** 고정 이름 (낡은 장비 등, GDD 243장 3). 없으면 '등급 + 옵션 + 종류 이름' */
  name?: string;
  /** 전설 = 이름 있는 장비 id (gear.json legends). 이름은 데이터에서 — 전설 등급만 */
  legend?: string;
  /** 전설 공통 효과 3줄 (GDD 9-1 v6.425 — 변환·세공·강화). 있으면 stats = 이 줄들의 합(강화 입힘)으로 맞춰 두고 extra 없음·plus 0 */
  opts?: LegendOpt[];
}

/** 전설 공통 효과 한 줄: key = 효과 종류(방어구 LEGEND_ARMOR_RANDOM / 장신구 ACC_OPTIONS) · q = 세공 굴림 위치 0~1(기본 수치·색) · up = 줄 강화 0~maxUp */
export interface LegendOpt {
  key: string;
  q: number;
  up: number;
}

/** 슬롯 공유 장비 상태 (세이브 shared.gear, 형식 44) */
export interface GearState {
  items: GearItem[];
  equipped: Record<GearSlot, string | null>;
  /** 다음 uid 번호 */
  nextId: number;
}

/** 전투 합계에 넣는 한 묶음 (장비 하나·무기 몫·각인석 하나): 줄 + 강화 + 각인석 특수 효과 */
export interface CarrySource {
  stats: Lines;
  extra?: Lines;
  plus: number;
  special?: { id: string; value: number } | null;
  /** 내 피해 + 비율 (무기 칼날 — GDD 9-1 v6.376) */
  damage?: number;
  /** 장착 블록 몫 보정 (무기 코등이 — GDD 7-6 v6.384) */
  blockShare?: number;
  /** 지금 진화체 속성 칸 속성 피해 +% (무기 각인석 '속성' — GDD 9-1 v6.388) */
  ownElement?: number;
}

/** 전투에 싣는 장착 장비 합계 (원정 출발 때 복사, 등급전·탑·연습은 그때그때) */
export interface GearCarry {
  stats: Partial<Record<StatId, number>>;
  crit: number;
  /** 회피 합 (적용 때 dodgeCap 까지) */
  dodge: number;
  /** 받는 피해 −비율 */
  taken: number;
  /** 속성 id → 그 속성 피해 +비율 (allElem 은 속성마다 더해 둔다) */
  elem: Record<string, number>;
  /** 계열 id → 그 계열 블록 피해 + 비율 (무기 각인석) */
  family: Record<string, number>;
  elite: number;
  critDamage: number;
  shield: number;
  /** 내 피해 + 비율 (고유 무기 칼날, GDD 9-1 v6.376) — 물리·특수 모두. 옛 원정 중간 저장엔 없음(= 0) */
  damage?: number;
  /** 장착 블록 몫 보정 합 (GDD 7-6 v6.384: 기본 공격 블록 몫 → 장착 블록 몫, %p) — 원천 합산(무기 코등이 + 장신구 옵션 '장착한 블록 등장 확률'). 옛 저장엔 없음 = 0 */
  blockShare?: number;
  /** 지금 진화체 속성의 속성 피해 +% (각인석 '속성', GDD 9-1 v6.388) — params.playerElements 의 속성 칸(없으면 노멀)에 더한다. 옛 저장엔 없음 = 0 */
  ownElement?: number;
}

/** 새로 굴린 장비 (uid 없음 — 보관함에 넣을 때 붙는다) */
export type GearRoll = Omit<GearItem, 'uid' | 'plus' | 'gotAt'>;

export function newGearState(): GearState {
  return { items: [], equipped: { weapon: null, armor: null, acc1: null, acc2: null, acc3: null }, nextId: 1 };
}

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const clampStar = (v: unknown): number => Math.min(STAR_MAX, Math.max(1, nonNeg(v) || 1));
const linesOf = (v: unknown): Lines => {
  const out: Lines = {};
  if (isRec(v)) for (const [k, n] of Object.entries(v)) if (isGearStat(k) && typeof n === 'number' && Number.isFinite(n) && n > 0) out[k] = n;
  return out;
};
/** 장비 하나 강화 단계 상한: 없음 — 전설도 줄마다 따로 강화(GDD 9-1 v6.425 공통 효과 줄 강화). 옛 '전설 장비 +1~+10' 단계는 불러올 때 버림(마이그레이션 없음 — 사용자 2026-12-07) */
export const maxPlusOf = (_grade: GearGrade): number => 0;

/** 저장된 장비 상태 정리: 모르는 종류·깨진 값은 버리고, 없는 장비·칸에 안 맞는 장비를 낀 칸은 비운다 */
export function sanitizeGear(raw: unknown): GearState {
  const r = isRec(raw) ? raw : {};
  const out = newGearState();
  const seen = new Set<string>();
  for (const v of Array.isArray(r.items) ? r.items : []) {
    // 아이템이 아닌 종류(무기)·없어진 종류(신발 — 형식 112 → 113 변환이 골드로 바꿔 둔다)는 버린다
    if (!isRec(v) || typeof v.uid !== 'string' || seen.has(v.uid) || !isGearKind(v.kind) || !isGearItemKind(v.kind) || !isGearGrade(v.grade)) continue;
    seen.add(v.uid);
    const grade = v.kind === 'accessory' ? accessoryGrade(v.grade, true) : v.grade; // 장신구에 레어 없음
    const lg = grade === 'legendary' && typeof v.legend === 'string' ? getGearLegend(v.legend) : undefined;
    // 전설 공통 효과 3줄 (GDD 9-1 v6.425): 없거나 깨졌으면(옛 전설 — 옮기지 않음, 사용자 2026-12-07 "이런식으로 시스템 수정하는건 마이그레이션 안해도 돼") 장비 uid 고정 시드로 새로 굴림. 옛 강화 단계는 버림
    const opts = lg && lg.kind === v.kind ? (optsOf(v.opts, v.kind) ?? rollLegendOpts(v.kind, uidRand(v.uid))) : null;
    const extra = opts ? {} : linesOf(v.extra);
    out.items.push({
      uid: v.uid, kind: v.kind, grade, star: clampStar(v.star), stats: linesOf(v.stats), plus: Math.min(maxPlusOf(grade), nonNeg(v.plus)), gotAt: nonNeg(v.gotAt),
      ...(typeof v.opt === 'string' && v.opt.length > 0 && grade !== 'legendary' ? { opt: v.opt.slice(0, 20) } : {}),
      ...(Object.keys(extra).length > 0 ? { extra } : {}),
      ...(typeof v.name === 'string' && v.name.length > 0 ? { name: v.name.slice(0, 20) } : {}),
      ...(lg && lg.kind === v.kind ? { legend: lg.id } : {}),
      ...(opts ? { opts } : {}),
    });
    if (opts) syncLegendStats(out.items[out.items.length - 1]!);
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

/** 줄 기준값 R (provisional): 지금 ★ 기준 능력치 — 레벨 디자인 단계표(R)가 들어오면 그것으로 */
export function gearRef(star: number): number {
  return refStatOf(clampStar(star) - 1);
}
const statLine = (star: number, frac: number): number => Math.max(1, Math.round(gearRef(star) * frac));
/** 장신구 옵션 값 칸: 일반(노말) 0 · 영웅·전설 1 (장신구는 일반·영웅·전설 — 레어 없음) */
const accIdx = (g: GearGrade): number => (g === 'epic' || g === 'legendary' ? 1 : 0);
/** 장신구 등급 (사용자 2026-12-05 "일반, 영웅, 전설로 가자. 일반은 진짜 일반, 영웅은 우라하라 상점이나 특수한 방식으로만, 전설은 제작만"):
 *  레어 → 일반, 영웅은 epicOk(우라하라·테스트 모드·옛 세이브)일 때만 — 아니면 일반, 전설 그대로 */
export function accessoryGrade(grade: GearGrade, epicOk: boolean): GearGrade {
  return grade === 'legendary' ? grade : grade === 'epic' && epicOk ? 'epic' : 'normal';
}

/** 방어구 5종 줄 (노말~영웅, GDD 9-1 v6.384) */
export function armorLines(type: ArmorType, grade: GearGrade, star: number): Lines {
  const row = GX.armorLines[grade === 'legendary' ? 'epic' : grade]![type]!;
  const out: Lines = {};
  for (const [k, f] of Object.entries(row)) out[k as GearStat] = isIntStat(k) ? statLine(star, f) : f;
  return out;
}

/** 장신구 옵션 1줄 값 (일반·영웅 — 전설 랜덤 옵션은 영웅 값) */
export function accLines(opt: string, grade: GearGrade, star: number): Lines {
  const i = accIdx(grade);
  const A = GX.accLines;
  if ((GEAR_OPTION_STATS as readonly string[]).includes(opt)) return { [opt]: statLine(star, A.stat![i]!) } as Lines;
  if (opt === 'allStat') return Object.fromEntries(GEAR_OPTION_STATS.map((s) => [s, statLine(star, A.allStat![i]!)])) as Lines;
  if (opt.startsWith('el:')) return { [opt]: A.elem![i]! } as Lines;
  if (opt === 'allElem' || opt === 'block' || opt === 'crit') return { [opt]: A[opt]![i]! } as Lines;
  return {};
}

/** 전설 기본 옵션 (GDD 9-1 v6.384): 방어구 = 체력·방어·정신력(회피형은 + 회피) · 장신구 = 능력치 1줄(올스탯은 다섯 줄) */
export function legendBaseLines(def: GearLegendDef, star: number): Lines {
  const B = GX.legendBase;
  if (def.base === 'armor' || def.base === 'armorDodge') {
    const out: Lines = {};
    for (const [k, f] of Object.entries(B.armor)) out[k as GearStat] = statLine(star, f);
    if (def.base === 'armorDodge') out.dodge = B.armorDodge;
    return out;
  }
  if (def.base === 'allStat') return Object.fromEntries(GEAR_OPTION_STATS.map((s) => [s, statLine(star, B.allStat)])) as Lines;
  return { [def.base]: statLine(star, B.stat) } as Lines;
}

/** 전설 랜덤 옵션 1줄 굴림: 방어구 풀(체력·방어·정신력·회피·받는 피해 −) / 장신구 풀(장신구 옵션 영웅 값) */
export function rollLegendExtra(kind: GearKind, star: number, rand: () => number): Lines {
  if (kind === 'armor') {
    const R = GX.legendRandom;
    const k = pickOf(LEGEND_ARMOR_RANDOM, rand);
    return k === 'dodge' ? { dodge: R.dodge } : k === 'taken' ? { taken: R.taken } : ({ [k]: statLine(star, R.stat) } as Lines);
  }
  return accLines(pickOf(ACC_OPTIONS, rand), 'epic', star);
}

/** 전설(이름 장비) 하나의 굴림 값: 고유 효과(준비 중 — 사용자 설계) + 공통 효과 3줄(GDD 9-1 v6.425). stats = 세 줄의 합 */
export function legendRoll(def: GearLegendDef, star: number, rand: () => number): GearRoll {
  const st = clampStar(star);
  const opts = rollLegendOpts(def.kind, rand);
  return { kind: def.kind, grade: 'legendary', star: st, stats: legendOptsLines(def.kind, st, opts), legend: def.id, opts };
}

// ───── 전설 공통 효과 3줄 (GDD 9-1 v6.425, 사용자 2026-12-07 "고유 효과는 그대로 갖고있고, 나머지 공통 효과를 3개 해서 그거 각각 변환, 세공, 강화할 수 잇게") ─────
const LO = () => GX.legendOpts;
/** 이 종류 전설의 공통 효과 풀 */
export const legendOptPool = (kind: GearKind): readonly string[] => (kind === 'armor' ? LEGEND_ARMOR_RANDOM : ACC_OPTIONS);
const isOptKey = (kind: GearKind, k: unknown): k is string => typeof k === 'string' && legendOptPool(kind).includes(k);

/** 줄 기준값 (q 0.5 = 범위 가운데 × 1, 반올림 전): 방어구 = armorRef(정수 능력치 × R) · 장신구 = 장신구 옵션 영웅 값 */
function optRef(kind: GearKind, key: string, star: number): Lines {
  const R = gearRef(star);
  if (kind === 'armor') {
    const f = LO().armorRef[key] ?? 0;
    return { [key]: isIntStat(key) ? R * f : f } as Lines;
  }
  const A = GX.accLines;
  if ((GEAR_OPTION_STATS as readonly string[]).includes(key)) return { [key]: R * A.stat![1]! } as Lines;
  if (key === 'allStat') return Object.fromEntries(GEAR_OPTION_STATS.map((s) => [s, R * A.allStat![1]!])) as Lines;
  if (key.startsWith('el:')) return { [key]: A.elem![1]! } as Lines;
  if (key === 'allElem' || key === 'block' || key === 'crit') return { [key]: A[key]![1]! } as Lines;
  return {};
}

/** 세공 굴림 위치 → 배율 (range[0] ~ range[1]) */
const qMult = (q: number): number => LO().range[0] + (LO().range[1] - LO().range[0]) * Math.max(0, Math.min(1, q));
/** 줄 강화 배율: (1 + upStep)^up — 곱연산(복리) */
export const optUpMult = (up: number): number => (1 + LO().upStep) ** Math.max(0, Math.min(LO().maxUp, up));
const roundLine = (k: string, v: number): number => (isIntStat(k) ? Math.max(1, Math.round(v)) : Math.round(v * 10000) / 10000);

/** 한 줄의 값 (강화 입힘). up 을 주면 그 단계로(미리 보기) */
export function legendOptLines(kind: GearKind, star: number, o: Pick<LegendOpt, 'key' | 'q' | 'up'>, up = o.up): Lines {
  const out: Lines = {};
  const m = qMult(o.q) * optUpMult(up);
  for (const [k, v] of Object.entries(optRef(kind, o.key, star)) as [GearStat, number][]) out[k] = roundLine(k, v * m);
  return out;
}
/** 이 효과 기본 수치 범위 (강화 전, 세공으로 뜰 수 있는 최소~최대) */
export function legendOptRange(kind: GearKind, star: number, key: string): { min: Lines; max: Lines } {
  return { min: legendOptLines(kind, star, { key, q: 0, up: 0 }), max: legendOptLines(kind, star, { key, q: 1, up: 0 }) };
}
/** 세공 값 색 = 범위의 어디쯤인가 (하위 40%·30%·20%·10% → 노멀·레어·영웅·전설). 화면엔 '수치 티어' 글자 없이 색만 */
export function legendOptGrade(q: number): GearGrade {
  const c = LO().cuts;
  return q < c[0]! ? 'normal' : q < c[1]! ? 'rare' : q < c[2]! ? 'epic' : 'legendary';
}
/** 이 효과의 등급별 기본 수치 구간 (공통 효과 상세정보 창 — 줄을 누르면): 노멀·레어·영웅·전설 각각 최소~최대 */
export function legendOptGradeRanges(kind: GearKind, star: number, key: string): { grade: GearGrade; min: Lines; max: Lines }[] {
  const edges = [0, ...LO().cuts, 1];
  return (['normal', 'rare', 'epic', 'legendary'] as GearGrade[]).map((grade, i) => ({
    grade, min: legendOptLines(kind, star, { key, q: edges[i]!, up: 0 }), max: legendOptLines(kind, star, { key, q: edges[i + 1]!, up: 0 }),
  }));
}
/** 색 구간 경계 (0~1) — 상세 정보 막대 */
export const legendOptCuts = (): readonly number[] => LO().cuts;
/** 줄 강화 상한 */
export const legendOptMaxUp = (): number => LO().maxUp;

/** 세 줄 합 (강화 입힘) */
export function legendOptsLines(kind: GearKind, star: number, opts: readonly LegendOpt[]): Lines {
  const out: Lines = {};
  for (const o of opts) for (const [k, v] of Object.entries(legendOptLines(kind, star, o)) as [GearStat, number][]) out[k] = roundLine(k, (out[k] ?? 0) + v);
  return out;
}
/** stats 를 줄 합으로 맞춘다 (extra 없음 · plus 0 — 전투 합계·점수·비교는 stats 를 그대로 쓴다) */
export function syncLegendStats(it: GearItem): void {
  if (!it.opts) return;
  it.stats = legendOptsLines(it.kind, it.star, it.opts);
  delete it.extra;
  it.plus = 0;
}
/** 장비 uid 고정 시드 난수 (불러올 때 채우는 공통 효과 — 같은 세이브는 같은 결과) */
function uidRand(uid: string): () => number {
  let h = 0x811c9dc5;
  const key = `legendOpts:${uid}`;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  const rng = createRng(h >>> 0);
  return () => nextFloat(rng);
}
const qOf = (rand: () => number): number => Math.round(Math.max(0, Math.min(1, rand())) * 10000) / 10000;
/** 공통 효과 3줄 새로 굴림 — 서로 다른 효과 */
export function rollLegendOpts(kind: GearKind, rand: () => number, keep: readonly LegendOpt[] = []): LegendOpt[] {
  const out: LegendOpt[] = keep.slice(0, LO().count).map((o) => ({ ...o }));
  while (out.length < LO().count) {
    const left = legendOptPool(kind).filter((k) => !out.some((o) => o.key === k));
    if (left.length === 0) break;
    out.push({ key: pickOf(left, rand), q: qOf(rand), up: 0 });
  }
  return out;
}
/** 변환: 그 줄 효과를 (다른 줄과 겹치지 않는) 다른 효과로 — 기본 수치 새로 굴림 · 강화 0 */
export function convertLegendOpt(it: GearItem, i: number, rand: () => number): LegendOpt | null {
  const o = it.opts?.[i];
  if (!o) return null;
  const left = legendOptPool(it.kind).filter((k) => !it.opts!.some((x) => x.key === k));
  if (left.length === 0) return null;
  it.opts![i] = { key: pickOf(left, rand), q: qOf(rand), up: 0 };
  syncLegendStats(it);
  return it.opts![i]!;
}
/** 세공: 효과 그대로, 기본 수치(q) 다시 굴림 · 강화 단계 그대로 */
export function refineLegendOpt(it: GearItem, i: number, rand: () => number): LegendOpt | null {
  const o = it.opts?.[i];
  if (!o) return null;
  o.q = qOf(rand);
  syncLegendStats(it);
  return o;
}
/** 줄 강화 +1 (상한이면 null) */
export function upLegendOpt(it: GearItem, i: number): LegendOpt | null {
  const o = it.opts?.[i];
  if (!o || o.up >= LO().maxUp) return null;
  o.up++;
  syncLegendStats(it);
  return o;
}

/** 세이브의 공통 효과 줄 정리 (풀 밖·겹침·깨진 값은 버림). 3줄이 안 되면 null(sanitizeGear 가 새로 굴린다) */
function optsOf(v: unknown, kind: GearKind): LegendOpt[] | null {
  if (!Array.isArray(v)) return null;
  const out: LegendOpt[] = [];
  for (const o of v) {
    if (!isRec(o) || !isOptKey(kind, o.key) || out.some((x) => x.key === o.key)) continue;
    const q = typeof o.q === 'number' && Number.isFinite(o.q) ? Math.max(0, Math.min(1, o.q)) : 0;
    out.push({ key: o.key, q, up: Math.min(LO().maxUp, nonNeg(o.up)) });
  }
  return out.length === LO().count ? out : null;
}


/** 장비 하나를 굴린다 (노말~영웅): 종류(없으면 방어구·장신구 무작위)·등급·★ → 방어구 5종 중 하나 / 장신구 옵션 하나 (고르게).
 *  전설은 legend 를 줄 때만(테스트 모드·옛 세이브 변환) — 드롭·상점·우라하라에는 전설이 없다(제작으로만, GDD 9-1 v6.384). legend 가 없는 전설 요청은 영웅으로 */
export function rollGear(o: { kind?: GearKind; grade: GearGrade; star: number; legend?: string; opt?: string; epicAccessory?: boolean }, rand: () => number): GearRoll {
  if (o.grade === 'legendary') {
    const def = o.legend ? getGearLegend(o.legend) : undefined;
    if (def) return legendRoll(def, o.star, rand);
  }
  const grade: GearGrade = o.grade === 'legendary' ? 'epic' : o.grade;
  const kind = o.kind && isGearItemKind(o.kind) ? o.kind : pickOf(GEAR_ITEM_KINDS, rand);
  const star = clampStar(o.star);
  if (kind === 'armor') {
    const type = o.opt && (ARMOR_TYPES as readonly string[]).includes(o.opt) ? (o.opt as ArmorType) : pickOf(ARMOR_TYPES, rand);
    return { kind, grade, star, opt: type, stats: armorLines(type, grade, star) };
  }
  // 장신구 = 일반·영웅 (레어 없음, 영웅은 우라하라 등 epicAccessory 일 때만 — 드롭·상점·대기 보상·요일던전은 늘 일반)
  const ag = accessoryGrade(grade, o.epicAccessory === true);
  const opt = o.opt && ACC_OPTIONS.includes(o.opt) ? o.opt : pickOf(ACC_OPTIONS, rand);
  return { kind, grade: ag, star, opt, stats: accLines(opt, ag, star) };
}

/** 옛 전설(이름 없는 '전설 + 종류', GDD 9-1 v6.268 이전) 한 개를 새 규칙으로 바꾼다 (세이브 형식 102 → 103).
 *  같은 종류 이름 장비가 있으면 그 중 무작위, 없으면 같은 종류 영웅으로 다시 굴림. 옛 무기 아이템 = 영웅 무기(형식 104 가 골드로), 옛 신발은 그대로(형식 113 이 골드로).
 *  uid·강화(plus)·얻은 때·착용 칸은 손대지 않는다. 바꿨으면 true */
export function convertOldLegendary(rec: Record<string, unknown>, rand: () => number): boolean {
  if (rec.grade !== 'legendary' || !isGearKind(rec.kind)) return false;
  if (!isGearItemKind(rec.kind)) {
    // 옛 무기 아이템 전설 = 영웅 무기 (형식 103 → 104 가 영웅 판매가 골드로)
    rec.grade = 'epic';
    delete rec.legend;
    return true;
  }
  if (typeof rec.legend === 'string' && getGearLegend(rec.legend)?.kind === rec.kind) return false;
  const kind = rec.kind;
  const pool = legendsOfKind(kind);
  const roll = pool.length > 0 ? legendRoll(pickOf(pool, rand), clampStar(rec.star), rand) : rollGear({ kind, grade: 'epic', star: clampStar(rec.star) }, rand);
  applyRoll(rec, roll);
  return true;
}

/** 굴린 값을 세이브 장비 기록에 덮어쓴다 (uid·plus·gotAt·name 은 그대로) */
export function applyRoll(rec: Record<string, unknown>, roll: GearRoll): void {
  rec.kind = roll.kind;
  rec.grade = roll.grade;
  rec.star = roll.star;
  rec.stats = { ...roll.stats };
  delete rec.special;
  if (roll.extra) rec.extra = { ...roll.extra };
  else delete rec.extra;
  if (roll.opt) rec.opt = roll.opt;
  else delete rec.opt;
  if (roll.legend) rec.legend = roll.legend;
  else delete rec.legend;
  if (roll.opts) rec.opts = roll.opts.map((o) => ({ ...o }));
  else delete rec.opts;
}

/** 강화 배율: 1 + plusStep × 단계 */
export function plusMult(plus: number): number {
  return 1 + GX.plusStep * Math.max(0, Math.min(GX.maxPlus, plus));
}

/** 강화가 입혀진 줄 하나 묶음. 확률·비율 줄은 그대로 곱, 정수 능력치는 반올림하되 단계마다 최소 +1 */
function plusLines(lines: Lines | undefined, n: number, out: Lines): void {
  if (!lines) return;
  const k = plusMult(n);
  for (const [key, v] of Object.entries(lines) as [GearStat, number][]) {
    const add = isIntStat(key) ? Math.max(Math.round(v * k), v + n) : Math.round(v * k * 10000) / 10000;
    out[key] = isIntStat(key) ? (out[key] ?? 0) + add : Math.round(((out[key] ?? 0) + add) * 10000) / 10000;
  }
}

/** 강화가 입혀진 모든 줄 (기본 + 랜덤 옵션 합). plus 를 주면 그 단계로 셈한다(미리보기) */
export function gearStatsOf(it: Pick<CarrySource, 'stats' | 'plus' | 'extra'>, plus = it.plus): Lines {
  const out: Lines = {};
  const n = Math.max(0, Math.min(GX.maxPlus, plus));
  plusLines(it.stats, n, out);
  plusLines(it.extra, n, out);
  return out;
}

/** 강화가 입혀진 한 묶음만 (상세 창의 기본 옵션·랜덤 옵션 따로 보기) */
export function gearLinesOf(lines: Lines | undefined, plus: number): Lines {
  const out: Lines = {};
  plusLines(lines, Math.max(0, Math.min(GX.maxPlus, plus)), out);
  return out;
}

/** 다음 강화 비용 — 전설만(GDD 9-1 v6.384). 강화할 수 없거나 최대면 null */
export function enhanceCost(it: Pick<GearItem, 'grade' | 'plus'>): number | null {
  const base = GX.enhanceCost[it.grade];
  return base === undefined || it.plus >= maxPlusOf(it.grade) ? null : base * (it.plus + 1);
}

/** 다음 전설 강화에 드는 그 장비 재료 (C.663 — 재료 id → 개수, 종류마다 smith.enhanceMats[다음 단계 − 1]). 이름 장비가 아니거나 최대면 null */
export function enhanceMaterials(it: Pick<GearItem, 'grade' | 'plus' | 'legend'>): Record<string, number> | null {
  const def = it.legend ? getGearLegend(it.legend) : undefined;
  if (!def || it.plus >= maxPlusOf(it.grade)) return null;
  const n = BALANCE.provisional.smith.enhanceMats[it.plus] ?? 0;
  return Object.fromEntries(def.materials.map((m) => [m, n]));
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
  const it: GearItem = { ...roll, stats: { ...roll.stats }, ...(roll.extra ? { extra: { ...roll.extra } } : {}), ...(roll.opts ? { opts: roll.opts.map((o) => ({ ...o })) } : {}), uid: `g${state.nextId++}`, plus: 0, gotAt: at };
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

/** 강화 +1 (돈 확인은 부르는 쪽). 전설이 아니거나 최대면 null, 성공하면 새 단계 */
export function enhanceGear(state: GearState, uid: string): number | null {
  const it = findGear(state, uid);
  if (!it || it.plus >= maxPlusOf(it.grade)) return null;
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
  return { stats: {}, crit: 0, dodge: 0, taken: 0, elem: {}, family: {}, elite: 0, critDamage: 0, shield: 0, damage: 0, blockShare: 0, ownElement: 0 };
}

/** 장비·무기 몫 목록 → 전투 합계 (무기 칼날의 피해 배율 damage·코등이 장착 블록 몫 blockShare 포함) */
export function carryOfItems(items: readonly CarrySource[]): GearCarry {
  const c = emptyCarry();
  for (const it of items) {
    if (it.damage) c.damage = (c.damage ?? 0) + it.damage;
    if (it.blockShare) c.blockShare = (c.blockShare ?? 0) + it.blockShare;
    if (it.ownElement) c.ownElement = (c.ownElement ?? 0) + it.ownElement;
    const st = gearStatsOf(it);
    for (const [k, v] of Object.entries(st) as [GearStat, number][]) {
      if (isIntStat(k)) c.stats[k] = (c.stats[k] ?? 0) + v;
      else if (k === 'crit') c.crit += v;
      else if (k === 'dodge') c.dodge += v;
      else if (k === 'block') c.blockShare = (c.blockShare ?? 0) + v; // 장신구 '장착한 블록 등장 확률' = 코등이와 같은 칸
      else if (k === 'taken') c.taken += v;
      else if (k === 'allElem') for (const e of GEAR_ELEMENT_IDS) c.elem[e] = (c.elem[e] ?? 0) + v;
      else if (k.startsWith('el:')) c.elem[k.slice(3)] = (c.elem[k.slice(3)] ?? 0) + v;
    }
    const def = it.special ? getGearSpecial(it.special.id) : undefined;
    if (!def || !it.special) continue;
    if (def.effect === 'family' && def.family) c.family[def.family] = (c.family[def.family] ?? 0) + it.special.value;
    else if (def.effect === 'elite') c.elite += it.special.value;
    else if (def.effect === 'critDamage') c.critDamage += it.special.value;
    else if (def.effect === 'shield') c.shield += it.special.value;
  }
  return c;
}

/** 지금 낀 장비 합계 (없으면 null — 전투에 아무것도 안 싣는다) */
export function gearCarry(state: GearState): GearCarry | null {
  const items = GEAR_SLOTS.map((s) => state.equipped[s]).filter((u): u is string => u !== null).map((u) => findGear(state, u)).filter((i): i is GearItem => i !== undefined);
  return items.length > 0 ? carryOfItems(items) : null;
}

/** 전투 파라미터에 장비를 싣는다 (applyEvolutionToParams 뒤): 능력치 더함 · 치명 확률 · 회피(상한 dodgeCap) · 장착 블록 등장 확률 · 받는 피해 − · 속성 피해 +% ·
 *  무기 각인석(계열 블록 피해 · 치명 피해 · 시작 보호막 · 강적). strong = 강적·보스 상대(각인석 elite). carry 가 없으면 그대로 */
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
  if (carry.dodge > 0) params.evadeChance = (params.evadeChance ?? 0) + Math.min(GX.dodgeCap, carry.dodge); // 장비 회피 합 상한 +10%p (GDD 9-1 v6.384)
  if (carry.taken > 0) params.damageTakenMultiplier = (params.damageTakenMultiplier ?? 1) * Math.max(0, 1 - carry.taken);
  if (Object.values(carry.elem).some((v) => v > 0)) {
    const ed = { ...(params.elementDamage ?? {}) };
    for (const [e, v] of Object.entries(carry.elem)) if (v > 0) ed[e] = (ed[e] ?? 0) + v * 100; // 속성 피해 칸은 % (combat elementDamage)
    params.elementDamage = ed;
  }
  if ((carry.ownElement ?? 0) > 0) { // 각인석 '속성' (GDD 9-1 v6.388): 지금 내 속성(융합이면 각 속성) 칸에 속성 피해 +% — 속성 없는 몸 = 노멀 칸
    const ed = { ...(params.elementDamage ?? {}) };
    const own = (params.playerElements ?? []).filter((id) => GEAR_ELEMENT_IDS.includes(id)); // 속성 피해 칸 8종 (v6.395 — 혈·독·허무 몸은 이제 자기 칸, 옛 노멀 칸)
    for (const id of own.length > 0 ? own : [NORMAL_ELEMENT]) ed[id] = (ed[id] ?? 0) + carry.ownElement!;
    params.elementDamage = ed;
  }
  if (carry.critDamage > 0) params.critMultiplier = (params.critMultiplier ?? CX.critMultiplier) + carry.critDamage;
  if (carry.shield > 0) params.startShieldFraction = (params.startShieldFraction ?? 0) + carry.shield;
  if ((carry.blockShare ?? 0) > 0) params.equippedBlockShareBonus = (params.equippedBlockShareBonus ?? 0) + carry.blockShare!; // 장착 블록 몫 보정 (GDD 7-6 v6.384 — 코등이·장신구 합산 한 지점)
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

/** 그 단계 평균 장비 (balance:check 참고 줄): refLoadout = 레어 방어구 한 종 + 일반 장신구 셋(강화 없음 — 노말~영웅은 강화가 없다), ★ = 권장(단계 + 1).
 *  무기 몫 = 고유 무기 부위 셋을 weapon.refLevel 단계씩(GDD 9-1 v6.376·v6.384): 손잡이 공격속도·블록속도 · 코등이 장착 블록 몫 · 칼날 내 피해 %. 각인석 없음 */
export function referenceLoadout(tierIndex: number): GearCarry {
  const star = Math.min(STAR_MAX, tierIndex + 1);
  const RL = GX.refLoadout;
  const grade = RL.grade as GearGrade;
  const W = BALANCE.provisional.weapon;
  const ref = refStatOf(Math.max(0, tierIndex));
  const speed = Math.max(1, Math.round(ref * W.speedPerLevel * W.refLevel));
  const wr = BALANCE.provisional.unlocks.weapon;
  const weaponOn = 'tierIndex' in wr && tierIndex >= wr.tierIndex; // 무기는 4단계부터 (GDD 9-1 v6.298) — 그 전 단계 봇은 무기 몫 0
  const weaponLine: CarrySource = { stats: weaponOn ? { aspd: speed, bspd: speed } : {}, plus: 0, ...(weaponOn ? { damage: W.damagePerLevel * W.refLevel, blockShare: W.blockSharePerLevel * W.refLevel } : {}) };
  const armor: CarrySource = { stats: armorLines(RL.armor as ArmorType, grade, star), plus: 0 };
  const accs: CarrySource[] = RL.acc.map((o) => ({ stats: accLines(o, RL.accGrade as GearGrade, star), plus: 0 }));
  return carryOfItems([weaponLine, armor, ...accs]);
}

/** 줄 하나의 비교 눈금 = 그 줄의 노말 ★1 값 (종류가 달라도 같은 눈금) */
function scoreUnit(k: GearStat): number {
  const A = GX.accLines;
  if (isIntStat(k)) return Math.max(1, gearRef(1) * A.stat![0]!);
  if (k === 'dodge') return GX.armorLines.normal!.dodge!.dodge!;
  if (k === 'taken') return GX.legendRandom.taken;
  if (k.startsWith('el:')) return A.elem![0]!;
  return A[k]?.[0] ?? 1;
}

/** 장비 세기 점수 (GDD 108장 4번 자동 착용 비교, provisional): 줄을 '그 줄의 노말 ★1 값' 몇 배인지로 더한다. 같은 종류끼리만 비교한다 */
export function gearScore(it: Pick<GearItem, 'stats' | 'plus' | 'extra'>): number {
  const st = gearStatsOf(it);
  let s = 0;
  for (const [k, v] of Object.entries(st) as [GearStat, number][]) if (v) s += v / scoreUnit(k);
  return s;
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
