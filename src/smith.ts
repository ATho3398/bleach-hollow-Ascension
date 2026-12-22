// 대장장이 (C.663, GDD 9-2 v6.390 — 사용자 2026-12-05 "대장장이는 그냥 장비 제작만 하는거로 하자" · "대장장이는 해방하면 열리게 해." ·
// "각종 초기화권은 대장장이 제작에 소모품 제작 추가해서 거기서 제작도 가능하게"): 시장 안 한 칸, 해금 = 해방 클리어(unlocks smith).
// [장비 제작] 전설 15개 — 그 장비 재료 + 골드 → 기본 옵션 + 랜덤 옵션 1줄(특화 옵션 미구현), 가진 전설의 랜덤 옵션 다시 굴리기 · [소모품 제작] 초기화권.
// 전설 강화는 대장장이가 아니라 가방 상세 창(inventory.enhanceGearItem — 재료는 여기 함수로 센다). 종족 무관 — 수치는 balance.ts provisional.smith.
// 재료 개수는 보관함 shared.items(재료 id 그대로), 기록은 런 로그 smith(형식 114)·gear get source 'craft'.
import { numText } from './numText';
import { BALANCE } from './config/balance';
import { GEAR_LEGENDS, getGearLegend, type GearLegendDef } from './data/gear';
import { getMaterial, MATERIAL_IDS } from './data/materials';
import { recommendedDifficulty } from './engine/difficulty';
import { convertLegendOpt, findGear, gearFull, grantGear, legendOptMaxUp, legendRoll, refineLegendOpt, rollGear, upLegendOpt, type GearItem, type LegendOpt } from './engine/gear';
import { blueprintCost, blueprintGearKind, EPIC_BLUEPRINT_IDS, LEGEND_BLUEPRINT_IDS, legendBlueprintId, parseBlueprint } from './engine/blueprint';
import { featureUnlocked } from './engine/unlocks';
import { createRng, nextFloat } from './engine/rng';
import type { SaveData } from './game';

const SX = BALANCE.provisional.smith;
type SmithSave = Pick<SaveData, 'shared' | 'runLog' | 'factionId' | 'evolution' | 'activeExpedition'>;
export type SmithResult<T = object> = ({ ok: true } & T) | { ok: false; reason: string };

/** 재료 id → 개수 문구 "천 조각 5 · 질긴 실 5" */
export function matsText(mats: Readonly<Record<string, number>>): string {
  return Object.entries(mats).filter(([, n]) => n > 0).map(([id, n]) => `${getMaterial(id)?.name ?? id} ${n}`).join(' · ');
}

/** 모자란 재료 (없으면 빈 객체) */
export function missingMats(save: Pick<SaveData, 'shared'>, mats: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(mats)) {
    const have = save.shared.items[id] ?? 0;
    if (have < n) out[id] = n - have;
  }
  return out;
}

/** 재료·골드가 되나 — 안 되면 이유 한 줄 */
export function costBlock(save: Pick<SaveData, 'shared'>, mats: Readonly<Record<string, number>>, gold: number): string | null {
  const miss = missingMats(save, mats);
  if (Object.keys(miss).length > 0) return `재료 모자람: ${matsText(miss)}`;
  if (save.shared.tradeCoins < gold) return `골드가 ${numText(gold - save.shared.tradeCoins)} 모자랍니다`;
  return null;
}

/** 재료·골드를 쓴다 (확인은 부르는 쪽) */
export function spendCost(save: Pick<SaveData, 'shared'>, mats: Readonly<Record<string, number>>, gold: number): void {
  for (const [id, n] of Object.entries(mats)) {
    const left = (save.shared.items[id] ?? 0) - n;
    if (left > 0) save.shared.items[id] = left;
    else delete save.shared.items[id];
  }
  save.shared.tradeCoins -= gold;
}

/** 재료를 얻는다 (상한 없음) */
export function gainMats(save: Pick<SaveData, 'shared'>, mats: Readonly<Record<string, number>>): void {
  for (const [id, n] of Object.entries(mats)) if (n > 0 && MATERIAL_IDS.includes(id)) save.shared.items[id] = (save.shared.items[id] ?? 0) + n;
}

const eachOf = (def: GearLegendDef, n: number): Record<string, number> => Object.fromEntries(def.materials.map((m) => [m, n]));

/** 전설 제작 비용: 그 장비 재료 종류마다 craft.matEach + 골드 craft.gold */
export function craftCost(def: GearLegendDef): { mats: Record<string, number>; gold: number } {
  return { mats: eachOf(def, SX.craft.matEach), gold: SX.craft.gold };
}
/** 공통 효과 줄 변환 비용 (GDD 9-1 v6.425 — 재료 반환 없음) */
export function convertCost(def: GearLegendDef): { mats: Record<string, number>; gold: number } {
  return { mats: eachOf(def, SX.convert.matEach), gold: SX.convert.gold };
}
/** 공통 효과 줄 세공 비용 */
export function refineCost(def: GearLegendDef): { mats: Record<string, number>; gold: number } {
  return { mats: eachOf(def, SX.refine.matEach), gold: SX.refine.gold };
}
/** 공통 효과 줄 강화 +(up+1) 비용 (상한이면 null): 재료 enhanceMats[up] 개씩 + 골드 enhanceCost.legendary × (up + 1) */
export function optUpCost(def: GearLegendDef, up: number): { mats: Record<string, number>; gold: number } | null {
  if (up >= legendOptMaxUp()) return null;
  return { mats: eachOf(def, SX.enhanceMats[up] ?? 0), gold: (BALANCE.provisional.gear.enhanceCost.legendary ?? 0) * (up + 1) };
}
/** 제작 ★ = 지금 단계 권장 (상점 장비와 같음 — 성장하면 다시 만들 이유) */
export function craftStar(save: Pick<SaveData, 'evolution'>): number {
  return recommendedDifficulty(save.evolution.tierIndex);
}
/** 대장장이가 열렸나 (해방 클리어) */
export const smithOpen = (save: Pick<SaveData, 'shared'>): boolean => featureUnlocked(save, 'smith');

const commonBlock = (save: SmithSave): string | null =>
  !smithOpen(save) ? '대장장이가 아직 열리지 않았습니다' : save.activeExpedition != null ? '모험 중에는 할 수 없습니다' : null;

const log = (save: SmithSave, rec: Omit<NonNullable<SaveData['runLog']['smith']>[number], 'at' | 'factionId'>, nowMs: number): void => {
  (save.runLog.smith ??= []).push({ at: nowMs, factionId: save.factionId, ...rec });
};

const defaultRand = (nowMs: number): (() => number) => {
  const rng = createRng((nowMs ^ 0x6d2b79f5) >>> 0);
  return () => nextFloat(rng);
};

/** 전설 제작: 재료 + 골드 → 그 이름 장비(★ = 지금 권장, 기본 옵션 + 랜덤 1줄). 보관함이 가득이면 막는다. 런 로그 gear get(source craft) + smith craft */
export function craftLegend(save: SmithSave, legendId: string, nowMs: number = Date.now(), rand: () => number = defaultRand(nowMs)): SmithResult<{ item: GearItem }> {
  const def = getGearLegend(legendId);
  if (!def) return { ok: false, reason: '모르는 장비입니다' };
  const blocked = commonBlock(save);
  if (blocked) return { ok: false, reason: blocked };
  if (gearFull(save.shared.gear)) return { ok: false, reason: `장비 보관 가득 (${BALANCE.provisional.gear.cap})` };
  const bp = legendBlueprintId(def.id);
  if ((save.shared.items[bp] ?? 0) <= 0) return { ok: false, reason: '전설 설계도가 없습니다' }; // 전설 제작 = 설계도 1장 + 재료 + 골드 (C.681)
  const c = craftCost(def);
  const cost = costBlock(save, c.mats, c.gold);
  if (cost) return { ok: false, reason: cost };
  spendCost(save, { ...c.mats, [bp]: 1 }, c.gold);
  const item = grantGear(save.shared.gear, legendRoll(def, craftStar(save), rand), nowMs)!;
  save.runLog.gear.push({ at: nowMs, factionId: save.factionId, kind: 'get', uid: item.uid, gearKind: item.kind, grade: item.grade, star: item.star, legend: def.id, source: 'craft' });
  log(save, { kind: 'craft', mats: c.mats, gold: c.gold, legend: def.id, uid: item.uid, star: item.star }, nowMs);
  return { ok: true, item };
}

export type OptAction = 'convert' | 'refine' | 'optUp';
/** 그 줄에 할 일의 비용 (줄·장비가 없거나 강화 상한이면 null) */
export function optActionCost(save: Pick<SaveData, 'shared'>, uid: string, line: number, act: OptAction): { mats: Record<string, number>; gold: number } | null {
  const it = findGear(save.shared.gear, uid);
  const def = it?.legend ? getGearLegend(it.legend) : undefined;
  const o = it?.opts?.[line];
  if (!it || !def || !o) return null;
  return act === 'convert' ? convertCost(def) : act === 'refine' ? refineCost(def) : optUpCost(def, o.up);
}

/** 전설 공통 효과 줄 변환·세공·강화 (GDD 9-1 v6.425, 사용자 2026-12-07 "변환=여러 공통 효과 중 하나로 바꾸끼 / 세공=뽑은 공통효과 기본 수치 변경하기 /
 *  강화=현재 효과에서 고정 %만큼 수치 강화(곱연산이라 세공 잘띄우는게 중요하고, 변환시 강화수치 초기화+재료반환x)"): 가방 장비 상세 창에서 — 모험 중엔 못 함.
 *  재료(그 장비 재료) + 골드. 런 로그 smith convert·refine·optUp(줄 번호·바뀐 효과·세공 위치·강화 단계) */
export function legendOptAction(save: SmithSave, uid: string, line: number, act: OptAction, nowMs: number = Date.now(), rand: () => number = defaultRand(nowMs)): SmithResult<{ item: GearItem; opt: LegendOpt; before: LegendOpt }> {
  const it = findGear(save.shared.gear, uid);
  const def = it?.legend ? getGearLegend(it.legend) : undefined;
  if (!it || !def || !it.opts) return { ok: false, reason: '전설 장비가 아닙니다' };
  const o = it.opts[line];
  if (!o) return { ok: false, reason: '없는 줄입니다' };
  if (save.activeExpedition != null) return { ok: false, reason: '모험 중에는 할 수 없습니다' };
  const c = optActionCost(save, uid, line, act);
  if (!c) return { ok: false, reason: `최대 강화 (+${legendOptMaxUp()})` };
  const cost = costBlock(save, c.mats, c.gold);
  if (cost) return { ok: false, reason: cost };
  const before = { ...o };
  const opt = act === 'convert' ? convertLegendOpt(it, line, rand) : act === 'refine' ? refineLegendOpt(it, line, rand) : upLegendOpt(it, line);
  if (!opt) return { ok: false, reason: '바꿀 수 있는 효과가 없습니다' };
  spendCost(save, c.mats, c.gold);
  log(save, { kind: act, mats: c.mats, gold: c.gold, legend: def.id, uid, line, key: opt.key, q: opt.q, up: opt.up, prevKey: before.key, prevQ: before.q }, nowMs);
  return { ok: true, item: it, opt: { ...opt }, before };
}

/** 소모품 제작 품목 (balance smith.items — 지금 = 노력치 초기화권 둘) */
export const SMITH_ITEM_IDS: readonly string[] = Object.keys(SX.items);
export function itemRecipe(itemId: string): { mats: Record<string, number>; gold: number } | null {
  const r = SX.items[itemId];
  return r ? { mats: { ...r.mats }, gold: r.gold } : null;
}

/** 소모품 제작 1개 → 가방(shared.items). 런 로그 smith item */
export function craftItem(save: SmithSave, itemId: string, nowMs: number = Date.now()): SmithResult<{ have: number }> {
  const r = itemRecipe(itemId);
  if (!r) return { ok: false, reason: '만들 수 없는 품목입니다' };
  const blocked = commonBlock(save);
  if (blocked) return { ok: false, reason: blocked };
  const cost = costBlock(save, r.mats, r.gold);
  if (cost) return { ok: false, reason: cost };
  spendCost(save, r.mats, r.gold);
  save.shared.items[itemId] = (save.shared.items[itemId] ?? 0) + 1;
  log(save, { kind: 'item', mats: r.mats, gold: r.gold, itemId, count: 1 }, nowMs);
  return { ok: true, have: save.shared.items[itemId]! };
}

/** 전설 목록 (데이터 순서) — 화면용 */
export const SMITH_LEGENDS = GEAR_LEGENDS;

/** 원정에서 얻은 재료 정산 (강적·보스 승리 드롭, 지고 와도 받음). 런 로그 smith mat 한 건씩 */
export function settleMatFinds(save: SmithSave, finds: readonly { mats: Record<string, number>; from: 'normal' | 'elite' | 'boss' }[], runId: number | undefined, nowMs: number): void {
  for (const f of finds) {
    gainMats(save, f.mats);
    log(save, { kind: 'mat', mats: { ...f.mats }, source: 'drop', from: f.from, ...(runId !== undefined ? { runId } : {}) }, nowMs);
  }
}

/** 설계도 제작 (C.681, GDD 9-2 — 마스터 추천안 · 사용자 2026-12-07 "니맘대로 정해"): 설계도 1장 + 재료 + 골드 → 그 영웅 장비 1개(옵션 종류 = 설계도, 값만 굴림, ★ = 지금 단계 권장).
 *  보관함이 가득이면 막는다. 런 로그 gear get(source craft) + smith craft(itemId = 설계도 id) */
export function craftBlueprint(save: SmithSave, bpId: string, nowMs: number = Date.now(), rand: () => number = defaultRand(nowMs)): SmithResult<{ item: GearItem }> {
  const p = parseBlueprint(bpId);
  const c = blueprintCost(bpId);
  if (!p || !c) return { ok: false, reason: '모르는 설계도입니다' };
  const blocked = commonBlock(save);
  if (blocked) return { ok: false, reason: blocked };
  if ((save.shared.items[bpId] ?? 0) <= 0) return { ok: false, reason: '설계도가 없습니다' };
  if (gearFull(save.shared.gear)) return { ok: false, reason: `장비 보관 가득 (${BALANCE.provisional.gear.cap})` };
  const cost = costBlock(save, c.mats, c.gold);
  if (cost) return { ok: false, reason: cost };
  spendCost(save, { ...c.mats, [bpId]: 1 }, c.gold);
  const item = grantGear(save.shared.gear, rollGear({ kind: blueprintGearKind(bpId), grade: 'epic', star: craftStar(save), opt: p.opt, epicAccessory: true }, rand), nowMs)!;
  save.runLog.gear.push({ at: nowMs, factionId: save.factionId, kind: 'get', uid: item.uid, gearKind: item.kind, grade: item.grade, star: item.star, source: 'craft' });
  log(save, { kind: 'craft', mats: { ...c.mats, [bpId]: 1 }, gold: c.gold, itemId: bpId, uid: item.uid, star: item.star }, nowMs);
  return { ok: true, item };
}

/** 가진 영웅 설계도 (데이터 순서) — 화면용 (전설 설계도는 전설 카드에서 센다) */
export function ownedBlueprints(save: Pick<SaveData, 'shared'>): string[] {
  return EPIC_BLUEPRINT_IDS.filter((id) => (save.shared.items[id] ?? 0) > 0);
}

/** 가진 전설 설계도 (데이터 순서, 장수만큼 되풀이 없음) */
export function ownedLegendBlueprints(save: Pick<SaveData, 'shared'>): string[] {
  return LEGEND_BLUEPRINT_IDS.filter((id) => (save.shared.items[id] ?? 0) > 0);
}

/** 설계도 교환 (C.681, 사용자 2026-12-07 "대장장이는 전설 설계도 3장이면 랜덤한 다른 설계도로 바꿀 수 있게 만들고(이 때, 재료로 쓴 설계도 중 1번으로는 안나옴)"):
 *  전설 설계도 3장(같은 것 여러 장 가능) → 무작위 전설 설계도 1장. 결과 후보 = 전설 설계도 전부 − 첫 번째로 넣은 설계도(나머지 둘과 같은 것은 나올 수 있음). 런 로그 smith item(itemId = 받은 설계도, mats = 넣은 3장) */
export function exchangeLegendBlueprints(save: SmithSave, picks: readonly string[], nowMs: number = Date.now(), rand: () => number = defaultRand(nowMs)): SmithResult<{ got: string }> {
  if (picks.length !== 3 || !picks.every((id) => LEGEND_BLUEPRINT_IDS.includes(id))) return { ok: false, reason: '전설 설계도 3장을 고르세요' };
  const blocked = commonBlock(save);
  if (blocked) return { ok: false, reason: blocked };
  const need: Record<string, number> = {};
  for (const id of picks) need[id] = (need[id] ?? 0) + 1;
  for (const [id, n] of Object.entries(need)) if ((save.shared.items[id] ?? 0) < n) return { ok: false, reason: '설계도가 모자랍니다' };
  const pool = LEGEND_BLUEPRINT_IDS.filter((id) => id !== picks[0]);
  const got = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
  spendCost(save, need, 0);
  save.shared.items[got] = (save.shared.items[got] ?? 0) + 1;
  log(save, { kind: 'item', mats: need, gold: 0, itemId: got, count: 1 }, nowMs);
  return { ok: true, got };
}
