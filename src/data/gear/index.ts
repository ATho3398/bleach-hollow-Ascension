// 장비 (GDD 91장 v5.187 확정, C.150 가칭·provisional → 241-D C.397): 칸 6개(무기·방어구·신발·장신구 1·2·3) · 종류 4(장신구 두 칸은 같은 종류) · 등급 4 · 영웅·전설 특수 효과 1줄.
// 칸 이름은 종족 설정(faction json gearSlotNames), 수치는 balance.ts provisional.gear, 그림 없으면 종류 아이콘(아이콘 스프라이트). 여기는 종류·칸·특수 효과 종류만.
import raw from './gear.json';
import { STAT_IDS } from '../schema';

export const GEAR_KINDS = ['weapon', 'armor', 'shoes', 'accessory'] as const;
export type GearKind = (typeof GEAR_KINDS)[number];
export const GEAR_SLOTS = ['weapon', 'armor', 'shoes', 'acc1', 'acc2', 'acc3'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];
/** 등급 (GDD 91장 3번): 블록 등급과 같은 4단계. 표시 이름은 공통 */
export const GEAR_GRADES = ['normal', 'rare', 'epic', 'legendary'] as const;
export type GearGrade = (typeof GEAR_GRADES)[number];
export const GEAR_GRADE_NAMES: Record<GearGrade, string> = { normal: '노멀', rare: '레어', epic: '영웅', legendary: '전설' };
/** 특수 효과 종류 (GDD 91장 4번 예: 조 블록 피해 +10%, 강적에게 피해 +8%): family = 그 계열 블록 피해, elite = 강적·보스에게 피해, critDamage = 치명 피해, shield = 전투 시작 보호막 */
/** activeShield·activeBurst = 전투 [장비] 버튼 발동 효과 (GDD 105장 수정 4, C.177) */
export const GEAR_SPECIAL_EFFECTS = ['family', 'elite', 'critDamage', 'shield', 'activeShield', 'activeBurst'] as const;
/** 전투 [장비] 버튼이 쓰는 발동 효과인가 */
export const isActiveGearEffect = (e: GearSpecialEffect): boolean => e === 'activeShield' || e === 'activeBurst';
export type GearSpecialEffect = (typeof GEAR_SPECIAL_EFFECTS)[number];

export interface GearSpecialDef {
  id: string;
  effect: GearSpecialEffect;
  /** effect 'family' 의 계열 id (종족 설정 families[].id — 이름은 종족 설정) */
  family?: string;
  /** 발동 효과 이름 (전투 [장비] 버튼·상세 창) */
  name?: string;
}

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
  for (const r of raw.specials as { id?: unknown; effect?: unknown; family?: unknown; name?: unknown }[]) {
    if (typeof r.id !== 'string' || !isIn(GEAR_SPECIAL_EFFECTS, r.effect) || (r.effect === 'family' && typeof r.family !== 'string')) errors.push(`specials: ${String(r.id)}`);
    else specials.push({ id: r.id, effect: r.effect, ...(typeof r.family === 'string' ? { family: r.family } : {}), ...(typeof r.name === 'string' ? { name: r.name } : {}) });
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
/** 아이템인 장비 종류 (GDD 9-1 v6.269, C.5WW): 무기는 아이템이 아니라 그 캐릭터의 고유 무기(무기 칸 = 무기 능력 창) — gear.json kinds item: false.
 *  굴림·상점·드롭·보관함·테스트 아이템 생성은 이 목록만 */
export const GEAR_ITEM_KINDS: readonly GearKind[] = P.itemKinds;
export const isGearItemKind = (k: unknown): k is GearKind => (GEAR_ITEM_KINDS as readonly unknown[]).includes(k);
/** 아이템을 끼우는 칸 (무기 칸 제외) */
export const GEAR_ITEM_SLOTS: readonly GearSlot[] = GEAR_SLOTS.filter((s) => isGearItemKind(P.slotKind[s]));

/** 장비 해금 때 주는 낡은 장비 (GDD 243장 3, provisional): 종류마다 노멀 1개 · 종족 공통 이름 */
export const STARTER_GEAR: readonly { kind: GearKind; name: string }[] = ((raw as { starter?: unknown }).starter as { kind?: unknown; name?: unknown }[] | undefined ?? []).map((r) => {
  if (!isIn(GEAR_KINDS, r.kind) || typeof r.name !== 'string' || !r.name) throw new Error(`장비 데이터 오류: starter ${String(r.kind)}`);
  return { kind: r.kind, name: r.name };
});

/** 전설 = 이름 있는 장비 (GDD 9-1 v6.268, 사용자 2026-11-30): id·이름·종류·능력치 줄(stat 키 — 힘·체력 등 + 'crit').
 *  능력(특수 효과)은 [미정] — 지금은 전설 등급 능력치 줄만. factions 빈 배열 = 두 종족 공용(종족 전용은 나중에 데이터로) */
export interface GearLegendDef {
  id: string;
  name: string;
  kind: GearKind;
  stats: readonly string[];
  factions: readonly string[];
}

const LEGEND_STAT_KEYS: readonly string[] = [...STAT_IDS, 'crit'];
export const GEAR_LEGENDS: readonly GearLegendDef[] = (((raw as { legends?: unknown }).legends ?? []) as { id?: unknown; name?: unknown; kind?: unknown; stats?: unknown; factions?: unknown }[]).map((r) => {
  const stats = Array.isArray(r.stats) ? r.stats.filter((x): x is string => typeof x === 'string') : [];
  if (typeof r.id !== 'string' || typeof r.name !== 'string' || !r.name || !isIn(GEAR_ITEM_KINDS, r.kind) || stats.length === 0 || stats.some((x) => !LEGEND_STAT_KEYS.includes(x))) {
    throw new Error(`장비 데이터 오류: legends ${String(r.id)}`);
  }
  return { id: r.id, name: r.name, kind: r.kind, stats, factions: Array.isArray(r.factions) ? r.factions.filter((f): f is string => typeof f === 'string') : [] };
});
if (new Set(GEAR_LEGENDS.map((l) => l.id)).size !== GEAR_LEGENDS.length) throw new Error('장비 데이터 오류: legends id 중복');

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
