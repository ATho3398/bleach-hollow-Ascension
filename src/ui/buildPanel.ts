// 블록 칸 놓기·옮기기 규칙과 블록 이름·그림·상세 수치 (GDD 8-3). 화면은 blockWear.ts, 흡수 카드 설명은 absorbView 가 쓴다. 문구는 종족 설정에서 읽는다.
import { BALANCE } from '../config/balance';
import { elementName } from '../data/elements';
import { formBlockOfTrait } from '../engine/evolution/formBlock';
import { getTrait, traitDescription, traitName } from '../data/traits';
import { basicAttackMultiplier, blockPowerInAttacks, enhanceAttackBonus, enhanceAttackMultiplier, enhanceLevel, isBasicBlockTrait, normalCellCount, setBlank, setSlot, slotKind, type BuildResult, type BuildState } from '../engine/absorb';
import { NORMAL_ELEMENT } from '../data/elements';
import { numLine } from '../data/help/textFormat';
import type { FactionConfig } from '../engine/faction';
import { blockTileEl } from './bha/blockTile';
import { fitAbbr } from './bha/battle';
import { v2AttackKind } from './bha/v2/battle';
import { battleLabels, skillBlockLabel } from './labels';
import { plainText } from './displayName';


/** 착용 칸 하나: 본체 슬롯 (해방 블록 칸 'lib' 은 C.167 에 폐지 — GDD 98장 B: 해방 중에는 장착 블록이 나온다) */
export interface SlotCell {
  area: 'body';
  index: number;
}

/** 집어 든 것이 빈 블록('등장 안 함' 블록, GDD 8-3)일 때의 id — 블록 데이터에는 없다 */
export const BLANK_ID = 'blank';

/** 칸에 끼운 것 (빈 블록 포함, 흐린 노멀 블록은 끼운 것이 아니다) */
export const idAt = (b: BuildState, c: SlotCell): string | null => (slotKind(b, c.index) === 'blank' ? BLANK_ID : b.slots[c.index] ?? null);
const putAt = (b: BuildState, index: number, id: string): BuildResult => (id === BLANK_ID ? setBlank(b, index) : setSlot(b, index, id));

/** 특성을 칸에 놓는다 (끌어놓기·고르기 공용). from 이 있으면 그 칸에서 옮기는 것: 자리를 바꾼다 */
export function placeTrait(b: BuildState, to: SlotCell, id: string, from: SlotCell | null = null): BuildResult {
  const prev = idAt(b, to);
  const r = putAt(b, to.index, id);
  if (!r.ok) return r;
  if (from && prev && prev !== id) putAt(b, from.index, prev);
  return { ok: true };
}

/** 칸을 비운다 (빼기). 빠진 특성은 보유 목록에 그대로 남는다 */
export function clearCell(b: BuildState, c: SlotCell): BuildResult {
  return setSlot(b, c.index, null);
}

/** 이 칸에 놓을 수 있나 */
export function canPlace(b: BuildState, to: SlotCell): boolean {
  return to.index >= 0 && to.index < b.slots.length && !['main', 'locked'].includes(slotKind(b, to.index)); // 메인 칸·착용 불가 칸은 잠금
}

/** 계열 아이콘 id (84장 5번): 공격 = 계열의 연출 종류, 막기·회복 = 방패·잎, 그 밖의 특성(외형·패시브) = 특성 아이콘 */
export function traitIconId(faction: FactionConfig, id: string): string {
  const t = getTrait(id);
  if (t.kind !== 'skill') return t.kind === 'part' ? 'i-rare' : 'i-slot';
  if (t.role === 'guard') return 'i-guard';
  if (t.role === 'heal') return 'i-heal';
  const fx = faction.families.find((f) => f.id === t.family)?.fx;
  return fx ? `i-fx-${fx}` : 'i-attack';
}

/** 블록 이름 (84장 4번): 조·탄·교 / 막기·회복. 블록이 아닌 특성은 특성 이름.
 *  formId = 지금 몸(전투 기반)의 진화체 — 그 몸이 이 속성 블록을 오리지널 블록으로 바꿨으면 그 이름(GDD 8-8 v6.160 ③ 호로 허무형 '적막 블록'·사신 허무형 '낙화 블록', C.532) */
export function traitBlockShort(faction: FactionConfig, id: string, tierIndex = 0, formId: string | null = null): string {
  const t = getTrait(id);
  const original = formBlockOfTrait(formId, faction.id, id); // 진화체 고유 블록 (GDD 8-7 v6.487, C.757 — 속성·계열 대응표)
  if (original) return original.name;
  return (t.kind === 'skill' ? skillBlockLabel(battleLabels(faction, tierIndex), t.family, t.role ?? null) : null) ?? traitName(id, faction.id);
}

/** 가방 블록 칸·카드·상세 창 이름 (C.755, GDD 8-3 v6.485 '1번 물 권' 표기): 속성 이름 + 계열 이름 — 같은 계열 다른 속성이 구별되게.
 *  이름에 속성이 이미 들어 있으면(혈 블록·허무 블록) 그대로, 보스 블록·오리지널 블록은 자기 이름 */
export function traitBlockName(faction: FactionConfig, id: string, tierIndex = 0, formId: string | null = null): string {
  const t = getTrait(id);
  const short = traitBlockShort(faction, id, tierIndex, formId);
  if (t.boss) return traitName(id, faction.id); // 보스 블록 = 자기 이름 (계열 약어 '조'만 남지 않게)
  if (formBlockOfTrait(formId, faction.id, id)) return short;
  const el = elementName(t.element, faction.id);
  return short.startsWith(`${el} `) ? short : `${el} ${short}`;
}

/** 데이터 설명 앞의 "[임시]" 표시는 플레이어 화면에서는 뺀다 (94장 A-2, 테스트 모드에서만 보인다) */
const plainDesc = plainText;

/** 카드의 짧은 효과 줄: 블록 = 계열·위력, 그 밖 = 설명 */
export function traitBrief(faction: FactionConfig, id: string, formId: string | null = null): string {
  const t = getTrait(id);
  // 오리지널 블록으로 바뀐 블록(C.532): 그 특수 블록 설명
  const original = formBlockOfTrait(formId, faction.id, id); // 진화체 고유 블록 (GDD 8-7 v6.487, C.757 — 속성·계열 대응표)
  if (original?.description) return original.description;
  // C.185 (GDD 111장 후속): 노멀 skill 특성 = 기본 블록 — 위력 대신 '고르면 노멀 강화 +1'
  if (isBasicBlockTrait(id)) return `고르면 ${elementName(t.element, faction.id)} 강화 +1`;
  if (t.kind !== 'skill' || t.powerInAttacks === undefined) return plainDesc(traitDescription(id, faction.id));
  const kind = t.role === 'guard' ? '막기' : t.role === 'heal' ? '회복' : faction.families.find((f) => f.id === t.family)?.name ?? '공격';
  return `${kind} · 위력 ${t.powerInAttacks}회분`;
}

/** 블록 특성의 블록 칸 그림 (GDD 7-6 v6.385, C.658 — 전투 블록 바와 같은 blockTileEl): 색 = 역할(막기·회복) 또는 속성, 안 그림 = 기본 블록만 계열 그림(종족 설정 families[].blockArt).
 *  블록이 아닌 특성(외형·패시브) = null */
export function traitBlockTile(faction: FactionConfig, id: string, size: 'sm' | 'md' | 'lg' = 'sm'): HTMLElement | null {
  const t = getTrait(id);
  if (t.kind !== 'skill') return null;
  // 그림 없는 블록 = 글자 (GDD 7-6 v6.392, C.665): 블록 이름 약어(계열 약어·막기·회복·자기 이름)
  const text = fitAbbr(traitBlockShort(faction, id));
  if (t.role === 'guard' || t.role === 'heal') return blockTileEl(t.role, null, size, text);
  // 안 그림 = 계열 그림 하나 고정, 색만 속성 (GDD 7-6, 사용자 2026-12-08, C.700 — 옛 C.658 기본 블록만). 그림 없는 계열은 글자
  const art = t.family ? faction.families.find((f) => f.id === t.family)?.blockArt : undefined;
  return blockTileEl(v2AttackKind(t.element), art, size, text);
}

/** 블록 위력 글자 (소수 한 자리) */
export const blockPowerText = (power: number): string => String(Math.round(power * 10) / 10);

/** 블록 상세 수치 줄 (GDD 158장 5): 흡수 화면에서 뺀 위력·강화 효과 수치를 가방 블록 상세에서 보인다. 문구 형식 = text-style 3장 수치 줄 */
export function traitNumberLines(faction: FactionConfig, build: Pick<BuildState, 'enhance' | 'slots' | 'main' | 'blank'>, id: string): string[] {
  const t = getTrait(id);
  const lv = enhanceLevel(build, t.element);
  const max = BALANCE.provisional.absorb.enhance.max;
  const pct = (x: number) => `+${(x * 100).toFixed(1).replace(/\.0$/, '')}%`;
  const lines: string[] = [];
  if (t.kind === 'skill' && t.role === 'attack' && t.powerInAttacks !== undefined) {
    lines.push(numLine('위력', `일반 공격 ${blockPowerText(blockPowerInAttacks(build, id))}회분`, '강화 포함'));
    if (!isBasicBlockTrait(id)) lines.push(numLine(faction.chainName, '같은 속성·같은 계열 블록이 붙으면 함께 발동'));
  }
  // 속성 강화: 노멀 = 기본 공격 블록 배율(노멀 블록이 나오는 칸 몫 포함, GDD 8-3), 그 밖 = 그 속성 공격 블록
  const bonus = t.element === NORMAL_ELEMENT ? basicAttackMultiplier(build) - 1 : enhanceAttackBonus(lv);
  lines.push(numLine('속성 강화', `${lv}/${max}`, `${t.element === NORMAL_ELEMENT ? '일반 공격 블록' : '공격 블록'} ${pct(bonus)}`));
  return lines;
}

/** 흡수 후보 카드 설명 (GDD 8-3 v6.530, C.807 — 마스터 지시 2026-12-10 '카드 아래 = 블록 설명 + 위력 n회분 · 강화면 지금 → 다음'):
 *  desc = 가방 블록 상세와 같은 설명(진화체 고유 블록이면 그 기술 설명, 데이터 위력 줄은 수치 줄과 겹쳐 뺌) · lines = 위력(공격 블록) · 속성 강화 지금 → 고른 뒤 */
export function absorbCardDetail(faction: FactionConfig, build: Pick<BuildState, 'enhance' | 'slots' | 'main' | 'blank'>, id: string, formId: string | null = null): { desc: string; lines: string[] } {
  const t = getTrait(id);
  const fb = formBlockOfTrait(formId, faction.id, id);
  const desc = fb?.description ? plainDesc(fb.description) : plainDesc(traitDescription(id, faction.id)).split('\n').filter((l) => !/회분/.test(l)).join('\n');
  const lines: string[] = [];
  if (t.kind === 'skill' && t.role === 'attack' && t.powerInAttacks !== undefined && !isBasicBlockTrait(id)) lines.push(`위력 ${t.powerInAttacks}회분`);
  const max = BALANCE.provisional.absorb.enhance.max;
  const lv = enhanceLevel(build, t.element);
  const pct = (x: number) => `+${(x * 100).toFixed(1).replace(/\.0$/, '')}%`;
  const bonusAt = (n: number): number => {
    return t.element === NORMAL_ELEMENT ? enhanceAttackMultiplier({ enhance: { ...build.enhance, [NORMAL_ELEMENT]: n } }, NORMAL_ELEMENT) - 1 : enhanceAttackBonus(n);
  };
  // 짧게 (카드 3장 폭 — 강화 n/100 은 카드 위 줄에 있다): '강화 효과 +0% → +5%' · 최대면 '강화 효과 +500% 최대'
  lines.push(lv >= max ? `강화 효과 ${pct(bonusAt(max))} 최대` : `강화 효과 ${pct(bonusAt(lv))} → ${pct(bonusAt(lv + 1))}`);
  // 노멀은 노멀 블록이 나오는 칸마다 더 세진다 — 강화 몫과 섞어 적으면 칸을 채울 때 줄어드는 것처럼 보인다
  const empty = t.element === NORMAL_ELEMENT ? normalCellCount(build) : 0;
  if (empty > 0) lines.push(`노멀 칸 ${empty}개 몫 ${pct(BALANCE.provisional.absorb.enhance.basicPerEmptySlot * empty)}`);
  return { desc, lines };
}
