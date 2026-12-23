// 난이도 측정 봇의 장비 고르기: 줄 점수 합이 큰 것 (C.969 전까지 게임 [자동 착용]이 쓰던 방식 그대로).
// 게임 [자동 착용]은 전투력이 가장 높은 조합(src/autoEquip.ts)이라 이보다 세다 — 스토리·콘텐츠 난이도와 권장 전투력 표가 이 봇에 맞춰져 있어 자를 바꾸지 않는다.
// 봇도 새 방식으로 바꾸려면 난이도를 다시 맞춰야 한다(그대로 바꾸면 6~8장 평균 +7~12%p, 요일던전 6단계 100%).
import { BALANCE } from '../../src/config/balance';
import { GEAR_SLOT_KIND, GEAR_SLOTS, type GearSlot } from '../../src/data/gear';
import type { StatId } from '../../src/data/schema';
import { accRange, carryOfItems, findGear, gearStatsOf, rollRange, type GearItem, type GearState, type GearStat } from '../../src/engine/gear';

const GX = BALANCE.provisional.gear;

/** 줄 하나의 비교 눈금 = 그 줄의 노말 가운데 값 (종류가 달라도 같은 눈금) */
function scoreUnit(k: GearStat): number {
  if (k === 'dodge') return rollRange(GX.armorLines.normal!.dodge!.dodge!);
  if (k === 'taken') return rollRange(GX.legendOpts.armor.taken!);
  const r = accRange(k, 'normal');
  return r ? rollRange(r) : 1;
}

/** 장비 세기 점수 (provisional): 줄을 '그 줄의 노말 가운데 값' 몇 배인지로 더한다(전설 고유 효과의 능력치 %도). 같은 종류끼리만 비교한다 */
function gearScore(it: Pick<GearItem, 'stats' | 'plus' | 'extra' | 'legend'>): number {
  const own = carryOfItems([{ stats: {}, plus: 0, ...(it.legend ? { legend: it.legend } : {}) }]).pct ?? {};
  const st: Partial<Record<GearStat, number>> = { ...gearStatsOf(it) };
  for (const [k, v] of Object.entries(own) as [StatId, number][]) st[k] = (st[k] ?? 0) + v;
  let s = 0;
  for (const [k, v] of Object.entries(st) as [GearStat, number][]) if (v) s += v / scoreUnit(k);
  return s;
}

/** 측정 봇이 낄 장비: 빈 칸은 가장 센 것, 찬 칸은 더 센 것이 있을 때만 바꾼다. 같은 장비를 두 칸에 쓰지 않는다. [칸, uid] 목록 */
export function botEquipPlan(state: GearState): [GearSlot, string][] {
  const out: [GearSlot, string][] = [];
  const used = new Set(GEAR_SLOTS.map((s) => state.equipped[s]).filter((u): u is string => u !== null));
  for (const s of GEAR_SLOTS) {
    const cur = state.equipped[s] ? findGear(state, state.equipped[s]!) : undefined;
    const best = state.items.filter((i) => i.kind === GEAR_SLOT_KIND[s] && !used.has(i.uid)).sort((a, b) => gearScore(b) - gearScore(a))[0];
    if (!best || (cur && gearScore(best) <= gearScore(cur))) continue;
    used.add(best.uid);
    out.push([s, best.uid]);
  }
  return out;
}
