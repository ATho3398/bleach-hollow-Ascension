// 코딩393 (GDD 5-1·5-3·5-5·8-1·8-6·9-2 v6.413 — 사용자 2026-12-07 "영옥으로 스킨이랑 초기화권같은 소모템 구매하게 하자" · "4.ㅇㅇ 특성이랑 노력치 관련 초기화권 만들어"):
// 영옥 상점 [스킨][꾸밈][소모품] · 노력치 전체 초기화권 · 특성 초기화권(고른 특성 칸 1개 비우기 — 마스터AV 확정). 값 전부 provisional.
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { SHOP_KIND_TABS, getWandererItem } from '../src/data/shop';
import { STAT_IDS } from '../src/data/schema';
import { evCounted } from '../src/engine/evolution/evolution';
import { T4_PREFIX, TRAIT_POOL_CELLS } from '../src/engine/evolution/traitPool';
import { gainEvolutionAbility, representativeAbility } from '../src/engine/evolution/formAbilities';
import { FORM_TABLE } from '../src/data/evolution';
import { newSaveData, type SaveData } from '../src/game';
import { inventoryOf, traitResetChoices, useEvItems, useTraitReset } from '../src/inventory';
import { buyShopItem, evItemEffectText, jadeItemRows } from '../src/shop';
import { craftItem, itemRecipe, SMITH_ITEM_IDS } from '../src/smith';
import { shopName } from '../src/ui/shopView';

const hollow = getFaction('hollow');

describe('영옥 상점', () => {
  it('이름 스킨 상점(C.931 되돌림) · 탭 [스킨][꾸밈][소모품]', () => {
    expect(shopName(hollow, 'skin')).toBe('스킨 상점');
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
    expect(useEvItems(s, 'ev-reset-all', 'hp', 1)).toEqual({ ok: false, reason: '깎을 노력치가 없습니다' });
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

/** 특성 칸 2개가 다 찬 세이브: 3단계 속성 특성 + 허우적(강제) — 칸 3개 중 2개 사용 */
function fullSave(): SaveData {
  const s = newSaveData('hollow', 1);
  s.evolution.abilities = { owned: { 'el:fire': 1, [`${T4_PREFIX}${TRAIT_POOL_CELLS[0]!.traits[0]}`]: 1, 'uniq:fail': 1 }, equipped: [], slots: 3, tier4Ever: true, pending: 'el:fire' };
  s.evolution.abilities.equipped = Object.keys(s.evolution.abilities.owned);
  return s;
}

describe('특성 초기화권 = 고른 특성 칸 1개 비우기 (U-22, 마스터AV 확정)', () => {
  it('고른 특성을 지워 칸이 빈다 · 순서 그대로 · 런 로그 · 1장 차감', () => {
    const s = fullSave();
    const t4 = `${T4_PREFIX}${TRAIT_POOL_CELLS[0]!.traits[0]}`;
    s.shared.items['trait-reset'] = 2;
    const c = traitResetChoices(s);
    expect(c.ok && c.ids).toEqual(['el:fire', t4]); // 강제 특성(허우적 — permanent)은 대상 아님
    expect(useTraitReset(s, t4, 200)).toEqual({ ok: true, id: t4 });
    expect(Object.keys(s.evolution.abilities!.owned)).toEqual(['el:fire', 'uniq:fail']);
    expect(s.evolution.abilities!.equipped).toEqual(['el:fire', 'uniq:fail']);
    expect(s.evolution.abilities!.slots).toBe(3); // 칸 수 그대로 = 빈 칸 1
    expect(s.shared.items['trait-reset']).toBe(1);
    expect(s.runLog.traitResets).toEqual([{ at: 200, factionId: 'hollow', id: t4 }]);
    // 이번 생 3단계 특성을 비우면 pending 표시도 지운다
    expect(useTraitReset(s, 'el:fire', 300).ok).toBe(true);
    expect(s.evolution.abilities!.pending).toBeUndefined();
  });
  it('비운 칸은 다음 진화 때 새 특성을 받는다 (꽉 차 있으면 날아감)', () => {
    const form = FORM_TABLE.find((f) => f.tier === 3 && representativeAbility(f, 'hollow') && !representativeAbility(f, 'hollow')!.id.startsWith('uniq:'))!;
    const s = fullSave();
    const l = s.evolution.abilities!;
    delete l.pending;
    expect(gainEvolutionAbility(structuredClone(l), form, undefined, 'hollow').kind).toMatch(/full|owned/);
    s.shared.items['trait-reset'] = 1;
    useTraitReset(s, `${T4_PREFIX}${TRAIT_POOL_CELLS[0]!.traits[0]}`);
    const g = gainEvolutionAbility(l, form, undefined, 'hollow');
    if (!('el:fire' in l) || g.kind !== 'owned') expect(g.kind).toBe('new');
  });
  it('가진 것 없음 · 모험 중 · 비울 것 없음 = 못 씀 · 모르는 특성 막힘', () => {
    const s = fullSave();
    expect(traitResetChoices(s)).toEqual({ ok: false, reason: '가진 것이 없습니다' });
    s.shared.items['trait-reset'] = 1;
    expect(useTraitReset(s, 'el:water').ok).toBe(false);
    const u = fullSave();
    u.shared.items['trait-reset'] = 1;
    u.activeExpedition = {} as SaveData['activeExpedition'];
    expect(traitResetChoices(u).ok).toBe(false);
    const e = newSaveData('hollow', 1);
    e.shared.items['trait-reset'] = 1;
    expect(traitResetChoices(e)).toEqual({ ok: false, reason: '비울 특성이 없습니다' });
  });
  it('설명 = 효과 한 줄', () => {
    expect(evItemEffectText('trait-reset', 'hollow')).toBe('특성 칸 1개 비우기');
  });
});

describe('파는 곳', () => {
  it('우라하라 전설 칸 37500골드 · 대장장이 레시피 (전체 = −10 재료 3배 + 37500 · 특성 = 보스 재료 + 50000) — C.915 ×25', () => {
    expect(getWandererItem('w-trait-reset')).toMatchObject({ grade: 'legendary', kind: 'evReset', item: 'trait-reset' });
    expect(BALANCE.provisional.wanderer.items['w-trait-reset']!.price).toBe(37500);
    expect(SMITH_ITEM_IDS).toEqual(['ev-reset-1', 'ev-reset-10', 'ev-reset-all', 'trait-reset']);
    const ten = itemRecipe('ev-reset-10')!;
    const all = itemRecipe('ev-reset-all')!;
    for (const [m, n] of Object.entries(ten.mats)) expect(all.mats[m]).toBe(n * 3);
    expect(all.gold).toBe(37500);
    expect(itemRecipe('trait-reset')!.gold).toBe(50000);
  });
  it('대장장이 소모품 제작 → 가방', () => {
    const s = newSaveData('hollow', 1);
    s.shared.unlocks = { ...(s.shared.unlocks ?? {}), smith: 1 };
    const r = itemRecipe('trait-reset')!;
    for (const [m, n] of Object.entries(r.mats)) s.shared.items[m] = n;
    s.shared.tradeCoins = 50000; // C.915 ×25
    expect(craftItem(s, 'trait-reset').ok).toBe(true);
    expect(s.shared.items['trait-reset']).toBe(1);
    expect(s.shared.tradeCoins).toBe(0);
  });
});
