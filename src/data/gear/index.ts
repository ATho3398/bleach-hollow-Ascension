// 장비 (GDD 9-1 v6.384 장비 개편 1차, 사용자 2026-12-05): 칸 5개(무기·방어구·장신구 1·2·3 — 신발 삭제) · 종류 3(무기는 아이템 아님, 장신구 세 칸은 같은 종류) · 등급 4.
// 노말~영웅 = 특수 효과 없음(방어구 5종·장신구 옵션 1줄), 전설 = 이름 장비(고유 효과 unique + 공통 효과 3줄).
// 칸 이름은 종족 설정(faction json gearSlotNames), 수치는 balance.ts provisional.gear, 그림 없으면 종류 아이콘(아이콘 스프라이트). 여기는 종류·칸·특수 효과 종류만.
import raw from './gear.json';
import { MATERIAL_IDS } from '../materials';
import { isPatchedFx } from '../../config/patch/runtime';
import { readUniqueFx, type UniqueFx } from '../uniqueFx';

export const GEAR_KINDS = ['weapon', 'armor', 'accessory'] as const;
export type GearKind = (typeof GEAR_KINDS)[number];
export const GEAR_SLOTS = ['weapon', 'armor', 'acc1', 'acc2', 'acc3'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];
/** 등급 (GDD 91장 3번): 블록 등급과 같은 4단계. 표시 이름은 공통 */
export const GEAR_GRADES = ['normal', 'rare', 'epic', 'legendary'] as const;
export type GearGrade = (typeof GEAR_GRADES)[number];
export const GEAR_GRADE_NAMES: Record<GearGrade, string> = { normal: '노멀', rare: '레어', epic: '영웅', legendary: '전설' };
/** 특수 효과 종류 = 이제 무기 각인석 효과만 (GDD 9-1 v6.384: 장비 특수 효과·발동 장비 방패 부적·폭발석 삭제 — 각인석은 그대로):
 *  family = 그 계열 블록 피해, elite = 강적·보스에게 피해, critDamage = 치명 피해, shield = 전투 시작 보호막 */
export const GEAR_SPECIAL_EFFECTS = ['family', 'elite', 'critDamage', 'shield'] as const;
export type GearSpecialEffect = (typeof GEAR_SPECIAL_EFFECTS)[number];

export interface GearSpecialDef {
  id: string;
  effect: GearSpecialEffect;
  /** effect 'family' 의 계열 id (종족 설정 families[].id — 이름은 종족 설정) */
  family?: string;
}

/** 노말~영웅 방어구 5종 (GDD 9-1 v6.384): 물방 특화·마방 특화·양방(수치 낮게)·최대 체력·회피 — 줄 수치는 balance gear.armorLines */
export const ARMOR_TYPES = ['def', 'spr', 'both', 'hp', 'dodge'] as const;
export type ArmorType = (typeof ARMOR_TYPES)[number];

const isIn = <T extends string>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v);

function parse(): { icons: Record<GearKind, string>; factions: Record<GearKind, readonly string[]>; slotKind: Record<GearSlot, GearKind>; specials: GearSpecialDef[]; itemKinds: GearKind[] } {
  const errors: string[] = [];
  const icons = {} as Record<GearKind, string>;
  const factions = {} as Record<GearKind, readonly string[]>;
  const itemKinds: GearKind[] = [];
  for (const k of raw.kinds as { id?: unknown; icon?: unknown; factions?: unknown; item?: unknown }[]) {
    if (!isIn(GEAR_KINDS, k.id) || typeof k.icon !== 'string') errors.push(`kinds: ${String(k.id)}`);
    else {
      icons[k.id] = k.icon;
      if (k.item !== false) itemKinds.push(k.id);
      factions[k.id] = Array.isArray(k.factions) ? k.factions.filter((f): f is string => typeof f === 'string') : [];
    }
  }
  const slotKind = {} as Record<GearSlot, GearKind>;
  for (const s of raw.slots) {
    if (!isIn(GEAR_SLOTS, s.id) || !isIn(GEAR_KINDS, s.kind)) errors.push(`slots: ${String(s.id)}`);
    else slotKind[s.id] = s.kind;
  }
  for (const k of GEAR_KINDS) if (!icons[k]) errors.push(`kinds 에 ${k} 없음`);
  for (const s of GEAR_SLOTS) if (!slotKind[s]) errors.push(`slots 에 ${s} 없음`);
  const specials: GearSpecialDef[] = [];
  for (const r of raw.specials as { id?: unknown; effect?: unknown; family?: unknown }[]) {
    if (typeof r.id !== 'string' || !isIn(GEAR_SPECIAL_EFFECTS, r.effect) || (r.effect === 'family' && typeof r.family !== 'string')) errors.push(`specials: ${String(r.id)}`);
    else specials.push({ id: r.id, effect: r.effect, ...(typeof r.family === 'string' ? { family: r.family } : {}) });
  }
  if (errors.length) throw new Error(`장비 데이터 오류: ${errors.join(', ')}`);
  return { icons, factions, slotKind, specials, itemKinds };
}

const P = parse();
export const GEAR_PROVISIONAL: boolean = raw.provisional;
/** 종류 → 아이콘 id (그림이 없을 때 카드·칸 그림) */
export const GEAR_KIND_ICONS: Readonly<Record<GearKind, string>> = P.icons;
/** 칸 → 받는 종류 (장신구 1·2 는 같은 종류) */
export const GEAR_SLOT_KIND: Readonly<Record<GearSlot, GearKind>> = P.slotKind;
/** 종족 전용 장비 칸 (GDD 241-D 1, 구조만): 비면 두 종족 공용. 지금은 모두 비어 있다 — 종족 전용 장비는 나중에 데이터로 */
export const GEAR_KIND_FACTIONS: Readonly<Record<GearKind, readonly string[]>> = P.factions;
/** 이 종족이 이 종류 장비를 쓸 수 있나 (faction 제한이 비면 공용) */
export function gearKindAllowed(kind: GearKind, factionId: string): boolean {
  const f = GEAR_KIND_FACTIONS[kind];
  return !f || f.length === 0 || f.includes(factionId);
}
export const GEAR_SPECIALS: readonly GearSpecialDef[] = P.specials;
/** 아이템인 장비 종류 (GDD 9-1 v6.269, C.583): 무기는 아이템이 아니라 그 캐릭터의 고유 무기(무기 칸 = 무기 능력 창) — gear.json kinds item: false.
 *  굴림·상점·드롭·보관함·테스트 아이템 생성은 이 목록만 */
export const GEAR_ITEM_KINDS: readonly GearKind[] = P.itemKinds;
export const isGearItemKind = (k: unknown): k is GearKind => (GEAR_ITEM_KINDS as readonly unknown[]).includes(k);
/** 아이템을 끼우는 칸 (무기 칸 제외) */
export const GEAR_ITEM_SLOTS: readonly GearSlot[] = GEAR_SLOTS.filter((s) => isGearItemKind(P.slotKind[s]));

/** 방어구 5종 표시 이름 (공통 — gear.json armorTypes): 장비 이름 '레어 물방 방어구' */
export const ARMOR_TYPE_NAMES: Readonly<Record<ArmorType, string>> = (() => {
  const out = {} as Record<ArmorType, string>;
  for (const r of ((raw as { armorTypes?: unknown }).armorTypes ?? []) as { id?: unknown; name?: unknown }[]) {
    if (!isIn(ARMOR_TYPES, r.id) || typeof r.name !== 'string' || !r.name) throw new Error(`장비 데이터 오류: armorTypes ${String(r.id)}`);
    out[r.id] = r.name;
  }
  for (const t of ARMOR_TYPES) if (!out[t]) throw new Error(`장비 데이터 오류: armorTypes 에 ${t} 없음`);
  return out;
})();
/** 방어구 종류의 고유 이름 (GDD 9-1 v6.514, 사용자 2026-12-10 — gear.json armorTypes item): 있으면 장비 이름 = '퀸시 제복(레어)' 꼴, 없는 종류는 옛 '레어 물방 방어구' 그대로 */
export const ARMOR_ITEM_NAMES: Readonly<Partial<Record<ArmorType, string>>> = (() => {
  const out: Partial<Record<ArmorType, string>> = {};
  for (const r of ((raw as { armorTypes?: unknown }).armorTypes ?? []) as { id?: unknown; item?: unknown }[]) {
    if (isIn(ARMOR_TYPES, r.id) && typeof r.item === 'string' && r.item) out[r.id] = r.item;
  }
  return out;
})();
/** 고유 이름이 있는 방어구의 이름: '퀸시 제복(레어)' — 없으면 null */
export function armorItemLabel(opt: string | undefined, grade: GearGrade): string | null {
  const n = opt ? ARMOR_ITEM_NAMES[opt as ArmorType] : undefined;
  return n ? `${n}(${GEAR_GRADE_NAMES[grade]})` : null;
}

/** 장비 해금 때 주는 낡은 장비 (GDD 243장 3 → 9-1 v6.384 신발 삭제, provisional): 낡은 방어구 노멀 1개 · 종족 공통 이름 */
export const STARTER_GEAR: readonly { kind: GearKind; name: string }[] = ((raw as { starter?: unknown }).starter as { kind?: unknown; name?: unknown }[] | undefined ?? []).map((r) => {
  if (!isIn(GEAR_KINDS, r.kind) || typeof r.name !== 'string' || !r.name) throw new Error(`장비 데이터 오류: starter ${String(r.kind)}`);
  return { kind: r.kind, name: r.name };
});

/** 전설 = 이름 있는 장비 (GDD 9-1 v6.384): id·이름·종류·기본 옵션(base).
 *  base: 방어구 'armor' = 체력·방어·정신력 · 'armorDodge' = 그것 + 회피 / 장신구 = 능력치 키(hp·atk·int·def·spr) 하나 또는 'allStat'.
 *  (base 는 옛 기본 옵션 자리 — 지금 수치는 공통 효과 3줄이 낸다.) factions 빈 배열 = 두 종족 공용 */
export const LEGEND_BASES = ['armor', 'armorDodge', 'hp', 'atk', 'int', 'def', 'spr', 'allStat'] as const;
export type LegendBase = (typeof LEGEND_BASES)[number];
export interface GearLegendDef {
  id: string;
  name: string;
  kind: GearKind;
  base: LegendBase;
  /** 그 장비 재료 (재료 22종 id, C.663): 대장장이 제작·랜덤 옵션 다시 굴리기·전설 강화에 든다 */
  materials: readonly string[];
  /** 고유 효과 (GDD 9-1, 사용자 2026-12-22): 이름마다 정해진 효과 — 공통 효과 3줄과 별도, 변환·세공·강화 대상 아님. 종류는 data/uniqueFx */
  unique: readonly UniqueFx[];
  factions: readonly string[];
}

export const GEAR_LEGENDS: readonly GearLegendDef[] = (((raw as { legends?: unknown }).legends ?? []) as { id?: unknown; name?: unknown; kind?: unknown; base?: unknown; materials?: unknown; unique?: unknown; factions?: unknown }[]).map((r) => {
  const mats = Array.isArray(r.materials) ? r.materials.filter((x): x is string => typeof x === 'string' && MATERIAL_IDS.includes(x)) : [];
  if (mats.length === 0 || mats.length !== (r.materials as unknown[]).length) throw new Error(`장비 데이터 오류: legends ${String(r.id)} materials`);
  const armorBase = r.base === 'armor' || r.base === 'armorDodge';
  if (typeof r.id !== 'string' || typeof r.name !== 'string' || !r.name || !isIn(GEAR_ITEM_KINDS, r.kind) || !isIn(LEGEND_BASES, r.base) || armorBase !== (r.kind === 'armor')) {
    throw new Error(`장비 데이터 오류: legends ${String(r.id)}`);
  }
  const unique = readUniqueFx(r.unique, `legends ${r.id}`);
  if (unique.length === 0 && !isPatchedFx(r.unique)) throw new Error(`장비 데이터 오류: legends ${r.id} unique 가 비었다`);
  return { id: r.id, name: r.name, kind: r.kind, base: r.base, materials: mats, unique, factions: Array.isArray(r.factions) ? r.factions.filter((f): f is string => typeof f === 'string') : [] };
});
/** 삭제된 전설 id (GDD 9-1 v6.384 비염각의 장화) — 옛 세이브 변환이 판매가 골드로 바꾼다 */
export const REMOVED_LEGEND_IDS: readonly string[] = ((raw as { removedLegends?: unknown }).removedLegends as string[] | undefined) ?? [];
if (new Set(GEAR_LEGENDS.map((l) => l.id)).size !== GEAR_LEGENDS.length) throw new Error('장비 데이터 오류: legends id 중복');

/** 이름 있는 전설 아래 등급 장비 (GDD 9-1 v6.459, 사용자 2026-12-08 부대장 완장 = 영웅): id·이름·종류·등급만 — 능력은 그 등급의 보통 굴림(고유 능력·얻는 곳 [미정]).
 *  장비에는 이름(GearItem.name — 고정 이름 칸)으로 남고, 그림은 `gear-<id>` */
export interface GearNamedDef { id: string; name: string; kind: GearKind; grade: GearGrade }
export const GEAR_NAMED: readonly GearNamedDef[] = (((raw as { named?: unknown }).named ?? []) as { id?: unknown; name?: unknown; kind?: unknown; grade?: unknown }[]).map((r) => {
  if (typeof r.id !== 'string' || typeof r.name !== 'string' || !r.name || !isIn(GEAR_ITEM_KINDS, r.kind) || !isIn(GEAR_GRADES, r.grade) || r.grade === 'legendary') throw new Error(`장비 데이터 오류: named ${String(r.id)}`);
  return { id: r.id, name: r.name, kind: r.kind, grade: r.grade };
});
if (new Set(GEAR_NAMED.map((n) => n.name)).size !== GEAR_NAMED.length || GEAR_NAMED.some((n) => GEAR_LEGENDS.some((l) => l.name === n.name))) throw new Error('장비 데이터 오류: named 이름 중복');
export function getGearNamed(id: string): GearNamedDef | undefined {
  return GEAR_NAMED.find((n) => n.id === id);
}
/** 장비의 고정 이름으로 이름 장비 찾기 (그림 고르기) */
export function gearNamedByName(name: string | undefined, kind: GearKind): GearNamedDef | undefined {
  return name ? GEAR_NAMED.find((n) => n.name === name && n.kind === kind) : undefined;
}

export function getGearLegend(id: string): GearLegendDef | undefined {
  return GEAR_LEGENDS.find((l) => l.id === id);
}
/** 이 종류의 전설(이름 장비) 목록 — 무기는 비어 있다(무기는 고유 무기, GDD 9-1 v6.269) */
export function legendsOfKind(kind: GearKind): readonly GearLegendDef[] {
  return GEAR_LEGENDS.filter((l) => l.kind === kind);
}
/** 전설이 있는 종류 (전설이 뽑혔는데 종류에 이름 장비가 없으면(무기) 이 중에서 다시 뽑는다 — provisional) */
export const GEAR_LEGEND_KINDS: readonly GearKind[] = GEAR_ITEM_KINDS.filter((k) => legendsOfKind(k).length > 0);

export function getGearSpecial(id: string): GearSpecialDef | undefined {
  return GEAR_SPECIALS.find((s) => s.id === id);
}
export const isGearKind = (v: unknown): v is GearKind => isIn(GEAR_KINDS, v);
export const isGearSlot = (v: unknown): v is GearSlot => isIn(GEAR_SLOTS, v);
export const isGearGrade = (v: unknown): v is GearGrade => isIn(GEAR_GRADES, v);
/** 이 종류를 받는 칸들 (장신구 = 세 칸) */
export function slotsForKind(kind: GearKind): GearSlot[] {
  return GEAR_SLOTS.filter((s) => GEAR_SLOT_KIND[s] === kind);
}
