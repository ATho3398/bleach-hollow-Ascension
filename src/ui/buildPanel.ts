// 블록 칸 놓기·옮기기 규칙과 블록 이름·그림·상세 수치 (GDD 8-3). 화면은 blockWear.ts, 흡수 카드 설명은 absorbView 가 쓴다. 문구는 종족 설정에서 읽는다.
import cardTextData from '../data/traits/cardText.json';
import { BALANCE } from '../config/balance';
import { blockDisplayName, formBlockOfTrait } from '../engine/evolution/formBlock';
import { combatEvolutionOf, kitActive, type EvolutionState } from '../engine/evolution';
import { getTrait, traitDescription, traitName } from '../data/traits';
import { blockPowerInAttacks, enhanceAttackBonus, enhanceLevel, isBasicBlockTrait, setBlank, setSlot, slotKind, type BuildResult, type BuildState } from '../engine/absorb';
import { numLine } from '../data/help/textFormat';
import type { FactionConfig } from '../engine/faction';
import { traitBlockArt } from './blockArt';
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

/** 칸에 착용한 것 (빈 블록 포함) */
export const idAt = (b: BuildState, c: SlotCell): string | null => (slotKind(b, c.index) === 'blank' ? BLANK_ID : b.slots[c.index] ?? null);

/** 블록을 칸에 착용한다 = 그 칸의 블록과 바꾼다 (다른 칸에 있던 블록이면 자리 바꿈) */
export const placeTrait = (b: BuildState, to: SlotCell, id: string): BuildResult => (id === BLANK_ID ? setBlank(b, to.index) : setSlot(b, to.index, id));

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
  if (t.boss) return traitName(id, faction.id); // 보스 블록 = 자기 이름
  return (t.kind === 'skill' ? skillBlockLabel(battleLabels(faction, tierIndex), t.family, t.role ?? null) : null) ?? traitName(id, faction.id);
}

/** 지금 몸의 진화체 id (진화체 고유 블록 이름·그림 판정용). 초월자 kit 몸은 바뀌는 블록이 없어 null — 엔진과 같게 */
export const blockFormOf = (e: EvolutionState): string | null => (kitActive(e) ? null : combatEvolutionOf(e).formId);

/** 가방 블록 칸·카드·상세 창 이름 (C.755, GDD 8-3 v6.485 '1번 물 권' 표기): 속성 이름 + 계열 이름 — 같은 계열 다른 속성이 구별되게.
 *  이름에 속성이 이미 들어 있으면(혈 블록·허무 블록) 그대로, 보스 블록·오리지널 블록은 자기 이름 */
export function traitBlockName(faction: Pick<FactionConfig, 'id'>, id: string, _tierIndex = 0, formId: string | null = null): string {
  return blockDisplayName(faction.id, id, formId);
}

/** 데이터 설명 앞의 "[임시]" 표시는 플레이어 화면에서는 뺀다 (94장 A-2, 테스트 모드에서만 보인다) */
const plainDesc = plainText;

/** 카드의 짧은 효과 줄: 블록 = 계열·위력, 그 밖 = 설명 */
export function traitBrief(faction: FactionConfig, id: string, formId: string | null = null): string {
  const t = getTrait(id);
  // 오리지널 블록으로 바뀐 블록(C.532): 그 특수 블록 설명
  const original = formBlockOfTrait(formId, faction.id, id); // 진화체 고유 블록 (GDD 8-7 v6.487, C.757 — 속성·계열 대응표)
  if (original?.description) return original.description;
  if (t.kind !== 'skill' || t.powerInAttacks === undefined) return plainDesc(traitDescription(id, faction.id));
  const kind = t.role === 'guard' ? '막기' : t.role === 'heal' ? '회복' : faction.families.find((f) => f.id === t.family)?.name ?? '공격';
  return `${kind} · 위력 ${t.powerInAttacks}회분`;
}

/** 블록 특성의 블록 칸 그림 (GDD 7-6 v6.385, C.658 — 전투 블록 바와 같은 blockTileEl): 색 = 역할(막기·회복) 또는 속성, 안 그림 = blockArt.ts 배정(formId = 지금 몸의 진화체 → 고유 블록 그림).
 *  블록이 아닌 특성(외형·패시브) = null */
export function traitBlockTile(faction: FactionConfig, id: string, size: 'xs' | 'sm' | 'md' | 'lg' = 'sm', formId: string | null = null): HTMLElement | null {
  const t = getTrait(id);
  if (t.kind !== 'skill') return null;
  // 그림 없는 블록 = 글자 (GDD 7-6 v6.392, C.665): 블록 이름 약어(계열 약어·막기·회복·자기 이름)
  const text = fitAbbr(traitBlockShort(faction, id, 0, formId));
  if (t.role === 'guard' || t.role === 'heal') return blockTileEl(t.role, null, size, text);
  return blockTileEl(v2AttackKind(t.element), traitBlockArt(faction, id, formId), size, text);
}

/** 블록 위력 글자 (소수 한 자리) */
export const blockPowerText = (power: number): string => String(Math.round(power * 10) / 10);

/** 블록 상세 수치 줄 (GDD 158장 5): 흡수 화면에서 뺀 위력·강화 효과 수치를 가방 블록 상세에서 보인다. 문구 형식 = text-style 3장 수치 줄 */
export function traitNumberLines(faction: FactionConfig, build: Pick<BuildState, 'enhance'>, id: string): string[] {
  const t = getTrait(id);
  const lv = enhanceLevel(build, t.element);
  const max = BALANCE.provisional.absorb.enhance.max;
  const pct = (x: number) => `+${(x * 100).toFixed(1).replace(/\.0$/, '')}%`;
  const lines: string[] = [];
  if (t.kind === 'skill' && t.role === 'attack' && t.powerInAttacks !== undefined) {
    lines.push(numLine('위력', `일반 공격 ${blockPowerText(blockPowerInAttacks(build, id))}회분`, '강화 포함'));
    lines.push(numLine(faction.chainName, '같은 속성·같은 계열 블록이 붙으면 함께 발동'));
  }
  lines.push(numLine('속성 강화', `${lv}/${max}`, `공격 블록 ${pct(enhanceAttackBonus(lv))}`));
  return lines;
}

type CardText = string | Record<string, string>;
const CARD_TEXT = cardTextData as unknown as { traits: Record<string, CardText>; forms: Record<string, CardText> };
const cardText = (v: CardText | undefined, factionId: string): string | undefined => (typeof v === 'object' ? v[factionId] ?? v['*'] : v);

/** 흡수 후보 카드 설명 (GDD 8-3 v6.530, C.807 — 마스터 지시 2026-12-10 '카드 아래 = 블록 설명 + 위력 n회분 · 강화면 지금 → 다음'):
 *  desc = 짧은 카드 글(data/traits/cardText.json, C.999), 없으면 가방 블록 상세와 같은 설명(진화체 고유 블록이면 그 기술 설명, 데이터 위력 줄은 수치 줄과 겹쳐 뺌) · lines = 위력(공격 블록) · 속성 강화 지금 → 고른 뒤 */
export function absorbCardDetail(faction: FactionConfig, build: Pick<BuildState, 'enhance'>, id: string, formId: string | null = null): { desc: string; lines: string[]; effect: string } {
  const t = getTrait(id);
  const fb = formBlockOfTrait(formId, faction.id, id);
  const short = cardText(fb?.description ? CARD_TEXT.forms[formId ?? ''] : CARD_TEXT.traits[id], faction.id); // 카드용 짧은 글 (C.999)
  const desc = short ?? (fb?.description ? plainDesc(fb.description) : plainDesc(traitDescription(id, faction.id)).split('\n').filter((l) => !/회분/.test(l)).join('\n'));
  const lines: string[] = [];
  if (t.kind === 'skill' && t.role === 'attack' && t.powerInAttacks !== undefined) lines.push(`위력 ${t.powerInAttacks}회분`);
  const max = BALANCE.provisional.absorb.enhance.max;
  const lv = enhanceLevel(build, t.element);
  const pct = (x: number) => `+${(x * 100).toFixed(1).replace(/\.0$/, '')}%`;
  // 강화 줄 바로 아래 값만 (C.999 — 카드 4장 폭에서 '+490% → +495%' 가 한 줄): '+0% → +5%' · 최대면 '+500% 최대'
  const effect = lv >= max ? `${pct(enhanceAttackBonus(max))} 최대` : `${pct(enhanceAttackBonus(lv))} → ${pct(enhanceAttackBonus(lv + 1))}`;
  return { desc, lines, effect };
}
