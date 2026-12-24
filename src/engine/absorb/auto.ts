// 자동 흡수 (GDD 6-17 v6.294 '자동 모드' ③, 사용자 2026-12-01 "흡수는 자동에 흡수 옵션 만들어서, 선택한 속성, 스텟만 흡수할 수 있게 해."):
// 흡수할 속성(여러 개)과 능력치(여러 개)를 미리 고르면 흡수 화면에서 갈래·블록을 자동으로 고른다.
// 순수 함수만 — 종족 무관(속성·능력치 id 만 본다). 원정에 실제로 적용하는 것은 expedition.ts autoAbsorb, 옵션 저장은 game.ts 트랙 칸 autoAbsorb.
import { STAT_IDS, type StatId } from '../../data/schema';
import { ELEMENT_IDS } from '../../data/elements';
import { FACTIONS } from '../../data/factions';
import { TRAITS } from '../../data/traits';
import type { BuildState } from './build';
import { ownsTraitBlock } from './build';
import type { AbsorbOffer } from './offer';
import { absorbRisk, type AbsorbMode } from './risk';

/** 자동 흡수 옵션 (트랙마다 세이브): 고른 속성 id · 고른 블록 종류 id(종족 설정 families) · 고른 능력치 id. 기본 = 전부(= 지금처럼 늘 '둘 다') */
export interface AutoAbsorbOptions {
  elements: string[];
  families: string[];
  stats: StatId[];
}

/** 자동 흡수 결정: mode = 흡수 갈래('none' = 놓아주기). blockId = 둘 다·속성만일 때 고를 블록(후보가 없으면 없음 — 블록 없이 효과만) */
export interface AutoAbsorbChoice {
  mode: AbsorbMode | 'none';
  blockId?: string;
}

/** 결정에 필요한 지금 상태 (원정에서 채운다 — expedition.autoAbsorbState) */
export interface AutoAbsorbState {
  /** 보유 블록 (새 블록인지 가리는 데) */
  build: Pick<BuildState, 'owned'>;
  /** 능력치마다 이번 흡수로 실제로 더 오를 수 있나 (노력치 상한이 차면 false·0) */
  evRoom: Partial<Record<StatId, number>>;
  /** 지금 리스크 · 한계 */
  risk: number;
  riskLimit: number;
  /** 보스 블록 (보스를 이겼을 때 그 보스의 블록 — 후보에 있으면 그것을 고른다) */
  bossTrait?: string | null;
}

export const AUTO_ABSORB_ELEMENTS: readonly string[] = ELEMENT_IDS;
/** 블록 종류 id — 모든 종족 설정의 families 를 모은 것 (화면은 내 종족 것만 이름으로 보인다) */
export const AUTO_ABSORB_FAMILIES: readonly string[] = [...new Set(FACTIONS.flatMap((f) => f.families.map((x) => x.id)))];
export const AUTO_ABSORB_STATS: readonly StatId[] = STAT_IDS;

/** 기본 옵션 = 속성·블록 종류·능력치 전부 체크 */
export function defaultAutoAbsorbOptions(): AutoAbsorbOptions {
  return { elements: [...AUTO_ABSORB_ELEMENTS], families: [...AUTO_ABSORB_FAMILIES], stats: [...AUTO_ABSORB_STATS] };
}

/** 저장된 옵션 정리: 모르는 id 는 버리고 순서는 데이터 순서. 없는 줄(옛 저장의 블록 종류)은 전부 켜짐. 객체가 아니면 기본값 */
export function sanitizeAutoAbsorbOptions(raw: unknown): AutoAbsorbOptions {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return defaultAutoAbsorbOptions();
  const r = raw as { elements?: unknown; families?: unknown; stats?: unknown };
  const pick = <T extends string>(all: readonly T[], v: unknown): T[] => (Array.isArray(v) ? all.filter((id) => v.includes(id)) : [...all]);
  return { elements: pick(AUTO_ABSORB_ELEMENTS, r.elements), families: pick(AUTO_ABSORB_FAMILIES, r.families), stats: pick(AUTO_ABSORB_STATS, r.stats) };
}

/** 적 속성이 고른 속성인가 — 블록으로 흡수할 수 없는 적(허무 blockless·초월자 statOnly)은 속성 쪽이 늘 안 맞음 */
export function autoElementMatch(enemy: Pick<AbsorbOffer, 'element' | 'blockless' | 'statOnly'>, options: Pick<AutoAbsorbOptions, 'elements'>): boolean {
  return !enemy.blockless && !enemy.statOnly && options.elements.includes(enemy.element);
}

/** 적이 주는 노력치 능력치 중 고른 능력치가 하나라도 있고, 그 능력치가 상한으로 막히지 않았나 (이렇게 이해했다: 여러 능력치면 하나라도 맞으면 맞음) */
export function autoStatMatch(enemy: Pick<AbsorbOffer, 'ev'>, options: Pick<AutoAbsorbOptions, 'stats'>, evRoom: AutoAbsorbState['evRoom']): boolean {
  return options.stats.some((s) => (enemy.ev[s] ?? 0) > 0 && (evRoom[s] ?? 0) > 0);
}

/** 고른 종류의 블록만 (GDD 6-17 ③, 사용자 2026-12-24 "자동 흡수 옵션에 블록 종류도"). 종류가 없는 블록은 종류로 거르지 않는다 */
export function autoFamilyCandidates(candidates: readonly string[], options: Pick<AutoAbsorbOptions, 'families'>): readonly string[] {
  return candidates.filter((id) => {
    const family = TRAITS.find((t) => t.id === id)?.family;
    return !family || options.families.includes(family);
  });
}

/** 고를 블록: 보스 블록이 후보에 있으면 그것 → 새 블록(보유에 없는 것, 후보 순서) → 가진 블록(강화만). 후보가 없으면 undefined */
export function autoAbsorbBlock(candidates: readonly string[], build: Pick<BuildState, 'owned'>, bossTrait?: string | null): string | undefined {
  if (bossTrait && candidates.includes(bossTrait)) return bossTrait;
  return candidates.find((id) => !ownsTraitBlock(build, id)) ?? candidates[0];
}

/** 자동 흡수 결정 (GDD 6-17 ③): 후보에 고른 종류의 블록이 하나도 없으면 속성이 안 맞은 것과 같다. 속성·능력치 둘 다 맞음 = '둘 다' · 속성만 = '속성만' · 능력치만 = '능력치만' · 둘 다 아님 = 놓아주기.
 *  그 갈래로 리스크가 한계에 닿으면(폭주) 놓아주기. 블록은 autoAbsorbBlock */
export function autoAbsorbChoice(
  enemy: Pick<AbsorbOffer, 'element' | 'ev' | 'candidates' | 'strength' | 'blockless' | 'statOnly'>,
  options: AutoAbsorbOptions,
  state: AutoAbsorbState,
): AutoAbsorbChoice {
  const blocks = autoFamilyCandidates(enemy.candidates, options);
  const el = autoElementMatch(enemy, options) && (blocks.length > 0 || enemy.candidates.length === 0);
  const st = autoStatMatch(enemy, options, state.evRoom);
  const mode: AbsorbMode | 'none' = el && st ? 'both' : el ? 'trait' : st ? 'stat' : 'none';
  if (mode === 'none') return { mode };
  if (state.risk + absorbRisk(enemy.strength, mode) >= state.riskLimit) return { mode: 'none' };
  if (mode === 'stat') return { mode };
  const blockId = autoAbsorbBlock(blocks, state.build, state.bossTrait);
  return blockId ? { mode, blockId } : { mode };
}

