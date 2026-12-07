// C.676 (사용자 2026-12-07 "왜 각인석도 그렇고 랜덤박스를 파냐 걍 특정 각인석, 특정 책만 하나 팔아야지" · "걍 힘 노력치 +10(상한 이상 사용 불가) 이럼 되잖아"):
// 우라하라 노력치 책·각인석 = 정해진 품목 하나 · 품목 설명 = 효과 한 줄 + 괄호 제한
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { WANDERER_ITEMS } from '../src/data/shop';
import { rollWandererStock, wandererPrice } from '../src/engine/wanderer';
import { ENGRAVE_EFFECTS } from '../src/engine/weapon';
import { newSaveData } from '../src/game';
import { evItemText, inventoryOf } from '../src/inventory';
import { buyWandererItem, wandererEffect, wandererItemName, wandererRows } from '../src/shop';

const H = getFaction('hollow');

describe('우라하라 = 정해진 품목 (무작위 상자 없음)', () => {
  it('노력치 책 7종·각인석 6효과 × 3등급, 값 = 묶음 값, 칸마다 따로 굴림', () => {
    const books = WANDERER_ITEMS.filter((w) => w.kind === 'evBook');
    expect(books.map((w) => w.item)).toEqual(['ev-book-hp', 'ev-book-atk', 'ev-book-int', 'ev-book-def', 'ev-book-spr', 'ev-book-aspd', 'ev-book-bspd']);
    expect(new Set(books.map((w) => w.group))).toEqual(new Set(['w-ev-book']));
    const eg = WANDERER_ITEMS.filter((w) => w.kind === 'engrave');
    expect(eg).toHaveLength(ENGRAVE_EFFECTS.length * 3);
    expect(eg.every((w) => w.effect && w.group)).toBe(true);
    expect(wandererPrice('w-ev-book-atk')).toBe(wandererPrice('w-ev-book-hp'));
    // C.677: 칸마다 따로 굴림 — 같은 품목·같은 묶음 두 칸 가능(옛 '같은 묶음 두 칸 없음' 삭제)
    let dup = false;
    for (let seed = 0; seed < 200 && !dup; seed++) {
      let x = seed + 1;
      const st = rollWandererStock(4, () => { x = (x * 16807) % 2147483647; return x / 2147483647; });
      expect(st).toHaveLength(7);
      dup = new Set(st.map((s) => s.itemId)).size < st.length;
    }
    expect(dup).toBe(true);
  });
  it('이름·효과 = 그 책/각인석', () => {
    const atk = WANDERER_ITEMS.find((w) => w.id === 'w-ev-book-atk')!;
    expect(wandererItemName(atk, H)).toBe(H.evBookNames.atk);
    expect(wandererEffect('w-ev-book-atk', H)).toMatch(/^힘 노력치 \+\d+\(상한 이상 사용 불가\)$/);
    expect(wandererEffect('w-engrave-int-epic', H)).toMatch(/^지능 \+\d+$/);
    const s = newSaveData('hollow', 1);
    s.shared.tradeCoins = 1e5;
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 3, stock: [{ itemId: 'w-ev-book-atk', price: 1200, sold: false }] };
    expect(wandererRows(s, H)[0]!.name).toBe(H.evBookNames.atk);
    expect(buyWandererItem(s, H, 'w-ev-book-atk', 1).ok).toBe(true);
    expect(s.shared.items['ev-book-atk']).toBe(1);
  });
});

describe('품목 설명 = 효과 한 줄 + 괄호 제한', () => {
  it('가방 노력치 책 상세 = "힘 노력치 +10(상한 이상 사용 불가)" (쓰는 곳·되풀이 없음)', () => {
    expect(evItemText('ev-book-atk', H)).toMatch(/^힘 노력치 \+\d+\(상한 이상 사용 불가\)$/);
    const s = newSaveData('hollow', 1);
    s.shared.items['ev-book-atk'] = 2;
    const e = inventoryOf(s, H).find((x) => x.id === 'ev-book-atk')!;
    expect(e.detail).not.toMatch(/둥지|한 번에|→/);
  });
  it('우라하라 효과 줄에 화살표·쓰는 곳·무작위 나열 없음', () => {
    for (const w of WANDERER_ITEMS) expect(wandererEffect(w.id, H), w.id).not.toMatch(/→|가방 (장비 탭|기타)|무작위 —|에서 쓴다|등\)/);
  });
});
