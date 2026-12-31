// C.1000 (GDD 7-6·8-7): 진화체 고유 블록은 어느 화면에서나 정해 둔 이름 — 계열 글자('조')·계열 기술 이름('할퀴기')이 나오면 실패. 그 밖의 블록은 전과 같은 이름
import { describe, expect, it } from 'vitest';
import FORM_BLOCKS from '../src/data/evolution/formBlocks.json';
import { FORM_TABLE, physBlockName } from '../src/data/evolution';
import { originalBlockOf } from '../src/data/evolution/uniques';
import { FACTIONS } from '../src/data/factions';
import { TRAITS, traitName, traitNameWithElement } from '../src/data/traits';
import { getEnemy } from '../src/data/enemies';
import { buildCombatParams, gainTrait, newBuild } from '../src/engine/absorb';
import { BASIC_SKILL_ID, createCombat, type CombatEvent, type CombatState } from '../src/engine/combat';
import { applyEvolutionToParams, newEvolution } from '../src/engine/evolution';
import { blockDisplayName, blockPlainName, formBlockTarget, formMainTraitId } from '../src/engine/evolution/formBlock';
import { absorbBlockName } from '../src/ui/absorbView';
import { traitBlockName, traitBlockShort } from '../src/ui/buildPanel';
import { bigSkillName, blockName, eventLine, skillNameOf } from '../src/ui/battle/text';
import { battleLabels } from '../src/ui/labels';

const NAMES = (FORM_BLOCKS as unknown as { names: Record<string, Record<string, string>> }).names;
const FORMS = FORM_TABLE.filter((f) => f.tier === 4 && !f.retired);
type BlockEvent = Extract<CombatEvent, { kind: 'block' }>;

/** 데이터 원본에서 바로 읽은 '정해 둔 이름' (화면 함수를 거치지 않는다) */
function setName(formId: string, fid: string): string | null {
  if (NAMES[formId]) return NAMES[formId]![fid]!;
  if (formId === 'h4:complete') return traitName('t-prism', fid);
  if (formId === 'h4:void') return originalBlockOf(formId, fid, 'kyo')!.name;
  const f = FORM_TABLE.find((x) => x.id === formId)!;
  return f.label.category === 'physical' ? physBlockName(f.label.elements[0]!, fid) : null;
}

/** 그 진화체 몸이 모든 블록을 가진 전투 */
function battle(formId: string | null, fid: string): CombatState {
  const b = newBuild();
  for (const t of TRAITS) gainTrait(b, t.id);
  const all = TRAITS.filter((t) => t.kind === 'skill').map((t) => t.id);
  b.slots = all;
  const base = buildCombatParams(b, fid);
  const e = { ...newEvolution(), tierIndex: formId ? 3 : 0, formId };
  applyEvolutionToParams(base, e, fid);
  return createCombat(1, { enemy: getEnemy('test-a'), params: base });
}
const ev = (traitId: string, family: string | null, element: string | null, chain: number): BlockEvent =>
  ({ kind: 'block', block: 'skill', traitId, family, element, matchup: 'neutral', role: 'attack', chain, damage: 10, weak: false, heal: 0, guardSeconds: 0, bonus: null });

describe('진화체 고유 블록 = 정해 둔 이름', () => {
  for (const f of FACTIONS) {
    const labels = battleLabels(f);
    const generic = f.families.flatMap((x) => [x.abbr, ...x.tiers.map((t) => t.name)]);
    it(`${f.id}: 4단계·히든 진화체 전부 — 가방·흡수·전투 바·크게 뜨는 이름·기록·마무리 일격`, () => {
      const table: string[] = [];
      for (const form of FORMS) {
        const want = setName(form.id, f.id);
        expect(want, form.id).toBeTruthy();
        const id = formMainTraitId(form.id, f.id)!;
        const t = TRAITS.find((x) => x.id === id)!;
        table.push(`${form.id}\t${id}\t${want}`);
        for (const n of [blockDisplayName(f.id, id, form.id), blockPlainName(f.id, id, form.id), traitBlockName(f, id, 3, form.id), traitBlockShort(f, id, 3, form.id), absorbBlockName(f, id, form.id)]) expect(n, form.id).toBe(want);
        if (form.id === 'h4:void') continue; // 전투에서는 허무 블록 대신 특수 블록이 나온다 — 아래 시험
        const s = battle(form.id, f.id), p = s.params;
        const uses: [string, string | null, string | null][] = [[id, t.family ?? null, t.element]];
        if (t.element === 'normal' || formBlockTarget(form.id, f.id)?.element === null) uses.push([BASIC_SKILL_ID, t.family ?? null, null]);
        for (const [traitId, family, element] of uses) {
          if (traitId !== BASIC_SKILL_ID) expect(blockName({ uid: 1, kind: 'skill', traitId, family, element }, labels, f.id, p), form.id).toBe(want);
          expect(skillNameOf({ traitId, family, element }, labels, f.id, p), form.id).toBe(want);
          for (const chain of [1, 2, 3]) {
            const big = bigSkillName(ev(traitId, family, element, chain), null, labels, f.id, p)!;
            expect(big, form.id).toBe(chain > 1 ? `${want} · ${chain}체인` : want);
            expect(generic).not.toContain(big);
            const line = eventLine(ev(traitId, family, element, chain), s, labels, f.id)!.text;
            expect(line.startsWith(`${want}${chain > 1 ? ` 체인${chain}` : ''}! `), `${form.id} ${line}`).toBe(true);
            expect(line).not.toContain('「');
          }
          expect(bigSkillName(ev(traitId, family, element, 4), '사현', labels, f.id, p)).toBe('사현');
        }
      }
      expect(table).toHaveLength(FORMS.length);
      if (process.env.NAMES) console.log(f.id + '\n' + table.join('\n'));
    });
    it(`${f.id}: 고유 블록이 아닌 블록은 어느 몸에서나 전과 같다`, () => {
      for (const formId of [null, ...FORMS.map((x) => x.id)]) {
        const p = battle(formId, f.id).params;
        const own = formId ? formMainTraitId(formId, f.id) : null;
        for (const t of TRAITS) {
          if (t.id === own || t.prism) continue;
          expect(blockDisplayName(f.id, t.id, formId)).toBe(traitNameWithElement(t.id, f.id));
          expect(absorbBlockName(f, t.id, formId)).toBe(traitBlockName(f, t.id, 3, formId));
          const fam = f.families.find((x) => x.id === t.family);
          expect(skillNameOf({ traitId: t.id, family: t.family, element: t.element }, labels, f.id, p), `${formId} ${t.id}`).toBe(t.boss || !fam ? traitName(t.id, f.id) : fam.abbr);
          for (const chain of [1, 2, 3]) expect(bigSkillName(ev(t.id, t.family ?? null, t.element, chain), null, labels, f.id, p)).toBe(t.boss ? `${traitName(t.id, f.id)}${chain > 1 ? ` · ${chain}체인` : ''}` : fam ? fam.tiers[chain - 1]!.name : null); // 보스 블록 = 자기 이름 (C.1002)
        }
      }
    });
    it(`${f.id}: 허무형 — 바의 특수 블록이 정해 둔 이름`, () => {
      const p = battle('h4:void', f.id).params;
      const sp = p.evo!.ability.originalBlock!.special;
      expect(blockName({ uid: 1, kind: 'skill', traitId: `evo:${sp}`, family: null, element: null }, labels, f.id, p)).toBe(setName('h4:void', f.id));
    });
    it(`${f.id}: 한 몸에서 이름이 같은 블록이 둘 없다`, () => {
      for (const formId of [null, ...FORMS.map((x) => x.id)]) {
        const names = TRAITS.map((t) => blockDisplayName(f.id, t.id, formId));
        expect(new Set(names).size, formId ?? '').toBe(names.length);
      }
    });
  }
  it('자기 이름이 있는 블록(보스·무지개) 앞에 속성을 붙이지 않는다', () => {
    expect(absorbBlockName({ id: 'hollow' }, 'boss-sand-maw')).toBe('아레나 보라스의 턱');
    expect(traitNameWithElement('t-prism', 'shinigami')).toBe('사색윤광');
    expect(absorbBlockName({ id: 'hollow' }, 't-earth-b')).toBe('흙 교');
  });
});
