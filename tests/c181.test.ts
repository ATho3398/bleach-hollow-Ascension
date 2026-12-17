// C.181 (GDD 109장 6·7): 먹이 배부름 고기 3·사냥감 5, 10분에 3개(넘으면 뱉음 — C.915 삭제, 과식으로), 배부름 시간당 감소, 테스트 모드 키링·진화·아이템 생성·스킨·시간 앞당기기
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { departCare, foodEffect, feedFood, fullnessOfNest, newNest, passNestTime } from '../src/engine/nest';
import { applyCareToParams } from '../src/engine/expedition/expedition';
import { feedNest, loadSave, newSaveData, writeSave, SAVE_FORMAT_VERSION } from '../src/game';
import { useInventoryItem } from '../src/inventory';
import { getFaction } from '../src/data/factions';
import {
  advanceTestTime, countKeyringTap, createTestItem, KEYRING_WINDOW_MS, newTestSave, setForm, testEvolveNext, testItemIds, testSkins, testUnwearAll, testWearCosmetic, testWearSkin, TEST_ITEM_KINDS,
} from '../src/engine/testMode';
import { COSMETIC_ITEMS } from '../src/data/shop';

const NX = BALANCE.provisional.nest;
const MIN = 60_000;
const H = 3_600_000;
/** 실제 시각 근처 (lastFedAt 0 = 먹인 적 없음) */
const T = Date.now();

describe('109장 6 먹이 수치 → 235장 3유형 (C.387)', () => {
  // C.387 (GDD 235장): 옛 종류별 수치(고기 5·사냥감 8…)는 유형 수치로 대체 — 일반 12 · 특식 40 · 싸구려 6
  it('유형별 배부름 (C.391 GDD 239장): 일반 8 · 잔치 특식 40 · 싸구려 4, feedHunger = 일반', () => {
    expect(foodEffect('basic').hunger).toBe(8);
    expect(foodEffect('hearty').hunger).toBe(8);
    expect(foodEffect('feast').hunger).toBe(40);
    expect(foodEffect('snack').hunger).toBe(4);
    expect(NX.feedHunger).toBe(foodEffect('basic').hunger);
  });
  it('한 번 와서 일반 3개 = 옛 고기 3개(+15)보다 오래 버팀 (시간당 감소)', () => {
    const r = NX.idleHungerPerHour;
    expect((3 * foodEffect('basic').hunger) / r).toBeGreaterThan(15 / r);
  });
  it('밤 8시간 비우기: 배부름 61 이상이면 쇠약 없음, 48시간 전에는 빈사 없음', () => {
    const n = newNest(0);
    n.hunger = 100 - 61;
    passNestTime(n, 8, true);
    expect(fullnessOfNest(n)).toBeGreaterThan(20); // C.406: 쇠약은 이제 배부름이 아니라 먹인 뒤 24시간 (GDD 241-C 6)
    expect(n.weakened).toBe(false);
    expect(n.collapsed).toBe(false);
  });
});

describe('C.915 먹이 한도 삭제 → 과식 (GDD 3-5 v6.631)', () => {
  const OF = NX.overfeed;
  it('한도 없음: 10분 안에 같은 먹이를 여러 개 먹어도 모두 먹는다', () => {
    const n = newNest(0);
    n.hunger = 80;
    for (let i = 0; i < 5; i++) expect(feedFood(n, 'basic', T + i * MIN)).toBe('ate');
    expect(n.hunger).toBe(80 - 5 * foodEffect('basic').hunger);
    expect(n.overfeedCount).toBe(0);
  });
  it('배부름 가득에서 freeTimes 번까지는 패널티 없음, 그다음부터 먹일 때마다 overfed (교감 −bondLoss · overfed true)', () => {
    expect(OF).toEqual({ freeTimes: 2, bondLoss: 1, maxHpCut: 0.1 });
    const n = newNest(0);
    n.hunger = 0;
    n.bond = 10;
    for (let i = 0; i < OF.freeTimes; i++) expect(feedFood(n, 'basic', T + i * MIN)).toBe('ate');
    expect([n.bond >= 10, n.overfed]).toEqual([true, false]);
    const b = n.bond;
    expect(feedFood(n, 'basic', T + 5 * MIN)).toBe('overfed');
    expect(n.bond).toBe(b - OF.bondLoss); // 과식이면 이 먹이 교감은 없던 것으로 + −bondLoss (C.915)
    expect(n.overfed).toBe(true);
    expect(feedFood(n, 'sushi', T + 6 * MIN)).toBe('overfed');
    expect(n.overfeedCount).toBe(OF.freeTimes + 2);
  });
  it('가득이 아닐 때 먹이면 과식 셈이 0 으로', () => {
    const n = newNest(0);
    n.hunger = 0;
    feedFood(n, 'basic', T);
    expect(n.overfeedCount).toBe(1);
    n.hunger = 50;
    expect(feedFood(n, 'basic', T + MIN)).toBe('ate');
    expect(n.overfeedCount).toBe(0);
  });
  it('출발 때 과식을 싣고 풀린다 · 모험 최대 체력 × (1 − maxHpCut)', () => {
    const n = newNest(0);
    n.overfed = true;
    expect(departCare(n, T).overfed).toBe(true);
    expect(n.overfed).toBe(false);
    expect(departCare(n, T).overfed).toBe(false);
    const p: { playerHpScale?: number } = { playerHpScale: 1 };
    applyCareToParams(p, { weak: false, tired: false, overfed: true });
    expect(p.playerHpScale).toBeCloseTo(1 - OF.maxHpCut);
  });
  it('세이브: 먹이는 늘 줄고, 과식이면 런 로그 vitals overfed 한 줄 · 보관함 사용은 overfed 안내', () => {
    const save = newSaveData('hollow', 0);
    save.nest.hunger = 0;
    save.shared.food.basic = 9;
    const now = Date.now();
    for (let i = 0; i < OF.freeTimes; i++) expect(feedNest(save, 'basic', now)).toBe('ate');
    expect(feedNest(save, 'basic', now)).toBe('overfed');
    expect(save.shared.food.basic).toBe(9 - OF.freeTimes - 1);
    expect(save.runLog.vitals.filter((v) => v.kind === 'overfed')).toEqual([expect.objectContaining({ kind: 'overfed', food: 'basic', at: now })]);
    const r = useInventoryItem(save, getFaction('hollow'), 'food-basic');
    expect(r).toMatchObject({ ok: true, overfed: true });
    expect(save.shared.food.basic).toBe(9 - OF.freeTimes - 2);
  });
  it('세이브 왕복: 먹인 개수·시각이 남고 형식 49', () => {
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(49);
    const store = new Map<string, string>();
    const st = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    const save = newSaveData('hollow', 0);
    save.nest.feedCount = 2;
    save.nest.lastFedAt = 12345;
    writeSave(st, save);
    const back = loadSave(st);
    expect(back?.nest.feedCount).toBe(2);
    expect(back?.nest.lastFedAt).toBe(12345);
  });
});

describe('109장 7 테스트 모드', () => {
  it('키링: 1초 안 3번이면 켜기, 간격이 벌어지면 다시 센다', () => {
    let t = countKeyringTap([], 0);
    t = countKeyringTap(t.taps, 300);
    expect(t.fire).toBe(false);
    expect(countKeyringTap(t.taps, 900).fire).toBe(true);
    let u = countKeyringTap([], 0);
    u = countKeyringTap(u.taps, 600);
    expect(countKeyringTap(u.taps, KEYRING_WINDOW_MS + 1).fire).toBe(false);
  });
  it('진화: 1단계에서 다음 진화를 바로 (슬롯 +1·기록), 마지막 단계면 안 됨', () => {
    const s = newTestSave('hollow', 1);
    expect(testEvolveNext(s, 2).ok).toBe(false);
    setForm(s, null);
    const slots = s.build.slots.length;
    const evo0 = s.runLog.tiers.evolutions.length;
    const r = testEvolveNext(s, 3);
    expect(r.ok).toBe(true);
    expect(s.evolution.tierIndex).toBe(1);
    expect(s.build.slots.length).toBe(slots + 1);
    expect(s.runLog.tiers.evolutions.length).toBe(evo0 + 1);
  });
  it('아이템 생성: 분류마다 목록이 있고, 장비는 등급·강화, 먹이는 상한까지', () => {
    for (const k of TEST_ITEM_KINDS) expect(testItemIds(k).length).toBeGreaterThan(0);
    const s = newSaveData('hollow', 0);
    expect(createTestItem(s, { kind: 'gear', id: 'armor', count: 2, grade: 'epic', plus: 3 }, 1, () => 0.5)).toBe(2);
    expect(s.shared.gear.items.map((i) => [i.kind, i.grade, i.plus])).toEqual([['armor', 'epic', 0], ['armor', 'epic', 0]]); // C.657: 강화는 전설만 (GDD 9-1 v6.384) — 노말~영웅은 단계 0
    s.shared.food.hearty = 0;
    expect(createTestItem(s, { kind: 'food', id: 'hearty', count: 50 })).toBe(50); // 먹이 보관 상한 없음 (GDD v6.005)
    expect(createTestItem(s, { kind: 'currency', id: 'gold', count: 777 })).toBe(777);
    expect(s.shared.tradeCoins).toBe(777);
    const cos = testItemIds('cosmetic').find((id) => !s.shared.cosmetics.includes(id))!;
    expect(createTestItem(s, { kind: 'cosmetic', id: cos, count: 1 })).toBe(1);
    expect(s.shared.cosmetics).toContain(cos);
    const med = testItemIds('consumable')[0]!;
    expect(createTestItem(s, { kind: 'consumable', id: med, count: 2 })).toBe(2);
  });
  it('스킨: 이 종족 스킨 전부 착용·해제, 꾸밈은 안 가져도 입힌다, 전부 해제', () => {
    const s = newSaveData('hollow', 0);
    const skins = testSkins('hollow');
    expect(skins.length).toBeGreaterThan(0);
    for (const k of skins) expect(testWearSkin(s, k.id)).toBe(true);
    expect(testWearSkin(s, null)).toBe(true);
    expect(s.skin).toBe(null);
    const c = COSMETIC_ITEMS.find((x) => x.category !== 'skin' && x.category !== 'device' && !s.shared.cosmetics.includes(x.id))!;
    expect(testWearCosmetic(s, c.id)).toBe(true);
    expect(Object.values(s.wear)).toContain(c.id);
    testUnwearAll(s);
    expect(s.wear).toEqual({});
  });
  it('시간 앞당기기: +1일이면 배부름이 하루치 준다 (C.915 먹이 한도 삭제)', () => {
    const now = 100 * H;
    const s = newSaveData('hollow', now);
    s.help.guides = {}; // C.537 (GDD 13-5 v6.200): 새 세이브는 첫 튜토리얼 중이라 시간이 멈춘다 — 튜토리얼을 끝낸 세이브로 본다
    s.lastSeenAt = now;
    s.nest.lastTickMs = now;
    s.nest.hunger = 60; // 가득(0)이면 안 먹는다 (GDD 243장 6)
    s.shared.food.snack = 9;
    s.shared.food.scrap = 9;
    for (const f of ['snack', 'scrap', 'snack'] as const) feedNest(s, f, now);
    advanceTestTime(s, 10, now);
    const before = s.nest.hunger;
    const rep = advanceTestTime(s, 24 * 60, now);
    expect(rep.hours).toBeCloseTo(24);
    expect(s.nest.hunger).toBeCloseTo(Math.min(100, before + 24 * NX.idleHungerPerHour));
  });
});
