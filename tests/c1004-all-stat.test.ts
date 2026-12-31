// C.1004 (GDD 9-1·11-3): 올스탯 = 체력·힘·지능·방어·정신력 5종. 공격속도·블록속도는 별개 (사용자 2026-12-31 "올스텟에 공속, 블속은 안들어간다. 별개임.")
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { getGearLegend } from '../src/data/gear';
import { STAT_IDS } from '../src/data/schema';
import { TITLES } from '../src/data/titles';
import { addUniqueFx, emptyCarry, GEAR_OPTION_STATS } from '../src/engine/gear';
import { detailOf, fxText } from '../src/tools/values/fxCatalog';
import { uniqueFxDetailLines, uniqueFxLines } from '../src/ui/uniqueText';

const FIVE = ['hp', 'atk', 'int', 'def', 'spr'];
const withAll = [getGearLegend('lg-soul-king-body')!.unique, ...TITLES.flatMap((t) => (t.effects?.some((f) => f.kind === 'statAll') ? [t.effects] : []))];

describe('올스탯 = 5종', () => {
  it('영왕의 신체·칭호 2개: 다섯 능력치만 +5%, 공격속도·블록속도는 그대로', () => {
    expect(withAll.length).toBe(3);
    expect([...GEAR_OPTION_STATS].sort()).toEqual([...FIVE].sort());
    for (const list of withAll) {
      const c = emptyCarry();
      addUniqueFx(c, list);
      expect(c.pct).toEqual(Object.fromEntries(FIVE.map((s) => [s, 0.05])));
      for (const s of STAT_IDS.filter((x) => !FIVE.includes(x))) expect(c.pct![s]).toBeUndefined();
    }
  });
  it('공격속도·블록속도 옵션은 따로 더해진다', () => {
    const c = emptyCarry();
    addUniqueFx(c, [{ kind: 'statAll', pct: 5 }, { kind: 'stat', stat: 'bspd', pct: 10 }]);
    expect(c.pct).toMatchObject({ atk: 0.05, bspd: 0.1 });
    expect(c.pct!.aspd).toBeUndefined();
  });
  it('글: 짧은 줄 = 올스탯 +n%, 상세 = 다섯 이름, 툴 = 따로라는 안내', () => {
    const fx = [{ kind: 'statAll', pct: 5 }] as const;
    for (const id of ['hollow', 'shinigami'] as const) {
      expect(uniqueFxLines(fx, getFaction(id))).toEqual(['올스탯 +5%']);
      expect(uniqueFxDetailLines(fx, getFaction(id))).toEqual(['올스탯 +5% (체력·힘·지능·방어·정신력)']);
    }
    expect(fxText(fx[0])).toBe('올스탯 +5%');
    expect(detailOf(fx[0])!.detail.note).toMatch(/^체력·힘·지능·방어·정신력만.*공격속도·블록속도는 .*따로/);
  });
});
