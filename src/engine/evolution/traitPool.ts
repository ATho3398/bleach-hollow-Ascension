// 4단계 특성 풀 (GDD 8-6, 코딩381 — 최종본 docs/drafts/trait-final-1204.md, provisional).
// 4단계 진화 때 그 진화체 칸(traitPool4.json cells)의 풀에서 특성 1개를 진화 판정 시드로 무작위로 뽑는다.
//  일반 칸: 히든 특성 hiddenChance(10%) / 일반 특성 나머지. 히든 칸(혈·독·히든 진화체): 히든 hiddenCellChance(15%) / 기본 나머지.
//  이미 가진 특성은 후보에서 빼고, 고른 쪽(히든/일반)이 다 찼으면 남은 쪽에서. 풀을 다 가지면 null(빈 칸). 칸이 없는 진화체(실패형)도 null.
// 효과 종류·수치 = balance.ts provisional.trait4.fx (전투 효과는 src/engine/combat/trait4.ts, 육성 효과는 아래 growthOf). 종족·진화체 분기 없음(CLAUDE.md 2번).
import raw from '../../data/evolution/traitPool4.json';
import { BALANCE } from '../../config/balance';
import { createRng, nextFloat, nextInt } from '../rng';
import type { T4Conds, T4Fx, Trait4Params } from '../combat/trait4';

/** 보유 특성 id 머리 (AbilityLoadout.owned 의 키): t4:<특성 id> */
export const T4_PREFIX = 't4:';

export type TraitCond = 'bond' | 'condition' | 'full' | 'hp80' | 'risk60' | 'liberation';
export interface TraitPoolDef { id: string; name: string; description: string; hidden: boolean; cond?: TraitCond }
export interface TraitPoolCell { id: string; forms: string[]; hiddenCell: boolean; replaces: string[]; nature: string; traits: string[] }

interface Raw {
  cells: { id: string; forms: string[]; hiddenCell?: boolean; replaces?: string[]; nature: string; traits: string[] }[];
  traits: Record<string, { name: string; description: string; hidden?: boolean; cond?: TraitCond }>;
  conds: Record<TraitCond, string>;
}
const DATA = raw as unknown as Raw;
const T4B = BALANCE.provisional.trait4;

export const TRAIT_POOL_CELLS: readonly TraitPoolCell[] = DATA.cells.map((c) => ({ id: c.id, forms: c.forms, hiddenCell: c.hiddenCell === true, replaces: c.replaces ?? [], nature: c.nature, traits: c.traits }));

/** 이 4단계 진화체의 칸 (없으면 null — 실패형 등) */
export function traitPoolCellOf(formId: string | null | undefined): TraitPoolCell | null {
  if (!formId) return null;
  return TRAIT_POOL_CELLS.find((c) => c.forms.includes(formId)) ?? null;
}

/** 특성 정의 (id 는 머리 없는 특성 id 또는 t4:<id>) */
export function traitPoolDef(id: string): TraitPoolDef | null {
  const key = id.startsWith(T4_PREFIX) ? id.slice(T4_PREFIX.length) : id;
  const t = DATA.traits[key];
  if (!t) return null;
  return { id: key, name: t.name, description: traitDescription(key), hidden: t.hidden === true, ...(t.cond ? { cond: t.cond } : {}) };
}

/** 조건 표시 이름 (교감 70↑ 등) */
export function traitCondLabel(c: TraitCond): string {
  return DATA.conds[c];
}

/** 효과 목록 (balance 수치, src = 특성 이름 — 발동 글자) */
export function traitFx(id: string): T4Fx[] {
  const key = id.startsWith(T4_PREFIX) ? id.slice(T4_PREFIX.length) : id;
  const list = (T4B.fx[key] ?? []) as unknown as T4Fx[];
  const name = DATA.traits[key]?.name;
  return list.map((f) => ({ ...f, ...(name ? { src: name } : {}) }));
}

const pctText = (v: number): string => `${Math.round(v * 1000) / 10}`;

/** 설명 한 줄 — {키%} 퍼센트 · {키%p} %p · {키#} 그대로 (그 특성 효과 목록에서 그 키를 가진 첫 값) */
export function traitDescription(key: string): string {
  const t = DATA.traits[key];
  if (!t) return '';
  const fx = (T4B.fx[key] ?? []) as readonly Record<string, unknown>[];
  return t.description.replace(/\{(\w+)(%p|%|#)\}/g, (_m, k: string, unit: string) => {
    const v = fx.map((f) => f[k]).find((x) => typeof x === 'number') as number | undefined;
    if (v === undefined) return '?';
    return unit === '#' ? `${v}` : unit === '%p' ? `${pctText(v)}%p` : `${pctText(v)}%`;
  });
}

const POOL_SALT = 0x7f4a7c15;

/**
 * 4단계 진화 때 받을 특성 (결정적 — 같은 시드·같은 보유면 같은 결과). owned = 이미 가진 보유 특성 id 들(머리 포함).
 * 돌려주는 id 는 t4:<특성 id>. 칸이 없거나 풀을 다 가졌으면 null
 */
export function pickPoolTrait(formId: string, owned: readonly string[], seed: number): { id: string; hidden: boolean } | null {
  const cell = traitPoolCellOf(formId);
  if (!cell) return null;
  const have = new Set(owned.filter((x) => x.startsWith(T4_PREFIX)).map((x) => x.slice(T4_PREFIX.length)));
  const free = cell.traits.filter((k) => !have.has(k));
  if (free.length === 0) return null;
  const hiddens = free.filter((k) => DATA.traits[k]?.hidden === true);
  const normals = free.filter((k) => DATA.traits[k]?.hidden !== true);
  const rng = createRng((seed ^ POOL_SALT) >>> 0);
  const chance = cell.hiddenCell ? T4B.hiddenCellChance : T4B.hiddenChance;
  const wantHidden = nextFloat(rng) < chance;
  const group = (wantHidden ? hiddens : normals).length > 0 ? (wantHidden ? hiddens : normals) : wantHidden ? normals : hiddens;
  const key = group[nextInt(rng, group.length)]!;
  return { id: `${T4_PREFIX}${key}`, hidden: DATA.traits[key]?.hidden === true };
}

/** 칸 풀의 첫 일반 특성 (옛 세이브 마이그레이션: 옛 4단계 한 줄 특성 → 같은 칸의 첫 일반 특성) */
export function firstNormalTraitOf(formId: string): string | null {
  const cell = traitPoolCellOf(formId);
  const key = cell?.traits.find((k) => DATA.traits[k]?.hidden !== true);
  return key ? `${T4_PREFIX}${key}` : null;
}

/** 이 4단계 특성이 들어갈 때 대신 빼는 보유 특성 (각성형 → 허우적, GDD 8-6) */
export function poolReplacesOf(formId: string): string[] {
  return traitPoolCellOf(formId)?.replaces ?? [];
}

/** 장착 칸 → 4단계 특성 id 들 (머리 없음) */
export function equippedPoolTraits(equipped: readonly string[] | undefined): string[] {
  return (equipped ?? []).filter((x) => x.startsWith(T4_PREFIX) && DATA.traits[x.slice(T4_PREFIX.length)]).map((x) => x.slice(T4_PREFIX.length));
}

/** 전투 밖 조건 입력 (교감·컨디션·배부름 = 둥지/원정 값, 리스크 = 원정 리스크, 환생 횟수) — 문턱은 balance trait4.conds */
export interface TraitCondInput { bond?: number; condition?: number; fullness?: number; risk?: number; rebirths?: number }
export function trait4CondsOf(c: TraitCondInput): T4Conds {
  return {
    bond: (c.bond ?? 0) >= T4B.conds.bond,
    condition: (c.condition ?? 0) >= T4B.conds.condition,
    full: (c.fullness ?? 0) >= T4B.conds.full,
    risk: c.risk ?? 0,
    rebirths: c.rebirths ?? 0,
  };
}

/** 둥지 값으로 조건 입력 (원정 밖 전투 — 탑·수련 등): 배부름 = 허기 최대 − 허기 */
export function trait4CondsOfNest(nest: { bond?: number; condition: number; hunger: number; risk: number }, rebirths = 0): T4Conds {
  return trait4CondsOf({ bond: nest.bond ?? 0, condition: nest.condition, fullness: BALANCE.provisional.expedition.hungerMax - nest.hunger, risk: nest.risk, rebirths });
}

/** 장착 칸 → 전투 재료 (특성이 없으면 null). 조건은 부르는 쪽이 넘긴다(없으면 전부 꺼짐) */
export function trait4ParamsOf(equipped: readonly string[] | undefined, conds?: T4Conds): Trait4Params | null {
  const keys = equippedPoolTraits(equipped);
  if (keys.length === 0) return null;
  return { fx: keys.flatMap((k) => traitFx(k)), conds: conds ?? trait4CondsOf({}) };
}

/** 조건부 특성 켜짐/꺼짐 (화면 한 줄): 전투 안에서만 정해지는 조건(체력 80%·해방 중)은 null(전투 중에만) */
export function traitCondOn(cond: TraitCond, c: TraitCondInput): boolean | null {
  const k = trait4CondsOf(c);
  switch (cond) {
    case 'bond': return k.bond;
    case 'condition': return k.condition;
    case 'full': return k.full;
    case 'risk60': return k.risk >= 60 && k.risk < 100;
    default: return null;
  }
}

/** 육성 효과 합 (원정·노력치 쪽): 노력치 배율·체력/방어 노력치 배율·흡수 체력/방어 배율·노력치 +1 확률·리스크 오름 −·이기면 회복·허기 오름 −·끝날 때 남은 블록당 회복 */
export interface TraitGrowth { ev: number; evHpDef: number; absorbHpDef: number; evChance: number; risk: number; winHeal: number; hunger: number; endHealPerBlock: number }
export function traitGrowthOf(equipped: readonly string[] | undefined): TraitGrowth {
  const g: TraitGrowth = { ev: 0, evHpDef: 0, absorbHpDef: 0, evChance: 0, risk: 0, winHeal: 0, hunger: 0, endHealPerBlock: 0 };
  for (const k of equippedPoolTraits(equipped)) {
    for (const f of traitFx(k)) {
      switch (f.kind) {
        case 'growEv': g.ev += f.pct; break;
        case 'growEvHpDef': g.evHpDef += f.pct; break;
        case 'growAbsorbHpDef': g.absorbHpDef += f.pct; break;
        case 'growEvChance': g.evChance += f.chance; break;
        case 'growRisk': g.risk += f.pct; break;
        case 'growWinHeal': g.winHeal += f.pct; break;
        case 'growHunger': g.hunger += f.pct; break;
        case 'growEndHealPerBlock': g.endHealPerBlock += f.pct; break;
        default: break;
      }
    }
  }
  return g;
}

/** 데이터 검사 (테스트·balance): 칸 특성마다 정의·수치가 있고, 칸마다 히든 1개, 설명에 '?' 없음 */
export function validateTraitPool(): string[] {
  const errors: string[] = [];
  for (const c of TRAIT_POOL_CELLS) {
    const hid = c.traits.filter((k) => DATA.traits[k]?.hidden === true);
    if (hid.length !== 1) errors.push(`${c.id}: 히든 특성이 ${hid.length}개`);
    for (const k of c.traits) {
      if (!DATA.traits[k]) errors.push(`${c.id}: 특성 정의 없음 ${k}`);
      if (!T4B.fx[k]?.length) errors.push(`${c.id}: balance trait4.fx 수치 없음 ${k}`);
      if (traitDescription(k).includes('?')) errors.push(`${k}: 설명 자리 값 없음`);
    }
  }
  return errors;
}
