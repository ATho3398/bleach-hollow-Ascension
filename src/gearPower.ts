// 장비를 갈아 끼웠을 때의 전투력 (GDD 9-3 비교 창·가방 카드): 실제 착용 뒤 전투력(home combatPowerOfSave)과 같은 함수·같은 순서로 셈한다 — 어림 없음.
// 몸 수치는 한 번만 만들고 장비 합계만 바꿔 싣는다. 셈한 값은 이 자 안에 저장 — 능력치·착용이 바뀌면 자를 새로 만든다(가방 탭은 다시 그릴 때마다). 종족 무관
import { GEAR_SLOTS, slotsForKind, type GearSlot } from './data/gear';
import type { CombatParams } from './engine/combat';
import { combatPower } from './engine/combatPower';
import { equippedSlotOf, findGear, type GearCarry, type GearItem } from './engine/gear';
import { featureUnlocked } from './engine/unlocks';
import type { SaveData } from './game';
import { bodyParamsOf, withCarry } from './home';
import { carryWith } from './weapon';

export interface GearLoadout { carry: GearCarry | null; params: CombatParams }

export interface GearPowerProbe {
  /** 지금 전투력 */
  now: number;
  /** 이 장비를 그 칸에 꼈을 때의 전투력 */
  at(it: GearItem, slot: GearSlot): number;
  /** 이 장비들만 꼈을 때의 전투력 (자동 착용의 조합 비교) */
  powerOf(items: readonly GearItem[]): number;
  /** 가장 많이 오르는(덜 내리는) 칸과 그 변화. 같으면 빈 칸 → 앞 칸. 착용 중이거나 칸이 잠겼으면 null */
  best(it: GearItem): { slot: GearSlot; delta: number } | null;
  /** 그 칸에 it 을 꼈을 때(undefined = 비웠을 때)의 장비 합계와 원정 전투 수치 — 상태 화면과 같은 출처 */
  loadout(slot: GearSlot, it: GearItem | undefined): GearLoadout;
}

export function gearPowerProbe(save: SaveData): GearPowerProbe {
  const g = save.shared.gear;
  const body = bodyParamsOf(save);
  const loadoutOf = (swap?: { slot: GearSlot; it: GearItem | undefined }): GearLoadout => {
    const worn = GEAR_SLOTS.map((s) => (swap?.slot === s ? swap.it : g.equipped[s] ? findGear(g, g.equipped[s]!) : undefined)).filter((i): i is GearItem => i !== undefined);
    const carry = carryWith(save, worn);
    return { carry, params: withCarry(body, carry) };
  };
  const powerWith = (swap?: { slot: GearSlot; it: GearItem }): number => combatPower(loadoutOf(swap).params);
  const now = powerWith();
  const memo = new Map<string, number>();
  const at = (it: GearItem, slot: GearSlot): number => {
    const key = `${it.uid}:${slot}`;
    let v = memo.get(key);
    if (v === undefined) memo.set(key, v = powerWith({ slot, it }));
    return v;
  };
  return {
    now, at,
    powerOf: (items) => combatPower(withCarry(body, carryWith(save, items))),
    loadout: (slot, it) => loadoutOf({ slot, it }),
    best: (it) => {
      if (equippedSlotOf(g, it.uid) || (it.kind === 'accessory' && !featureUnlocked(save, 'accessory'))) return null; // 잠긴 칸 = equipGearItem 과 같은 판정
      let top: { slot: GearSlot; delta: number } | null = null;
      for (const slot of slotsForKind(it.kind)) {
        const delta = at(it, slot) - now;
        if (!top || delta > top.delta || (delta === top.delta && !g.equipped[slot] && g.equipped[top.slot])) top = { slot, delta };
      }
      return top;
    },
  };
}
