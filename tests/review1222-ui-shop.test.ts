// 코드 점검 2026-12-22 (docs/qa/code-review-1222.md): 확인 창 합계(G3)·잠긴 장신구(G4)·판매 수량(G6)·전투력(C9)·문구(T4)·취소 고리 누수(P1)
import { describe, expect, it } from 'vitest';
import { cancelHookCount, registerCancelHook, runCancelHooks } from '../src/ui/bha/shortcuts';
import { shopConfirmText } from '../src/ui/shopView';
import { autoEquipGear, equipGearItem, evItemLock } from '../src/inventory';
import { grantGear } from '../src/engine/gear';
import { getFaction } from '../src/data/factions';
import { sellEntry } from '../src/sell';
import { newSaveData, type SaveData } from '../src/game';

describe('상점 확인 창 (G3)', () => {
  it('여러 개면 개수와 합계', () => {
    const row = { name: '초기화권', price: 15, currency: 'jade', effect: '노력치 0', category: undefined } as never;
    expect(shopConfirmText(row, 5).title).toMatch(/초기화권 ×5 — .* 75$/);
    expect(shopConfirmText(row).title).toMatch(/초기화권 — .* 15$/);
  });
});

describe('잠긴 장신구 칸 (G4, GDD 10절)', () => {
  const acc = (s: SaveData) => grantGear(s.shared.gear, { kind: 'accessory', grade: 'normal', star: 1, stats: { spr: 3 } } as never, 0)!;
  it('해방 전에는 자동 착용·직접 착용 모두 안 끼운다, 열리면 끼운다', () => {
    const s = newSaveData('hollow', 0);
    s.shared.items = {};
    const it0 = acc(s);
    expect(autoEquipGear(s)).toBe(0);
    expect(equipGearItem(s, it0.uid, 'acc1')).toBeNull();
    s.shared.unlocks = { ...s.shared.unlocks, accessory: 1 };
    expect(autoEquipGear(s)).toBe(1);
  });
});

it('판매 수량이 숫자가 아니면 아무것도 안 바뀐다 (G6)', () => {
  const s = newSaveData('hollow', 0);
  s.shared.food.snack = 3;
  const gold = s.shared.tradeCoins;
  expect(sellEntry(s, getFaction('hollow'), 'food-snack', NaN, 'x').ok).toBe(false);
  expect(s.shared.tradeCoins).toBe(gold);
  expect(s.shared.food.snack).toBe(3);
});

it('노력치 품목 잠금 문구 = 종족의 거처 이름 (T4)', () => {
  for (const id of ['hollow', 'shinigami']) expect(evItemLock({ activeExpedition: {} as never, factionId: id })).toContain(getFaction(id).nestName);
});

describe('취소 고리 누수 (P1)', () => {
  it('화면을 오가도 떠난 화면의 고리가 쌓이지 않는다', async () => {
    const base = cancelHookCount();
    let prev: { on: boolean } | null = null;
    let cleaned = 0;
    for (let i = 0; i < 20; i++) {
      const page = { on: false };
      registerCancelHook(() => { if (!page.on) { cleaned++; return 'gone'; } return false; }, { button: true, alive: () => page.on });
      page.on = true; // 걸고 나서 붙는다
      await new Promise((r) => setTimeout(r, 1));
      prev = page;
      prev.on = false; // 떠남
    }
    expect(cancelHookCount() - base).toBe(1);
    expect(cleaned).toBe(19);
  });
  it('아직 안 붙은 화면·붙어 있는 화면은 그대로 두고, 취소는 전처럼 듣는다', async () => {
    const page = { on: false };
    let hit = 0;
    const off = registerCancelHook(() => { hit++; return true; }, { alive: () => page.on });
    registerCancelHook(() => 'gone');
    page.on = true;
    await new Promise((r) => setTimeout(r, 1));
    registerCancelHook(() => 'gone');
    expect(runCancelHooks(null)).toBe(true);
    expect(hit).toBe(1);
    off();
  });
});
