// 진화체 트리 (GDD 126장 4단계 개편, C.220): 2단계 1 → 3단계 속성 5 + 히든 2(망한 진화체·통로) → 4단계 속성 × 타입 18 + 히든 10. 데이터는 forms.json (생성기 결과를 커밋한 것 — 손으로 고칠 수 있다).
// 생성기: generate.ts / `npm run gen:forms`. 이름은 자리 표시이며, 정식 이름은 진화체의 name 에 종족별로 넣으면 그것이 우선한다.
import { BALANCE } from '../../config/balance';
import { NORMAL_ELEMENT, categoryName, elementName, isElement } from '../elements';
import { normalSlotNote } from '../help/textFormat';
import { getFaction } from '../factions';
import { ATTACK_CATEGORIES, FORM_KINDS, STAT_IDS, formCategoryOf, pickFaction, type FormDef, type FormKind, type FormRelease } from '../schema';
import { generateFormTable } from './build';
import { generateForms } from './generate';
import raw from './forms.json';
import { FORM_RELEASES, withReleases } from './releases';

export { generateFormTable, generateForms };

/** 진화체 단계 범위 (1단계는 진화체가 없다) */
export const FORM_MIN_TIER = 2;
export const FORM_MAX_TIER = 4;

/** 트리 구조 검사. 문제 목록 (비면 정상) */
export function validateFormTable(table: readonly FormDef[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const f of table) {
    if (seen.has(f.id)) errors.push(`진화체 id 중복: ${f.id}`);
    seen.add(f.id);
    if (!Number.isInteger(f.tier) || f.tier < FORM_MIN_TIER || f.tier > FORM_MAX_TIER) errors.push(`${f.id}: 단계 ${f.tier} 는 ${FORM_MIN_TIER}~${FORM_MAX_TIER} 가 아니다`);
    if (!(FORM_KINDS as readonly string[]).includes(f.label?.kind)) errors.push(`${f.id}: label.kind 가 ${FORM_KINDS.join(' | ')} 가 아니다`);
    for (const el of [...(f.label?.elements ?? []), ...(f.elements ?? [])]) if (!isElement(el)) errors.push(`${f.id}: 알 수 없는 속성 ${el}`);
    if (f.elements !== undefined && (f.elements.length < 1 || f.elements.length > 2)) errors.push(`${f.id}: elements 는 1~2개`);
    if (f.tier < FORM_MAX_TIER && f.elements === undefined) errors.push(`${f.id}: 속성을 잇는 진화체(elements 없음)는 마지막 단계만`);
    for (const k of STAT_IDS) if (!(typeof f.stats?.[k] === 'number' && f.stats[k] > 0)) errors.push(`${f.id}: stats.${k} 양수`);
    if (f.stab !== undefined && !(f.stab >= 1)) errors.push(`${f.id}: stab 은 1 이상`);
    for (const [fac, r] of Object.entries(f.release ?? {})) {
      if (f.tier !== FORM_MAX_TIER) errors.push(`${f.id}: release 는 ${FORM_MAX_TIER}단계만`);
      if (typeof r?.name !== 'string' || !r.name) errors.push(`${f.id}: release.${fac}.name 문자열`);
      for (const k of ['command', 'final'] as const) if (r?.[k] !== undefined && (typeof r[k] !== 'string' || !r[k])) errors.push(`${f.id}: release.${fac}.${k} 비어 있지 않은 문자열`);
    }
    if (f.maxChain !== undefined && !(Number.isInteger(f.maxChain) && f.maxChain >= 1)) errors.push(`${f.id}: maxChain 은 1 이상 정수`);
    for (const [fac, c] of Object.entries(f.categoryByFaction ?? {})) if (!(ATTACK_CATEGORIES as readonly string[]).includes(c)) errors.push(`${f.id}: categoryByFaction.${fac} 가 ${ATTACK_CATEGORIES.join(' | ')} 가 아니다`);
  }
  for (let tier = FORM_MIN_TIER; tier <= FORM_MAX_TIER; tier++) {
    if (!table.some((f) => f.tier === tier && !f.hidden)) errors.push(`${tier}단계에 일반 진화체가 없다`);
  }
  return errors;
}

function parseTable(r: unknown): FormDef[] {
  if (!Array.isArray(r)) throw new Error('진화체 데이터 오류: forms.json 은 배열이어야 한다');
  const table = withReleases(r as FormDef[]); // GDD 198장: 해방 이름은 releases.json
  for (const id of Object.keys(FORM_RELEASES)) if (!table.some((f) => f.id === id)) throw new Error(`진화체 데이터 오류: releases.json 의 ${id} 진화체가 없다`);
  const errors = validateFormTable(table);
  if (errors.length > 0) throw new Error(`진화체 데이터 오류:\n- ${errors.join('\n- ')}`);
  return table;
}

export const FORM_TABLE: readonly FormDef[] = parseTable(raw);

const BY_ID = new Map(FORM_TABLE.map((f) => [f.id, f]));

export function getForm(id: string): FormDef {
  const f = BY_ID.get(id);
  if (!f) throw new Error(`알 수 없는 진화체 id: ${id}`);
  return f;
}

export function tryGetForm(id: string): FormDef | undefined {
  return BY_ID.get(id);
}

export function formsOfTier(tier: number, table: readonly FormDef[] = FORM_TABLE): FormDef[] {
  return table.filter((f) => f.tier === tier);
}

/** 이름 자리 표시 (GDD 20장 v5.3 `단계_속성_분류`, 사용자 지시): "길리안", "아쥬커스_불", "바스트로데_불_탄"(분류 = 종족 계열 표시명), 히든 "바스트로데_융합_물흙"·"바스트로데_폭주형_불".
 *  단계 이름·계열 표시명은 종족 설정에서 읽는다 (종족 분기 없음). 속성을 잇는 아란칼 히든은 inherited(지금 캐릭터 속성)가 있으면 뒤에 `_속성` — 도감처럼 상태가 없으면 생략 */
export function placeholderName(form: FormDef, factionId: string, inherited: readonly string[] = []): string {
  const fac = getFaction(factionId);
  // 실패형 (GDD 49-8 2번, C.106): 단계가 올라도 종족 설정 1단계 이름 그대로
  if (form.label.kind === 'fail') return fac.tierNames[0]!;
  const tierName = fac.tierNames[form.tier - 1] ?? `${form.tier}단계`;
  const els = form.label.elements.map((e) => elementName(e, factionId));
  const cat = formCategoryOf(form, factionId); // 종족별 타입 (GDD 8-8, C.497)
  const catName = cat ? (fac.families.find((f) => f.category === cat)?.abbr ?? categoryName(cat, factionId)) : '';
  const heir = inherited.map((e) => elementName(e, factionId)).join('');
  const parts: Record<FormKind, string[]> = {
    base: [],
    element: [els[0] ?? ''],
    arrancar: [els.join(''), catName],
    fusion: ['융합', els.join('')],
    complete: ['4속성형'],
    fail: ['실패'],
    passage: ['히든'],
    awakened: ['각성형', heir],
    frenzy: [`${fac.frenzyName}형`, heir],
    restraint: ['절제형', heir],
    stable: ['안정형', heir],
    hunter: ['사냥꾼', heir],
    void: ['허무형'],
  };
  return [tierName, ...parts[form.label.kind]].filter(Boolean).join('_');
}

/** 진화체 해방 이름 한 종족 몫 (GDD 198장, 4단계만). 없으면 null */
export function formRelease(form: Pick<FormDef, 'release'> | null | undefined, factionId: string): FormRelease | null {
  const r = form?.release;
  return r ? (r[factionId] ?? r['*'] ?? null) : null;
}

/** 표시 이름: 손으로 쓴 정식 이름(종족별)이 있으면 그것, 없으면 자리 표시. inherited = 지금 캐릭터 속성(아란칼 히든의 `_속성`).
 *  ascended = 아란칼화 / 만해 구상화를 깼다 — 종족 설정 ascension.formNameKey 가 있으면 진화체 release 의 그 칸(호로 = 레스렉시온 이름, GDD 198장) */
export function formName(form: FormDef, factionId: string, inherited: readonly string[] = [], ascended = false): string {
  const fac = getFaction(factionId);
  const key = fac.ascension.formNameKey;
  const released = ascended && key ? formRelease(form, factionId)?.[key] : undefined;
  if (released) return released;
  // GDD 220장 3: 4단계 진화체 이름 = 레스렉시온 이름(호로) / 참백도 이름(사신) — 종족 설정 liberation.formNameKey 칸
  const nameKey = fac.liberation.formNameKey;
  const named = nameKey ? formRelease(form, factionId)?.[nameKey] : undefined;
  if (named) return named;
  return form.name ? pickFaction(form.name, factionId) : placeholderName(form, factionId, inherited);
}

/** 고유 해방(레스렉시온 / 만해)이 이 진화체에 있는가 (GDD 198장): 종족 설정 liberation.formKey 가 있고 진화체 release 가 있는데 그 칸이 비면 없다(사신 둔도 = 만해 없음).
 *  release 가 없는 진화체(이름 데이터 없음)는 종족 규칙 그대로 있다 */
export function formHasUniqueRelease(form: FormDef | null | undefined, factionId: string): boolean {
  const key = getFaction(factionId).liberation.formKey;
  const r = formRelease(form, factionId);
  return !key || !r || !!r[key];
}

/** 고유 해방 컷인 (GDD 198장): 종족 설정 liberation.formCutin 의 {name}·{command}·{final} 을 진화체 release 로 채운다. 틀이 없거나 채울 값이 없으면 null(기본 cutin) */
export function formReleaseCutin(form: FormDef | null | undefined, factionId: string): string | null {
  const tpl = getFaction(factionId).liberation.formCutin;
  const r = formRelease(form, factionId);
  if (!tpl || !r) return null;
  let ok = true;
  const out = tpl.replace(/\{(name|command|final)\}/g, (_m, k: keyof FormRelease) => {
    const v = r[k];
    if (!v) ok = false;
    return v ?? '';
  });
  return ok ? out : null;
}

/** 공격 분류에 드는 종족 블록 계열 표시명 ('조·권 계열'). 분류가 없거나 계열 표가 없으면 빈 문자열 앞뒤 공백 없이 '' */
function categoryFamilies(cat: FormDef['label']['category'], factionId: string): string {
  if (!cat) return '';
  const fams = getFaction(factionId).families.filter((f) => f.category === cat).map((f) => f.abbr);
  return fams.length > 0 ? `${fams.join('·')} 계열` : '';
}

/** 허무형 조건 수치 (GDD 8-8 v6.166 — 도감 힌트가 읽는다) */
const H_VOID = BALANCE.provisional.evolution.hidden.void;

/** 혈·독 일반 진화 길 수치 (GDD 8-5 v6.164 — 도감 힌트가 읽는다) */
const SPECIAL_PATHS = BALANCE.provisional.evolution.specialPaths;

/** 혈·독 일반 진화 길의 도감 힌트 (C.532): '혈 블록을 10개 포식하고, 빈사로 귀환한 뒤 진화' · '독 블록을 10개 포식하고, 독 지속 피해로 적을 3번 쓰러뜨린 뒤 진화'. 길이 없는 속성이면 null */
export function specialPathHint(element: string | undefined, factionId: string): string | null {
  const path = SPECIAL_PATHS.find((p) => p.element === element);
  if (!path) return null;
  const el = elementName(path.element, factionId);
  const extra = [
    ...(path.collapsedReturns !== undefined ? [path.collapsedReturns > 1 ? `빈사로 ${path.collapsedReturns}번 귀환한` : '빈사로 귀환한'] : []),
    ...(path.dotKills !== undefined ? [`${el} 지속 피해로 적을 ${path.dotKills}번 쓰러뜨린`] : []),
  ];
  return `${el} 블록을 ${path.absorbs}개 ${getFaction(factionId).absorbActionName}하고${extra.length > 0 ? `, ${extra.join(' · ')}` : ''} 뒤 진화`;
}

/** 도감 힌트 (해금된 진화체에만 보인다) */
export function formHint(form: FormDef, factionId: string): string {
  const els = form.label.elements.map((e) => elementName(e, factionId));
  const byKind: Record<FormKind, string> = {
    base: '정해진 만큼 방을 탐색하면 진화',
    element: `${els[0]} 블록을 가장 많이 가지고 진화${form.label.elements[0] === NORMAL_ELEMENT ? ` (${normalSlotNote(getFaction(factionId).slotName)})` : ''}`,
    // 공격 분류(물리·특수·혼합)는 화면에 안 보인다 (GDD 137장 1): 그 분류에 드는 블록 계열 이름으로 말한다
    // 혈·독 4단계 (C.532, GDD 8-5 v6.164): 장착 최다가 아니라 그 속성 블록 흡수 + 추가 조건
    arrancar: specialPathHint(form.label.elements[0], factionId) ?? `${els[0]} ${FORM_MAX_TIER - 1}단계에서 ${categoryFamilies(formCategoryOf(form, factionId), factionId)} 공격 블록을 가장 많이 가지고 진화`,
    fusion: `${els.join('·')} 적을 고루 많이 ${getFaction(factionId).absorbActionName}`,
    complete: '네 원소의 적을 모두 고루',
    fail: '블록 없이, 돌보지 못한 채, 또는 이것저것 흩어지게 먹고 진화',
    passage: '숨은 진화의 조건을 어느 정도 채운 채 진화',
    awakened: '한 번 망했던 몸을 다시 태어나서까지 고르게 단련해 진화',
    frenzy: `${getFaction(factionId).frenzyName} 상태를 여러 번 겪고, 흔들린 채 진화`,
    restraint: `흡수보다 ${BALANCE.provisional.evolution.hidden.restraintReleaseRatio}배 이상 놓아주고, 배를 채우지 않은 채 진화`,
    stable: '깊이 교감하며 한 번도 무너지지 않은 채 진화',
    hunter: '먼 바퀴에서 강적을 여러 번 쓰러뜨린 채 진화',
    void: `${elementName(H_VOID.element, factionId)} 블록을 ${H_VOID.absorbs}개 ${getFaction(factionId).absorbActionName}하고, 진화를 ${H_VOID.cancels}번 취소한 뒤 진화`, // C.531 (GDD 8-8 v6.166 — 옛 C.497 '미루기 0회 + 빈사 귀환' 폐기)
  };
  return byKind[form.label.kind];
}

// ── 특성 (GDD 20-3·v4.0 성향 6종, 39장 속성·전용): 데이터·이름은 abilities.ts, 효과 수치는 BALANCE.provisional.abilities ──
export { ABILITIES_PROVISIONAL, abilityDescription, abilityName, abilityTextName, abilityNameByEffect, elementAbility, elementAbilityName, kindSlot, uniqueAbility, validateAbilities } from './abilities';
export {
  PHYS_ABILITY_EFFECTS, PHYS_BLOCK_EFFECTS, PHYS_BLOCKS_PROVISIONAL, PHYS_ELEMENT_IDS, physAbilityName, physBlockName, physElementOf, physProcText, validatePhysBlocks,
  type PhysAbilityEffect, type PhysBlockEffect, type PhysElementDef,
} from './physBlocks';

// ── 콤보 규칙 (GDD 17-3): 진화 단계마다 1개씩 열리는 특수 블록 규칙. 데이터는 combos.json ──
import { FACTIONS } from '../factions';
import type { ComboDef } from '../schema';
import combosRaw from './combos.json';

export const COMBO_MAX_TIER = 4;

export function parseCombos(r: unknown): ComboDef[] {
  if (!Array.isArray(r)) throw new Error('콤보 데이터 오류: combos.json 은 배열이어야 한다');
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const c of r as Partial<ComboDef>[]) {
    const id = String(c.id ?? '?');
    if (!c.id || seen.has(c.id)) errors.push(`${id}: id 가 비었거나 겹친다`);
    seen.add(id);
    if (!Number.isInteger(c.tier) || c.tier! < 1 || c.tier! > COMBO_MAX_TIER) errors.push(`${id}: tier 1~${COMBO_MAX_TIER}`);
    if (!Number.isInteger(c.minChain) || c.minChain! < 1 || c.minChain! > 3) errors.push(`${id}: minChain 1~3`);
    if (!Number.isInteger(c.repeat) || c.repeat! < 2) errors.push(`${id}: repeat 2 이상`);
    if (!(typeof c.powerInAttacks === 'number' && c.powerInAttacks > 0)) errors.push(`${id}: powerInAttacks 양수`);
    for (const f of FACTIONS) {
      if (!f.families.some((x) => x.id === c.family)) errors.push(`${id}: ${f.id} 종족 설정에 없는 계열 ${String(c.family)}`);
    }
    if (!c.name || Object.keys(c.name).length === 0) errors.push(`${id}: 이름 없음`); // 종족 하나의 이름이 비면 pickFaction 이 대신 고른다 — 앱 전체를 멈추지 않는다 (GDD 2-1)
  }
  if (errors.length > 0) throw new Error(`콤보 데이터 오류:\n- ${errors.join('\n- ')}`);
  return r as ComboDef[];
}

export const COMBOS: readonly ComboDef[] = parseCombos(combosRaw);

export function getCombo(id: string): ComboDef {
  const c = COMBOS.find((x) => x.id === id);
  if (!c) throw new Error(`알 수 없는 콤보: ${id}`);
  return c;
}

/** 육성 단계(0부터 tierIndex)에서 켜져 있는 콤보 규칙: tier(1-based) ≤ tierIndex + 1 */
export function combosAtTier(tierIndex: number, list: readonly ComboDef[] = COMBOS): ComboDef[] {
  return list.filter((c) => c.tier <= tierIndex + 1);
}

export function comboName(id: string, factionId: string): string {
  return pickFaction(getCombo(id).name, factionId);
}
