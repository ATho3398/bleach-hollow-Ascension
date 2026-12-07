// C.677 (사용자 2026-12-07 "우라하라상점은 테이블 티어 한 4개 … 품목에 각각 %를 … 영웅 템 설계도 … 한 7개정도 파는데, 같은 템 2개 나올수도 있음" · "니맘대로 정해"):
// 티어별 품목 % 표 · 7칸 칸마다 굴림 · 제련석 5/10 · 수련권 1장 · 영웅 설계도 22종 → 대장장이 제작
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { WANDERER_ITEMS } from '../src/data/shop';
import { BLUEPRINT_IDS, blueprintCost, blueprintName, parseBlueprint } from '../src/engine/blueprint';
import { wandererTierTable } from '../src/engine/wanderer';
import { newSaveData } from '../src/game';
import { inventoryOf } from '../src/inventory';
import { buyWandererItem, wandererEffect, wandererItemName } from '../src/shop';
import { craftBlueprint, ownedBlueprints } from '../src/smith';

const H = getFaction('hollow');
const WX = BALANCE.provisional.wanderer;
const visit = (s: ReturnType<typeof newSaveData>, ids: string[]) => { s.shared.wanderer.visit = { at: 1, runId: 1, tier: 2, stock: ids.map((itemId) => ({ itemId, price: 100, sold: false })) }; };

describe('티어 표', () => {
  it('네 티어 합 100 · 높은 티어일수록 책·제련석 10개·설계도 몫↑, 약 몫↓', () => {
    const sumOf = (t: number, pred: (id: string) => boolean) => Object.entries(wandererTierTable(t)).filter(([id]) => pred(id)).reduce((a, [, p]) => a + p, 0);
    for (let t = 1; t <= 4; t++) expect(Object.values(wandererTierTable(t)).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
    const up = [(id: string) => id.startsWith('w-ev-book-'), (id: string) => id === 'w-refine-10', (id: string) => id.startsWith('w-bp-')];
    for (const f of up) for (let t = 1; t < 4; t++) expect(sumOf(t + 1, f)).toBeGreaterThan(sumOf(t, f));
    const med = (id: string) => WANDERER_ITEMS.find((w) => w.id === id)?.kind === 'medicine';
    for (let t = 1; t < 4; t++) expect(sumOf(t + 1, med)).toBeLessThan(sumOf(t, med));
    expect(WX.stockSize).toBe(7);
    expect(WANDERER_ITEMS.find((w) => w.id === 'w-training-pair')).toBeUndefined();
  });
});

describe('새 품목', () => {
  it('제련석 5·10개 · 수련권 1장 · 같은 품목 두 칸이면 하나씩 산다', () => {
    const s = newSaveData('hollow', 1);
    s.shared.tradeCoins = 1e5;
    visit(s, ['w-refine-5', 'w-refine-5', 'w-refine-10', 'w-training-ticket']);
    const r0 = s.shared.refineStones;
    expect(wandererEffect('w-refine-10', H)).toBe(`${H.refineStoneName} +10`);
    expect(buyWandererItem(s, H, 'w-refine-5', 1).ok).toBe(true);
    expect(buyWandererItem(s, H, 'w-refine-5', 1).ok).toBe(true);
    expect(buyWandererItem(s, H, 'w-refine-5', 1).ok).toBe(false); // 두 칸 다 팔림
    expect(buyWandererItem(s, H, 'w-refine-10', 1).ok).toBe(true);
    expect(s.shared.refineStones).toBe(r0 + 20);
    const t0 = s.training.tickets;
    expect(buyWandererItem(s, H, 'w-training-ticket', 1).ok).toBe(true);
    expect(s.training.tickets).toBe(t0 + 1);
  });
  it('설계도 22종 = 방어구 5 + 장신구 옵션 17, 이름·효과(제작 재료)', () => {
    expect(BLUEPRINT_IDS).toHaveLength(22);
    const bps = WANDERER_ITEMS.filter((w) => w.kind === 'blueprint');
    expect(new Set(bps.map((w) => w.item))).toEqual(new Set(BLUEPRINT_IDS));
    expect(blueprintName('bp:armor:def', H)).toMatch(/^영웅 물방 .+ 설계도$/);
    expect(wandererItemName(bps[0]!, H)).toBe(blueprintName(bps[0]!.item!, H));
    expect(wandererEffect('w-bp-armor-def', H)).toMatch(/^제작 재료: .+ · 골드 500$/);
  });
});

describe('대장장이 설계도 제작', () => {
  it('설계도 1 + 재료 + 골드 → 그 영웅 장비(옵션 종류 고정), 가방·제작 목록에 보유 설계도만', () => {
    const s = newSaveData('hollow', 1);
    s.shared.unlocks.smith = 0;
    s.shared.tradeCoins = 1e5;
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 2, stock: [{ itemId: 'w-bp-acc-el-water', price: 500, sold: false }] };
    expect(buyWandererItem(s, H, 'w-bp-acc-el-water', 1).ok).toBe(true);
    const id = 'bp:accessory:el:water';
    expect(parseBlueprint(id)).toEqual({ kind: 'accessory', opt: 'el:water' });
    expect(ownedBlueprints(s)).toEqual([id]);
    expect(inventoryOf(s, H).some((e) => e.id === id && e.category === 'etc')).toBe(true);
    const c = blueprintCost(id)!;
    expect(craftBlueprint(s, id, 5).ok).toBe(false); // 재료 없음
    for (const [m, n] of Object.entries(c.mats)) s.shared.items[m] = n;
    const r = craftBlueprint(s, id, 5, () => 0.5);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.item).toMatchObject({ kind: 'accessory', grade: 'epic', opt: 'el:water' });
    expect(s.shared.items[id] ?? 0).toBe(0);
    expect(ownedBlueprints(s)).toEqual([]);
    expect(s.runLog.smith?.at(-1)).toMatchObject({ kind: 'craft', itemId: id });
  });
});
