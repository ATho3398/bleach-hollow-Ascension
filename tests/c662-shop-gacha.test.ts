// 상점 개편 1차 (사용자 2026-12-05): '팔기' → '판매' · 특성 상점 → 가챠 상점(특성 뽑기·타일 뽑기) · 특성 칸 안내 줄 삭제 ·
// 기타 탭 품목(수련권·노력치 초기화권·입장권) = 우라하라 전용 · 요일던전 'n·n 플레이 가능'
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { GACHA_KINDS, getWandererItem, SHOP_KIND_TABS, WANDERER_ITEMS } from '../src/data/shop';
import { DETACH_TRAITS } from '../src/engine/traitShop';
import { dailyOpenText } from '../src/engine/specialDungeon';
import { newSaveData } from '../src/game';
import { buyShopItem, buyWandererItem, goldRows, traitDrawPool, wandererEffect } from '../src/shop';
import { shopName } from '../src/ui/shopView';

const H = getFaction('hollow');
const rich = () => { const s = newSaveData('hollow', 1); s.shared.tradeCoins = 1e6; return s; };

describe('가챠 상점', () => {
  it('옛 특성 상점 자리 = 뽑기 상점(C.938, 옛 가챠 상점), 뽑기 품목(타일·특성·각인석)', () => {
    for (const f of [H, getFaction('shinigami')]) expect(shopName(f, 'trait')).toBe('뽑기 상점');
    expect(SHOP_KIND_TABS.trait).toEqual(['gacha']);
    expect([...GACHA_KINDS]).toEqual(['tileDraw', 'traitDraw', 'engraveDraw', 'petTraitDraw']);
  });
  it('특성 뽑기: 아직 없는 특성만, 다 가지면 막힘, 가격 provisional, 런 로그 result = 뽑힌 특성', () => {
    const s = rich();
    const price = BALANCE.provisional.gacha.traitDrawPrice;
    s.shared.tradeCoins = price * (DETACH_TRAITS.length + 1); // 특성 16개 (GDD 5-6)
    expect(goldRows(s, H).find((r) => r.id === 'gacha-trait')!.price).toBe(price);
    const got: string[] = [];
    for (let i = 0; i < DETACH_TRAITS.length; i++) {
      expect(buyShopItem(s, H, 'gacha-trait', 1, () => 0.99).ok).toBe(true);
      got.push(s.shared.traits.at(-1)!);
    }
    expect(new Set(got).size).toBe(DETACH_TRAITS.length); // 중복 없음
    expect(traitDrawPool(s)).toEqual([]);
    const row = goldRows(s, H).find((r) => r.id === 'gacha-trait')!;
    expect([row.canBuy, row.lock]).toEqual([false, '특성을 다 가졌습니다']);
    expect(buyShopItem(s, H, 'gacha-trait').ok).toBe(false);
    expect(s.runLog.shopPurchases.map((p) => p.result)).toEqual(got);
    expect(s.shared.tradeCoins).toBe(price);
  });
  it('특성 칸 안내 줄 삭제 · 특성 목록 대신 뽑기', () => {
    const v = readFileSync('src/ui/shopView.ts', 'utf8');
    expect(v).not.toMatch(/한 번 사면 계속 가진다|빈 특성 칸에 끼우고|특성 칸 \$\{used\}/);
    expect(v).not.toContain('traitRows(save)');
  });
});

describe('기타 품목 = 우라하라 전용', () => {
  it('소모품 상점에 수련권·초기화권·입장권 없음, 우라하라 품목으로 산다', () => {
    const s = rich();
    s.evolution.tierIndex = 4;
    const ids = goldRows(s, H).map((r) => r.id);
    for (const id of ['training-ticket', 'ev-reset-1', 'ev-reset-10', 'ticket-daily', 'ticket-boss', 'ticket-raid']) expect(ids).not.toContain(id);
    expect(SHOP_KIND_TABS.consumable).not.toContain('etc');
    for (const id of ['w-training-ticket', 'w-ev-reset-1', 'w-ev-reset-10', 'w-ticket-daily', 'w-ticket-boss', 'w-ticket-raid']) expect(getWandererItem(id), id).toBeDefined();
    expect(wandererEffect('w-ev-reset-10', H)).toBe('고른 능력치 노력치 −10(0 아래·상한 밖·계승분은 안 깎임)'); // C.676 효과 + 괄호 제한
    expect(wandererEffect('w-ticket-boss', H)).toBe('특수던전 보스전 입장 1번 · 지금 트랙 입장권 +1');
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 1, stock: [{ itemId: 'w-ticket-raid', price: 500, sold: false }] };
    const before = s.tower.tickets.raid;
    expect(buyWandererItem(s, H, 'w-ticket-raid', 1).ok).toBe(true);
    expect(s.tower.tickets.raid).toBeGreaterThan(before);
  });
});

describe('문구', () => {
  it("'팔기' → '판매' (화면 글)", () => {
    for (const f of ['src/ui/shopView.ts', 'src/sell.ts', 'src/ui/equipView.ts', 'src/ui/rewardItems.ts']) {
      const code = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l)).map((l) => l.replace(/\/\/.*$/, '')).join('\n');
      expect(code, f).not.toMatch(/'[^']*팔기[^']*'|`[^`]*팔기[^`]*`|팔 수 (없|있)|바로 팔았습니다/);
    }
  });
  it('요일던전 = "월·수·금 플레이 가능"', () => {
    expect(dailyOpenText('gold')).toBe('월·수·금 플레이 가능');
  });
});

describe('C.664 약 탭 삭제 = 우라하라 전용 (사용자 "회복물건 탭 자체를 뺴")', () => {
  it('소모품 상점에 약·정화제·각성제·회복 물건 없음, 탭에 약 없음, 우라하라에서 같은 물건·같은 효과 글', () => {
    const s = rich();
    const ids = goldRows(s, H).map((r) => r.id);
    // C.909 (검수490 1번): 구급상자(med-cure)만 소모품 상점 '약' 탭에서 다시 판다 — 그 밖은 그대로 우라하라 전용
    for (const id of ['calm', 'wake', 'med-iv', 'med-energy', 'heal-patch', 'battle-potion', 'heal-salve', 'w-hp-potion']) expect(ids, id).not.toContain(id);
    expect(ids).toContain('med-cure');
    for (const g of ['med-cure', 'med-iv', 'med-energy', 'calm', 'wake', 'heal-patch', 'battle-potion', 'heal-salve']) {
      const w = WANDERER_ITEMS.find((x) => x.item === g);
      expect(w?.kind, g).toBe('medicine');
    }
    expect(wandererEffect('w-med-cure', H)).toBe('상태이상(빈사)를 해제합니다');
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 1, stock: [{ itemId: 'w-med-cure', price: 210, sold: false }] };
    s.shared.items = {};
    expect(buyWandererItem(s, H, 'w-med-cure', 1).ok).toBe(true);
    expect(s.shared.items['med-cure']).toBe(1); // 가방에는 원래 물건 id 로
  });
});
