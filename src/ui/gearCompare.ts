// 장비 비교 창 (GDD 9-3, 사용자 2026-12-23 "버튼 누르면 왼쪽에 착용장비, 오른쪽에 보고있는 장비 띄우고 각 스텟 리스트로 보여주면서 … 상승스텟은 위 초록 삼각형하고 옆에 오르는 수치, 하락 스텟은 아래 빨간 삼각형하고 내려가는 수치").
// 전투력 차이·능력치·회피·공격속도 배율은 gearPower(실제 착용과 같은 셈 — 전설 고유 효과의 상시 능력치 포함), 그 밖 스탯 줄은 장비 줄 그대로. 색은 기존 토큰(--bha-good·--bha-danger), 색 없이도 삼각형 방향과 +/− 로 읽힌다. 종족 무관
import { getGearLegend, slotsForKind, type GearSlot } from '../data/gear';
import { STAT_IDS, type StatId } from '../data/schema';
import { playerStatsOf } from '../engine/combat';
import type { FactionConfig } from '../engine/faction';
import { findGear, gearStatsOf, GEAR_ELEMENT_IDS, isIntStat, type GearItem, type GearStat } from '../engine/gear';
import type { SaveData } from '../game';
import { gearPowerProbe, type GearLoadout, type GearPowerProbe } from '../gearPower';
import { ownBlockOf, statConvertTarget } from '../home';
import { equipGearItem, gearGradeName, gearLineLabel, gearName, gearSlotName } from '../inventory';
import { numText } from '../numText';
import { statDisplay } from '../statDisplay';
import { gateHint, gateOpen } from '../unlockGate';
import { openCompare, type CompareRow, type CompareSide } from './bha/compareBox';
import { gearArt } from './equipView';
import { uniqueFxLines } from './uniqueText';

export { changeMark, powerMark } from './bha/compareBox'; // 옛 자리 (equipView 등)

/** key 'aspdMult' = 공격속도 배율 (고유 효과 '공격속도 +n%' — 능력치가 아니라 공격 간격에 곱하는 몫) */
export interface GearCompareRow extends CompareRow { key: GearStat | 'aspdMult' }

const ORDER: readonly string[] = [...STAT_IDS, 'aspdMult', 'crit', 'dodge', 'taken', 'block', 'motion', 'allElem', ...GEAR_ELEMENT_IDS.map((e) => `el:${e}`)];

/** 스탯 줄: 두 장비가 바꾸는 스탯을 모두 한 줄씩. 한쪽에만 있으면 다른 쪽은 0.
 *  능력치·회피·공격속도 배율 = 그 칸을 비웠을 때보다 실제로 오르는 값 → 차이가 상태 화면에서 바뀌는 양과 같다(전설 고유 효과의 상시 몫·반올림·회피 상한·같은 전설 겹침까지) */
export function gearCompareRows(probe: GearPowerProbe, slot: GearSlot, next: GearItem, cur: GearItem | undefined, faction: Pick<FactionConfig, 'id'>, save: SaveData): GearCompareRow[] {
  const [none, a, b] = [probe.loadout(slot, undefined), probe.loadout(slot, cur), probe.loadout(slot, next)];
  const near = (v: number) => Math.round(v * 1e6) / 1e6; // 소수 찌꺼기
  const pctOf = (l: GearLoadout, k: StatId) => near((l.carry?.pct?.[k] ?? 0) - (none.carry?.pct?.[k] ?? 0));
  const statOf = (l: GearLoadout, k: StatId) => Math.round(playerStatsOf(l.params)[k] - playerStatsOf(none.params)[k]);
  const dodgeOf = (l: GearLoadout) => near((l.params.evadeChance ?? 0) - (none.params.evadeChance ?? 0));
  const multOf = (l: GearLoadout) => near((l.params.unique?.attackSpeed ?? 0) - (none.params.unique?.attackSpeed ?? 0));
  /** 수치만 ('12%' · '3%p') */
  const rate = (k: GearStat, v: number) => gearLineLabel(k, v, faction.id).replace(/^.*[+−](?=[\d.]+%)/, '');
  const nameOf = (k: GearStat) => (k === 'taken' ? '받는 피해 감소' : k === 'motion' ? '모션 시간 감소' : gearLineLabel(k, 1, faction.id).replace(/ [+−][\d.]+%p?$/, ''));
  const rows: GearCompareRow[] = [];
  const addRate = (key: GearCompareRow['key'], label: string, unit: GearStat, x: number, y: number, note?: (l: GearLoadout) => string): void => {
    if (!x && !y) return;
    const cell = (v: number, l: GearLoadout) => ({ main: v ? rate(unit, v) : '0', ...(note ? { pct: note(l) } : {}) });
    const d = Math.round((y - x) * 1000) / 1000;
    rows.push({ key, label, cur: cell(x, a), next: cell(y, b), delta: d, change: rate(unit, Math.abs(d)) });
  };
  for (const k of STAT_IDS) {
    const [px, py] = [pctOf(a, k), pctOf(b, k)];
    if (!px && !py) continue;
    const [x, y] = [statOf(a, k), statOf(b, k)];
    const cell = (v: number, p: number) => (p ? { main: `+${numText(v)}`, pct: rate(k, p) } : { main: '0' });
    const dp = Math.round((py - px) * 1000) / 1000;
    // 능력치가 작아 실제 값이 같으면 % 차이라도 보인다
    rows.push({ key: k, label: nameOf(k), cur: cell(x, px), next: cell(y, py), delta: y - x || dp, change: y - x ? numText(Math.abs(y - x)) : rate(k, Math.abs(dp)) });
  }
  // 공격속도 배율 옆 작은 글 = 상태 화면 공격속도 칸의 공격 간격 (일반 공격이 없는 몸은 그 칸이 간격이 아니라 뺀다)
  const interval = (l: GearLoadout) => statDisplay(playerStatsOf(l.params), l.params.refStat, l.params).aspd.text;
  addRate('aspdMult', `${nameOf('aspd')} 배율`, 'aspd', multOf(a), multOf(b), statConvertTarget(save) ? undefined : interval);
  addRate('dodge', nameOf('dodge'), 'dodge', dodgeOf(a), dodgeOf(b));
  const [sa, sb] = [cur ? gearStatsOf(cur) : {}, gearStatsOf(next)];
  for (const k of new Set([...Object.keys(sa), ...Object.keys(sb)] as GearStat[])) if (!isIntStat(k) && k !== 'dodge') addRate(k, nameOf(k), k, sa[k] ?? 0, sb[k] ?? 0);
  return rows.sort((x, y) => ORDER.indexOf(x.key) - ORDER.indexOf(y.key));
}

/** 비교할 것이 있나: 아직 안 낀 장비이고 같은 종류 칸에 낀 것이 있다 */
export function canCompareGear(save: Pick<SaveData, 'shared'>, it: GearItem): boolean {
  const eq = save.shared.gear.equipped;
  const worn = slotsForKind(it.kind).map((s) => eq[s]).filter((u) => u !== null);
  return worn.length > 0 && !worn.includes(it.uid);
}

/** 비교 창을 연다. onWorn = [착용]으로 낀 뒤 (상세 창 닫기·다시 그리기) */
export function openGearCompare(faction: FactionConfig, save: SaveData, uid: string, onWorn: () => void): void {
  const g = save.shared.gear;
  const it = findGear(g, uid);
  if (!it) return;
  const probe = gearPowerProbe(save);
  const slots = slotsForKind(it.kind);
  const itemAt = (s: string): GearItem | undefined => (g.equipped[s as GearSlot] ? findGear(g, g.equipped[s as GearSlot]!) : undefined);
  const side = (x: GearItem): CompareSide => ({ name: gearName(x, faction), grade: x.grade, gradeName: gearGradeName(x), art: gearArt(x.kind, x.grade, x.legend, x.name, x.opt) });
  const fxOf = (x: GearItem | undefined): string[] => (x?.legend ? uniqueFxLines(getGearLegend(x.legend)?.unique ?? [], faction, ownBlockOf(save)) : []);
  openCompare({
    heading: '장비 비교', id: `gear-compare-${uid}`, nextTag: '보고 있는 장비',
    slots: slots.map((s) => ({ id: s, name: gearSlotName(s, faction) })),
    slot: probe.best(it)?.slot ?? slots[0]!,
    next: () => side(it),
    cur: (s) => { const c = itemAt(s); return c && side(c); },
    power: { now: probe.now, at: (s) => probe.at(it, s as GearSlot) },
    rows: (s) => gearCompareRows(probe, s as GearSlot, it, itemAt(s), faction, save),
    text: (s) => (it.legend || itemAt(s)?.legend ? { key: 'unique', label: '고유 효과', cur: fxOf(itemAt(s)), next: fxOf(it) } : null),
    why: save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : it.kind === 'accessory' && !gateOpen(save, 'accessory') ? gateHint(faction, 'accessory') : null,
    onWear: (s) => { if (equipGearItem(save, uid, s as GearSlot) !== null) onWorn(); },
  });
}
