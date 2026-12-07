// 대장장이 (C.663, GDD 9-2 v6.390 — 사용자 2026-12-05 "대장장이는 그냥 장비 제작만 하는거로 하자" · "대장장이는 해방하면 열리게 해." ·
// "각종 초기화권은 대장장이 제작에 소모품 제작 추가해서 거기서 제작도 가능하게"): 시장 안 한 칸, 해금 = 해방 클리어(unlocks smith).
// [장비 제작] 전설 15개 — 그 장비 재료 + 골드 → 기본 옵션 + 랜덤 옵션 1줄(특화 옵션 미구현), 가진 전설의 랜덤 옵션 다시 굴리기 · [소모품 제작] 초기화권.
// 전설 강화는 대장장이가 아니라 가방 상세 창(inventory.enhanceGearItem — 재료는 여기 함수로 센다). 종족 무관 — 수치는 balance.ts provisional.smith.
// 재료 개수는 보관함 shared.items(재료 id 그대로), 기록은 런 로그 smith(형식 114)·gear get source 'craft'.
import { BALANCE } from './config/balance';
import { GEAR_LEGENDS, getGearLegend, type GearLegendDef } from './data/gear';
import { getMaterial, MATERIAL_IDS } from './data/materials';
import { recommendedDifficulty } from './engine/difficulty';
import { findGear, gearFull, grantGear, legendRoll, rollGear, rollLegendExtra, type GearItem } from './engine/gear';
import { BLUEPRINT_IDS, blueprintCost, parseBlueprint } from './engine/blueprint';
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
  if (save.shared.tradeCoins < gold) return `골드가 ${gold - save.shared.tradeCoins} 모자라다`;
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
/** 랜덤 옵션 다시 굴리기 비용 */
export function rerollCost(def: GearLegendDef): { mats: Record<string, number>; gold: number } {
  return { mats: eachOf(def, SX.reroll.matEach), gold: SX.reroll.gold };
}
/** 제작 ★ = 지금 단계 권장 (상점 장비와 같음 — 성장하면 다시 만들 이유) */
export function craftStar(save: Pick<SaveData, 'evolution'>): number {
  return recommendedDifficulty(save.evolution.tierIndex);
}
/** 대장장이가 열렸나 (해방 클리어) */
export const smithOpen = (save: Pick<SaveData, 'shared'>): boolean => featureUnlocked(save, 'smith');

const commonBlock = (save: SmithSave): string | null =>
  !smithOpen(save) ? '대장장이가 아직 열리지 않았다' : save.activeExpedition != null ? '모험 중에는 할 수 없다' : null;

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
  if (!def) return { ok: false, reason: '모르는 장비다' };
  const blocked = commonBlock(save);
  if (blocked) return { ok: false, reason: blocked };
  if (gearFull(save.shared.gear)) return { ok: false, reason: `장비 보관 가득 (${BALANCE.provisional.gear.cap})` };
  const c = craftCost(def);
  const cost = costBlock(save, c.mats, c.gold);
  if (cost) return { ok: false, reason: cost };
  spendCost(save, c.mats, c.gold);
  const item = grantGear(save.shared.gear, legendRoll(def, craftStar(save), rand), nowMs)!;
  save.runLog.gear.push({ at: nowMs, factionId: save.factionId, kind: 'get', uid: item.uid, gearKind: item.kind, grade: item.grade, star: item.star, legend: def.id, source: 'craft' });
  log(save, { kind: 'craft', mats: c.mats, gold: c.gold, legend: def.id, uid: item.uid, star: item.star }, nowMs);
  return { ok: true, item };
}

/** 가진 전설의 랜덤 옵션 다시 굴리기 (강화 단계·기본 옵션 그대로). 런 로그 smith reroll */
export function rerollLegend(save: SmithSave, uid: string, nowMs: number = Date.now(), rand: () => number = defaultRand(nowMs)): SmithResult<{ item: GearItem }> {
  const it = findGear(save.shared.gear, uid);
  const def = it?.legend ? getGearLegend(it.legend) : undefined;
  if (!it || !def) return { ok: false, reason: '전설 장비가 아니다' };
  const blocked = commonBlock(save);
  if (blocked) return { ok: false, reason: blocked };
  const c = rerollCost(def);
  const cost = costBlock(save, c.mats, c.gold);
  if (cost) return { ok: false, reason: cost };
  spendCost(save, c.mats, c.gold);
  it.extra = rollLegendExtra(it.kind, it.star, rand);
  log(save, { kind: 'reroll', mats: c.mats, gold: c.gold, legend: def.id, uid }, nowMs);
  return { ok: true, item: it };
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
  if (!r) return { ok: false, reason: '만들 수 없는 품목이다' };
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

/** 설계도 제작 (C.677, GDD 9-2 — 마스터 추천안 · 사용자 2026-12-07 "니맘대로 정해"): 설계도 1장 + 재료 + 골드 → 그 영웅 장비 1개(옵션 종류 = 설계도, 값만 굴림, ★ = 지금 단계 권장).
 *  보관함이 가득이면 막는다. 런 로그 gear get(source craft) + smith craft(itemId = 설계도 id) */
export function craftBlueprint(save: SmithSave, bpId: string, nowMs: number = Date.now(), rand: () => number = defaultRand(nowMs)): SmithResult<{ item: GearItem }> {
  const p = parseBlueprint(bpId);
  const c = blueprintCost(bpId);
  if (!p || !c) return { ok: false, reason: '모르는 설계도다' };
  const blocked = commonBlock(save);
  if (blocked) return { ok: false, reason: blocked };
  if ((save.shared.items[bpId] ?? 0) <= 0) return { ok: false, reason: '설계도가 없다' };
  if (gearFull(save.shared.gear)) return { ok: false, reason: `장비 보관 가득 (${BALANCE.provisional.gear.cap})` };
  const cost = costBlock(save, c.mats, c.gold);
  if (cost) return { ok: false, reason: cost };
  spendCost(save, { ...c.mats, [bpId]: 1 }, c.gold);
  const item = grantGear(save.shared.gear, rollGear({ kind: p.kind, grade: 'epic', star: craftStar(save), opt: p.opt, epicAccessory: true }, rand), nowMs)!;
  save.runLog.gear.push({ at: nowMs, factionId: save.factionId, kind: 'get', uid: item.uid, gearKind: item.kind, grade: item.grade, star: item.star, source: 'craft' });
  log(save, { kind: 'craft', mats: { ...c.mats, [bpId]: 1 }, gold: c.gold, itemId: bpId, uid: item.uid, star: item.star }, nowMs);
  return { ok: true, item };
}

/** 가진 설계도 (데이터 순서) — 화면용 */
export function ownedBlueprints(save: Pick<SaveData, 'shared'>): string[] {
  return BLUEPRINT_IDS.filter((id) => (save.shared.items[id] ?? 0) > 0);
}
