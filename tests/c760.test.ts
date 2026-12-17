// C.760 (GDD v6.491, 사용자 2026-12-09 "반창고, 붕대, 회복약 얘네 다 그냥 마을에서 써도 되지 않나?? 쓸 수 있게 해. 그리고 헷갈리니까, 그냥 소형 회복약 중형 회복약 대형 회복약 으로 하자."):
// 회복 물건 4종 = 방(마을)에서도 쓴다 · 이름 소형/중형/대형 회복약(id 그대로)
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { newSaveData } from '../src/game';
import { HEAL_DYING_CAP_LOCK, HEAL_FULL_LOCK, HEAL_ITEM_IDS, consumableName, inventoryOf, useInventoryItem } from '../src/inventory';
import { getWandererItem } from '../src/data/shop';

const H = getFaction('hollow');
const S = getFaction('shinigami');

describe('C.760 이름 (id 그대로)', () => {
  it('heal-patch 소형 · battle-potion 중형 · heal-salve 대형 회복약 · w-hp-potion 치료제', () => {
    expect(HEAL_ITEM_IDS).toEqual(['heal-patch', 'battle-potion', 'heal-salve', 'w-hp-potion']);
    expect(HEAL_ITEM_IDS.map(consumableName)).toEqual(['소형 회복약', '중형 회복약', '대형 회복약', '치료제']);
    expect(['w-heal-patch', 'w-battle-potion', 'w-heal-salve'].map((id) => getWandererItem(id)?.name)).toEqual(['소형 회복약', '중형 회복약', '대형 회복약']);
  });
});

describe('C.760 방에서 회복 물건 쓰기', () => {
  it('두 종족 모두: 방 체력이 차고 1개 줄고 런 로그 item 기록', () => {
    for (const f of [H, S]) {
      const s = newSaveData(f.id, 1000);
      s.nest.hpFraction = 0.3;
      s.shared.items['heal-salve'] = 2;
      const r = useInventoryItem(s, f, 'heal-salve');
      expect(r).toMatchObject({ ok: true, detail: '체력 80%' });
      expect(s.nest.hpFraction).toBeCloseTo(0.8);
      expect(s.shared.items['heal-salve']).toBe(1);
      expect(s.runLog.homeHeals.at(-1)).toMatchObject({ kind: 'item', itemId: 'heal-salve', hpFrom: 0.3, hpTo: 0.8 });
    }
  });
  it('가득 넘지 않음: 90% 에서 중형(25%) → 100%', () => {
    const s = newSaveData('hollow', 1000);
    s.nest.hpFraction = 0.9;
    s.shared.items['battle-potion'] = 1;
    expect(useInventoryItem(s, H, 'battle-potion').ok).toBe(true);
    expect(s.nest.hpFraction).toBe(1);
  });
  it('체력 가득이면 쓰지 않고 안내만 — 물건 그대로', () => {
    const s = newSaveData('hollow', 1000);
    s.nest.hpFraction = 1;
    s.shared.items['heal-patch'] = 3;
    expect(inventoryOf(s, H).find((e) => e.id === 'heal-patch')!.lock).toBe(HEAL_FULL_LOCK);
    expect(useInventoryItem(s, H, 'heal-patch')).toEqual({ ok: false, reason: HEAL_FULL_LOCK });
    expect(s.shared.items['heal-patch']).toBe(3);
    expect(s.runLog.homeHeals.length).toBe(0);
  });
  it('빈사: 최대 체력 10% 상한 — 넘게 채우지 않고, 상한이면 안 씀', () => {
    const s = newSaveData('hollow', 1000);
    s.nest.collapsed = true;
    s.nest.hpFraction = 0.05;
    s.shared.items['w-hp-potion'] = 2;
    expect(useInventoryItem(s, H, 'w-hp-potion').ok).toBe(true);
    expect(s.nest.hpFraction).toBeCloseTo(0.1);
    expect(s.nest.collapsed).toBe(true); // 빈사는 구급상자로만 풀린다
    expect(s.shared.items['w-hp-potion']).toBe(1);
    expect(s.runLog.homeHeals.at(-1)).toMatchObject({ dying: true, hpTo: 0.1 });
    expect(HEAL_DYING_CAP_LOCK).toBe('빈사 중에는 체력 10%까지만 찹니다');
    expect(useInventoryItem(s, H, 'w-hp-potion')).toEqual({ ok: false, reason: HEAL_DYING_CAP_LOCK });
    expect(s.shared.items['w-hp-potion']).toBe(1);
  });
  it('사망·모험 중에는 방에서 안 씀 (모험 중 = 걷기 가방·전투 칸 규칙 그대로)', () => {
    const s = newSaveData('hollow', 1000);
    s.nest.hpFraction = 0.3;
    s.shared.items['heal-patch'] = 1;
    s.nest.dead = true;
    expect(useInventoryItem(s, H, 'heal-patch').ok).toBe(false);
    s.nest.dead = false;
    s.activeExpedition = {} as never;
    expect(useInventoryItem(s, H, 'heal-patch')).toEqual({ ok: false, reason: '모험 화면 [가방]에서 씁니다' });
    expect(s.shared.items['heal-patch']).toBe(1);
  });
});
