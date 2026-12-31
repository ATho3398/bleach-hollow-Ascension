// C.1002 (GDD 7-7·8-8): 보스 블록·허무형 오리지널 블록도 크게 뜨는 이름 = 자기 이름 · 긴 이름은 두 몸 사이에 맞춤 · 표시용 사건은 판정에 영향 없음 · 사신 허무형 설명 = 실제 동작
import { describe, expect, it } from 'vitest';
import { FACTIONS } from '../src/data/factions';
import { TRAITS, traitName } from '../src/data/traits';
import { getEnemy } from '../src/data/enemies';

import { evoUniqueLines } from '../src/ui/evolutionPanel';
import { buildCombatParams, gainTrait, newBuild } from '../src/engine/absorb';
import { applyInput, createCombat, evoSpecialOf, scriptSpawnBlock, type CombatEvent, type CombatState } from '../src/engine/combat';
import { applyEvolutionToParams, newEvolution } from '../src/engine/evolution';
import { bigSkillName, bigSkillParts, eventLine, originalBlockName } from '../src/ui/battle/text';
import { nameFit, nameRoom } from '../src/ui/attack/nameFit';
import { battleLabels } from '../src/ui/labels';

type BlockEvent = Extract<CombatEvent, { kind: 'block' }>;
const BOSS = TRAITS.filter((t) => t.boss);
function battle(formId: string | null, fid: string): CombatState {
  const b = newBuild();
  for (const t of TRAITS) gainTrait(b, t.id);
  b.slots = TRAITS.filter((t) => t.kind === 'skill').map((t) => t.id);
  const params = buildCombatParams(b, fid);
  applyEvolutionToParams(params, { ...newEvolution(), tierIndex: formId ? 3 : 0, formId }, fid);
  return createCombat(1, { enemy: getEnemy('test-a'), params });
}

describe('보스 블록 = 자기 이름', () => {
  for (const f of FACTIONS) it(`${f.id}: 3종 × 1·2·3체인 — 크게 뜨는 이름과 기록`, () => {
    const labels = battleLabels(f);
    expect(BOSS).toHaveLength(3);
    for (const formId of [null, 't4:earth:physical', 'h4:void']) {
      const s = battle(formId, f.id);
      for (const t of BOSS) for (const chain of [1, 2, 3]) {
        const want = traitName(t.id, f.id);
        const e: BlockEvent = { kind: 'block', block: 'skill', traitId: t.id, family: t.family ?? null, element: t.element, matchup: 'neutral', role: 'attack', chain, damage: 10, weak: false, heal: 0, guardSeconds: 0, bonus: null };
        expect(bigSkillName(e, null, labels, f.id, s.params)).toBe(chain > 1 ? `${want} · ${chain}체인` : want);
        expect(bigSkillParts(e, null, labels, f.id, s.params)).toEqual(chain > 1 ? { name: want, sub: `${chain}체인` } : { name: want });
        const line = eventLine(e, s, labels, f.id)!.text;
        expect(line.startsWith(`${want}${chain > 1 ? ` 체인${chain}` : ''}! `), line).toBe(true);
        expect(line).not.toContain('「');
      }
    }
  });
});

describe('허무형 오리지널 블록', () => {
  const use = (fid: string) => {
    const s = battle('h4:void', fid);
    s.tray = [];
    expect(scriptSpawnBlock(s, 't-kyo', null)).toBe(true);
    const id = evoSpecialOf(s.params, s.tray[0]!.traitId)!.id;
    if (fid === 'shinigami') { s.evo!.stacks.hollow = { ...s.evo!.stacks.hollow!, n: 60 }; s.enemy.hp = s.enemy.maxHp * 0.1; }
    s.events.length = 0;
    const rng = JSON.stringify([s.rng, s.abilityRng]);
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(true);
    return { s, id, sameRng: JSON.stringify([s.rng, s.abilityRng]) === rng };
  };
  for (const [fid, name, lines] of [['shinigami', '낙화무흔', ['낙화무흔!', '처형!']], ['hollow', '실렌시오', ['실렌시오']]] as const) it(`${fid}: '${name}' 사건 하나, 난수 안 씀, 기록 한 번`, () => {
    const f = FACTIONS.find((x) => x.id === fid)!, { s, id, sameRng } = use(fid);
    const at = s.events.findIndex((e) => e.kind === 'evo-special');
    expect(s.events.filter((e) => e.kind === 'evo-special')).toEqual([{ kind: 'evo-special', special: id }]);
    expect(at).toBeLessThan(s.events.findIndex((e) => e.kind === 'evo-proc')); // 이름이 '처형!'보다 먼저
    expect(originalBlockName(id, fid, s.params)).toBe(name);
    expect(originalBlockName('없는것', fid, s.params)).toBeNull();
    expect(sameRng).toBe(true);
    const got = s.events.filter((e) => e.kind === 'evo-special' || e.kind === 'evo-proc').map((e) => eventLine(e, s, battleLabels(f), fid)?.text).filter(Boolean);
    expect(got).toHaveLength(lines.length);
    lines.forEach((l, i) => expect(got[i]!.startsWith(l), got[i]).toBe(true));
  });
  it('사신 설명 = 실제 동작 (고정 칸 없음 · 바에 최대 1개 · 써도 남음)', () => {
    const d = evoUniqueLines('h4:void', 'shinigami', '만해').map((l) => l.text).join('\n');
    expect(d).not.toMatch(/고정|맨 앞/);
    expect(d).toContain('허무 블록이 낙화무흔으로 바뀜: 바에 1개까지, 사용해도 칸에 남음');
    const s = battle('h4:void', 'shinigami');
    expect(s.tray.some((b) => b.fixed)).toBe(false);
  });
});

describe('긴 이름 맞추기', () => {
  const PX = { base: 36, '3xl': 28, '2xl': 22, xl: 18 };
  const fit = (name: number, sub: number, room = 188) => nameFit(room, sub > 0, (f) => (name + (f.stacked ? 0 : sub)) * PX[f.size ?? 'base']);
  it('들어가면 그대로 → 체인 수 아래 줄 → 글자 줄임 → 줄바꿈', () => {
    expect(fit(3, 0)).toEqual({ stacked: false, size: null, wrapped: false });
    expect(fit(2, 3)).toEqual({ stacked: false, size: null, wrapped: false });
    expect(fit(4, 3)).toEqual({ stacked: true, size: null, wrapped: false });
    expect(fit(6, 3)).toEqual({ stacked: true, size: '3xl', wrapped: false });
    expect(fit(8.4, 3)).toEqual({ stacked: true, size: '2xl', wrapped: false });
    expect(fit(8.4, 0)).toEqual({ stacked: false, size: '2xl', wrapped: false });
    expect(fit(14, 3)).toEqual({ stacked: true, size: 'xl', wrapped: true });
  });
  it('너비 = 가운데에서 가까운 쪽 몸까지의 두 배 (+여백 몫)', () => {
    expect(nameRoom(322, { x: 157, w: 150 }, { x: 487, w: 150 })).toBe(188);
    expect(nameRoom(322, { x: 197, w: 150 }, { x: 487, w: 150 })).toBe(108);
    expect(nameRoom(322, { x: 322, w: 150 }, { x: 487, w: 150 })).toBe(0);
  });
});
