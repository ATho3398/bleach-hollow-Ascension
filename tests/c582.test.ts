// C.582 (GDD 8-1 v6.266 — 사용자 2026-11-30 "노력치 초기화권. 노력치 -1짜리, -10짜리 만들고 사용할 때, 게이지랑 숫자 입력 중 선택해서 한번에 여러개 사용할 수 있게 하자.
// 그리고 노력치 책도 하나 만들고. 이름 뭐 적당히 @@의 서, @@의 책 이런식으로 지어봐."): 노력치 초기화권(−1·−10)·노력치 책 7종. 수치 전부 provisional(balance evItems)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { STAT_IDS } from '../src/data/schema';
import { applyEvItem, EV_BOOK_IDS, EV_ITEM_IDS, evItemMaxUse, evItemOf, evRaisable, rollEvBook } from '../src/engine/evItems';
import { evCapsOf, evCounted } from '../src/engine/evolution/evolution';
import { migrateSave, newSaveData, settleSpecialRun, type SaveData } from '../src/game';
import { evItemName, evItemPreview, inventoryOf, useEvItems } from '../src/inventory';
import { buyShopItem, buyWandererItem, goldRows } from '../src/shop';
import type { CombatState } from '../src/engine/combat';

const EX = BALANCE.provisional.evItems;
const hollow = getFaction('hollow');
const shini = getFaction('shinigami');
const fake = (won: boolean): CombatState => ({ status: won ? 'won' : 'lost', lossReason: won ? null : 'hp', tick: 100, enemy: { def: { id: 'e1' } }, player: { hp: 50, maxHp: 100 }, params: { playerStartHpFraction: 1 } } as unknown as CombatState);

/** 힘 노력치 25 중 상한 밖 몫 5 (센 노력치 20) · 계승 힘 3 */
function seed(): SaveData {
  const s = newSaveData('hollow', 1);
  s.evolution.ev.atk = 25;
  s.evolution.evFree = { ...s.evolution.ev, ...Object.fromEntries(STAT_IDS.map((k) => [k, 0])), atk: 5 };
  s.evolution.carry = { ...Object.fromEntries(STAT_IDS.map((k) => [k, 0])), atk: 3 } as SaveData['evolution']['carry'];
  return s;
}

describe('품목·이름 (가칭 — 종족마다 다른 이름은 종족 설정 evBookNames)', () => {
  it('초기화권 −1·−10 + 책 7종(능력치마다 1종)', () => {
    expect(EV_ITEM_IDS).toEqual(['ev-reset-1', 'ev-reset-10', 'ev-reset-all', 'trait-reset', ...STAT_IDS.map((s) => `ev-book-${s}`)]);
    expect(EV_BOOK_IDS).toHaveLength(7);
    expect(evItemOf('ev-reset-1')).toMatchObject({ kind: 'reset', step: 1 });
    expect(evItemOf('ev-reset-10')).toMatchObject({ kind: 'reset', step: 10 });
    expect(evItemOf('ev-book-def')).toMatchObject({ kind: 'book', stat: 'def', step: EX.bookEv });
    expect(EX.bookEv).toBe(10);
  });
  it('책 이름: 체력 생명·힘 괴력·지능 허섬/귀도·방어 강피/단공·정신력 영압·공격속도 향전/순보·블록속도 영자 의 서', () => {
    const h = STAT_IDS.map((s) => evItemName(`ev-book-${s}`, hollow));
    const k = STAT_IDS.map((s) => evItemName(`ev-book-${s}`, shini));
    expect(h).toEqual(['생명의 서', '괴력의 서', '허섬의 서', '강피의 서', '영압의 서', '향전의 서', '영자의 서']);
    expect(k).toEqual(['생명의 서', '괴력의 서', '귀도의 서', '단공의 서', '영압의 서', '순보의 서', '영자의 서']);
    expect(evItemName('ev-reset-10', hollow)).toBe('노력치 초기화권 (−10)');
  });
  it('종족 분기 하드코딩 없음 — 엔진·화면 파일에 종족 id 비교가 없다', () => {
    for (const f of ['src/engine/evItems.ts', 'src/ui/evItemDialog.ts']) expect(readFileSync(f, 'utf8')).not.toMatch(/'hollow'|'shinigami'/);
  });
});

describe('① 초기화권: 고른 능력치 노력치를 깎는다 (0 아래 X · 상한 밖 몫·계승분은 안 깎음)', () => {
  it('최대 = 가진 수와 깎을 수 있는 만큼(올림) 중 작은 것 — 센 노력치 20: −10 은 2장, −1 은 20장', () => {
    const s = seed();
    expect(evCounted(s.evolution).atk).toBe(20);
    expect(evItemMaxUse(s.evolution, 'ev-reset-10', 'atk', 5)).toBe(2);
    expect(evItemMaxUse(s.evolution, 'ev-reset-1', 'atk', 50)).toBe(20);
    expect(evItemMaxUse(s.evolution, 'ev-reset-1', 'atk', 3)).toBe(3);
    expect(evItemMaxUse(s.evolution, 'ev-reset-1', 'def', 3)).toBe(0); // 깎을 것이 없음
  });
  it('여러 장 한 번에: −10 ×2 → 힘 노력치 25 → 5(상한 밖 몫만 남음) · 계승 그대로 · 0 아래로 안 감', () => {
    const s = seed();
    expect(applyEvItem(s.evolution, 'ev-reset-10', 'atk', 2)).toBe(-20);
    expect(s.evolution.ev.atk).toBe(5);
    expect(s.evolution.evFree?.atk).toBe(5);
    expect(s.evolution.carry?.atk).toBe(3);
    const t = seed();
    expect(applyEvItem(t.evolution, 'ev-reset-10', 'atk', 9)).toBe(-20); // 넘게 써도 센 노력치까지만
  });
});

describe('② 책: 그 능력치 노력치 +10 (상한을 넘겨서는 안 오름 · 흡수 배율 없음)', () => {
  it('상한까지 남은 칸 = 최대 권수(올림), 마지막 권은 상한에서 멈춘다', () => {
    const s = newSaveData('hollow', 1);
    const cap = evCapsOf(s.evolution);
    s.evolution.ev.hp = cap.perStatOf.hp - 13;
    expect(evRaisable(s.evolution, 'hp')).toBe(13);
    expect(evItemMaxUse(s.evolution, 'ev-book-hp', 'atk', 9)).toBe(2); // 고른 능력치 무시 — 책은 그 능력치
    expect(applyEvItem(s.evolution, 'ev-book-hp', 'atk', 2)).toBe(13);
    expect(s.evolution.ev.hp).toBe(cap.perStatOf.hp);
    expect(evItemMaxUse(s.evolution, 'ev-book-hp', 'hp', 9)).toBe(0);
  });
  it('총 상한도 지킨다', () => {
    const s = newSaveData('hollow', 1);
    const cap = evCapsOf(s.evolution);
    s.evolution.ev.atk = Math.min(cap.perStatOf.atk, cap.total - 4);
    s.evolution.ev.def = cap.total - s.evolution.ev.atk - 4;
    expect(evRaisable(s.evolution, 'spr')).toBe(4);
  });
});

describe('사용 (둥지 가방에서만) · 미리보기 · 런 로그', () => {
  it('미리보기 = 쓰기 전·후 노력치·능력치 · 최대 · 개수는 최대로 자름', () => {
    const s = seed();
    s.shared.items['ev-reset-1'] = 7;
    const p = evItemPreview(s, 'ev-reset-1', 'atk', 99);
    expect(p).toMatchObject({ max: 7, count: 7, delta: -7, evBefore: 25, evAfter: 18 });
    expect(p.statAfter).toBeLessThan(p.statBefore);
    expect(s.evolution.ev.atk).toBe(25); // 미리보기는 세이브를 안 바꾼다
  });
  it('쓰면 가방에서 빠지고 런 로그 evItems 에 남는다', () => {
    const s = seed();
    s.shared.items['ev-reset-10'] = 3;
    const r = useEvItems(s, 'ev-reset-10', 'atk', 2, 1000);
    expect(r).toEqual({ ok: true, delta: -20, count: 2 });
    expect(s.shared.items['ev-reset-10']).toBe(1);
    expect(s.runLog.evItems).toEqual([{ at: 1000, factionId: 'hollow', kind: 'use', itemId: 'ev-reset-10', stat: 'atk', count: 2, delta: -20, before: 25 }]);
  });
  it('최대보다 많이·0개·원정 중엔 못 쓰고 아무것도 안 바뀐다', () => {
    const s = seed();
    s.shared.items['ev-reset-10'] = 3;
    expect(useEvItems(s, 'ev-reset-10', 'atk', 3).ok).toBe(false);
    expect(useEvItems(s, 'ev-reset-10', 'atk', 0).ok).toBe(false);
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(useEvItems(s, 'ev-reset-10', 'atk', 1)).toMatchObject({ ok: false });
    expect(s.shared.items['ev-reset-10']).toBe(3);
    expect(s.evolution.ev.atk).toBe(25);
    expect(s.runLog.evItems ?? []).toEqual([]);
  });
  it('가방 기타 칸: 가진 노력치 품목 = [사용] 카드, 원정 중 잠김', () => {
    const s = seed();
    s.shared.items['ev-book-spr'] = 2;
    s.shared.items['ev-reset-1'] = 1;
    const etc = inventoryOf(s, hollow).filter((e) => e.id.startsWith('ev-'));
    expect(etc.map((e) => [e.id, e.category, e.action, e.count, e.lock])).toEqual([['ev-reset-1', 'etc', 'use', 1, null], ['ev-book-spr', 'etc', 'use', 2, null]]);
    expect(etc[1]!.name).toBe('영압의 서');
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(inventoryOf(s, hollow).find((e) => e.id === 'ev-book-spr')!.lock).not.toBeNull();
  });
  it('세이브를 다시 읽어도 가방 노력치 품목·기록이 남는다 (형식 그대로 — 선택 필드)', () => {
    const s = seed();
    s.shared.items['ev-book-hp'] = 4;
    s.shared.items['ev-reset-10'] = 2;
    useEvItems(s, 'ev-reset-10', 'atk', 1, 5);
    const back = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(back.shared.items['ev-book-hp']).toBe(4);
    expect(back.shared.items['ev-reset-10']).toBe(1);
    expect(back.runLog.evItems).toHaveLength(1);
  });
});

describe('얻는 곳 (provisional)', () => {
  it('초기화권 = 우라하라 전용 −1 1250골드 · −10 10000골드(C.915 ×25 — 아래 방문 재고 값은 테스트 고정) (C.662: 소모품 상점 기타 탭에서 뺌), 사면 가방에 쌓인다', () => {
    const s = newSaveData('hollow', 1);
    s.shared.tradeCoins = 1000;
    const rows = goldRows(s, hollow);
    expect(rows.find((r) => r.id.startsWith('ev-reset'))).toBeUndefined();
    expect(buyShopItem(s, hollow, 'ev-reset-1').ok).toBe(false);
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 1, stock: [{ itemId: 'w-ev-reset-10', price: 400, sold: false }, { itemId: 'w-ev-reset-1', price: 50, sold: false }] };
    expect(buyWandererItem(s, hollow, 'w-ev-reset-10', 1).ok).toBe(true);
    expect(buyWandererItem(s, hollow, 'w-ev-reset-1', 1).ok).toBe(true);
    expect(s.shared.items).toMatchObject({ 'ev-reset-10': 1, 'ev-reset-1': 1 });
    expect(s.shared.tradeCoins).toBe(550);
    expect(s.runLog.wanderer.map((p) => p.itemId)).toEqual(['w-ev-reset-10', 'w-ev-reset-1']);
  });
  it('우라하라 = 정해진 노력치 책 1권(C.676 — 무작위 상자 대신 칸마다 특정 책, 비쌈) → 가방 + 런 로그 gain', () => {
    const s = newSaveData('hollow', 1);
    s.shared.tradeCoins = 125000; // C.915 ×25
    const price = BALANCE.provisional.wanderer.items['w-ev-book']!.price;
    expect(price).toBeGreaterThanOrEqual(1000);
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 3, stock: [{ itemId: 'w-ev-book-atk', price, sold: false }] } as SaveData['shared']['wanderer']['visit'];
    const r = buyWandererItem(s, hollow, 'w-ev-book-atk', 7, () => 0.5);
    expect(r.ok).toBe(true);
    const got = EV_BOOK_IDS.filter((id) => (s.shared.items[id] ?? 0) > 0);
    expect(got).toEqual(['ev-book-atk']);
    expect(s.runLog.evItems).toEqual([{ at: 7, factionId: 'hollow', kind: 'gain', itemId: 'ev-book-atk', source: 'wanderer', count: 1 }]);
  });
  it('책 = 보스전·토벌전 승리 보상에서 가끔 (지면 없음)', () => {
    expect(rollEvBook('bossRush', () => 0.99)).toBeNull();
    expect(rollEvBook('raid', () => 0)).toMatch(/^ev-book-/);
    let books = 0;
    const N = 300;
    for (let i = 0; i < N; i++) {
      const s = newSaveData('hollow', 1);
      const out = settleSpecialRun(s, { mode: 'boss', target: 'br-grand-fisher', bossId: 'br-grand-fisher', star: 1, battles: [fake(true)], total: 1, quit: false }, 1_700_000_000_000 + i * 7919);
      const ids = Object.keys(out.items).filter((id) => id.startsWith('ev-book-'));
      books += ids.length;
      if (ids.length) expect(s.runLog.evItems?.[0]).toMatchObject({ kind: 'gain', source: 'bossRush' });
    }
    expect(books / N).toBeGreaterThan(EX.drops.bossRush * 0.4);
    expect(books / N).toBeLessThan(EX.drops.bossRush * 2);
    const lost = newSaveData('hollow', 1);
    expect(Object.keys(settleSpecialRun(lost, { mode: 'boss', target: 'br-grand-fisher', bossId: 'br-grand-fisher', star: 1, battles: [fake(false)], total: 1, quit: false }, 5).items)).toEqual([]);
  });
});
