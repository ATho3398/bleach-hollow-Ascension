// C.651 (사용자 2026-12-05): 품목 설명 = 효과만 한 줄 · 약 "상태이상(빈사)를 해제한다" · 정화제 등 "광기/호로화 수치를 n 내린다"(종족 기본 이름 — 초월체 덮어쓴 이름 안 씀) ·
// 소모품 보유 상한 삭제(배지 '보유 n') · 구매 제한은 카드 왼쪽 위 'n/m'
import { readFileSync } from 'node:fs';
import { buyFromWanderer } from './helpers/wanderer';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { GOLD_ITEMS, WANDERER_ITEMS } from '../src/data/shop';
import { withKitRiskName } from '../src/engine/transcendKit';
import { newSaveData } from '../src/game';
import { consumableBrief, consumableText } from '../src/inventory';
import { goldRows, medicineText, storeConsumable, wandererEffect, wandererRows } from '../src/shop';
import { shopBlurb } from '../src/ui/shopView';

const T0 = Date.UTC(2026, 11, 5, 3);
const BANNED = /가방에 쌓이고|가방에서 쓴다|바퀴당 1번|아래로는 안|위로는 안 오른|개수 제한 없음|상한 없이 쌓인|수치는 안 오른|가방에서 사용/;

describe('C.651 품목 설명', () => {
  it('약 = 상태이상(이름)을/를 해제한다', () => {
    expect(medicineText('collapsed')).toBe('상태이상(빈사)를 해제합니다');
    expect(medicineText('weak')).toBe('상태이상(쇠약)을 해제합니다');
    expect(medicineText('tired')).toBe('상태이상(피곤)을 해제합니다');
  });
  for (const fid of ['hollow', 'shinigami']) {
    const base = getFaction(fid);
    it(`${fid}: 골드 품목 효과 줄에 쓰는 법·한계 말 없음, 정화제 = '${base.riskGaugeName} 수치를 n 내린다'`, () => {
      const s = newSaveData(fid, T0);
      s.shared.tradeCoins = 1e6;
      const rows = goldRows(s, base, T0);
      for (const r of rows) expect(r.effect, r.id).not.toMatch(BANNED);
      for (const w of WANDERER_ITEMS) expect(wandererEffect(w.id, base), w.id).not.toMatch(BANNED);
      expect(wandererEffect('w-calm', base)).toBe(`${base.riskGaugeName} 수치를 ${BALANCE.shop.calmRisk} 내립니다`); // C.664: 정화제 = 우라하라 전용
    });
    it(`${fid}: 초월체(아이젠) 게이지 이름이 바뀌어도 품목 설명은 종족 기본 이름`, () => {
      const kit = withKitRiskName(base, 'aizen');
      expect(kit.riskGaugeName).not.toBe(base.riskGaugeName);
      const s = newSaveData(fid, T0);
      expect(wandererRows(s, kit).length).toBe(0);
      expect(wandererEffect('w-calm', kit)).toContain(`${base.riskGaugeName} 수치를`);
      expect(consumableText('calm', kit)).toContain(`${base.riskGaugeName} 수치를`);
      expect(consumableBrief('calm', kit)).toContain(base.riskGaugeName);
      expect(shopBlurb({ id: 'calm' }, kit)).toBe(`${base.riskGaugeName} 수치를 내리는 약`);
      expect(wandererEffect('w-soul-elixir', kit)).toBe(`${base.riskGaugeName} 수치를 100 내립니다 · 컨디션 가득 · 상태이상(쇠약)을 해제합니다`);
    });
  }
  it('상점 약 칸 한 줄 = 무슨 상태를 푸는지', () => {
    const med = GOLD_ITEMS.find((g) => g.kind === 'medicine')!;
    expect(shopBlurb({ id: med.id }, getFaction('hollow'))).toMatch(/^상태이상\(.+\)[을를] 해제합니다$/);
  });
});

describe('C.651 소모품 보유 상한 없음', () => {
  it('balance 에 consumableCap 이 없고, 9개 넘게 사고 넣을 수 있다 · 배지 보유 n', () => {
    expect((BALANCE.provisional as Record<string, unknown>).inventory).toBeUndefined();
    const s = newSaveData('hollow', T0);
    s.shared.tradeCoins = 1e6;
    s.shared.items.calm = 20;
    expect(buyFromWanderer(s, getFaction('hollow'), 'calm', T0).ok).toBe(true);
    expect(s.shared.items.calm).toBe(21);
    expect(storeConsumable(s, 'calm', 5)).toBe(5);
    expect(goldRows(s, getFaction('hollow'), T0).find((r) => r.id === 'battle-haste')!.have).toBe('보유 0');
  });
  it('상점 카드: 설명 줄은 효과, 구매 제한은 왼쪽 위 n/m (bha- 클래스)', () => {
    const v = readFileSync('src/ui/shopView.ts', 'utf8');
    expect(v).toContain("'bha-itemcard__limit'");
    expect(v).not.toContain('개 구매 가능');
    expect(readFileSync('src/ui/bha/shop.css', 'utf8')).toContain('.bha-itemcard__limit');
  });
});
