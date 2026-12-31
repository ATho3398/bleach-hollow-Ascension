// 추가 효과 (GDD 9-1·17-5, C.1003): 원래 고유 효과 목록이 없는 물건(이름 있는 영웅 장비·펫·진화체)에 패치 툴이 붙이는 효과. 기본은 모두 빈 목록.
// 목록은 데이터에서 저절로 만든다 — 새 펫·진화체가 생기면 툴에도 바로 나온다. 엔진은 전설·칭호와 같은 합(weapon.carryWith)에 싣는다. 종족·id 분기 없음
import { patchTree } from '../config/patch/runtime';
import { FORM_TABLE } from './evolution';
import { GEAR_NAMED, gearNamedByName, getGearLegend, type GearKind } from './gear';
import petsRaw from './pets/pets.json';
import { readUniqueFx, type UniqueFx } from './uniqueFx';

export type ExtraFxBox = 'gear' | 'pets' | 'forms';
type Lists = Record<string, readonly UniqueFx[]>;
const empty = (list: readonly { id: string }[]): Lists => Object.fromEntries(list.map((x) => [x.id, []]));

const tree: Record<ExtraFxBox, Lists> = patchTree('data/extraFx', { gear: empty(GEAR_NAMED), pets: empty((petsRaw.pets as readonly { id: string; hidden?: boolean }[]).filter((p) => !p.hidden)), forms: empty(FORM_TABLE) });
for (const [box, lists] of Object.entries(tree)) for (const [id, list] of Object.entries(lists)) readUniqueFx(list, `추가 효과 ${box} ${id}`);

const NONE: readonly UniqueFx[] = [];
export const extraFxOf = (box: ExtraFxBox, id: string | null | undefined): readonly UniqueFx[] => (id ? tree[box][id] ?? NONE : NONE);

/** 장비 하나의 고정 효과: 전설 = 고유 효과, 이름 있는 영웅 장비 = 추가 효과. key = 같은 이름을 둘 이상 껴도 한 번만 세는 표 */
export function gearFxOf(it: { kind?: GearKind; legend?: string; name?: string } | undefined): { key: string; fx: readonly UniqueFx[] } {
  if (it?.legend) return { key: it.legend, fx: getGearLegend(it.legend)?.unique ?? NONE };
  const named = it?.kind ? gearNamedByName(it.name, it.kind) : undefined;
  return { key: named?.id ?? '', fx: extraFxOf('gear', named?.id) };
}
