// 진화체 고유 블록 전체 검수 (C.874, GDD 8-7 — 사용자 2026-12-15 "노멀 조 진화체로 진화하면 노멀 조 블록이 진화체블록이 되야하는데, 그냥 별개의 노멀 조 블록 2개가 됨 … 전체검수 ㄱㄱ").
// 모든 진화체 × 종족에 대해 진화 전후 블록(칸·가방·전투 출현표)을 뽑아 '바뀌어야 하는 블록이 하나로 바뀌는가 · 중복·누락·남는 블록이 없는가'를 본다.
// scripts/form-block-audit.ts 가 표로 찍고, tests/c874-form-block-audit.test.ts 가 문제 0 을 지킨다(새 진화체·새 블록이 들어와도 잡히게 데이터에서 목록을 만든다).
import { buildCombatParams, cloneBuild, gainTrait, heldBlockIds, isBasicBlockTrait, newBuild, type BuildState } from '../../src/engine/absorb';
import { createCombat, isFormBlockUse, spawnTableOf } from '../../src/engine/combat';
import { ENEMIES } from '../../src/data/enemies';
import { FORM_TABLE } from '../../src/data/evolution';
import { FACTIONS } from '../../src/data/factions';
import { isFormOnlyTrait, TRAITS } from '../../src/data/traits';
import { abilityFor, applyEvolutionToParams, formBlockTarget, formBlockText, formMainTraitId, newEvolution, syncFormMain, type EvolutionState } from '../../src/engine/evolution';
import type { FormDef } from '../../src/data/schema';

export interface FormBlockAuditRow {
  factionId: string;
  formId: string;
  tier: number;
  /** 1번 칸 메인 블록 id (없으면 null — 고유 블록 없는 몸) */
  main: string | null;
  /** 바뀐 이름 (없으면 null) */
  name: string | null;
  /** 진화 전 → 후 블록 칸 (가진 몸 시나리오) */
  before: string;
  after: string;
  /** 전투 출현표에서 고유 블록으로 바뀌는 블록 종류(블록 id·계열) */
  formKinds: string[];
  problems: string[];
}

/** 흡수로 얻는 공격 블록 전부 (노멀 = 기본 블록이라 보유에 안 들어간다) */
const ABSORB_BLOCKS = TRAITS.filter((t) => t.kind === 'skill' && t.role === 'attack' && !t.boss && !t.formOnly && !isBasicBlockTrait(t.id)).map((t) => t.id);

const slotCountOf = (tier: number): number => 3 + Math.max(0, tier - 1);

function evoOf(form: FormDef): EvolutionState {
  const zero = { hp: 0, str: 0, def: 0, int: 0, res: 0, aspd: 0, bspd: 0 } as never;
  return { ...newEvolution(), tierIndex: form.tier - 1, formId: form.id, formHistory: [form.id], ability: abilityFor(zero, form) };
}

/** 전투 출현표의 공격 블록 종류: 블록 id·계열 → 고유 블록인가 */
function spawnKinds(b: BuildState, form: FormDef, factionId: string): { key: string; form: boolean }[] {
  const params = buildCombatParams(b, factionId);
  applyEvolutionToParams(params, evoOf(form), factionId);
  const c = createCombat(1, { enemy: ENEMIES[0]!, params });
  const seen = new Map<string, boolean>();
  for (const e of spawnTableOf(c.params).entries) {
    if (e.kind !== 'skill' || !e.source || e.source.role !== 'attack') continue;
    const family = e.family ?? e.source.family ?? null;
    seen.set(`${e.source.id}/${family ?? '-'}`, isFormBlockUse(c.params, e.source.id, family, e.source.element));
  }
  return [...seen].map(([key, f]) => ({ key, form: f }));
}

function checkBuild(tag: string, b: BuildState, before: BuildState, form: FormDef, factionId: string, main: string | null, problems: string[]): string[] {
  const dupSlots = b.slots.filter((x, i) => x !== null && b.slots.indexOf(x) !== i);
  if (dupSlots.length > 0) problems.push(`${tag}: 칸에 같은 블록 둘(${dupSlots.join(',')})`);
  if (new Set(b.owned).size !== b.owned.length) problems.push(`${tag}: 가방에 같은 블록 둘`);
  if (main) {
    if (b.slots[0] !== main || b.main !== main) problems.push(`${tag}: 1번 칸이 메인 블록(${main})이 아님 — ${b.slots[0] ?? '빈 칸'}`);
    if (!isBasicBlockTrait(main) && !b.owned.includes(main)) problems.push(`${tag}: 메인 블록이 보유 목록에 없음`);
  } else if (b.main) problems.push(`${tag}: 메인 블록 없는 몸인데 잠금(${b.main})`);
  const lost = heldBlockIds(before).filter((id) => !isFormOnlyTrait(id) && !heldBlockIds(b).includes(id));
  if (lost.length > 0) problems.push(`${tag}: 진화로 사라진 블록 ${lost.join(',')}`);
  const stray = b.slots.filter((x): x is string => !!x && x !== main && (isBasicBlockTrait(x) || isFormOnlyTrait(x)));
  if (stray.length > 0) problems.push(`${tag}: 남는 블록 ${stray.join(',')}`);
  const kinds = spawnKinds(b, form, factionId);
  const formKinds = kinds.filter((k) => k.form).map((k) => k.key);
  const target = formBlockTarget(form.id, factionId);
  if (target && main && !isFormOnlyTrait(main)) {
    if (formKinds.length !== 1) problems.push(`${tag}: 고유 블록으로 바뀌는 블록이 ${formKinds.length}종(${formKinds.join(' · ') || '없음'}) — 하나여야 함`);
    else if (!formKinds[0]!.startsWith(`${main}/`)) problems.push(`${tag}: 바뀌는 블록(${formKinds[0]})이 메인 블록(${main})이 아님`);
  } else if (!target && formKinds.length > 0) problems.push(`${tag}: 고유 블록 없는 몸인데 바뀌는 블록 ${formKinds.join(' · ')}`);
  return formKinds;
}

export function auditFormBlock(form: FormDef, factionId: string): FormBlockAuditRow {
  const problems: string[] = [];
  const main = formMainTraitId(form.id, factionId);
  const target = formBlockTarget(form.id, factionId);
  const name = formBlockText(target, factionId)?.name ?? null;
  if (target && !main) problems.push('고유 블록 대상은 있는데 메인 블록 id 를 못 찾음');
  if (target && !name) problems.push('고유 블록 이름 없음');
  const slots = slotCountOf(form.tier);
  // ① 가진 몸: 흡수 블록 전부 보유, 칸은 메인 블록이 아닌 블록으로 가득(메인 블록은 가방에)
  const have = newBuild();
  have.slots = Array.from({ length: slots }, () => null);
  for (const id of ABSORB_BLOCKS.filter((x) => x !== main)) gainTrait(have, id, have.slots.includes(null) ? undefined : 'owned');
  if (main && ABSORB_BLOCKS.includes(main)) gainTrait(have, main, 'owned');
  const haveBefore = cloneBuild(have);
  const r1 = syncFormMain(have, form.id, factionId);
  if (main && ABSORB_BLOCKS.includes(main) && r1.granted) problems.push('가진 몸: 이미 가진 블록을 또 지급');
  const formKinds = checkBuild('가진 몸', have, haveBefore, form, factionId, main, problems);
  // 여러 번 맞춰도 같다
  const again = cloneBuild(have);
  syncFormMain(again, form.id, factionId);
  if (JSON.stringify(again) !== JSON.stringify(have)) problems.push('가진 몸: 다시 맞추면 달라짐');
  // ② 안 가진 몸: 빈 빌드
  const none = newBuild();
  none.slots = Array.from({ length: slots }, () => null);
  const noneBefore = cloneBuild(none);
  syncFormMain(none, form.id, factionId);
  checkBuild('빈 몸', none, noneBefore, form, factionId, main, problems);
  if (main && heldBlockIds(none).filter((x) => x !== main).length > 0) problems.push('빈 몸: 메인 블록 말고 블록이 생김');
  // ③ 진화체가 바뀌면(환생·퇴화) 원래대로: 잠금이 풀리고 노멀 메인·전용 블록은 사라진다
  const back = cloneBuild(have);
  syncFormMain(back, null, factionId);
  if (back.main) problems.push('되돌리기: 잠금이 남음');
  const left = back.slots.filter((x): x is string => !!x && (isBasicBlockTrait(x) || isFormOnlyTrait(x)));
  if (left.length > 0) problems.push(`되돌리기: 남는 블록 ${left.join(',')}`);
  const show = (b: BuildState): string => b.slots.map((x) => x ?? '-').join(' ');
  return { factionId, formId: form.id, tier: form.tier, main, name, before: show(haveBefore), after: show(have), formKinds, problems };
}

export function auditAllFormBlocks(): FormBlockAuditRow[] {
  const out: FormBlockAuditRow[] = [];
  for (const f of FACTIONS) for (const form of FORM_TABLE) out.push(auditFormBlock(form, f.id));
  return out;
}

export function formBlockAuditTable(rows: readonly FormBlockAuditRow[]): string {
  const lines = ['| 종족 | 진화체 | 메인 블록 | 바뀐 이름 | 진화 전 칸 | 진화 후 칸 | 전투에서 바뀌는 블록 | 문제 |', '|---|---|---|---|---|---|---|---|'];
  for (const r of rows) lines.push(`| ${r.factionId} | ${r.formId} | ${r.main ?? '없음'} | ${r.name ?? '-'} | ${r.before} | ${r.after} | ${r.formKinds.join(' · ') || '-'} | ${r.problems.join(' / ') || '없음'} |`);
  return lines.join('\n');
}
