// 칭호 달기 (GDD 11-3): 해금한 칭호 하나를 골라 단다 — 슬롯 공유(트랙을 바꿔도 그대로), 다른 종족 전용 칭호면 그 트랙에서는 쉰다.
// 단 칭호의 효과(titles.json effects)는 장비 고유 효과와 같은 합(weapon.loadoutCarry)에 실린다. 모험 중에는 못 바꾼다(전투 중에는 이 화면이 없다). 종족·칭호 id 분기 없음
import { TITLES, titleForFaction } from './data/titles';
import type { TitleDef } from './data/schema';
import type { UniqueFx } from './data/uniqueFx';
import type { SaveData } from './game';

type WornSave = Pick<SaveData, 'titles' | 'titleWorn' | 'factionId'>;

/** 지금 단 칭호 (해금한 것 · 이 종족 것만). 없으면 null */
export function wornTitle(save: WornSave): TitleDef | null {
  const id = save.titleWorn;
  if (!id || !(save.titles ?? []).some((t) => t.titleId === id)) return null;
  const def = TITLES.find((d) => d.id === id);
  return def && titleForFaction(def, save.factionId) ? def : null;
}

/** 단 칭호의 효과 목록 */
export const wornTitleEffects = (save: WornSave): readonly UniqueFx[] => wornTitle(save)?.effects ?? [];

/** 칭호 달기(id) · 떼기(null). 모험 중이거나 해금하지 않았거나 이 종족 칭호가 아니면 false */
export function wearTitle(save: WornSave & Pick<SaveData, 'activeExpedition'>, id: string | null): boolean {
  if (save.activeExpedition != null) return false;
  if (id === null) {
    delete save.titleWorn;
    return true;
  }
  const def = TITLES.find((d) => d.id === id);
  if (!def || !titleForFaction(def, save.factionId) || !save.titles.some((t) => t.titleId === id)) return false;
  save.titleWorn = id;
  return true;
}

/** 불러온 값 정리: 모르는 칭호·해금하지 않은 칭호면 뗀다 */
export function sanitizeWornTitle(save: Pick<SaveData, 'titles' | 'titleWorn'>): void {
  const id = save.titleWorn as unknown;
  if (typeof id !== 'string' || !TITLES.some((d) => d.id === id) || !save.titles.some((t) => t?.titleId === id)) delete save.titleWorn;
}
