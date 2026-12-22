// 펫 (GDD 90장, C.144 가칭·provisional): 여러 마리 가지고 1마리만 데리고 다닌다. 종족 무관 — 이름은 종족 설정 petNames, 수치는 balance.ts provisional.pets.
// 친밀도 1~5 = 데리고 다닌 원정 바퀴(대기 모드 바퀴 포함) 누계로 오른다. 효과 = 1단계 값 × (1 + affinityStep × (친밀도 − 1)).
// 여기는 상태·판정만 — 세이브(shared.pets)·런 로그 기록은 game.ts·inventory.ts 가 한다.
import { BALANCE } from '../config/balance';
import { getPet, isPetId, petPoolOf, PET_BUFF_KINDS, PET_PULSE_KINDS, type PetUniqueKind } from '../data/pets';
import { PLAYER_ELEMENT_IDS } from '../data/elements';
import { STAT_IDS, type Stats } from '../data/schema';
import type { GearGrade } from '../data/gear';
import type { CombatParams } from './combat/combat';

const PX = BALANCE.provisional.pets;
export const PET_MAX_LEVEL = PX.affinityLaps.length + 1;

// ── 펫 강화·고유 특성·공통 특성 (GDD 9-4 v6.377, C.650 — 사용자 2026-12-05, 수치 provisional) ──

/** 펫 강화 축: atk 펫 공격력 · spd 펫 공격 속도 · uniq 고유 특성(수치·속도 같이 — C.820, 옛 uval·uspd 두 축) (공통 특성 강화는 특성 하나하나에) */
export const PET_UP_KEYS = ['atk', 'spd', 'uniq'] as const;
export type PetUpKey = (typeof PET_UP_KEYS)[number];
export type PetUps = Record<PetUpKey, number>;
export const newPetUps = (): PetUps => ({ atk: 0, spd: 0, uniq: 0 });
/** 옛 강화 기록(uval·uspd)을 한 축으로 (C.820, 세이브 형식 135): 둘 중 큰 단계 */
export function petUpsFrom(u: Record<string, unknown>): PetUps {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  return {
    atk: Math.min(PX.upgrade.atk.max, n(u.atk)),
    spd: Math.min(PX.upgrade.spd.max, n(u.spd)),
    uniq: Math.min(PX.upgrade.uniq.max, Math.max(n(u.uniq), n(u.uval), n(u.uspd))),
  };
}
/** 펫의 고유 특성 축이 옛 몇 축분인가 (수치 강화 있음 + 속도 강화 있음, 0~2) — 0 이면 고유 특성 강화 없음 */
export function petUniqTracks(id: string): number {
  const r = PX.unique[id];
  return r ? (r.noValue ? 0 : 1) + (r.speed === 'none' ? 0 : 1) : 0;
}
/** 축 최대 단계 */
export const petUpMax = (k: PetUpKey): number => PX.upgrade[k].max;

/** 공통 특성 종류 무리 (balance common.kinds 키) */
export type PetTraitGroup = 'elem' | 'stat' | 'heal' | 'taken' | 'revive' | 'flat';
/** 공통 특성 능력치 (공격속도·블록속도 제외 — 사용자 2026-12-05) */
export const PET_TRAIT_STATS = ['hp', 'atk', 'int', 'def', 'spr'] as const;
/** 공통 특성 종류 id: 'elem:<속성>' · 'stat:<능력치>'(+%) · 'heal' · 'taken' · 'revive' · 'flat:<능력치>'(고정값 — 노말) (데이터 주도 — 속성 목록은 elements.json 의 내 속성) */
export const PET_TRAIT_KINDS: readonly string[] = [
  ...PLAYER_ELEMENT_IDS.map((e) => `elem:${e}`),
  ...PET_TRAIT_STATS.map((k) => `stat:${k}`),
  'heal', 'taken', 'revive',
  ...PET_TRAIT_STATS.map((k) => `flat:${k}`),
];
export function petTraitGroup(kind: string): PetTraitGroup {
  return kind.startsWith('elem:') ? 'elem' : kind.startsWith('stat:') ? 'stat' : kind.startsWith('flat:') ? 'flat' : (kind as PetTraitGroup);
}
/** 공통 특성 티어 (GDD 9-4, 사용자 2026-12-22 — 장비 등급 이름·색을 같이 쓴다): 무리 → 티어는 balance common.tierOf */
export const petTraitTier = (kind: string): GearGrade => PX.common.tierOf[petTraitGroup(kind)];
/** 그 티어의 종류 전부 (티어 안에서는 같은 확률) */
export const petTraitsOfTier = (tier: string): string[] => PET_TRAIT_KINDS.filter((k) => petTraitTier(k) === tier);

/** 한 펫에 하나만 낄 수 있는 종류 (부활 — 사용자 "1개만 착용 가능") */
export const PET_TRAIT_UNIQUE_GROUPS: readonly PetTraitGroup[] = ['revive'];

/** 가진 공통 특성 하나 (탈착식 — 한 번에 한 펫에만 낀다) */
export interface PetTraitItem {
  uid: string;
  kind: string;
  /** 강화 0~maxPlus */
  plus: number;
}

/** 공통 특성 수치: base + step × 강화 */
export function petTraitValue(kind: string, plus: number): number {
  const k = PX.common.kinds[petTraitGroup(kind)];
  return k.base + k.step * Math.max(0, Math.min(PX.common.maxPlus, plus));
}

/** 회복력 특성 강화로 더 쓸 수 있는 회복 소모품 수 (healItemEvery 강화마다 1개) */
export function petHealItemsOf(plus: number): number {
  return Math.floor(Math.max(0, plus) / PX.common.healItemEvery);
}

/** 강화 한 단계 비용 (골드). 최대면 null */
export function petUpgradeCost(key: PetUpKey, level: number, id?: string): number | null {
  if (level >= PX.upgrade[key].max) return null;
  const one = PX.upgrade.costBase + PX.upgrade.costStep * level;
  if (key !== 'uniq') return one;
  const n = id ? petUniqTracks(id) : 2;
  return n > 0 ? one * n : null; // 고유 특성 = 그 펫에 있는 옛 축 수만큼 (C.820)
}
/** 지금 → 목표 단계까지 골드 합 (일괄 강화 창, C.820). 못 가는 단계가 있으면 null */
export function petUpgradeCostTo(key: PetUpKey, from: number, to: number, id?: string): number | null {
  let sum = 0;
  for (let l = from; l < to; l++) { const c = petUpgradeCost(key, l, id); if (c === null) return null; sum += c; }
  return sum;
}
/** 공통 특성 강화 비용 (골드). 최대면 null */
export function petTraitEnhanceCost(plus: number): number | null {
  return plus >= PX.common.maxPlus ? null : PX.common.enhanceBase + PX.common.enhanceStep * plus;
}

/** 가진 펫 한 마리 */
export interface OwnedPet {
  /** 데리고 다닌 바퀴 누계 (친밀도의 근거) */
  laps: number;
  /** 얻은 시각 (ms) */
  gotAt: number;
  /** 강화 단계 (C.650, 형식 112) */
  up: PetUps;
  /** 공통 특성 칸 (특성 uid, 빈 칸 null) — 길이 common.slots */
  slots: (string | null)[];
}

/** 슬롯 공유 펫 상태 (세이브 shared.pets, 형식 42): 진화·환생·트랙 바꿈에도 그대로 */
export interface PetState {
  owned: Record<string, OwnedPet>;
  /** 데리고 다니는 펫 (없으면 null) */
  active: string | null;
  /** 2번째 펫 칸 (진화체 펫 칸 +1 — GDD 8-7 1차 추성, C.506 형식 93). 칸이 없는 진화체면 null (game.ts syncPetSlots) */
  active2: string | null;
  /** 첫 진화 선물을 받았나 */
  gifted: boolean;
  /** 가진 공통 특성 (C.650 — 모든 펫이 공유하는 풀) */
  traits: PetTraitItem[];
  /** 남는 공통 특성: 종류 → 개수. 본체(traits)를 가진 채 또 얻은 것 — 강화 재료·판매용 (GDD 9-4, 사용자 2026-12-22 "재료가 같은 특성 이랑 골드") */
  spare: Record<string, number>;
  /** 다음 공통 특성 uid 번호 */
  traitSeq: number;
  /** 펫 스킨 (GDD 5절 v6.377): 1번째 칸 펫의 겉모습으로 쓸 가진 펫 id. null = 그 펫 그대로 — 능력은 안 바뀐다 */
  skin: string | null;
}

/** 원정에 데리고 간 펫 (원정 상태에 복사해 둔다) */
export interface PetCarry {
  id: string;
  level: number;
  /** 피해 배율 (2번째 칸 펫 — 진화체 extraPetPower, 없으면 1) */
  power?: number;
  /** 강화 단계 (C.650, 없으면 0) */
  up?: Partial<PetUps>;
  /** 낀 공통 특성 (종류·강화, C.650) */
  traits?: { kind: string; plus: number }[];
  /** 겉모습 펫 id (펫 스킨, 없으면 id 그대로) */
  skin?: string;
}

export function newPetState(): PetState {
  return { owned: {}, active: null, active2: null, gifted: false, traits: [], spare: {}, traitSeq: 0, skin: null };
}

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

/** 저장된 펫 상태 정리: 모르는 펫·깨진 값은 버리고, 안 가진 펫을 데리고 있으면 내려놓는다 */
export function sanitizePets(raw: unknown): PetState {
  const r = isRec(raw) ? raw : {};
  // 공통 특성 (C.650): 모르는 종류·겹친 uid 는 버린다
  const traits: PetTraitItem[] = [];
  if (Array.isArray(r.traits)) for (const t of r.traits) {
    if (!isRec(t) || typeof t.uid !== 'string' || typeof t.kind !== 'string' || !PET_TRAIT_KINDS.includes(t.kind) || traits.some((x) => x.uid === t.uid)) continue;
    traits.push({ uid: t.uid, kind: t.kind, plus: Math.min(PX.common.maxPlus, nonNeg(t.plus)) });
  }
  const spare: Record<string, number> = {}; // 옛 세이브엔 없음 = 빈 것
  if (isRec(r.spare)) for (const k of PET_TRAIT_KINDS) { const n = nonNeg(r.spare[k]); if (n > 0) spare[k] = n; }
  const used = new Set<string>();
  const owned: Record<string, OwnedPet> = {};
  if (isRec(r.owned)) for (const [id, v] of Object.entries(r.owned)) {
    if (!isPetId(id) || !isRec(v)) continue;
    const up = petUpsFrom(isRec(v.up) ? v.up : {}); // 옛 uval·uspd 도 한 축으로 (C.820)
    // 칸: 없는 특성·다른 펫에 이미 낀 특성·한 펫 1개 제한을 넘는 특성은 빈 칸
    const slots: (string | null)[] = [];
    const raw = Array.isArray(v.slots) ? v.slots : [];
    for (let i = 0; i < PX.common.slots; i++) {
      const uid = raw[i];
      const t = typeof uid === 'string' && !used.has(uid) ? traits.find((x) => x.uid === uid) : undefined;
      const dupUnique = t && PET_TRAIT_UNIQUE_GROUPS.includes(petTraitGroup(t.kind)) && slots.some((o) => o && petTraitGroup(traits.find((x) => x.uid === o)!.kind) === petTraitGroup(t.kind));
      if (t && !dupUnique) { slots.push(t.uid); used.add(t.uid); } else slots.push(null);
    }
    owned[id] = { laps: nonNeg(v.laps), gotAt: nonNeg(v.gotAt), up, slots };
  }
  const active = typeof r.active === 'string' && owned[r.active] ? r.active : null;
  const active2 = typeof r.active2 === 'string' && owned[r.active2] && r.active2 !== active ? r.active2 : null;
  const skin = typeof r.skin === 'string' && owned[r.skin] ? r.skin : null;
  const seq = Math.max(nonNeg(r.traitSeq), ...traits.map((t) => Number(t.uid.replace(/^pt/, '')) + 1).filter((n) => Number.isFinite(n)));
  return { owned, active, active2, gifted: r.gifted === true, traits, spare, traitSeq: seq, skin };
}

/** 바퀴 누계 → 친밀도 1~5 */
export function affinityOf(laps: number): number {
  return 1 + PX.affinityLaps.filter((n) => laps >= n).length;
}

/** 다음 친밀도까지 필요한 바퀴 누계 (최대면 null) */
export function nextAffinityLaps(laps: number): number | null {
  return PX.affinityLaps.find((n) => laps < n) ?? null;
}

/** 친밀도 배율: 1 + step × (친밀도 − 1) */
export function affinityMult(level: number): number {
  return 1 + PX.affinityStep * (Math.max(1, Math.min(PET_MAX_LEVEL, level)) - 1);
}

/** 원정 상시 효과 키: reward = 모험 보상 +(콘, C.659) · seekWanderer = 우라하라 확률 + · seekTile = 바퀴 끝 타일 +1장 확률(숨긴 그림자 박쥐 — 데이터만) */
export type PetBonusKey = 'reward' | 'seekWanderer' | 'seekTile';
const KEYS_OF: Partial<Record<PetUniqueKind, PetBonusKey[]>> = { reward: ['reward'], seek: ['seekWanderer', 'seekTile'] };

/** 이 펫 종류의 원정 상시 효과 키 */
export function petBonusKeys(id: string): PetBonusKey[] {
  const p = getPet(id);
  return p ? KEYS_OF[p.unique] ?? [] : [];
}

const upOf = (pet: Pick<PetCarry, 'up'> | null | undefined, k: PetUpKey): number => Math.max(0, Math.min(PX.upgrade[k].max, pet?.up?.[k] ?? 0));
const upMul = (pet: Pick<PetCarry, 'up'> | null | undefined, k: PetUpKey): number => 1 + PX.upgrade[k].step * upOf(pet, k);
/** 고유 특성 속도 배율 (한 축 uniq 의 speedStep — C.820) */
const uniqSpeedMul = (pet: Pick<PetCarry, 'up'> | null | undefined): number => 1 + PX.upgrade.uniq.speedStep * upOf(pet, 'uniq');

/** 이 펫의 고유 특성 수치 표 (balance unique) */
export function petUniqueRow(id: string): (typeof PX.unique)[string] | null {
  return PX.unique[id] ?? null;
}

/** 고유 특성 지금 값 (친밀도·강화 반영): value · value2 · every(주기 초) · duration(유지 초). 펫이 없으면 null */
export function petUniqueNumbers(pet: Pick<PetCarry, 'id' | 'level' | 'up'> | null | undefined): { kind: PetUniqueKind; value: number; value2: number; every: number; duration: number; cap: number } | null {
  const def = pet ? getPet(pet.id) : undefined;
  const row = pet ? petUniqueRow(pet.id) : null;
  if (!pet || !def || !row) return null;
  const a = affinityMult(pet.level);
  const sp = uniqSpeedMul(pet);
  return {
    kind: def.unique,
    value: row.value * a * (row.noValue ? 1 : upMul(pet, 'uniq')),
    value2: (row.value2 ?? 0) * a * (row.speed === 'value2' ? sp : 1),
    // ④ 고유 속도 (사용자 "강화할떄마다 n초는 짧아지고 m초는 늘어나는거임"): both = n ÷ · m × / period = n ÷ 만
    every: (row.every ?? 0) / (row.speed === 'period' || row.speed === 'both' ? sp : 1),
    duration: (row.duration ?? 0) * (row.speed === 'both' ? sp : 1),
    cap: row.cap ?? 1,
  };
}

/** 데리고 간 펫의 그 원정 상시 효과 값 (그 효과가 아니거나 펫이 없으면 0) */
export function petBonus(pet: PetCarry | null | undefined, key: PetBonusKey): number {
  if (!pet || !petBonusKeys(pet.id).includes(key)) return 0;
  const n = petUniqueNumbers(pet);
  return n ? (key === 'seekTile' ? n.value2 : n.value) : 0;
}

/** 펫 공격 값 (GDD 9-4 v6.377, C.650 provisional — 옛 241-D 4): 간격 = attack.seconds ÷ 공격 속도 강화(하한 minSeconds),
 *  피해 = 기본 공격 × attack.fraction × 공격력 강화 × 친밀도 배율 × 칸 배율. skin = 겉모습 펫(펫 스킨). 펫이 없으면 null */
export function petAttackOf(pet: PetCarry | null | undefined): { petId: string; seconds: number; fraction: number; skin?: string } | null {
  if (!pet || !getPet(pet.id)) return null;
  const seconds = Math.max(PX.attack.minSeconds, Math.round((PX.attack.seconds / upMul(pet, 'spd')) * 100) / 100);
  return { petId: pet.id, seconds, fraction: PX.attack.fraction * upMul(pet, 'atk') * affinityMult(pet.level) * (pet.power ?? 1), ...(pet.skin && pet.skin !== pet.id ? { skin: pet.skin } : {}) };
}

/** 전투 펫 고유 특성 (C.659): 1번째 칸 펫 것 중 전투에서 도는 것 — 버프(m초) · 한 번(블록·방어막·따라 쓰기·회복). 아니면 null. cap = 쌓이는 최대(따라 쓰기) */
export interface PetBuffSpec { petId: string; kind: PetUniqueKind; value: number; every: number; duration: number; first: number; cap?: number }
export function petBuffOf(pet: PetCarry | null | undefined): PetBuffSpec | null {
  const n = petUniqueNumbers(pet);
  if (!pet || !n || !(PET_BUFF_KINDS.includes(n.kind) || PET_PULSE_KINDS.includes(n.kind)) || n.every <= 0) return null;
  const pulse = PET_PULSE_KINDS.includes(n.kind);
  return { petId: pet.id, kind: n.kind, value: n.value, every: n.every, duration: pulse ? 0 : n.duration, first: PX.uniqueFirstSeconds, ...(pulse ? { cap: n.cap } : {}) };
}

/** 전투 공통 특성 합 (C.650): 1번째 칸 펫에 낀 것만. elem = 속성 → 피해 +비율 · stat = 능력치 → +비율 · flat = 능력치 → +고정값 · heal 회복력 + · taken 받는 피해 − · revive 부활 체력(없으면 null) · healItems 회복 소모품 추가 수 */
export interface PetTraitSum { elem: Record<string, number>; stat: Record<string, number>; flat: Record<string, number>; heal: number; taken: number; revive: number | null; healItems: number }
export function petTraitSum(pet: Pick<PetCarry, 'traits'> | null | undefined): PetTraitSum {
  const out: PetTraitSum = { elem: {}, stat: {}, flat: {}, heal: 0, taken: 0, revive: null, healItems: 0 };
  for (const t of pet?.traits ?? []) {
    if (!PET_TRAIT_KINDS.includes(t.kind)) continue;
    const v = petTraitValue(t.kind, t.plus);
    const g = petTraitGroup(t.kind);
    if (g === 'elem') { const e = t.kind.slice(5); out.elem[e] = (out.elem[e] ?? 0) + v; }
    else if (g === 'stat') { const k = t.kind.slice(5); out.stat[k] = (out.stat[k] ?? 0) + v; }
    else if (g === 'flat') { const k = t.kind.slice(5); out.flat[k] = (out.flat[k] ?? 0) + v; }
    else if (g === 'heal') { out.heal += v; out.healItems += petHealItemsOf(t.plus); }
    else if (g === 'taken') out.taken += v;
    else if (g === 'revive') out.revive = Math.max(out.revive ?? 0, v);
  }
  out.taken = Math.min(0.9, out.taken);
  return out;
}

/** 이 펫에 낀 공통 특성 (종류·강화) */
function carriedTraits(state: PetState, id: string): { kind: string; plus: number }[] {
  const o = state.owned[id];
  if (!o) return [];
  return (o.slots ?? []).flatMap((uid) => { const t = uid ? state.traits.find((x) => x.uid === uid) : undefined; return t ? [{ kind: t.kind, plus: t.plus }] : []; });
}

/** 지금 데리고 다니는 펫 (원정 출발 때 복사) — 강화·공통 특성·스킨까지 */
export function carriedPet(state: PetState): PetCarry | null {
  const id = state.active;
  const o = id ? state.owned[id] : undefined;
  if (!id || !o) return null;
  const traits = carriedTraits(state, id);
  return { id, level: affinityOf(o.laps), up: { ...newPetUps(), ...o.up }, ...(traits.length ? { traits } : {}), ...(state.skin && state.skin !== id ? { skin: state.skin } : {}) };
}

/** 2번째 칸 펫 (power = 그 칸 피해 배율) — 같이 공격만(강화 공격력·공격 속도는 실림, 고유·공통 특성은 1번째 칸만). 칸이 열렸는지는 부르는 쪽(game.ts carriedPetsOf)이 본다 */
export function carriedPet2(state: PetState, power = 1): PetCarry | null {
  const id = state.active2;
  const o = id ? state.owned[id] : undefined;
  return id && o ? { id, level: affinityOf(o.laps), power, up: { ...newPetUps(), ...o.up } } : null;
}

// ── 강화·공통 특성 바꾸기 (C.650) — 골드는 부르는 쪽(src/inventory.ts)이 깎는다 ──

/** 펫 강화 +1 (최대면 false) */
export function upgradePet(state: PetState, id: string, key: PetUpKey): boolean {
  const o = state.owned[id];
  if (!o || o.up[key] >= PX.upgrade[key].max) return false;
  o.up[key]++;
  return true;
}

/** 공통 특성 하나 얻기 → uid */
export function addPetTrait(state: PetState, kind: string): string | null {
  if (!PET_TRAIT_KINDS.includes(kind)) return null;
  const uid = `pt${state.traitSeq++}`;
  state.traits.push({ uid, kind, plus: 0 });
  return uid;
}

/** 장착도 강화도 안 한 본체인가 (재료·판매로 나가도 되는 것) */
const isLoose = (state: Pick<PetState, 'traits' | 'owned'>, t: PetTraitItem): boolean => t.plus === 0 && !Object.values(state.owned).some((o) => (o.slots ?? []).includes(t.uid));

/** 그 종류의 가장 높은 강화 특성 (같은 종류를 여럿 산 옛 세이브도 있다). 안 가졌으면 undefined */
export function bestPetTrait(state: Pick<PetState, 'traits'>, kind: string): PetTraitItem | undefined {
  return state.traits.filter((t) => t.kind === kind).reduce<PetTraitItem | undefined>((a, t) => (a && a.plus >= t.plus ? a : t), undefined);
}

/** 가진 수 = 본체 + 남는 것 */
export const petTraitCount = (state: Pick<PetState, 'traits' | 'spare'>, kind: string): number => state.traits.filter((t) => t.kind === kind).length + (state.spare[kind] ?? 0);

/** 뽑은 특성 받기: 처음이면 본체(+0), 이미 있으면 남는 것 +1 (저절로 강화되지 않는다) */
export function gainPetTrait(state: PetState, kind: string): { kind: string; uid: string; isNew: boolean; count: number } | null {
  const cur = bestPetTrait(state, kind);
  const uid = cur?.uid ?? addPetTrait(state, kind);
  if (!uid) return null;
  if (cur) state.spare[kind] = (state.spare[kind] ?? 0) + 1;
  return { kind, uid, isNew: !cur, count: petTraitCount(state, kind) };
}

/** 이 본체를 강화할 때 쓸 수 있는 같은 특성 수: 남는 것 + 장착·강화하지 않은 다른 본체(옛 세이브) — 강화하는 본체 자신은 안 센다 */
export function petTraitMaterials(state: Pick<PetState, 'traits' | 'owned' | 'spare'>, uid: string): number {
  const t = state.traits.find((x) => x.uid === uid);
  return t ? (state.spare[t.kind] ?? 0) + state.traits.filter((x) => x.kind === t.kind && x.uid !== uid && isLoose(state, x)).length : 0;
}

/** 팔 수 있는 수: 남는 것 + 장착·강화하지 않은 본체 */
export const petTraitSellable = (state: Pick<PetState, 'traits' | 'owned' | 'spare'>, kind: string): number =>
  (state.spare[kind] ?? 0) + state.traits.filter((x) => x.kind === kind && isLoose(state, x)).length;

/** n개 빼기: 남는 것부터, 모자라면 장착·강화하지 않은 본체 (keep 본체는 남긴다). 모자라면 아무것도 안 하고 false */
export function takePetTraits(state: PetState, kind: string, n: number, keep?: string): boolean {
  const loose = state.traits.filter((x) => x.kind === kind && x.uid !== keep && isLoose(state, x));
  const spare = state.spare[kind] ?? 0;
  if (n < 1 || spare + loose.length < n) return false;
  const fromSpare = Math.min(spare, n);
  if (spare > fromSpare) state.spare[kind] = spare - fromSpare;
  else delete state.spare[kind];
  const gone = new Set(loose.slice(0, n - fromSpare).map((x) => x.uid));
  if (gone.size > 0) state.traits = state.traits.filter((x) => !gone.has(x.uid));
  return true;
}

/** 공통 특성 강화 +1: 같은 특성 enhanceSame 개를 쓴다 (최대·재료 부족이면 false) */
export function enhancePetTrait(state: PetState, uid: string): boolean {
  const t = state.traits.find((x) => x.uid === uid);
  if (!t || t.plus >= PX.common.maxPlus || !takePetTraits(state, t.kind, PX.common.enhanceSame, uid)) return false;
  t.plus++;
  return true;
}

/** 이 특성을 낀 펫 (없으면 null) */
export function petWearingTrait(state: PetState, uid: string): string | null {
  for (const [id, o] of Object.entries(state.owned)) if ((o.slots ?? []).includes(uid)) return id;
  return null;
}

/** 공통 특성 끼기·빼기 (uid null = 빼기). 다른 펫에 낀 것이면 그 펫에서 옮겨 온다. 한 펫 1개 제한(부활)을 넘으면 'unique' */
export function setPetTrait(state: PetState, id: string, slot: number, uid: string | null): true | 'no' | 'unique' {
  const o = state.owned[id];
  if (!o || slot < 0 || slot >= PX.common.slots) return 'no';
  if (uid === null) {
    if (o.slots[slot] === null) return 'no';
    o.slots[slot] = null;
    return true;
  }
  const t = state.traits.find((x) => x.uid === uid);
  if (!t || o.slots[slot] === uid) return 'no';
  const g = petTraitGroup(t.kind);
  if (PET_TRAIT_UNIQUE_GROUPS.includes(g) && o.slots.some((u, i) => i !== slot && u && u !== uid && petTraitGroup(state.traits.find((x) => x.uid === u)?.kind ?? '') === g)) return 'unique';
  const from = petWearingTrait(state, uid);
  if (from) { const f = state.owned[from]!; f.slots = f.slots.map((u) => (u === uid ? null : u)); }
  o.slots[slot] = uid;
  return true;
}

/** 펫 스킨 (GDD 5절 v6.377): 가진 펫 id 또는 null(그대로) */
export function setPetSkin(state: PetState, id: string | null): boolean {
  if (id !== null && !state.owned[id]) return false;
  if (state.skin === id) return false;
  state.skin = id;
  return true;
}

/** 펫을 얻는다. 이미 있으면 false */
export function grantPet(state: PetState, id: string, at: number): boolean {
  if (!isPetId(id) || state.owned[id]) return false;
  state.owned[id] = { laps: 0, gotAt: at, up: newPetUps(), slots: Array.from({ length: PX.common.slots }, () => null) };
  return true;
}

/** 데리고 가기(id) / 두고 가기(null). 안 가진 펫이면 false */
export function setActivePet(state: PetState, id: string | null): boolean {
  if (id !== null && !state.owned[id]) return false;
  if (state.active === id) return false;
  if (id !== null && state.active2 === id) state.active2 = state.active; // 2번째 칸 펫을 1번째로 = 서로 바꾼다
  state.active = id;
  return true;
}

/** 2번째 칸 데리고 가기(id) / 두고 가기(null). 1번째 칸 펫이면 서로 바꾼다 */
export function setActivePet2(state: PetState, id: string | null): boolean {
  if (id !== null && !state.owned[id]) return false;
  if (state.active2 === id) return false;
  if (id !== null && state.active === id) state.active = state.active2;
  state.active2 = id;
  return true;
}

/** 데리고 다닌 바퀴를 더한다. 친밀도가 오르면 { from, to } */
export function addPetLaps(state: PetState, id: string, laps: number): { from: number; to: number } | null {
  const o = state.owned[id];
  const n = Math.max(0, Math.floor(laps));
  if (!o || n === 0) return null;
  const from = affinityOf(o.laps);
  o.laps += n;
  const to = affinityOf(o.laps);
  return to > from ? { from, to } : null;
}

/** 아직 안 가진 펫 하나 무작위 — 이 종족 펫 목록(종족 설정 pets, C.569) 가운데 얻는 길에 든 펫만 (다 가졌으면 null) */
export function pickNewPet(state: PetState, rand: () => number, factionPets: readonly string[]): string | null {
  const pool = petPoolOf(factionPets).filter((id) => !state.owned[id]);
  return pool.length > 0 ? pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]! : null;
}

/** 이 종족 펫 목록 가운데 얻는 길에 든 펫 중 무작위 하나 (바퀴 끝 보상: 가진 펫이면 골드로 바뀐다) */
export function rollAnyPet(rand: () => number, factionPets: readonly string[]): string {
  const pool = petPoolOf(factionPets);
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
}

/** 이 종족이 쓸 수 있는 펫인가 (종족 설정 pets — GDD 9-4 v6.256, C.569) */
export function petAllowed(id: string | null | undefined, factionPets: readonly string[]): boolean {
  return typeof id === 'string' && isPetId(id) && factionPets.includes(id);
}

/** 전투 params 에 펫을 싣는다 (C.650 — 모든 전투가 이 함수 하나로): 펫 공격(1·2번째 칸) · 1번째 칸 고유 특성 버프 · 공통 특성(능력치 +% 는 지금 능력치에 곱함, 고정값은 더함, 나머지는 petTraits).
 *  장비·진화 뒤에 부른다(능력치 % = 장비 더한 값의 %). 펫이 없으면 전부 비운다 */
export function applyPetsToParams(
  params: Partial<CombatParams>,
  pet: PetCarry | null | undefined,
  pet2?: PetCarry | null,
): void {
  params.petAttack = petAttackOf(pet);
  params.petAttack2 = petAttackOf(pet2);
  params.petBuff = petBuffOf(pet);
  const sum = pet && getPet(pet.id) ? petTraitSum(pet) : null;
  const has = sum && (sum.heal > 0 || sum.taken > 0 || sum.revive !== null || Object.keys(sum.elem).length > 0);
  params.petTraits = has ? sum : null;
  if (sum && Object.keys(sum.stat).length + Object.keys(sum.flat).length > 0) {
    const r = params.playerRefStat ?? BALANCE.provisional.stats.tierTotals[0]! / STAT_IDS.length; // 없으면 combat 기본값(1단계 기준 몸)과 같은 식
    const st: Stats = { ...(params.playerStats ?? { hp: r, atk: r, int: r, def: r, spr: r, aspd: r, bspd: r }) };
    for (const [k, v] of Object.entries(sum.stat)) if (k in st) st[k as keyof Stats] *= 1 + v;
    for (const [k, v] of Object.entries(sum.flat)) if (k in st) st[k as keyof Stats] += v; // 고정값은 % 뒤에 더한다 (서로 안 곱함)
    params.playerStats = st;
  }
}
