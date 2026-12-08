// C.186 (GDD 112장): 테스트 모드 불러오기 — 우라하라·돌봄 요청·대기 보상·원정 이벤트 타일·바퀴 변이, 장비 종류 × 특수 효과 전부·우라하라 물건
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { ARMOR_TYPES, GEAR_ITEM_KINDS, GEAR_KINDS, GEAR_LEGENDS, GEAR_NAMED } from '../src/data/gear';
import { ACC_OPTIONS } from '../src/engine/gear';
import { WANDERER_ITEMS } from '../src/data/shop';
import { idleClaimable } from '../src/game';
import { createExpedition } from '../src/engine/expedition';
import {
  applyTestExpeditionForce, createTestGearAll, createTestItem, getTestExpeditionForce, newTestSave, parseTestGearId, setTestExpeditionForce,
  testCallCare, testCallIdle, testCallWanderer, testClearCare, testClearIdle, testEventTiles, testGearAllIds, testGearGrade, testGearIds, testItemIds,
  testMutations, testRerollWanderer, testSendWanderer, TEST_WANDERER_TIERS,
} from '../src/engine/testMode';
import { FACTIONS } from '../src/data/factions';

const fid = FACTIONS[0]!.id;
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('112장 3 장비 전부 (C.657 GDD 9-1 v6.384: 종류 × 옵션)', () => {
  it('품목 = 종류 + 종류 × 옵션(방어구 5종·장신구 옵션) + 전설 이름 장비, 전부 한 개씩 = 옵션마다·이름 장비마다 한 번', () => {
    expect(testGearIds().length).toBe(GEAR_ITEM_KINDS.length + ARMOR_TYPES.length + ACC_OPTIONS.length + GEAR_LEGENDS.length + GEAR_NAMED.length);
    expect(testItemIds('gear')).toEqual(testGearIds());
    for (const id of testGearIds()) expect(parseTestGearId(id)).not.toBeNull();
    expect(parseTestGearId('nope')).toBeNull();
    expect(parseTestGearId('armor:nope')).toBeNull();
    expect(parseTestGearId('accessory:el:fire')).toEqual({ kind: 'accessory', opt: 'el:fire' });
    expect(parseTestGearId('weapon')).toBeNull();
    const all = testGearAllIds().map((id) => parseTestGearId(id)!);
    expect(new Set(all.map((g) => g.kind))).toEqual(new Set(GEAR_ITEM_KINDS));
    expect(all.filter((g) => g.opt).length).toBe(ARMOR_TYPES.length + ACC_OPTIONS.length);
  });
  it('옵션 지정 장비는 그 옵션으로, 이름 장비가 아닌데 전설을 고르면 영웅 · 강화는 전설만', () => {
    const s = newTestSave(fid);
    s.shared.gear = { ...s.shared.gear, items: [], equipped: { weapon: null, armor: null, acc1: null, acc2: null, acc3: null } };
    expect(testGearGrade('armor:def', 'legendary')).toBe('epic');
    expect(testGearGrade('armor', 'rare')).toBe('rare');
    expect(testGearGrade('legend:lg-ouken', 'normal')).toBe('legendary');
    expect(createTestItem(s, { kind: 'gear', id: 'armor:dodge', count: 1, grade: 'rare', plus: 2 }, 1, rnd)).toBe(1);
    const it = s.shared.gear.items.at(-1)!;
    expect([it.kind, it.grade, it.opt, it.plus]).toEqual(['armor', 'rare', 'dodge', 0]);
    expect(createTestItem(s, { kind: 'gear', id: 'legend:lg-ouken', count: 1, grade: 'normal', plus: 2 }, 1, rnd)).toBe(1);
    expect(s.shared.gear.items.at(-1)!).toMatchObject({ grade: 'legendary', legend: 'lg-ouken', plus: 0 }); // C.681: 전설 강화 = 공통 효과 줄마다
    expect(s.shared.gear.items.at(-1)!.opts!.map((o) => o.up)).toEqual([2, 2, 2]);
  });
  it('[전부 한 개씩 받기]: 보관함 상한까지, 전설 이름 장비 먼저', () => {
    const s = newTestSave(fid);
    s.shared.gear = { ...s.shared.gear, items: [], equipped: { weapon: null, armor: null, acc1: null, acc2: null, acc3: null } };
    const n = createTestGearAll(s, { grade: 'epic', plus: 0 }, 1, rnd);
    expect(n).toBe(Math.min(testGearAllIds().length, BALANCE.provisional.gear.cap));
    expect(s.shared.gear.items.slice(0, GEAR_LEGENDS.length).map((g) => g.legend)).toEqual(GEAR_LEGENDS.map((l) => l.id));
  });
});

describe('112장 3 우라하라 물건', () => {
  it('품목 = 상인 물건 전부, 공짜로 효과만 (상인·골드·구매 기록 그대로)', () => {
    expect(testItemIds('wanderer')).toEqual(WANDERER_ITEMS.map((w) => w.id));
    const s = newTestSave(fid);
    s.shared.gear.items = [];
    const gold = s.shared.tradeCoins;
    const log = s.runLog.wanderer.length;
    expect(createTestItem(s, { kind: 'wanderer', id: 'w-gear-epic-armor-def', count: 1 }, 1, rnd)).toBe(1); // C.657: 우라하라 전설 장비 삭제(전설 = 제작으로만)
    expect(s.shared.gear.items.at(-1)!.grade).toBe('epic');
    expect(s.shared.tradeCoins).toBe(gold);
    expect(s.runLog.wanderer.length).toBe(log);
    expect(s.shared.wanderer.visit).toBeNull();
    expect(createTestItem(s, { kind: 'wanderer', id: 'nope', count: 1 })).toBe(0);
  });
});

describe('112장 2 불러오기', () => {
  it('우라하라: 단계 고르기 → 부르기 · 다시 뽑기 · 보내기 (런 로그 arrive·leave)', () => {
    const s = newTestSave(fid);
    expect(testRerollWanderer(s)).toBe(false);
    expect(testSendWanderer(s)).toBe(false);
    const v = testCallWanderer(s, TEST_WANDERER_TIERS + 5, 10, rnd);
    expect(v.tier).toBe(TEST_WANDERER_TIERS);
    expect(v.stock.length).toBe(BALANCE.provisional.wanderer.stockSize);
    expect(s.runLog.wanderer.at(-1)!.kind).toBe('arrive');
    v.stock[0]!.sold = true;
    expect(testRerollWanderer(s, rnd)).toBe(true);
    expect(s.shared.wanderer.visit!.stock.every((x) => !x.sold)).toBe(true);
    expect(testSendWanderer(s, 20)).toBe(true);
    expect(s.shared.wanderer.visit).toBeNull();
    expect(s.runLog.wanderer.at(-1)!.kind).toBe('leave');
  });
  it('돌봄 요청: 띄우기 · 걷기', () => {
    const s = newTestSave(fid);
    expect(testCallCare(s, 'sleep', 1000)).toBe(true);
    expect(s.nest.careRequest).toEqual({ action: 'sleep', until: 1000 + BALANCE.provisional.nest.careRequest.holdMinutes * 60_000 });
    expect(testClearCare(s, 1000)).toBe(true);
    expect(s.nest.careRequest).toBeNull();
    expect(testClearCare(s, 1000)).toBe(false);
  });
  it('대기 보상: 쌓기 → 받을 수 있다 · 비우기', () => {
    const s = newTestSave(fid);
    expect(testCallIdle(s, 4, 10 * 3_600_000)).toBe(true);
    expect(idleClaimable(s)).toBe(true);
    expect(testCallIdle(s, 0)).toBe(false);
    expect(testClearIdle(s)).toBe(true);
    expect(s.idlePending).toBeNull();
  });
  it('원정 이벤트 타일·바퀴 변이: 예약 → 다음 자유 원정 첫 빈 칸·1바퀴 변이, 입힌 뒤 비운다', () => {
    const ev = testEventTiles(fid);
    const mu = testMutations();
    expect(ev.length).toBeGreaterThan(0);
    expect(mu.length).toBeGreaterThan(0);
    expect(setTestExpeditionForce({ eventTile: 'nope', mutation: 'nope' })).toEqual({ eventTile: null, mutation: null });
    setTestExpeditionForce({ eventTile: ev[0]!, mutation: mu[0]! });
    const s = newTestSave(fid);
    const exp = createExpedition({ factionId: fid, seed: 7, hunger: 0, condition: 100, deck: [], risk: 0, build: s.build, evolution: s.evolution, tileVariants: true });
    const r = applyTestExpeditionForce(exp);
    expect(r).toEqual({ eventTile: ev[0], mutation: mu[0] });
    const cell = exp.slots.indexOf(ev[0]!);
    expect(cell).toBeGreaterThanOrEqual(1);
    expect(exp.wildCells).not.toContain(cell);
    expect(exp.mutation).toBe(mu[0]);
    expect(getTestExpeditionForce()).toEqual({ eventTile: null, mutation: null });
  });
});
