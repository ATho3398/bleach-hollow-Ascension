// C.60 (S-16, GDD 25-9): 상점 1차 — 골드 탭 11종(산 즉시 쓰기·상한), 영옥 탭 꾸밈 8분류(보유 공유·착용 트랙별·분류당 1개),
// 다시 뽑기권(흡수 1번에 1장), 덱 칸, 튜토리얼 영옥 +1, 세이브 형식 24 마이그레이션, 런 로그 shopPurchases·흡수 rerolled
import { clearStory } from './helpers/storyClear';
import { placementLimitOf } from '../src/tilePresets';
import { useInventoryItem } from '../src/inventory';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS, getFaction } from '../src/data/factions';
import { ENEMIES } from '../src/data/enemies';
import { TRAITS } from '../src/data/traits';
import { baseTilesFor } from '../src/data/tiles';
import { TUTORIAL_GOALS } from '../src/data/tutorials';
import { CATEGORIES, COSMETIC_ITEMS, GOLD_ITEMS, WEAR_CATEGORIES, cosmeticToken, getCosmetic, skinIdOfItem, skinItemId } from '../src/data/shop';
import { chooseAbsorb, createExpedition, rerollAbsorb } from '../src/engine/expedition';
import type { AbsorbOffer } from '../src/engine/absorb';
import {
  claimTutorialGoals, equipSkin, migrateSave, newSaveData, SAVE_FORMAT_VERSION, sanitizeDeck, switchTrack, checkTrackOpen, type SaveData,
} from '../src/game';
import { buyShopItem, goldRows, jadeRows, rareTilePool, shortText, unwearCategory, useRerollTicket, wearCosmetic, wornCosmetics } from '../src/shop';
import { COSMETIC_PARTS } from '../src/ui/bha/cosmetics';
import { boughtText, shopConfirmText } from '../src/ui/shopView';
import { useLegacyMigrations } from './helpers/legacyGate';

useLegacyMigrations(); // 옛 형식 마이그레이션 시험 (C.120, GDD 61장)

const SX = BALANCE.shop;
const H = getFaction('hollow');
const rich = (fid = 'hollow'): SaveData => {
  const s = newSaveData(fid, 1000);
  s.shared.tradeCoins = 5000;
  s.shared.jade = 200;
  return s;
};
const row = (s: SaveData, id: string) => [...goldRows(s, getFaction(s.factionId)), ...jadeRows(s)].find((r) => r.id === id);

describe('상점 데이터 (25-9 표)', () => {
  it('골드 품목(C.510 특식 2종 빠짐)·영옥 꾸밈 8분류, 가격은 balance.ts', () => {
    expect(GOLD_ITEMS.map((g) => g.id)).toEqual(['food-snack', 'calm', 'wake', 'med-cure', 'med-iv', 'med-energy', 'sortie-courage', 'sortie-ironskin', 'sortie-luck', 'heal-patch', 'battle-potion', 'heal-salve', 'w-hp-potion', 'battle-haste', 'training-ticket', 'ev-reset-1', 'ev-reset-10', 'tile-draw', 'rare-tile', 'reroll', 'ticket-daily', 'ticket-boss', 'ticket-raid', 'deck-slot', 'gear-armor', 'gear-shoes', 'gear-accessory']); // C.591: 상점 먹이 = 건빵만(옛 food-scrap·food-basic·food-hearty) · C.578: ev-reset-1·ev-reset-10 = 노력치 초기화권(GDD 8-1 v6.266, 기타 탭) · C.564·C.566: ticket-daily·ticket-boss·ticket-raid = 특수던전 입장권(GDD 6-16 v6.248) · C.510: food-tonic·food-feast 빠짐(특식은 상점에서 안 판다, 사용자 2026-11-20) · tile-draw = C.120 (GDD 64장), gear-* = C.150 (GDD 91장, 가격은 provisional.gear.shopPrice) · C.583: gear-weapon 빠짐(무기 = 고유 무기, GDD 9-1 v6.269)
    expect(CATEGORIES.map((c) => c.id).slice(0, 8)).toEqual(['skin', 'aura', 'tint', 'trail', 'fx', 'bar', 'shell', 'plate']); // 2차 분류는 c61
    const count = (c: string) => COSMETIC_ITEMS.filter((x) => x.category === c).length;
    expect([count('aura'), count('tint'), count('trail'), count('fx'), count('bar'), count('shell'), count('plate')]).toEqual([4, 4, 3, 3, 3, 3, 3]);
    expect(getCosmetic('skin-grandfisher')?.category).toBe('skin');
    expect(skinIdOfItem(skinItemId('grandfisher'))).toBe('grandfisher');
    expect(Object.values(SX.goldPrices)).toEqual([20, 80, 60, 90, 60, 120]); // C.591: 식은 죽 12·주먹밥 35·군고구마 60 삭제(건빵만) · C.510: 특식 응축 100·대식 140 판매 삭제 — 특식은 상점에서 안 판다(사용자 2026-11-20, GDD 4-5)
    expect(SX.deckSlotPrices).toEqual([400, 800]);
    expect(SX.cosmeticPrices).toMatchObject({ aura: 8, tint: 6, trail: 5, fx: 6, bar: 5, shell: 6, plate: 3 }); // 2차 가격은 c61
    expect(SX.skinPrice).toBe(30);
  });
  it('꾸밈마다 쓰는 색 토큰(--bha-cos-*)이 tokens.css 에 있다 — 화면 코드는 토큰만 참조', () => {
    const css = readFileSync('src/ui/bha/design-system/tokens.css', 'utf8');
    for (const c of COSMETIC_ITEMS.filter((x) => x.category !== 'skin')) {
      for (const part of COSMETIC_PARTS[c.category as (typeof WEAR_CATEGORIES)[number]]) {
        const tok = cosmeticToken(c, part);
        expect(css.includes(`${tok}:`), tok).toBe(true);
      }
    }
  });
  it('상점 코드에 종족 id 분기가 없다', () => {
    for (const f of ['src/shop.ts', 'src/data/shop/index.ts', 'src/ui/shopView.ts', 'src/ui/bha/cosmetics.ts']) {
      const src = readFileSync(f, 'utf8');
      for (const fac of FACTIONS) expect(src.includes(`'${fac.id}'`), `${f}: ${fac.id}`).toBe(false);
    }
  });
});

describe('골드 탭: 산 즉시 쓰기·상한·잠김', () => {
  it('먹이: +1, 골드 차감, 런 로그 기록. 보관 상한 없음(GDD v6.005). 모자라면 "골드 n 부족"', () => {
    const s = rich();
    // C.591: 상점 먹이 = 건빵만 (옛 food-basic 35 · food-hearty 60 으로 시험)
    const before = s.shared.food.snack;
    const r = buyShopItem(s, H, 'food-snack', 777);
    expect(r.ok).toBe(true);
    expect(s.shared.food.snack).toBe(before + 1);
    expect(s.shared.tradeCoins).toBe(5000 - 20);
    expect(s.runLog.shopPurchases).toEqual([{ at: 777, factionId: 'hollow', itemId: 'food-snack', currency: 'gold', price: 20 }]);
    s.shared.food.snack = 9;
    expect(row(s, 'food-snack')!.canBuy).toBe(true);
    expect(buyShopItem(s, H, 'food-snack').ok).toBe(true);
    expect(s.shared.food.snack).toBe(10);
    expect(buyShopItem(s, H, 'food-basic').ok).toBe(false); // 상점에서 안 판다
    s.shared.tradeCoins = 15;
    expect(row(s, 'food-snack')!.lock).toBe('골드 5 부족');
    expect(shortText('gold', 45)).toBe('골드 45 부족');
    expect(buyShopItem(s, H, 'food-snack').ok).toBe(false);
    expect(s.shared.tradeCoins).toBe(15);
  });
  it('정화제·각성제 (C.140, GDD 86장 4번): 사면 보관함에 쌓이고(상한 9) 보관함에서 쓴다 — 리스크 −30(0 아래로 안 감)·컨디션 +30(100 위로 안 감), 이미 0/가득·원정 중이면 못 쓴다', () => {
    const s = rich();
    s.shared.items = {}; // 시작 구급상자(GDD 134장 1, C.211)는 이 검사 밖
    s.nest.risk = 20;
    s.nest.condition = 90;
    expect(buyShopItem(s, H, 'calm').ok).toBe(true);
    expect(buyShopItem(s, H, 'wake').ok).toBe(true);
    expect([s.nest.risk, s.nest.condition]).toEqual([20, 90]);
    expect(s.shared.items).toEqual({ calm: 1, wake: 1 });
    expect(useInventoryItem(s, H, 'calm').ok).toBe(true);
    expect(useInventoryItem(s, H, 'wake').ok).toBe(true);
    expect([s.nest.risk, s.nest.condition]).toEqual([0, 100]);
    expect(s.shared.items).toEqual({});
    buyShopItem(s, H, 'calm');
    expect(useInventoryItem(s, H, 'calm')).toEqual({ ok: false, reason: `${H.riskGaugeName} 이미 0` });
    s.nest.risk = 50;
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(useInventoryItem(s, H, 'calm')).toEqual({ ok: false, reason: '모험 중인 캐릭터에는 못 쓴다' });
    s.shared.items.calm = BALANCE.provisional.inventory.consumableCap;
    expect(row(s, 'calm')!.lock).toBe('보관 가득 (9/9)');
  });
  it('수련권: 5단계 이상 트랙에서만 보이고, 지금 트랙 +1 (C.354 GDD 216장 2: 상한 없음)', () => {
    const s = rich();
    expect(row(s, 'training-ticket')).toBeUndefined();
    s.evolution.tierIndex = 4;
    s.training.tickets = 2;
    expect(buyShopItem(s, H, 'training-ticket').ok).toBe(true);
    expect(s.training.tickets).toBe(3);
    expect(row(s, 'training-ticket')!.canBuy).toBe(true); // 3장이어도 더 살 수 있다
  });
  it('희귀 타일 꾸러미: 안 가진 바탕 타일 1장 → 보관함 (C.140: 덱 밖 → 안 가진)', () => {
    const s = rich();
    s.tiles.unlocked = true; // C.120: 첫 진화 전에는 타일 품목이 잠긴다
    s.shared.unlocks.tiles = 0; // GDD 243장 2: 상점 타일 품목도 해금 판정
    s.tiles.collection = { 'prey-nest-a': 2, 'elite-den-a': 1 };
    const pool = rareTilePool(s);
    expect(pool.length).toBeGreaterThan(0);
    expect(pool.every((id) => !(id in s.tiles.collection))).toBe(true);
    expect(pool.every((id) => baseTilesFor('hollow').some((t) => t.id === id))).toBe(true);
    const before = { ...s.tiles.collection };
    const r = buyShopItem(s, H, 'rare-tile', 1, () => 0);
    expect(r.ok).toBe(true);
    expect(s.tiles.collection[pool[0]!]).toBe((before[pool[0]!] ?? 0) + 1);
    // 바탕 타일을 다 가졌으면 바탕 타일 전체에서
    for (const t of baseTilesFor('hollow')) s.tiles.collection[t.id] = 1;
    expect(rareTilePool(s).length).toBe(baseTilesFor('hollow').length);
  });
  it('다시 뽑기권: 보유 상한 3, 쓰면 1장 줄어든다', () => {
    const s = rich();
    for (let i = 0; i < 3; i++) expect(buyShopItem(s, H, 'reroll').ok).toBe(true);
    expect(s.shared.rerollTickets).toBe(3);
    expect(row(s, 'reroll')!.lock).toBe('보유 가득 (3/3)');
    expect(useRerollTicket(s)).toBe(true);
    expect(s.shared.rerollTickets).toBe(2);
  });
  it('배치 칸: 400 → 800, 최대 +2, 원정 배치 8 → 9 → 10 (확인 창 품목)', () => {
    const s = rich();
    s.shared.unlocks.tiles = 0; // GDD 243장 2: 배치 칸은 타일 해금 뒤
    expect(row(s, 'deck-slot')).toMatchObject({ price: 400, confirm: true });
    expect(row(s, 'food-snack')!.confirm).toBe(false); // C.591 (옛 food-basic)
    buyShopItem(s, H, 'deck-slot');
    expect([placementLimitOf(s), row(s, 'deck-slot')!.price]).toEqual([9, 800]);
    buyShopItem(s, H, 'deck-slot');
    expect(placementLimitOf(s)).toBe(10);
    expect(row(s, 'deck-slot')).toMatchObject({ price: null, canBuy: false });
    expect(s.shared.tradeCoins).toBe(5000 - 1200);
    for (const id of Object.keys(BALANCE.provisional.expedition.referenceCollection)) s.tiles.collection[id] = 3; // C.120: 새 세이브는 0장이라 기준 21장 종류로
    expect(sanitizeDeck({ ...s.tiles, deck: [] }, 'hollow', placementLimitOf(s)).length).toBe(10);
  });
});

describe('영옥 탭: 꾸밈 보유(공유)·착용(트랙별, 분류당 1개)', () => {
  it('사면 보유, 영옥 차감·기록, 다시 못 산다. 확인 창. 착용·해제', () => {
    const s = rich();
    expect(row(s, 'aura-blue')).toMatchObject({ price: 8, canBuy: true, confirm: true, owned: false });
    expect(wearCosmetic(s, 'aura-blue')).toBe(false); // 안 산 것은 못 입는다
    const r = buyShopItem(s, H, 'aura-blue', 5);
    expect(r.ok).toBe(true);
    expect(s.shared.jade).toBe(192);
    expect(s.shared.cosmetics).toContain('aura-blue');
    expect(s.runLog.shopPurchases.at(-1)).toEqual({ at: 5, factionId: 'hollow', itemId: 'aura-blue', currency: 'jade', price: 8 });
    expect(buyShopItem(s, H, 'aura-blue').ok).toBe(false);
    expect(wearCosmetic(s, 'aura-blue')).toBe(true);
    expect(row(s, 'aura-blue')!.worn).toBe(true);
    buyShopItem(s, H, 'aura-gold');
    wearCosmetic(s, 'aura-gold');
    expect(s.wear.aura).toBe('aura-gold'); // 분류당 1개
    expect(row(s, 'aura-blue')!.worn).toBe(false);
    unwearCategory(s, 'aura');
    expect(s.wear.aura).toBeUndefined();
    s.shared.jade = 2;
    expect(row(s, 'plate-gold')!.lock).toBe('영옥 1 부족');
  });
  it('스킨: 이 종족이 입을 수 있는 것만 줄에 나오고, 산 뒤 [착용] = 스킨을 입는다. 상태 화면 스킨 패널은 보유만', () => {
    const h = rich('hollow');
    const other = FACTIONS.find((f) => f.id !== 'hollow')!.id;
    expect(jadeRows(h).some((r) => r.id === 'skin-grandfisher')).toBe(true);
    expect(jadeRows(rich(other)).some((r) => r.id === 'skin-grandfisher')).toBe(false);
    expect(equipSkin(h, 'grandfisher')).toBe(false);
    expect(buyShopItem(h, H, 'skin-grandfisher').ok).toBe(true);
    expect(h.shared.jade).toBe(200 - SX.skinPrice);
    expect(wearCosmetic(h, 'skin-grandfisher')).toBe(true);
    expect(h.skin).toBe('grandfisher');
    unwearCategory(h, 'skin');
    expect(h.skin).toBeNull();
  });
  it('보유는 두 트랙 공유, 착용은 트랙마다 (트랙 전환 후 따로)', () => {
    const s = rich();
    clearStory(s); // GDD 243장 1: 스토리 전부 클리어 → 두 번째 트랙
    checkTrackOpen(s, 2000);
    buyShopItem(s, H, 'tint-mono');
    wearCosmetic(s, 'tint-mono');
    const other = s.otherTracks[0]!.factionId;
    expect(switchTrack(s, other, 3000)).toBe(true);
    expect(s.wear).toEqual({ keyring: 'keyring-orb' }); // 새 트랙도 기본 키링 (C.64). 기기는 기본형 (C.112)
    expect(row(s, 'tint-mono')!.owned).toBe(true);
    wearCosmetic(s, 'tint-mono');
    unwearCategory(s, 'tint');
    switchTrack(s, 'hollow', 4000);
    expect(s.wear.tint).toBe('tint-mono');
    expect(wornCosmetics(s).map((c) => c.id)).toEqual(['keyring-orb', 'tint-mono']);
  });
  it('확인 창·토스트 문구', () => {
    const s = rich();
    const r = row(s, 'shell-gold')!;
    const t = shopConfirmText(r);
    expect(t.title).toBe('금박 — 영옥 6');
    expect(t.body).toContain('기기 껍데기');
    const b = buyShopItem(s, H, 'food-snack');
    expect(b.ok && boughtText(row(s, 'food-snack')!, b).eyebrow).toBe('상점 — 골드 −20');
  });
});

describe('다시 뽑기 (흡수 화면)', () => {
  const offerFor = (cands: string[], el: string, enemyId: string): AbsorbOffer => ({
    enemyId, element: el, ev: {}, elite: false, strength: 30, candidates: cands, reasons: ['victory'], chain3Count: 0, weakChain3Count: 0, finisherElement: null,
  });
  it('후보를 같은 수로 다시 뽑고(겹치지 않게), 흡수 1번에 1번만. 흡수 기록에 rerolled', () => {
    const s = newSaveData('hollow', 1);
    const e = createExpedition({ factionId: 'hollow', seed: 99, hunger: 20, condition: 80, deck: sanitizeDeck(s.tiles, 'hollow'), build: s.build, evolution: s.evolution });
    const enemy = ENEMIES.find((x) => x.class === 'normal' && !x.testOnly && x.element !== 'normal')!; // C.147: 노멀은 강화만(후보 없음)
    const own = TRAITS.filter((t) => t.element === enemy.element && !t.boss).map((t) => t.id);
    e.phase = 'absorb';
    e.absorbOffer = offerFor(own.slice(0, 2), enemy.element, enemy.id);
    const before = [...e.absorbOffer.candidates];
    expect(rerollAbsorb(e).ok).toBe(true);
    const after = e.absorbOffer!.candidates;
    expect(after.length).toBe(2);
    expect(after.some((id) => !before.includes(id))).toBe(true);
    expect(e.absorbOffer!.rerolled).toBe(true);
    expect(rerollAbsorb(e)).toEqual({ ok: false, reason: '이 흡수에서는 이미 다시 뽑았다' });
    expect(chooseAbsorb(e, after[0]!).ok).toBe(true);
    expect(e.absorbRecords.at(-1)!.rerolled).toBe(true);
  });
  it('확정 후보(보스 특성)는 그대로 남는다 (희귀 특성은 C.213 에 삭제)', () => {
    const s = newSaveData('hollow', 1);
    const e = createExpedition({ factionId: 'hollow', seed: 5, hunger: 20, condition: 80, deck: sanitizeDeck(s.tiles, 'hollow'), build: s.build, evolution: s.evolution });
    const boss = TRAITS.find((t) => t.boss && t.element !== 'normal')!;
    const plain = TRAITS.find((t) => t.element === boss.element && !t.boss)!;
    const enemy = ENEMIES.find((x) => x.element === boss.element) ?? ENEMIES[0]!;
    e.phase = 'absorb';
    e.absorbOffer = offerFor([boss.id, plain.id], boss.element, enemy.id);
    rerollAbsorb(e);
    expect(e.absorbOffer!.candidates[0]).toBe(boss.id);
    expect(e.absorbOffer!.candidates.length).toBe(2);
  });
});

describe('튜토리얼 영옥 +1 · 세이브 형식 24', () => {
  it('튜토리얼 목표 하나마다 영옥 +1 (기존 보상은 그대로)', () => {
    const s = newSaveData('hollow', 1);
    s.help.tutorialSeen = true;
    const g = claimTutorialGoals(s, 10);
    expect(g.map((x) => x.goal.id)).toEqual(['tutorial']);
    expect(g[0]!.jade).toBe(SX.tutorialJade);
    expect(s.shared.jade).toBe(SX.tutorialJade);
    expect(TUTORIAL_GOALS.length).toBe(10);
  });
  it('형식 23 → 24: 그랜드피셔를 입고 있으면 보유로(벗기지 않음), 그 밖에는 보유 없음·뽑기권 0·덱 칸 0, 받은 튜토리얼만큼 영옥 소급, 구매 기록 빈 목록', () => {
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(24);
    const s = newSaveData('hollow', 1);
    const old = JSON.parse(JSON.stringify(s)) as Record<string, any>;
    old.meta.format = 23;
    old.skin = 'grandfisher';
    delete old.wear;
    delete old.runLog.shopPurchases;
    old.shared = { ...old.shared, jade: 7, tutorials: { hollow: [{ goalId: 'tutorial', at: 1 }, { goalId: 'first-return', at: 2 }] } };
    delete old.shared.rerollTickets;
    delete old.shared.deckSlots;
    delete old.shared.cosmetics;
    const m = migrateSave(old)!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.skin).toBe('grandfisher');
    expect(m.shared.cosmetics).toEqual(['keyring-orb', 'device-badge', 'device-zaraki', 'skin-grandfisher']); // 기본 키링 (C.64)·기본 기기 (C.65)
    expect([m.shared.rerollTickets, m.shared.deckSlots]).toEqual([0, 0]);
    expect(m.shared.jade).toBe(7 + 2 * SX.tutorialJade);
    expect(m.wear).toEqual({ keyring: 'keyring-orb' }); // 기본 키링 (C.64), 기기는 기본형 (C.112)
    expect(m.runLog.shopPurchases).toEqual([]);
    // 입지 않은 옛 세이브: 산 것 없음(기본 키링만)
    const plain = JSON.parse(JSON.stringify(s)) as Record<string, any>;
    plain.meta.format = 23;
    delete plain.shared.cosmetics;
    expect(migrateSave(plain)!.shared.cosmetics).toEqual(['keyring-orb', 'device-badge', 'device-zaraki']);
  });
  it('저장 왕복: 깨진 착용·안 산 착용·상한 넘는 값은 보정', () => {
    const s = rich();
    buyShopItem(s, H, 'bar-ink');
    wearCosmetic(s, 'bar-ink');
    const raw = JSON.parse(JSON.stringify(s)) as Record<string, any>;
    raw.wear.shell = 'shell-gold'; // 안 샀다
    raw.wear.aura = 'tint-mono'; // 분류가 다르다
    raw.shared.rerollTickets = 99;
    raw.shared.deckSlots = 7;
    raw.shared.cosmetics.push('nope');
    raw.skin = 'grandfisher'; // 안 샀다
    const m = migrateSave(raw)!;
    expect(m.wear).toEqual({ bar: 'bar-ink', keyring: 'keyring-orb' }); // 기본 키링 자동 착용 (C.64), 기기는 기본형 (C.112)
    expect([m.shared.rerollTickets, m.shared.deckSlots]).toEqual([SX.rerollMax, SX.deckSlotPrices.length]);
    expect(m.shared.cosmetics).toEqual(['keyring-orb', 'device-badge', 'device-zaraki', 'bar-ink']);
    expect(m.skin).toBeNull();
  });
});
