// 자동 착용 = 전투력이 가장 높은 조합 (GDD 9-3, 사용자 2026-12-23 가방 카드 ▲▼ 와 같은 기준)
import { describe, expect, it } from 'vitest';
import { autoEquipPlan } from '../src/autoEquip';
import { GEAR_LEGENDS, slotsForKind } from '../src/data/gear';
import { equippedSlotOf, grantGear, legendRoll, rollGear, type GearItem } from '../src/engine/gear';
import { createRng, nextFloat } from '../src/engine/rng';
import { newTestSave } from '../src/engine/testMode';
import { newSaveData, type SaveData } from '../src/game';
import { gearPowerProbe } from '../src/gearPower';
import { combatPowerOfSave } from '../src/home';
import { autoEquipGear, equipGearItem } from '../src/inventory';

const GR = ['normal', 'normal', 'rare', 'rare', 'epic', 'legendary'] as const;
function bag(fid: string, n: number, seed: number, legends = false): SaveData {
  const s = newTestSave(fid), r = createRng(seed), rand = () => nextFloat(r);
  s.shared.gear = { items: [], equipped: { weapon: null, armor: null, acc1: null, acc2: null, acc3: null }, nextId: 1 };
  s.shared.items = {};
  for (let i = 0; i < n; i++) grantGear(s.shared.gear, legends ? legendRoll(GEAR_LEGENDS[Math.floor(rand() * GEAR_LEGENDS.length)]!, 3, rand) : rollGear({ grade: GR[Math.floor(rand() * GR.length)]!, star: 4 }, rand), 1);
  return s;
}
/** 착용 안 한 장비를 어느 칸에든 착용했을 때 가장 많이 오르는 양 */
const bestGain = (s: SaveData, it: GearItem): number => { const p = gearPowerProbe(s); return Math.max(...slotsForKind(it.kind).map((x) => p.at(it, x))) - p.now; };
const upsLeft = (s: SaveData): string[] => s.shared.gear.items.filter((i) => !equippedSlotOf(s.shared.gear, i.uid) && bestGain(s, i) > 0).map((i) => `${i.legend ?? i.opt} +${bestGain(s, i)}`);
/** 방어구 1 + 장신구 3 전부 세기 */
function bruteForce(s: SaveData): number {
  const { powerOf } = gearPowerProbe(s), { items } = s.shared.gear;
  const armor = items.filter((i) => i.kind === 'armor'), acc = items.filter((i) => i.kind === 'accessory');
  let top = 0;
  for (const a of armor) for (let i = 0; i < acc.length; i++) for (let j = i + 1; j < acc.length; j++) for (let k = j + 1; k < acc.length; k++) top = Math.max(top, powerOf([a, acc[i]!, acc[j]!, acc[k]!]));
  return top;
}

describe('자동 착용', () => {
  it.each(['hollow', 'shinigami'])('모든 조합을 센 최고 전투력과 같다 (%s)', (fid) => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = bag(fid, 28, seed, seed % 2 === 0), top = bruteForce(s);
      autoEquipGear(s);
      expect(combatPowerOfSave(s), `시드 ${seed}`).toBe(top);
      expect(upsLeft(s)).toEqual([]);
    }
  });
  it.each([['섞인 가방', false], ['전부 전설', true]] as const)('장비 1,000개: 누른 뒤 ▲ 가 없고 다시 눌러도 그대로 (%s)', (_, legends) => {
    const s = bag('hollow', 1000, 77, legends);
    for (const [k, i] of s.shared.gear.items.filter((x) => x.kind === 'accessory').slice(0, 3).entries()) equipGearItem(s, i.uid, (['acc1', 'acc2', 'acc3'] as const)[k]!, 1);
    const before = combatPowerOfSave(s);
    autoEquipGear(s);
    expect(combatPowerOfSave(s)).toBeGreaterThan(before);
    expect(upsLeft(s)).toEqual([]);
    expect(autoEquipPlan(s)).toEqual([]);
  }, 30000);
  it('그대로 낄 장신구는 제 칸에 둔다 · 잠긴 장신구 칸은 안 건드린다', () => {
    const s = bag('hollow', 40, 5);
    autoEquipGear(s);
    const { acc1, acc2, acc3 } = s.shared.gear.equipped;
    s.shared.gear.equipped.acc2 = null;
    expect(autoEquipPlan(s)).toEqual([['acc2', acc2]]);
    autoEquipGear(s);
    expect(s.shared.gear.equipped).toMatchObject({ acc1, acc2, acc3 });
    const lock = newSaveData('hollow', 0);
    lock.shared.gear.items = structuredClone(s.shared.gear.items) as GearItem[];
    expect(autoEquipPlan(lock).map(([slot]) => slot)).toEqual(['armor']);
  });
  it('끼면 전투력이 내려가는 장비로 빈 칸을 채우지 않는다', () => {
    const s = bag('hollow', 0, 1);
    const it = grantGear(s.shared.gear, { ...legendRoll(GEAR_LEGENDS.find((l) => l.id === 'lg-chinei-yaku')!, 3, () => 0), stats: {} }, 1)!;
    expect(bestGain(s, it)).toBeLessThan(0);
    expect(autoEquipPlan(s)).toEqual([]);
  });
});
