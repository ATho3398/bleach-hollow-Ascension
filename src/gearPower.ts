// 장비를 갈아 끼웠을 때의 전투력 (GDD 9-3 비교 창·가방 카드): 실제 착용 뒤 전투력(home combatPowerOfSave)과 같은 함수·같은 순서로 셈한다 — 어림 없음.
// 몸 수치는 한 번만 만들고 장비 합계만 바꿔 싣는다. 셈한 값은 이 자 안에 저장 — 능력치·착용이 바뀌면 자를 새로 만든다(가방 탭은 다시 그릴 때마다). 종족 무관
import { GEAR_SLOTS, slotsForKind, type GearSlot } from './data/gear';
import type { CombatParams } from './engine/combat';
import { combatPower } from './engine/combatPower';
import { equippedSlotOf, findGear, type GearCarry, type GearItem } from './engine/gear';
import { featureUnlocked } from './engine/unlocks';
import type { SaveData } from './game';
import { bodyParamsOf, withCarry } from './home';
import type { WeaponState } from './engine/weapon';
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

export interface EngravePowerProbe {
  now: number;
  /** 이 각인석을 그 칸에 착용했을 때의 전투력 (null = 비웠을 때) */
  at(stone: string | null, slot: number): number;
  /** 가장 많이 오르는 칸과 그 변화. 같으면 빈 칸 → 앞 칸. 같은 각인석이 든 칸은 뺀다 */
  best(stone: string): { slot: number; delta: number } | null;
}

/** 각인석을 바꿨을 때의 전투력 — 장비와 같은 함수·같은 순서. save = 보고 있는 무기의 세이브(withWeapon) */
export function engravePowerProbe(save: SaveData): EngravePowerProbe {
  const g = save.shared.gear;
  const body = bodyParamsOf(save);
  const worn = GEAR_SLOTS.map((s) => (g.equipped[s] ? findGear(g, g.equipped[s]!) : undefined)).filter((i): i is GearItem => i !== undefined);
  const slots = save.weapon.engraves;
  const powerWith = (engraves: WeaponState['engraves']): number => {
    const view = Object.create(save) as SaveData; // withWeapon 의 보기 세이브도 그대로 이어 받는다
    Object.defineProperty(view, 'weapon', { value: { ...save.weapon, engraves }, enumerable: true });
    return combatPower(withCarry(body, carryWith(view, worn)));
  };
  const memo = new Map<string, number>();
  const at = (stone: string | null, slot: number): number => {
    const key = `${stone}:${slot}`;
    let v = memo.get(key);
    if (v === undefined) memo.set(key, v = powerWith(slots.map((s, i) => (i === slot ? stone : s))));
    return v;
  };
  const now = powerWith(slots);
  return {
    now, at,
    best: (stone) => {
      let top: { slot: number; delta: number } | null = null;
      slots.forEach((cur, slot) => {
        if (cur === stone) return;
        const delta = at(stone, slot) - now;
        if (!top || delta > top.delta || (delta === top.delta && cur === null && slots[top.slot] !== null)) top = { slot, delta };
      });
      return top;
    },
  };
}
