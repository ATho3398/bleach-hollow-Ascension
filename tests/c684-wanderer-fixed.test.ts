// C.684 (사용자 2026-12-07 "우라하라 남은 랜덤 품목은 추천대로 해"): 떠돌이 장비·희귀 타일·펫 알 = 정해진 품목 (무작위 상자 없음)
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { WANDERER_ITEMS } from '../src/data/shop';
import { wandererTierTable } from '../src/engine/wanderer';
import { newSaveData } from '../src/game';
import { buyWandererItem, wandererEffect, wandererItemName } from '../src/shop';

const H = getFaction('hollow');
const W = (id: string) => WANDERER_ITEMS.find((w) => w.id === id)!;

describe('정해진 장비·타일·펫', () => {
  it('옛 상자 품목 없음 · 장비 46(레어/영웅 × 방어구 5 + 장신구 18) · 타일·펫은 하나씩', () => {
    for (const id of ['w-gear-rare', 'w-gear-epic', 'w-rare-tile', 'w-pet-egg']) expect(WANDERER_ITEMS.find((w) => w.id === id)).toBeUndefined();
    expect(WANDERER_ITEMS.filter((w) => w.kind === 'gear')).toHaveLength(46);
    expect(WANDERER_ITEMS.filter((w) => w.kind === 'rareTile').every((w) => w.item)).toBe(true);
    expect(WANDERER_ITEMS.filter((w) => w.kind === 'pet').every((w) => w.item)).toBe(true);
    for (let t = 1; t <= 4; t++) expect(Object.values(wandererTierTable(t)).reduce((a, b) => a + b, 0)).toBeCloseTo(100, 5);
  });
  it('이름·효과 = 종류·옵션이 박힌 한 줄, 사면 그 장비(수치만 굴림)', () => {
    expect(wandererItemName(W('w-gear-rare-armor-def'), H)).toMatch(/^레어 물방 /);
    expect(wandererItemName(W('w-gear-epic-acc-atk'), H)).toMatch(/^영웅 힘 /);
    expect(wandererItemName(W('w-gear-rare-acc-atk'), H)).toMatch(/^힘 /); // 레어 품목의 장신구 = 일반 장신구(등급 글자 없음)
    expect(wandererEffect('w-gear-epic-acc-atk', H)).toBe(''); // C.687: 효과 줄 없음 (이름에 종류·옵션이 다 있다)
    expect(wandererItemName(W('w-pet-gold'), H)).toBe(`펫 알: ${H.petNames['pet-gold']}`);
    const s = newSaveData('hollow', 1);
    s.shared.tradeCoins = 1e5;
    s.shared.wanderer.visit = { at: 1, runId: 1, tier: 3, stock: [{ itemId: 'w-gear-rare-acc-el-fire', price: 300, sold: false }] };
    expect(buyWandererItem(s, H, 'w-gear-rare-acc-el-fire', 1, () => 0.5).ok).toBe(true);
    expect(s.shared.gear.items.at(-1)).toMatchObject({ kind: 'accessory', grade: 'normal', opt: 'el:fire' });
  });
});

describe('C.687 우라하라 화면 설명 줄 정리 (마스터 검수)', () => {
  it("'임시 품목' 칩 없음 · 상세 아래 등급 한 줄 없음 · 카드 한 줄 = 효과만(설계도는 없음)", async () => {
    const { readFileSync } = await import('node:fs');
    const v = readFileSync('src/ui/shopView.ts', 'utf8');
    expect(v).not.toContain("provisionalTag('임시 품목')");
    expect(v).toContain("have: shopUi.tab === 'wanderer' ? undefined");
    expect(v).toContain("desc: shopUi.tab === 'wanderer' ? (named ? '' : row.effect)");
  });
});
