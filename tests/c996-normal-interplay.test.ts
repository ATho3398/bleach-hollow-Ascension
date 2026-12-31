// C.996 (GDD 8-3·8-5·6-4·9-1): 노멀 블록이 보통 블록이 된 뒤에도 — 진화 쏠림 판정은 옛 결과 그대로 · 봉인된 굴은 착용 칸을 안 건드림 · 블록 종류를 보는 각인석은 노멀도 똑같이
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { formHint, FORM_TABLE } from '../src/data/evolution';
import { normalSlotNote } from '../src/data/help/textFormat';
import { ENEMIES } from '../src/data/enemies';
import { SEAT_TRAIT_IDS, addEnhance, buildCombatParams, gainTrait, heldElementCounts, newBuild, setBlank, setSlot, type BuildState } from '../src/engine/absorb';
import { createCombat, step } from '../src/engine/combat';
import { compileUnique, uniqueBlockEnd, uniqueBlockStart } from '../src/engine/combat/legendUnique';
import { judgeElementCounts } from '../src/engine/evolution/judge';
import { applyRoomFx } from '../src/engine/expedition/featureRoom';
import { engraveFx, engraveId } from '../src/engine/weapon';

const enemy = { ...ENEMIES.find((e) => e.class === 'normal' && !e.testOnly)!, hpInAttacks: 1e6 };
const withBlocks = (ids: string[], enhance: boolean): BuildState => {
  const b = newBuild();
  for (const id of ids) gainTrait(b, id);
  if (enhance) addEnhance(b, 'normal');
  return b;
};

describe('노멀 블록과 다른 규칙', () => {
  it('진화 쏠림: 노멀 강화가 있을 때만 (3 − 흡수 블록으로 바꾼 칸 − 빈 블록 칸)개 = 옛 빈 자리 수', () => {
    for (const n of [0, 1, 2, 3]) {
      const ids = ['t-fire-a', 't-water-b', 't-thunder-c'].slice(0, n);
      expect(judgeElementCounts(withBlocks(ids, false)).normal ?? 0).toBe(0);
      const b = withBlocks(ids, true);
      expect(judgeElementCounts(b).normal ?? 0).toBe(3 - n);
      expect(heldElementCounts(b).normal ?? 0).toBe(0);
      if (n < 3) { setBlank(b, 2); expect(judgeElementCounts(b).normal ?? 0).toBe(3 - n - 1); }
    }
    expect(formHint(FORM_TABLE.find((f) => f.id === 't3:normal')!, 'hollow')).toBe('노멀 블록을 가장 많이 가지고 진화'); // 셈법은 도움말에만 (C.1006)
    const hint = normalSlotNote('블록 칸');
    expect(hint).toContain('착용한 노멀 블록 하나를 노멀 1개로');
    expect(hint).not.toMatch(/자리|빈 칸/);
    // 흡수 블록을 가방에 두고 노멀을 다시 착용 = 옛 해제와 같은 결과 (가진 블록은 그대로 센다)
    const b = withBlocks(['t-fire-a'], true), at = b.slots.indexOf('t-fire-a');
    setSlot(b, at, SEAT_TRAIT_IDS.find((x) => !b.slots.includes(x))!);
    expect(judgeElementCounts(b)).toMatchObject({ fire: 1, normal: 3 });
  });
  it('봉인된 굴: 전투의 블록 바만 한 칸 줄고 착용한 블록과 등장표는 그대로, 3전투 뒤 풀린다', () => {
    const b = withBlocks(['t-fire-a'], false), before = structuredClone(b);
    const exp = { roomFx: { seal: { left: 3, tray: 1, gold: 1.3 } } } as Parameters<typeof applyRoomFx>[1];
    const cap = BALANCE.provisional.combat.trayCapacity;
    for (const want of [cap - 1, cap - 1, cap - 1, cap]) {
      const params = buildCombatParams(b, 'hollow'), skills = params.skills!.map((s) => s.id);
      applyRoomFx(params, exp);
      expect(params.trayCapacity ?? cap).toBe(want);
      expect(params.skills!.map((s) => s.id)).toEqual(skills);
      expect(skills).toHaveLength(3);
      const s = createCombat(3, { enemy, params });
      for (let i = 0; i < 600 && s.status === 'playing'; i++) { step(s); expect(s.tray.length).toBeLessThanOrEqual(want); }
    }
    expect(b).toEqual(before);
  });
  it('교차 강화: 노멀끼리도 다른 블록이면 강해지고, 같은 노멀이 이어지면 그대로 — 흡수 블록과 같다', () => {
    const run = (b: BuildState, order: number[]): number => {
      const params = buildCombatParams(b, 'hollow');
      params.unique = compileUnique([engraveFx(engraveId('alternate' as never, 'legendary'))!], { factionId: 'hollow', risk: 0 })!;
      const s = createCombat(5, { enemy, params });
      for (const i of order) {
        const k = params.skills![i]!;
        uniqueBlockStart(s, { kind: 'skill', traitId: k.id, family: k.family } as Parameters<typeof uniqueBlockStart>[1]);
        uniqueBlockEnd(s, s.events.length);
      }
      return s.ufx!.procs.alternate;
    };
    for (const b of [newBuild(), withBlocks(['t-fire-a', 't-water-b', 't-thunder-c'], false)])
      expect([run(b, [0, 0, 0]), run(b, [0, 1, 0]), run(b, [0, 1, 2])]).toEqual([0, 2, 2]);
  });
});
