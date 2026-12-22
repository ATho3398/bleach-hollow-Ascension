// 특성 중복·강화·판매 (GDD 5-6, 사용자 2026-12-22 "+1 강화할 때 재료가 같은 특성 이랑 골드 … 버리는 결과도 있어야돼")
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import type { CombatParams } from '../src/engine/combat';
import { applyEvolutionToParams, cloneEvolution } from '../src/engine/evolution';
import { DETACH_TIERS, DETACH_TRAITS, detachAt, detachEffectText, detachOfTier, getDetachTrait, traitSellPrice } from '../src/engine/traitShop';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION } from '../src/game';
import { bulkPickable, normalTraitKeys, sellBulk, sellEntry, sellRows } from '../src/sell';
import { enhanceTrait, equipTrait, unequipTrait } from '../src/shop';

const H = getFaction('hollow');
const E = BALANCE.provisional.traitEnhance;
const fresh = (gold = 1e9) => { const s = newSaveData('hollow', 1); s.shared.tradeCoins = gold; s.evolution.abilities!.slots = 4; return s; };

describe('강화', () => {
  it('같은 특성 1개 + 골드 → +1, 티어 값 × 다음 단계, 최대 +5', () => {
    for (const tier of DETACH_TIERS) {
      const s = fresh(); const id = detachOfTier(tier)[0]!.id;
      s.shared.traits = { [id]: { n: 7, plus: 0 } };
      for (let p = 1; p <= 5; p++) { const g = s.shared.tradeCoins; expect(enhanceTrait(s, id)).toEqual({ ok: true, plus: p, price: E.gold[tier]! * p }); expect(g - s.shared.tradeCoins).toBe(E.gold[tier]! * p); }
      expect(s.shared.traits[id]).toEqual({ n: 2, plus: 5 });
      expect(enhanceTrait(s, id)).toEqual({ ok: false, reason: '최대 강화입니다' });
      expect(s.runLog.shopPurchases).toHaveLength(5);
    }
  });
  it('재료 없음·골드 부족·모험 중이면 아무것도 안 바뀐다 — 장착한 본체는 재료가 아니다', () => {
    const s = fresh(9999);
    s.shared.traits = { might: { n: 1, plus: 0 } };
    expect(equipTrait(s, 'might')).toBe(true);
    expect(enhanceTrait(s, 'might')).toEqual({ ok: false, reason: '같은 특성이 1개 더 필요합니다' });
    s.shared.traits.might!.n = 2;
    expect(enhanceTrait(s, 'might')).toEqual({ ok: false, reason: '골드 1 부족' });
    s.shared.tradeCoins = 1e6; s.activeExpedition = {} as never;
    expect(enhanceTrait(s, 'might').ok).toBe(false);
    expect([s.shared.traits, s.shared.tradeCoins]).toEqual([{ might: { n: 2, plus: 0 } }, 1e6]);
  });
  it('끼운 특성에 바로 실리고, 원정용 복사본에도 남고, 빼면 사라진다', () => {
    const s = fresh(); s.shared.traits = { sharpen: { n: 3, plus: 0 }, swift: { n: 2, plus: 0 } };
    const p0: Partial<CombatParams> = {}; applyEvolutionToParams(p0, s.evolution, 'hollow');
    equipTrait(s, 'sharpen'); equipTrait(s, 'swift'); enhanceTrait(s, 'sharpen'); enhanceTrait(s, 'swift');
    const p: Partial<CombatParams> = {}; applyEvolutionToParams(p, cloneEvolution(s.evolution), 'hollow');
    expect(p.abilityEffects!.mutation!.dealt).toBeCloseTo(BALANCE.provisional.traitShop.sharpen!.dealt! * 1.1, 6);
    expect(p.playerStats!.aspd - p0.playerStats!.aspd).toBe(6);
    expect(p.gearSpeedStats!.aspd - (p0.gearSpeedStats?.aspd ?? 0)).toBe(6);
    unequipTrait(s, 'sharpen'); unequipTrait(s, 'swift');
    expect(s.evolution.abilities!.detachPlus).toBeUndefined();
    expect(s.shared.traits.sharpen).toEqual({ n: 2, plus: 1 });
  });
  it('모든 특성이 단계마다 글이 달라지고(나아지고), 조건·횟수는 그대로', () => {
    for (const t of DETACH_TRAITS) {
      const texts = [0, 1, 2, 3, 4, 5].map((p) => detachEffectText(detachAt(t, p)));
      expect(new Set(texts).size, t.id).toBe(6);
      const m = detachAt(t, 5);
      expect([m.opener?.seconds, m.lowTaken?.below, m.brink?.below]).toEqual([t.opener?.seconds, t.lowTaken?.below, t.brink?.below]);
      if (t.flow) expect(m.flow!.every).toBeLessThan(t.flow.every);
      if (t.stat) expect(m.stat!.add).toBeGreaterThanOrEqual(t.stat.add + 5);
    }
  });
});

describe('판매', () => {
  it('뽑아서 팔면 손해: 티어 값 기댓값 < 뽑기 값', () => {
    const w = BALANCE.provisional.gacha.traitTiers;
    const mean = DETACH_TIERS.reduce((a, t) => a + (w[t]! / 100) * E.sell[t]!, 0);
    expect(mean).toBeLessThan(BALANCE.provisional.gacha.traitDrawPrice);
    expect(DETACH_TIERS.map((t) => traitSellPrice({ tier: t }))).toEqual([3000, 15000, 40000, 150000]);
  });
  it('노멀 전부 판매 = 끼운 것·강화한 것 빼고 1티어만', () => {
    const s = fresh(0);
    s.shared.traits = { might: { n: 4, plus: 0 }, mind: { n: 3, plus: 2 }, guard: { n: 2, plus: 0 }, sharpen: { n: 5, plus: 0 } };
    equipTrait(s, 'might');
    const rows = sellRows(s, H);
    expect(rows.filter((r) => r.group === 'trait').map((r) => [r.key, r.count])).toEqual([['trait-might', 3], ['trait-mind', 2], ['traitbody-mind', 1], ['trait-guard', 2], ['trait-sharpen', 5]]);
    expect(rows.filter((r) => r.single).every((r) => !bulkPickable(r))).toBe(true);
    expect(sellBulk(s, H, normalTraitKeys(rows), 'consumable')).toEqual({ lines: 3, count: 7, gold: 21000 });
    expect(s.shared.traits).toEqual({ might: { n: 1, plus: 0 }, mind: { n: 1, plus: 2 }, sharpen: { n: 5, plus: 0 } });
    expect(s.evolution.abilities!.detached).toEqual(['might']);
  });
  it('강화한 본체는 하나씩 — 팔면 강화가 사라지고 남는 특성은 그대로', () => {
    const s = fresh(0); s.shared.traits = { vital: { n: 3, plus: 2 } };
    expect(sellEntry(s, H, 'traitbody-vital', 1, 'consumable')).toEqual({ ok: true, gold: 120000, count: 1 });
    expect(s.shared.traits).toEqual({ vital: { n: 2, plus: 0 } });
    expect(sellEntry(s, H, 'trait-vital', 99, 'consumable')).toEqual({ ok: true, gold: 80000, count: 2 });
    expect(s.shared.traits).toEqual({});
    expect(getDetachTrait('vital')).toBeTruthy();
  });
});

it('옛 세이브(148, id 목록) → 1개씩, 끼운 것 유지, 두 번 불러도 같다', () => {
  const s = JSON.parse(JSON.stringify(fresh())) as Record<string, any>;
  s.meta.format = 148; s.shared.traits = ['tough', 'brink', 'nope']; s.rebirth.count = 2;
  s.evolution.abilities.detached = ['tough'];
  const m = migrateSave(s)!;
  expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
  expect(m.shared.traits).toEqual({ tough: { n: 1, plus: 0 }, brink: { n: 1, plus: 0 } });
  expect(m.evolution.abilities!.detached).toEqual(['tough']);
  expect(migrateSave(JSON.parse(JSON.stringify(m)))!.shared.traits).toEqual(m.shared.traits);
});
