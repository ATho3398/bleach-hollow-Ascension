// 자동 착용 (GDD 9-3): 방어구 1 + 장신구 3칸을 함께 꼈을 때의 전투력이 가장 높은 조합 — 가방 카드 ▲▼ 와 같은 자(gearPower). 종족 무관
// 칸끼리 영향이 있어(블록 몫 하한·회피 상한·같은 전설 고유 효과 한 번) 하나씩 점수를 매기지 않는다:
//  ① 어떤 조합에서도 낄 일이 없는 장비를 뺀다 → ② 앞선 후보끼리 모든 조합을 센다 → ③ 남은 장비 전부를 한 칸씩 바꿔 보며 더 오르지 않을 때까지(끝나면 ▲ 가 없다)
import { GEAR_SLOT_KIND, GEAR_SLOTS, slotsForKind, type GearSlot } from './data/gear';
import { gearStatsOf, type GearItem, type GearStat } from './engine/gear';
import { featureUnlocked } from './engine/unlocks';
import type { SaveData } from './game';
import { gearPowerProbe } from './gearPower';

/** ② 에서 모든 조합을 세는 후보 수 (장신구 14개 = 364조합 × 방어구 5개) */
const TOP = { armor: 5, accessory: 14 } as const;
/** 칸마다 낄 장비 (GEAR_SLOTS 순서) */
type Loadout = readonly (GearItem | null)[];

/** 고유 효과가 같고 모든 줄이 같거나 나은 장비가 room 개(= 칸 수) 있으면 뺀다. 똑같으면 앞에 온 것(착용 중)이 남는다 */
function worthTrying(items: readonly GearItem[], room: number): GearItem[] {
  const rows = items.map((it) => {
    const get = gearStatsOf(it), lines = Object.entries(get) as [GearStat, number][];
    return { it, get, lines, sum: lines.reduce((a, [, v]) => a + v, 0) };
  }).sort((a, b) => b.sum - a.sum); // 모든 줄이 나은 쪽은 합도 크다 — 늘 먼저 온다
  const groups = new Map<string, typeof rows>();
  return rows.filter((r) => {
    const key = r.it.legend ?? '';
    const kept = groups.get(key) ?? [];
    let better = 0;
    for (const k of kept) if (r.lines.every(([s, v]) => (k.get[s] ?? 0) >= v) && ++better >= room) return false;
    groups.set(key, kept);
    kept.push(r);
    return true;
  }).map((r) => r.it);
}

/** 서로 다른 n개를 고르는 모든 조합 */
function* picks<T>(list: readonly T[], n: number, from = 0): Generator<T[]> {
  if (n === 0) { yield []; return; }
  for (let i = from; i <= list.length - n; i++) for (const rest of picks(list, n - 1, i + 1)) yield [list[i]!, ...rest];
}

/** 바꿀 [칸, uid] 목록 (바꿀 것이 없으면 빈 목록). 낀 칸을 비우지 않고, 끼면 전투력이 내려가는 장비로 빈 칸을 채우지 않는다. 잠긴 장신구 칸은 건너뛴다 */
export function autoEquipPlan(save: SaveData): [GearSlot, string][] {
  const g = save.shared.gear;
  const probe = gearPowerProbe(save);
  const memo = new Map<string, number>();
  const power = (x: Loadout): number => {
    const items = x.filter((i): i is GearItem => i !== null), key = items.map((i) => i.uid).sort().join();
    let v = memo.get(key);
    if (v === undefined) memo.set(key, v = probe.powerOf(items));
    return v;
  };
  const put = (x: Loadout, i: number, it: GearItem | null): Loadout => x.map((c, k) => (k === i ? it : c));

  const now: Loadout = GEAR_SLOTS.map((s) => g.items.find((i) => i.uid === g.equipped[s]) ?? null);
  const worn = new Set(now);
  const byKind = Object.fromEntries([...new Set(Object.values(GEAR_SLOT_KIND))].map((kind) => {
    const open = kind !== 'accessory' || featureUnlocked(save, 'accessory');
    const mine = open ? g.items.filter((i) => i.kind === kind) : [];
    return [kind, worthTrying([...mine.filter((i) => worn.has(i)), ...mine.filter((i) => !worn.has(i))], slotsForKind(kind).length)];
  })) as Record<GearItem['kind'], GearItem[]>;
  const at = (kind: GearItem['kind']): number[] => slotsForKind(kind).map((s) => GEAR_SLOTS.indexOf(s));
  const accAt = at('accessory'), armorAt = at('armor')[0]!;
  const wornAcc = accAt.filter((i) => now[i]).length;

  // ② 앞선 후보 = 장신구를 모두 뺀 몸에 하나만 꼈을 때 센 순서
  const bare = now.map((it, i) => (accAt.includes(i) && byKind.accessory.length ? null : it));
  const top = (kind: 'armor' | 'accessory', slot: number): GearItem[] => {
    const v = new Map(byKind[kind].map((it) => [it, power(put(bare, slot, it))]));
    return [...byKind[kind]].sort((a, b) => v.get(b)! - v.get(a)!);
  };
  const accRank = top('accessory', accAt[0]!), armors = top('armor', armorAt).slice(0, TOP.armor);
  let best = now;
  for (const armor of armors.length ? armors : [now[armorAt]!]) {
    for (const accs of picks(accRank.slice(0, TOP.accessory), Math.min(accAt.length, accRank.length))) {
      const x = put(bare, armorAt, armor).map((it, i) => accs[accAt.indexOf(i)] ?? it);
      if (power(x) > power(best)) best = x;
    }
  }
  // ③ 한 칸씩 가장 나은 것으로 (빈 칸은 전투력이 같아도 채운다)
  for (let moved = true; moved;) {
    moved = false;
    for (let i = 0; i < GEAR_SLOTS.length; i++) {
      for (const it of byKind[GEAR_SLOT_KIND[GEAR_SLOTS[i]!]]) {
        if (best.includes(it)) continue;
        const x = put(best, i, it), d = power(x) - power(best);
        if (d > 0 || (d === 0 && !best[i])) { best = x; moved = true; }
      }
    }
    for (const i of accAt) { // 빼는 편이 나은 장신구는 새로 끼지 않는다
      const x = put(best, i, null);
      if (best[i] && accAt.filter((k) => best[k]).length > wornAcc && power(x) > power(best)) { best = x; moved = true; }
    }
  }

  // 그대로 낄 장신구는 제 칸에, 새 장신구는 빠지는 칸 → 빈 칸 순서로
  const out: [GearSlot, string][] = [];
  GEAR_SLOTS.forEach((s, i) => { if (!accAt.includes(i) && best[i] && best[i] !== now[i]) out.push([s, best[i]!.uid]); });
  const next = accAt.map((i) => best[i]).filter((it): it is GearItem => !!it);
  const free = accAt.filter((i) => !now[i] || !next.includes(now[i]!)).sort((a, b) => Number(!now[a]) - Number(!now[b]));
  const fresh = next.filter((it) => !worn.has(it)).sort((a, b) => accRank.indexOf(a) - accRank.indexOf(b));
  fresh.forEach((it, k) => out.push([GEAR_SLOTS[free[k]!]!, it.uid]));
  return out;
}
