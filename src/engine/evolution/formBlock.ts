// 진화체 고유 블록 (GDD 8-7 v6.487, C.757 — 사용자 2026-12-09 "고유 블록이라는 거는 그러니까 모든 진화체가 다 갖고 있는 거야 … 불물리 진화체로 진화하면은
// 그 불물리가 … 그 진화체에 맞는 블록으로 바뀌는 거야. 근데 환생에서 진화체가 바뀌면 그 블록은 다시 불물리로 돌아가고 … 블록이 바뀌어도 불물리를 흡수하면 그 바뀐 블록의 강화 수치가 올라가는 거고").
// 대응표 하나: 진화체 → (속성, 계열) → 바뀐 이름·기술. 세이브에는 원래 블록 id 만 — 바뀐 모습은 지금 진화체에서 매번 계산(환생하면 저절로 되돌아감).
// 바뀐 블록은 원래 블록의 칸·강화·출현표 몫을 그대로 쓴다(따로 타이머·고정 칸 없음). 종족 분기 없음 — 계열은 종족 설정 families[].category 에서 읽는다.
import { tryGetForm } from '../../data/evolution';
import { physBlockName, physElementOf } from '../../data/evolution/physBlocks';
import { evoFormEntry, originalBlockOf } from '../../data/evolution/uniques';
import { getFaction } from '../../data/factions';
import { NORMAL_ELEMENT } from '../../data/elements';
import { pickFaction, type AttackCategory, type FormDef, type PerFaction } from '../../data/schema';
import { getTrait, isFormOnlyTrait, TRAITS, traitName, traitNameWithElement } from '../../data/traits';
import { kindSlot } from '../../data/evolution';
import raw from '../../data/evolution/formBlocks.json';
import { autoPlace, fitSlots, isBasicBlockTrait, type BuildState } from '../absorb/build';

/** 고유 블록 이름의 뜻: ruby = 뜻 한자 · meaning = 우리말 뜻 */
export interface BlockGloss { ruby: string; meaning: string }

interface FormBlocksFile {
  provisional: boolean;
  none: string[];
  /** 진화체 → 전용 고유 블록 id (C.808) */
  blocks?: Record<string, string>;
  names: Record<string, PerFaction<string>>;
  /** 진화체 → 이름 아래 작은 줄 (C.1001 — 고유 블록이 있는 몸 전부) */
  glosses: Record<string, PerFaction<BlockGloss>>;
}
const DATA = raw as unknown as FormBlocksFile;
export const FORM_BLOCKS_PROVISIONAL: boolean = DATA.provisional;

/** 이 진화체에서 바뀌는 블록: element = 그 속성 흡수 블록(null 이면 기본 공격 블록) · family = 그 계열(종족 설정, null = 계열 무관 — 혈·독·허무 블록) */
export interface FormBlockTarget {
  formId: string;
  element: string | null;
  family: string | null;
  /** 기술 출처: phys = 물공 블록(physBlocks.json) · original = 허무형 오리지널 블록(uniques.json) · name = 이름만(formBlocks.json names) */
  tech: 'phys' | 'original' | 'name';
}

/** 공격 분류 → 그 종족의 계열 id (종족 설정 families[].category) */
function familyOfCategory(factionId: string, category: AttackCategory): string | null {
  return getFaction(factionId).families.find((f) => f.category === category)?.id ?? null;
}

/** 물공 블록 진화체인가 (GDD 49장: 물공 칸 kindSlots.physical · 공격 분류 물리 · 속성 하나 · 그 속성 물공 데이터) */
function physForm(form: FormDef): string | null {
  const el = form.label.elements[0];
  return kindSlot(form.label.kind).physical && form.label.category === 'physical' && form.label.elements.length === 1 && el && physElementOf(el) ? el : null;
}

/**
 * 진화체 → 바뀌는 블록 (마스터AW 2026-12-09 결정, provisional):
 * - 속성 = 라벨 첫 속성(융합 2속성은 데이터에 먼저 적힌 주속성), 허무형은 오리지널 블록 속성. 노멀·속성 없는 진화체 = 기본 공격 블록의 그 계열.
 * - 계열 = 라벨 공격 분류의 종족 계열. 계열 없는 블록(혈·독·허무)은 속성만 맞으면.
 * - 아르코이리스(none) = 없음. 바뀐 이름·기술 데이터가 없는 진화체 = 없음(원래 블록 그대로 — [초안] 이름은 사용자 결정 뒤 names 에).
 */
export function formBlockTarget(formId: string | null | undefined, factionId: string): FormBlockTarget | null {
  const form = formId ? tryGetForm(formId) : undefined;
  if (!form || DATA.none.includes(form.id)) return null;
  const ob = evoFormEntry(form.id, factionId)?.ability?.originalBlock;
  const phys = physForm(form);
  const named = DATA.names[form.id];
  const tech: FormBlockTarget['tech'] | null = named ? 'name' : phys ? 'phys' : ob ? 'original' : null;
  if (!tech) return null;
  const el = tech === 'original' ? ob!.element : form.label.elements[0] ?? null;
  const element = el === NORMAL_ELEMENT ? null : el;
  return { formId: form.id, element, family: form.label.category ? familyOfCategory(factionId, form.label.category) : null, tech };
}

/** 이 블록이 진화체 고유 블록으로 바뀌는가: 기본 공격 블록(basic) = 대상이 노멀·속성 없음이고 같은 계열, 흡수 블록 = 같은 속성 + 같은 계열(계열 없는 블록은 속성만) */
export function isFormBlock(t: Pick<FormBlockTarget, 'element' | 'family'> | null | undefined, b: { basic: boolean; element: string | null | undefined; family: string | null | undefined }): boolean {
  if (!t) return false;
  // 노멀 흡수 블록(t-normal-x)은 기본 블록과 같은 것 (C.798: 노멀 진화체 메인 칸에 그 계열 노멀 블록이 들어간다)
  const basic = b.basic || b.element === NORMAL_ELEMENT;
  if (t.element === null) return basic && (t.family === null || b.family === t.family);
  if (basic || b.element !== t.element) return false;
  return !b.family || !t.family || b.family === t.family;
}

/** 흡수 블록 id 가 지금 진화체에서 바뀌는가 (가방·후보 표시용 — 기본 블록은 보유에 없다) */
export function traitIsFormBlock(formId: string | null | undefined, factionId: string, traitId: string): boolean {
  if (!TRAITS.some((x) => x.id === traitId)) return false;
  const t = getTrait(traitId);
  if (t.kind !== 'skill' || t.role !== 'attack' || t.boss || t.formOnly) return false; // 보스·전용 블록은 자기 이름 그대로
  return isFormBlock(formBlockTarget(formId, factionId), { basic: false, element: t.element, family: t.family ?? null });
}

/** 바뀐 블록의 이름·설명 (대응표 → 물공 → 오리지널 순). 없으면 null */
export function formBlockText(target: FormBlockTarget | null, factionId: string): { name: string; description: string } | null {
  if (!target) return null;
  if (target.tech === 'name') return { name: pickFaction(DATA.names[target.formId]!, factionId), description: '' };
  if (target.tech === 'phys') {
    const form = tryGetForm(target.formId)!;
    const el = form.label.elements[0]!;
    const name = physBlockName(el, factionId);
    const d = physElementOf(el);
    return name ? { name, description: d ? pickFaction(d.block.description, factionId) : '' } : null;
  }
  const ob = evoFormEntry(target.formId, factionId)?.ability?.originalBlock;
  return ob ? originalBlockOf(target.formId, factionId, ob.element) : null;
}

/** 흡수 블록이 지금 진화체에서 바뀐 이름·설명 (가방·후보) — 안 바뀌면 null. formId = 지금 몸(초월자 kit 몸이면 null 로 넘긴다 — 바뀜 없음) */
export function formBlockOfTrait(formId: string | null | undefined, factionId: string, traitId: string): { name: string; description: string } | null {
  return traitIsFormBlock(formId, factionId, traitId) ? formBlockText(formBlockTarget(formId, factionId), factionId) : null;
}

/** 화면에 쓰는 블록 이름 (C.1000 — 모든 화면이 이 함수 하나): 지금 진화체의 고유 블록 = 정해 둔 이름('알레테오'), 보스 블록 등 = 자기 이름, 그 밖 = '물 조' */
export function blockDisplayName(factionId: string, traitId: string, formId: string | null | undefined): string {
  return formBlockOfTrait(formId, factionId, traitId)?.name ?? traitNameWithElement(traitId, factionId);
}

/** 이 블록이 지금 진화체의 고유 블록이면 이름 아래 작은 줄의 뜻 (블록 상세·무기 능력, C.1001). 아니면 null */
export function formBlockGloss(formId: string | null | undefined, factionId: string, traitId: string): BlockGloss | null {
  const g = formId ? DATA.glosses[formId] : undefined;
  return g && (DATA.blocks?.[formId!] === traitId || traitIsFormBlock(formId, factionId, traitId)) ? pickFaction(g, factionId) : null;
}

/** 옆에 속성 그림이 있는 자리의 블록 이름: 고유 블록·자기 이름은 같고, 일반 블록만 속성 글자를 뺀 '조' */
export function blockPlainName(factionId: string, traitId: string, formId: string | null | undefined): string {
  return formBlockOfTrait(formId, factionId, traitId)?.name ?? traitName(traitId, factionId);
}

/**
 * 진화체 메인 블록 = 1번 칸 잠금 블록의 블록 id (C.798, GDD 8-7 — 사용자 2026-12-10 "그 진화체 메인블록은 못빼게 하자" · "노멀진화체도 … 고유블록으로 진화됨").
 * 고유 블록 대상(속성·계열)의 흡수 블록 id. 노멀·속성 없는 진화체 = 그 계열 노멀 블록(t-normal-x — 기본 블록과 같은 것, 칸에서 출현표 몫을 받는다). 대상이 없으면 null
 */
export function formMainTraitId(formId: string | null | undefined, factionId: string): string | null {
  const own = formId ? DATA.blocks?.[formId] : undefined; // 전용 고유 블록 (C.808 히든 완성형)
  if (own && TRAITS.some((x) => x.id === own)) return own;
  const t = formBlockTarget(formId, factionId);
  if (!t) return null;
  const el = t.element ?? NORMAL_ELEMENT;
  const hit = TRAITS.filter((x) => x.kind === 'skill' && x.role === 'attack' && !x.boss && !x.formOnly && x.element === el && (!t.family || !x.family || x.family === t.family));
  return hit.sort((a, b) => a.id.localeCompare(b.id))[0]?.id ?? null;
}

export interface FormMainSync {
  /** 1번 칸 잠금 블록 (없으면 null — 1번 칸 자유) */
  main: string | null;
  /** 가지지 않아 1개 지급했나 (C.798 마스터AW 결정 — "모든 진화체가 고유블록이 있다") */
  granted: boolean;
}

/**
 * 가운데 메인 칸(slots[0])을 진화체 메인 블록으로 맞춘다 (GDD 8-3·8-7). 진화·환생·불러오기·테스트 진화체 바꾸기 뒤에 부른다 — 여러 번 불러도 같다.
 * - 메인이 새로 생기면: 맨 앞에 메인 칸이 하나 들어온다. 서브 칸 셋은 그대로다.
 * - 메인이 없어지면: 메인 칸이 빠진다. 옛 메인 블록은 노멀을 착용한 서브 칸으로, 없으면 보유에만(노멀·진화체 전용이면 사라짐).
 * - 노멀 진화체: 원래 노멀 자리는 착용 불가 — 거기 낀 블록은 보유로 돌려준다.
 * - 칸 수는 늘 서브 3(+ 메인 1)로 맞추고 빈 자리는 노멀 블록으로 채운다(fitSlots).
 */
export function syncFormMain(b: BuildState, formId: string | null | undefined, factionId: string): FormMainSync {
  const id = formMainTraitId(formId, factionId);
  // 진화체 전용 블록(C.808)은 그 진화체가 아니면 사라진다 — 칸·가방에서 뺀다
  for (const x of [...b.owned, ...b.slots]) if (x && x !== id && isFormOnlyTrait(x)) { b.owned = b.owned.filter((y) => y !== x); b.slots = b.slots.map((y) => (y === x ? null : y)); }
  const old = b.main;
  const shiftBlank = (d: number): void => {
    if (b.blank === undefined) return;
    b.blank += d;
    if (b.blank < 0) delete b.blank;
  };
  let freed: string[] = [];
  if (old !== undefined && old !== id) {
    // 옛 메인 칸을 뺀다
    freed = [b.slots[0] ?? null, old].filter((x, i, a): x is string => !!x && a.indexOf(x) === i);
    delete b.main;
    b.slots = b.slots.slice(1);
    shiftBlank(-1);
  }
  const granted = !!id && !isBasicBlockTrait(id) && !b.owned.includes(id);
  if (id) {
    if (granted) b.owned.push(id);
    if (b.main !== id) {
      b.slots = [id, ...b.slots.map((x) => (x === id ? null : x))];
      b.main = id;
      shiftBlank(1);
    } else if (b.slots[0] !== id) {
      // 칸을 통째로 비우거나 바꾼 뒤: 메인 칸만 되돌리고 거기 있던 블록은 노멀을 착용한 서브 칸으로
      if (b.slots[0]) freed.push(b.slots[0]);
      b.slots = [id, ...b.slots.slice(1)];
    }
    b.slots = b.slots.map((x, i) => (i > 0 && x === id ? null : x));
  }
  fitSlots(b);
  for (const x of freed) if (b.owned.includes(x)) autoPlace(b, x);
  return { main: id, granted };
}
