// 코딩393 (GDD 5-1·5-3·5-5·8-1·8-6·9-2 v6.413 — 사용자 2026-12-07 "영옥으로 스킨이랑 초기화권같은 소모템 구매하게 하자" · "4.ㅇㅇ 특성이랑 노력치 관련 초기화권 만들어"):
// 영옥 상점 [스킨][꾸밈][소모품] · 노력치 전체 초기화권 · 특성 초기화권(이번 생 4단계 특성 다시 뽑기, 결정적). 값 전부 provisional.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { SHOP_KIND_TABS, getWandererItem } from '../src/data/shop';
import { STAT_IDS } from '../src/data/schema';
import { evCounted } from '../src/engine/evolution/evolution';
import { T4_PREFIX, TRAIT_POOL_CELLS } from '../src/engine/evolution/traitPool';
import { lifeTier4Trait, traitRerollPreview } from '../src/engine/evolution/traitReroll';
import { newSaveData, type SaveData } from '../src/game';
import { inventoryOf, traitResetPreview, useEvItems, useTraitReset } from '../src/inventory';
import { buyShopItem, evItemEffectText, jadeItemRows } from '../src/shop';
import { craftItem, itemRecipe, SMITH_ITEM_IDS } from '../src/smith';
import { shopName } from '../src/ui/shopView';

const hollow = getFaction('hollow');

describe('영옥 상점', () => {
  it('이름 영옥 상점 · 탭 [스킨][꾸밈][소모품]', () => {
    expect(shopName(hollow, 'skin')).toBe('영옥 상점');
    expect(SHOP_KIND_TABS.skin).toEqual(['skin', 'deco', 'jadeItem']);
  });
  it('소모품 탭 = 노력치 −10 3 · 전체 15 · 특성 10 · 요일 2 · 보스 4 · 토벌 6 · 수련권 3장 3 (영옥)', () => {
    const s = newSaveData('hollow', 1);
    s.evolution.tierIndex = 9; // 수련 열림
    const rows = jadeItemRows(s, hollow);
    expect(rows.map((r) => [r.id, r.price])).toEqual([
      ['jade:ev-reset-10', 3], ['jade:ev-reset-all', 15], ['jade:trait-reset', 10], ['jade:ticket-daily', 2], ['jade:ticket-boss', 4], ['jade:ticket-raid', 6], ['jade:training-ticket', 3],
    ]);
    expect(rows.every((r) => r.currency === 'jade')).toBe(true);
    expect(rows.find((r) => r.id === 'jade:training-ticket')!.name).toBe('수련권 3장');
  });
  it('영옥 차감·부족하면 막힘·가방으로', () => {
    const s = newSaveData('hollow', 1);
    s.shared.jade = 16;
    const a = buyShopItem(s, hollow, 'jade:ev-reset-all');
    expect(a.ok).toBe(true);
    expect(s.shared.jade).toBe(1);
    expect(s.shared.items['ev-reset-all']).toBe(1);
    const b = buyShopItem(s, hollow, 'jade:ev-reset-10');
    expect(b).toEqual({ ok: false, reason: '영옥 2 부족' });
    expect(s.shared.items['ev-reset-10']).toBeUndefined();
    expect(s.runLog.shopPurchases.at(-1)).toMatchObject({ itemId: 'jade:ev-reset-all', currency: 'jade', price: 15 });
  });
  it('수련권 묶음 = 지금 트랙 수련권 +3 · 입장권 = 지금 트랙 +1', () => {
    const s = newSaveData('hollow', 1);
    s.evolution.tierIndex = 9;
    s.shared.jade = 20;
    const t0 = s.training.tickets;
    expect(buyShopItem(s, hollow, 'jade:training-ticket').ok).toBe(true);
    expect(s.training.tickets).toBe(t0 + 3);
    const b0 = s.tower.tickets.boss;
    expect(buyShopItem(s, hollow, 'jade:ticket-boss', 1000).ok).toBe(true);
    expect(s.tower.tickets.boss).toBeGreaterThanOrEqual(b0 + 1);
  });
});

describe('노력치 전체 초기화권', () => {
  it('모든 능력치 노력치 0 — 상한 밖 몫·계승분은 그대로', () => {
    const s = newSaveData('hollow', 1);
    s.evolution.ev = { ...s.evolution.ev, atk: 25, def: 40, spr: 7 };
    s.evolution.evFree = { ...Object.fromEntries(STAT_IDS.map((k) => [k, 0])), atk: 5 } as SaveData['evolution']['ev'];
    s.evolution.carry = { ...Object.fromEntries(STAT_IDS.map((k) => [k, 0])), atk: 3 } as SaveData['evolution']['ev'];
    s.shared.items['ev-reset-all'] = 1;
    const r = useEvItems(s, 'ev-reset-all', 'hp', 1);
    expect(r).toEqual({ ok: true, delta: -67, count: 1 });
    expect(s.evolution.ev.atk).toBe(5);
    expect(s.evolution.ev.def).toBe(0);
    expect(evCounted(s.evolution).atk).toBe(0);
    expect(s.evolution.carry!.atk).toBe(3);
    expect(s.shared.items['ev-reset-all']).toBeUndefined();
    expect(s.runLog.evItems!.at(-1)).toMatchObject({ kind: 'use', itemId: 'ev-reset-all', stat: 'all', delta: -67 });
    s.shared.items['ev-reset-all'] = 1;
    expect(useEvItems(s, 'ev-reset-all', 'hp', 1)).toEqual({ ok: false, reason: '깎을 노력치가 없다' });
  });
  it('둥지에서만', () => {
    const s = newSaveData('hollow', 1);
    s.evolution.ev.atk = 10;
    s.shared.items['ev-reset-all'] = 1;
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(useEvItems(s, 'ev-reset-all', 'hp', 1).ok).toBe(false);
  });
  it('설명 = 효과 한 줄 + 괄호 제한 · 가방 기타 칸', () => {
    expect(evItemEffectText('ev-reset-all', 'hollow')).toBe('모든 능력치 노력치 0(상한 밖·계승분은 안 깎임)');
    const s = newSaveData('hollow', 1);
    s.shared.items['ev-reset-all'] = 2;
    s.shared.items['trait-reset'] = 1;
    const inv = inventoryOf(s, hollow);
    expect(inv.find((e) => e.id === 'ev-reset-all')).toMatchObject({ category: 'etc', count: 2, action: 'use' });
    expect(inv.find((e) => e.id === 'trait-reset')).toMatchObject({ category: 'etc', count: 1, action: 'use' });
  });
});

/** 4단계 진화체 하나(풀 특성 3개 이상)로 진화해 그 풀의 특성 first 를 받은 세이브 */
function tier4Save(): { s: SaveData; formId: string; first: string; cell: (typeof TRAIT_POOL_CELLS)[number] } {
  const cell = TRAIT_POOL_CELLS.find((c) => c.traits.length >= 3)!;
  const formId = cell.forms[0]!;
  const first = `${T4_PREFIX}${cell.traits[0]}`;
  const s = newSaveData('hollow', 1);
  s.evolution.tierIndex = 3;
  s.evolution.formId = formId;
  s.evolution.formHistory = [formId];
  s.evolution.abilities = { owned: { 'el:fire': 1, [first]: 1 }, equipped: ['el:fire', first], slots: 2, tier4Ever: true };
  s.runLog.tiers.evolutions.push({ fromTier: 3, toTier: 4, fromFormId: null, toFormId: formId, formId, at: 100, abilityGain: { kind: 'new', id: first } });
  return { s, formId, first, cell };
}

describe('특성 초기화권 (U-22 해제)', () => {
  it('이번 생 4단계 특성 = 같은 칸 풀에서 다시 뽑기 (가진 것 빼고) · 칸 자리 그대로', () => {
    const { s, formId, first, cell } = tier4Save();
    expect(lifeTier4Trait(s.evolution, s.runLog)).toEqual({ formId, id: first });
    s.shared.items['trait-reset'] = 2;
    const r = useTraitReset(s, 200);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.from).toBe(first);
    expect(r.to).not.toBe(first);
    expect(cell.traits.map((k) => `${T4_PREFIX}${k}`)).toContain(r.to);
    expect(Object.keys(s.evolution.abilities!.owned)).toEqual(['el:fire', r.to]); // 순서·칸 그대로
    expect(s.evolution.abilities!.equipped).toEqual(['el:fire', r.to]);
    expect(s.shared.items['trait-reset']).toBe(1);
    expect(s.runLog.traitRerolls).toEqual([{ at: 200, factionId: 'hollow', formId, from: first, to: r.to, n: 0 }]);
    // 다시 쓰면 바뀐 특성이 대상 (3단계 특성·지난 특성은 대상 아님)
    expect(lifeTier4Trait(s.evolution, s.runLog)).toEqual({ formId, id: r.to });
    const r2 = useTraitReset(s, 300);
    expect(r2.ok && r2.from).toBe(r.to);
    expect(r2.ok && r2.to).not.toBe(r.to);
  });
  it('결정적: 같은 시드·같은 보유 = 같은 결과', () => {
    const a = tier4Save().s;
    const b = tier4Save().s;
    expect(traitRerollPreview(a.evolution, a.runLog)).toEqual(traitRerollPreview(b.evolution, b.runLog));
    b.evolution.stageSeed ^= 0x1234;
    const pa = traitRerollPreview(a.evolution, a.runLog);
    expect(pa.ok).toBe(true);
  });
  it('4단계 전·환생 뒤·풀이 바닥·가진 것 없음·모험 중 = 못 씀', () => {
    const s0 = newSaveData('hollow', 1);
    s0.shared.items['trait-reset'] = 1;
    expect(traitResetPreview(s0)).toEqual({ ok: false, reason: '이번 생 4단계 특성이 없다' });
    const { s, cell } = tier4Save();
    expect(traitResetPreview(s)).toEqual({ ok: false, reason: '가진 것이 없다' });
    s.shared.items['trait-reset'] = 1;
    s.evolution.abilities!.owned = Object.fromEntries([['el:fire', 1], ...cell.traits.map((k) => [`${T4_PREFIX}${k}`, 1])]);
    expect(traitResetPreview(s)).toEqual({ ok: false, reason: '다시 뽑을 특성이 남지 않았다' });
    const t = tier4Save().s;
    t.shared.items['trait-reset'] = 1;
    t.runLog.rebirths.push({ at: 150, count: 1, factionId: 'hollow' } as SaveData['runLog']['rebirths'][number]);
    expect(traitResetPreview(t).ok).toBe(false); // 진화가 환생 전 = 지난 생
    const u = tier4Save().s;
    u.shared.items['trait-reset'] = 1;
    u.activeExpedition = {} as SaveData['activeExpedition'];
    expect(traitResetPreview(u).ok).toBe(false);
  });
});

describe('파는 곳', () => {
  it('우라하라 전설 칸 1500골드 · 대장장이 레시피 (전체 = −10 재료 3배 + 1500 · 특성 = 보스 재료 + 2000)', () => {
    expect(getWandererItem('w-trait-reset')).toMatchObject({ grade: 'legendary', kind: 'evReset', item: 'trait-reset' });
    expect(BALANCE.provisional.wanderer.items['w-trait-reset']!.price).toBe(1500);
    expect(SMITH_ITEM_IDS).toEqual(['ev-reset-1', 'ev-reset-10', 'ev-reset-all', 'trait-reset']);
    const ten = itemRecipe('ev-reset-10')!;
    const all = itemRecipe('ev-reset-all')!;
    for (const [m, n] of Object.entries(ten.mats)) expect(all.mats[m]).toBe(n * 3);
    expect(all.gold).toBe(1500);
    expect(itemRecipe('trait-reset')!.gold).toBe(2000);
  });
  it('대장장이 소모품 제작 → 가방', () => {
    const s = newSaveData('hollow', 1);
    s.shared.unlocks = { ...(s.shared.unlocks ?? {}), smith: 1 };
    const r = itemRecipe('trait-reset')!;
    for (const [m, n] of Object.entries(r.mats)) s.shared.items[m] = n;
    s.shared.tradeCoins = 2000;
    expect(craftItem(s, 'trait-reset').ok).toBe(true);
    expect(s.shared.items['trait-reset']).toBe(1);
    expect(s.shared.tradeCoins).toBe(0);
  });
});
