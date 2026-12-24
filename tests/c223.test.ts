// C.223 (GDD 144·145장): 체력 회복 물건 4종(원정·전투 전용) · 상점 하루 판매 수 · 온천 5분(튜토리얼만 10초) · 진화하면 체력 가득 · 시작 가방
import { readFileSync } from 'node:fs';
import { buyFromWanderer } from './helpers/wanderer';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { getGoldItem, getWandererItem } from '../src/data/shop';
import { RECOVER_SCENES } from '../src/data/help';
import { dayKey, enterSpa, newNest, passNestTime } from '../src/engine/nest';
import { testEvolveNext } from '../src/engine/testMode';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS } from '../src/game';
import { battleItemEffectOf, HEAL_ITEM_IDS, inventoryOf, useHealItemOnWalk, useInventoryItem } from '../src/inventory';
import { buyShopItem, goldRows, shopDailyLeft, SOLD_OUT_TODAY } from '../src/shop';
import { useLegacyMigrations } from './helpers/legacyGate';
import { uiSource } from './helpers/uiSource';

// C.446: 게임은 형식 87 미만을 열지 않는다(MIN_LOADABLE_SAVE_FORMAT 87) — 이 파일의 옛 형식 마이그레이션 시험 동안만 문턱을 내린다
useLegacyMigrations();

const H = getFaction('hollow');
const T0 = new Date(2026, 9, 30, 12, 0, 0).getTime();
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('144장 1: 회복 물건 4종', () => {
  it('반창고 10% · 붕대 25%(옛 battle-potion) · 회복약 50% · 치료제 100%(옛 w-hp-potion), 값·하루 판매 수', () => {
    expect(HEAL_ITEM_IDS).toEqual(['heal-patch', 'battle-potion', 'heal-salve', 'w-hp-potion']);
    expect(HEAL_ITEM_IDS.map((id) => getGoldItem(id)?.name)).toEqual(['소형 회복약', '중형 회복약', '대형 회복약', '치료제']);
    const BI = BALANCE.provisional.battleItems;
    expect(HEAL_ITEM_IDS.map((id) => { const b = BI[id]!; return b.effect === 'heal' ? [b.fraction, b.price, b.daily] : null; })).toEqual([[0.1, 1500, 5], [0.25, 3000, 3], [0.5, 6000, 2], [1, 15000, 1]] /* C.915 ×25 */);
    expect(getWandererItem('w-hp-potion')?.name).toBe('치료제'); // 우라하라도 그대로 판다
  });
  it("'체력 포션' 이름이 화면·도움말·튜토리얼에 없다", () => {
    for (const p of ['src/data/shop/items.json', 'src/data/shop/wanderer.json', 'src/data/help/tutorial.json', 'src/data/tutorial/lines.json', 'src/data/help/glossary.json', 'src/shop.ts', 'src/inventory.ts']) expect(read(p), p).not.toContain('체력 포션');
  });
});

describe('144장 2·3: 쓰는 곳 = 모험 걷기·전투 + 방(C.760)', () => {
  it('방에서도 가방 카드가 열려 있고 쓴다 (C.760, GDD v6.491)', () => {
    const s = newSaveData('hollow', T0);
    s.nest.hpFraction = 0.3;
    for (const id of HEAL_ITEM_IDS) {
      s.shared.items[id] = 1;
      s.nest.hpFraction = 0.3;
      expect(inventoryOf(s, H).find((e) => e.id === id)?.lock).toBeNull();
      expect(useInventoryItem(s, H, id).ok).toBe(true);
      expect(s.shared.items[id] ?? 0).toBe(0);
      expect(s.nest.hpFraction).toBeGreaterThan(0.3);
    }
  });
  it('걷기 중 가방: 원정 체력이 차고 1개 줄고 런 로그에 남는다 · 가득이면 못 쓴다', () => {
    const s = newSaveData('hollow', T0);
    s.shared.items = { 'heal-salve': 2 };
    const exp = { hpFraction: 0.3 };
    expect(useHealItemOnWalk(s, exp, 'heal-salve')).toEqual({ ok: true, from: 0.3, to: 0.8 });
    expect(exp.hpFraction).toBeCloseTo(0.8);
    expect(s.shared.items['heal-salve']).toBe(1);
    expect(s.runLog.homeHeals.at(-1)).toMatchObject({ kind: 'item', itemId: 'heal-salve', hpFrom: 0.3, hpTo: 0.8 });
    expect(useHealItemOnWalk(s, exp, 'heal-salve')).toMatchObject({ ok: true, to: 1 });
    expect(useHealItemOnWalk(s, exp, 'heal-patch')).toMatchObject({ ok: false });
  });
  it('전투: 소모품 칸에 4종 무엇이든 — 회복량 = 그 물건 비율', () => {
    const s = newSaveData('hollow', T0);
    for (const id of HEAL_ITEM_IDS) {
      s.shared.items[id] = 1;
      s.shared.battleItem = id;
      const b = BALANCE.provisional.battleItems[id]!;
      expect(battleItemEffectOf(s)).toEqual({ id, effect: 'heal', fraction: b.effect === 'heal' ? b.fraction : 0 });
    }
  });
  it('원정 화면 [가방] 버튼 · 앱이 회복 물건 창을 연다', () => {
    expect(uiSource('expeditionView')).toContain("if (h.openBag) cornerRow.append(bagBtn);");
    expect(uiSource('app')).toContain('const r = useSlotItemOnWalk(sv, exp, id);');
  });
});

describe('144장 4·145장 3: 튜토리얼 회복 안내 · 시작 가방', () => {
  it('방 포션 단계·상인 안내 삭제 → 구급상자 → 온천', () => {
    expect(RECOVER_SCENES.map((s) => s.id)).toEqual(['dying', 'cure', 'to-spa', 'fullness', 'feed']); // GDD 241-B 5: 먹이 앞 배부름 카드 // 193장 8 (C.304): 빈사+가방 · 온천(쉬기 합침) · 먹이(회복 끝 합침) — 옛 7장
    expect(RECOVER_SCENES.length).toBeLessThanOrEqual(5); // 241-B 5 배부름 카드 +1
  });
  it('새 세이브 가방 = 빈 채 (옛 시작 물건 전부 GDD v6.005 — 튜토리얼 빈사 치료 뒤)', () => {
    expect(newSaveData('hollow', T0).shared.items).toEqual({});
  });
  it('첫 모험 회복 물건 안내 노란 알림은 161장에서 뺐다 (소모품은 알리지 않는다)', () => {
    expect(uiSource('app')).not.toContain("title: '모험·전투 중에 체력이 모자라면 회복 물건을 쓴다'");
  });
});

describe('145장 1 → 164장 1: 온천 = 약 20초(옛 5분), 튜토리얼 온천만 10초', () => {
  it('평소: 20초에 체력 0 → 가득·컨디션 +100·배부름 −10 (GDD 164장 1)', () => {
    const n = newNest(0);
    n.hpFraction = 0;
    n.condition = 0;
    n.hunger = 0;
    expect(enterSpa(n, 0)).toBeNull();
    passNestTime(n, 19 / 3600, false, 19_000);
    expect(n.spa).not.toBeNull();
    const f = passNestTime(n, 2 / 3600, false, 21_000);
    expect(f.spaEnded).toBeNull(); // 가득 차도 머문다 (GDD v6.005)
    expect(n.spa).not.toBeNull();
    expect(n.hpFraction).toBeCloseTo(1, 6);
    expect(100 - n.hunger).toBeGreaterThan(89); // 온천 −10 (가득까지 배부름 총량 그대로)
  });
  it('튜토리얼(회복 안내 중) 온천 = fast, 10초에 가득', () => {
    const n = newNest(0);
    n.hpFraction = 0;
    n.condition = 0;
    n.hunger = 0;
    enterSpa(n, 0, true);
    expect(n.spa?.fast).toBe(true);
    passNestTime(n, 10 / 3600, false, 10_000);
    expect(n.hpFraction).toBeCloseTo(1, 6);
  });
  it('쉬기 카드: 수치 없이 상황만 (GDD 157장 4 — "튜토리얼 온천은 10초…·평소 n분" 삭제), 평소 약 20초 (GDD 164장 1)', () => {
    expect(RECOVER_SCENES.find((s) => s.id === 'spa-rest')).toBeUndefined(); // 193장 8: 쉬기 카드 삭제(온천 카드 결과 글로)
    expect(Math.round(1 / BALANCE.provisional.nest.homeHp.spa.hpPerSecond)).toBe(20);
  });
});

describe('145장 2: 진화하면 체력 가득', () => {
  it('진화 순간 체력 = 가득(빈사면 상한까지), 런 로그 evolution', () => {
    const s = newSaveData('hollow', T0);
    s.nest.hpFraction = 0.25;
    expect(testEvolveNext(s, T0).ok).toBe(true);
    expect(s.nest.hpFraction).toBe(1);
    expect(s.runLog.homeHeals.at(-1)).toMatchObject({ kind: 'evolution', hpFrom: 0.25, hpTo: 1 });
  });
});

describe('145장 4 → C.664: 회복 물건은 소모품 상점에 없다 (우라하라 전용)', () => {
  it('상점 골드 줄에 반창고·붕대·회복약·치료제 없음, 우라하라에서 산다', () => {
    const s = newSaveData('hollow', T0);
    s.shared.items = {};
    s.shared.tradeCoins = 10_000;
    for (const id of ['heal-patch', 'battle-potion', 'heal-salve']) expect(goldRows(s, H, T0).find((r) => r.id === id), id).toBeUndefined();
    expect(buyShopItem(s, H, 'heal-patch', T0).ok).toBe(false);
    expect(buyFromWanderer(s, H, 'heal-patch', T0).ok).toBe(true);
    expect(s.shared.items['heal-patch']).toBe(1);
    expect(shopDailyLeft(s, 'med-cure', T0)).toBeNull(); // 구급상자는 하루 제한 없음
  });
});

describe('세이브 형식 57 (56 → 57 마이그레이션)', () => {
  it('하루 판매 기록이 빈 것으로 생기고, 가방 개수(옛 id)는 그대로', () => {
    expect(SAVE_FORMAT_VERSION).toBe(156) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112) // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110) // C.618 형식 109 (옛 108) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105) // C.595 형식 105 // C.406 쇠약 시계·터치·숨은 모습 // C.363 도감 정렬 // C.361 노력치 상한 밖 몫 // C.354 수련권 기록 // C.330 적 도감 // C.326 // C.227 · C.226 · C.225
    expect(typeof SAVE_MIGRATIONS[56]).toBe('function');
    const s = newSaveData('hollow', T0);
    s.shared.items = { 'battle-potion': 4, 'w-hp-potion': 1 };
    const raw = JSON.parse(JSON.stringify(s));
    raw.meta.format = 56;
    delete raw.shared.shopDaily;
    const m = migrateSave(raw)!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.shared.shopDaily).toEqual({ day: '', bought: {} });
    expect(m.shared.items).toEqual({ 'battle-potion': 4, 'w-hp-potion': 1 });
  });
});
