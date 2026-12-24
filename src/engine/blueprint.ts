// 영웅 장비 설계도 (C.681, GDD 5-5·9-2 — 사용자 2026-12-07 "영웅 템 설계도 만들어서 우라하라상점에서 팔게하고" · 쓰임 = 마스터 추천안 "니맘대로 정해"):
// 우라하라에서 산다 → 가방 기타(shared.items, id 'bp:<종류>:<옵션>') → 대장장이 [장비 제작]에서 설계도 1장 + 그 설계도 재료 종류마다 matEach 개 + 골드 → 그 영웅 장비 1개.
// 옵션 종류는 설계도에 고정(방어구 5종 / 장신구 옵션 18종), 값만 굴린다(rollGear opt). 종족 무관 — 수치·재료는 balance provisional.blueprint.
import { BALANCE } from '../config/balance';
import { ARMOR_TYPE_NAMES, ARMOR_TYPES, armorItemLabel, GEAR_GRADE_NAMES, GEAR_LEGENDS, getGearLegend, type ArmorType } from '../data/gear';
import { elementName, statName } from '../data/elements';
import { STAT_IDS, type StatId } from '../data/schema';
import { ACC_OPTIONS } from './gear';

export type BlueprintKind = 'armor' | 'accessory' | 'legend';
const PREFIX = 'bp:';
export const blueprintId = (kind: BlueprintKind, opt: string): string => `${PREFIX}${kind}:${opt}`;
/** 영웅 설계도 23종 (방어구 5 + 장신구 옵션 18) */
export const EPIC_BLUEPRINT_IDS: readonly string[] = [...ARMOR_TYPES.map((o) => blueprintId('armor', o)), ...ACC_OPTIONS.map((o) => blueprintId('accessory', o))];
/** 전설 설계도 15종 (C.681, 사용자 2026-12-07 "전설 설계도는 3티어이상에서만") — 대장장이 전설 제작에 1장 든다 */
export const LEGEND_BLUEPRINT_IDS: readonly string[] = GEAR_LEGENDS.map((l) => blueprintId('legend', l.id));
export const legendBlueprintId = (legendId: string): string => blueprintId('legend', legendId);
export const BLUEPRINT_IDS: readonly string[] = [...EPIC_BLUEPRINT_IDS, ...LEGEND_BLUEPRINT_IDS];

export function parseBlueprint(id: unknown): { kind: BlueprintKind; opt: string } | null {
  if (typeof id !== 'string' || !id.startsWith(PREFIX)) return null;
  const rest = id.slice(PREFIX.length);
  const i = rest.indexOf(':');
  if (i < 0) return null;
  const kind = rest.slice(0, i);
  const opt = rest.slice(i + 1);
  if (kind === 'armor' && (ARMOR_TYPES as readonly string[]).includes(opt)) return { kind, opt };
  if (kind === 'accessory' && ACC_OPTIONS.includes(opt)) return { kind, opt };
  if (kind === 'legend' && getGearLegend(opt)) return { kind, opt };
  return null;
}

/** 설계도 제작 비용 (provisional): 재료 = 그 설계도 재료 종류마다 matEach + 골드 */
export function blueprintCost(id: string): { mats: Record<string, number>; gold: number } | null {
  const p = parseBlueprint(id);
  if (!p || p.kind === 'legend') return null; // 전설 = 전설 제작 비용(smith craftCost) + 설계도 1장
  const B = BALANCE.provisional.blueprint;
  const mats = p.kind === 'armor' ? B.armorMats[p.opt] ?? [] : B.accessoryMats;
  return { mats: Object.fromEntries(mats.map((m) => [m, B.matEach])), gold: B.gold };
}

/** 설계도 이름 = '영웅 물방 방어구 설계도' · '영웅 힘 장신구 설계도' (장비 이름 규칙과 같음 — 이름은 종족 설정 칸 이름) */
export function blueprintName(id: string, faction: { id: string; gearSlotNames: Record<string, string> }): string {
  const p = parseBlueprint(id);
  if (!p) return id;
  if (p.kind === 'legend') return `${GEAR_GRADE_NAMES.legendary} ${getGearLegend(p.opt)!.name} 설계도`;
  return `${fixedGearLabel('epic', p.kind, p.opt, faction)} 설계도`;
}

/** 종류·옵션이 정해진 장비 이름 '레어 물방 방어구' · '힘 장신구'(일반 장신구는 등급 글자 없음) · '영웅 물 장신구' — 장비 이름 규칙(inventory.gearName)과 같음 (C.684 우라하라 정해진 장비) */
export function fixedGearLabel(grade: 'normal' | 'rare' | 'epic', kind: 'armor' | 'accessory', opt: string, faction: { id: string; gearSlotNames: Record<string, string> }): string {
  const own = kind === 'armor' ? armorItemLabel(opt, grade) : null; // '퀸시 제복(레어)' (GDD 9-1 v6.514)
  if (own) return own;
  const o = kind === 'armor' ? ARMOR_TYPE_NAMES[opt as ArmorType]
    : (STAT_IDS as readonly string[]).includes(opt) ? statName(opt as StatId, faction.id)
    : opt.startsWith('el:') ? elementName(opt.slice(3), faction.id)
    : ({ allStat: '올스탯', allElem: '올속성', block: '블록', crit: '치명', motion: '모션' } as Record<string, string>)[opt] ?? opt;
  const g = kind === 'accessory' && grade !== 'epic' ? '' : `${GEAR_GRADE_NAMES[grade]} `;
  return `${g}${o} ${faction.gearSlotNames[kind === 'armor' ? 'armor' : 'acc1'] ?? ''}`;
}

/** 설계도가 만드는 장비 종류 (전설 = 그 이름 장비 종류) */
export function blueprintGearKind(id: string): 'armor' | 'accessory' {
  const p = parseBlueprint(id);
  if (p?.kind === 'legend') return getGearLegend(p.opt)!.kind as 'armor' | 'accessory';
  return p?.kind === 'accessory' ? 'accessory' : 'armor';
}
