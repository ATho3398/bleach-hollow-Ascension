// C.874 (GDD 8-7 v6.587, 사용자 2026-12-15 "노멀 조 진화체로 진화하면 노멀 조 블록이 진화체블록이 되야하는데, 그냥 별개의 노멀 조 블록 2개가 됨. (마르티요 인데 전체검수 ㄱㄱ)"):
// 모든 진화체 × 종족의 진화 전후 블록 검수(scripts/lib/formBlockAudit.ts) = 문제 0. 새 진화체·새 블록이 들어와도 데이터에서 목록을 만들어 같이 잡는다.
import { describe, expect, it } from 'vitest';
import { auditAllFormBlocks } from '../scripts/lib/formBlockAudit';
import { buildCombatParams, newBuild } from '../src/engine/absorb';
import { applyInput, createCombat, isFormBlockUse, spawnTableOf, chainGroupsOf, maxChain, scriptSpawnBlock } from '../src/engine/combat';
import { ENEMIES } from '../src/data/enemies';
import { FORM_TABLE } from '../src/data/evolution';
import { FACTIONS } from '../src/data/factions';
import { formBlockTarget, formMainTraitId, syncFormMain } from '../src/engine/evolution';

describe('진화체 고유 블록 전체 검수', () => {
  const rows = auditAllFormBlocks();
  it('모든 진화체 × 종족: 중복·누락·남는 블록 없음', () => {
    expect(rows.length).toBe(FORM_TABLE.length * FACTIONS.length);
    expect(rows.filter((r) => r.problems.length > 0).map((r) => `${r.factionId} ${r.formId}: ${r.problems.join(' / ')}`)).toEqual([]);
  });
  it('4단계 진화체는 모두 메인 블록이 있다 (데이터 빈 곳 = 쿄+혼합만 — 새 진화체를 넣고 고유 블록을 빠뜨리면 여기서 잡힌다)', () => {
    const none = rows.filter((r) => r.tier === 4 && !r.main).map((r) => r.formId);
    expect([...new Set(none)]).toEqual(['t4:kyo:mixed']);
    expect(rows.filter((r) => r.tier < 4 && r.main)).toEqual([]);
  });
  it('고유 블록 대상이 있는 진화체는 전투에서 바뀌는 블록이 딱 한 종류 = 메인 블록', () => {
    for (const r of rows) {
      if (!formBlockTarget(r.formId, r.factionId) || r.main === 't-prism') continue;
      expect(r.formKinds, `${r.factionId} ${r.formId}`).toHaveLength(1);
      expect(r.formKinds[0]!.split('/')[0]).toBe(r.main);
    }
  });
});

describe('노멀 진화체: 그 계열 기본 공격 블록 = 1번 칸 고유 블록 하나 (따로 노는 노멀 블록 없음)', () => {
  const combatOf = (formId: string, factionId: string) => {
    const b = newBuild();
    b.slots = [null, null, null, null]; // 메인 + 노멀 자리 3
    syncFormMain(b, formId, factionId);
    const t = formBlockTarget(formId, factionId)!;
    return createCombat(1, { enemy: ENEMIES[1]!, params: { ...buildCombatParams(b, factionId), formBlock: { element: t.element, family: t.family } } });
  };
  it('마르티요(호로 노멀 물리): 기본 공격 조 몫이 1번 칸 블록으로 나오고, 교·탄 기본 블록은 그대로', () => {
    const c = combatOf('t4:normal:physical', 'hollow');
    const atk = spawnTableOf(c.params).entries.filter((e) => e.kind === 'skill');
    const main = formMainTraitId('t4:normal:physical', 'hollow')!;
    expect(atk.filter((e) => e.family === 'family-a').map((e) => e.source!.id)).toEqual([main]); // 원래 노멀 자리는 착용 불가 — 몫 하나로 합쳐졌다 (GDD 8-3)
    expect(atk.filter((e) => e.family !== 'family-a').every((e) => e.source!.id !== main)).toBe(true);
    expect(atk.filter((e) => e.family !== 'family-a')).toHaveLength(2);
    expect(atk.filter((e) => isFormBlockUse(c.params, e.source!.id, e.family, e.source!.element)).every((e) => e.source!.id === main)).toBe(true);
    // 총 몫은 그대로 (합 = 1 − 폭주 블록 몫)
    const sum = spawnTableOf(c.params).entries.reduce((a, e) => a + e.chance, 0);
    expect(sum).toBeCloseTo(1, 6);
  });
  it('바에 나온 조 블록끼리 체인으로 묶인다', () => {
    const c = combatOf('t4:normal:physical', 'hollow');
    const main = formMainTraitId('t4:normal:physical', 'hollow')!;
    const jo = spawnTableOf(c.params).entries.filter((e) => e.kind === 'skill' && e.family === 'family-a');
    expect(jo.length).toBe(1);
    c.tray.length = 0; // 시작 블록은 비우고 본다
    for (const e of [...jo, ...jo]) scriptSpawnBlock(c, e.source!.id, e.family);
    expect(c.tray.map((x) => x.traitId)).toEqual([main, main]);
    expect(chainGroupsOf(c.tray, maxChain(c.params))).toEqual([{ start: 0, length: 2 }]);
    expect(applyInput(c, { type: 'use', cell: 0 })).toBe(true);
    expect(c.tray).toHaveLength(0); // 2체인으로 한 번에 쓰였다
  });
  it('속성 진화체는 비어 있는 노멀 자리마다 기본 공격 블록 (3칸 몸 = 메인 + 서브 2 → 2개)', () => {
    const b = newBuild();
    syncFormMain(b, 't4:fire:physical', 'hollow');
    const c = createCombat(1, { enemy: ENEMIES[1]!, params: buildCombatParams(b, 'hollow') });
    const basic = spawnTableOf(c.params).entries.filter((e) => e.kind === 'skill' && e.source!.element === null);
    expect(basic).toHaveLength(2);
  });
});
