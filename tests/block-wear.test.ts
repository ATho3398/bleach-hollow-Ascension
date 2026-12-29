// 가방 블록 탭 (GDD 8-3, 사용자 2026-12-29 A안 — 장비창과 같은 틀)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { TRAITS } from '../src/data/traits';
import { blockPowerInAttacks, equippedSkills, gainTrait, newBuild } from '../src/engine/absorb';
import { buildCombatParams } from '../src/engine/absorb';
import { syncFormMain } from '../src/engine/evolution';
import { BLANK_ID, blockPowerText, canPlace, placeTrait, traitNumberLines } from '../src/ui/buildPanel';
import { BOSS_TAB, ETC_TAB, inBlockTab, sharePercents, sortBlocks } from '../src/ui/blockWear';

const read = (p: string) => readFileSync(p, 'utf8');
const sum = (x: number[]) => Math.round(x.reduce((a, b) => a + b, 0) * 10) / 10;

describe('등장 % 합 = 100', () => {
  it('75 · 12.5 · 12.5 와 1/3 셋, 빈 블록 0%', () => {
    expect(sharePercents([0.75, 0.125, 0.125])).toEqual([75, 12.5, 12.5]);
    expect(sharePercents([1 / 3, 1 / 3, 1 / 3])).toEqual([33.4, 33.3, 33.3]);
    expect(sharePercents([0.6, 0, 0.2, 0.2])).toEqual([60, 0, 20, 20]);
    for (const xs of [[3, 5, 7, 9], [1, 1, 1, 4], [2, 3, 6, 0]]) {
      const t = xs.reduce((a, b) => a + b, 0);
      expect(sum(sharePercents(xs.map((x) => x / t)))).toBe(100);
    }
  });
});

describe('위력 = 강화까지 넣은 전투 값', () => {
  it('착용 블록 = 전투 블록 위력 × 강화 배율, 상세 창 줄도 같은 값', () => {
    const b = newBuild();
    for (const id of ['boss-forest-lord', 't-water-a']) gainTrait(b, id);
    b.enhance = { thunder: 40, water: 3 };
    for (const s of equippedSkills(b, 'hollow')) {
      expect(blockPowerInAttacks(b, s.id)).toBeCloseTo(s.powerInAttacks * s.powerMultiplier!);
      expect(traitNumberLines(getFaction('hollow'), b, s.id)[0]).toContain(`${blockPowerText(blockPowerInAttacks(b, s.id))}회분`);
    }
    expect(blockPowerInAttacks(b, 'boss-forest-lord')).toBeGreaterThan(7.5);
  });
  it('흐린 노멀 자리 = 기본 블록 위력, 노멀 메인 = 메인 블록 위력', () => {
    const b = newBuild();
    b.enhance = { normal: 5 };
    expect(blockPowerInAttacks(b, 't-normal-a')).toBeCloseTo(BALANCE.provisional.combat.basicBlockPowerInAttacks * buildCombatParams(b, 'hollow').basicAttackEnhance!);
    syncFormMain(b, 't4:normal:physical', 'hollow');
    const main = equippedSkills(b, 'hollow').find((s) => s.main)!;
    expect(blockPowerInAttacks(b, main.id)).toBeCloseTo(main.powerInAttacks * main.powerMultiplier!);
  });
});

describe('분류 탭 · 정렬', () => {
  it('두 종족 모든 블록이 전체 말고도 한 탭 이상에 보인다', () => {
    for (const f of ['hollow', 'shinigami']) {
      const tabs = [BOSS_TAB, ETC_TAB, ...getFaction(f).families.map((x) => x.id)];
      for (const id of [...TRAITS.filter((t) => t.kind === 'skill').map((t) => t.id), BLANK_ID]) {
        expect(inBlockTab(id, 'all')).toBe(true);
        expect(tabs.some((t) => inBlockTab(id, t)), id).toBe(true);
      }
    }
    expect(inBlockTab('t-poison', ETC_TAB)).toBe(true);
    expect(inBlockTab('boss-sand-maw', BOSS_TAB) && inBlockTab('boss-sand-maw', 'family-a')).toBe(true);
  });
  it('위력순 · 강화순 · 속성순', () => {
    const b = newBuild();
    b.enhance = { water: 2, earth: 1 };
    const ids = ['t-earth-a', 't-water-a', 'boss-forest-lord'];
    expect(sortBlocks(b, ids, 'power')[0]).toBe('boss-forest-lord');
    expect(sortBlocks(b, ids, 'enhance')).toEqual(['t-water-a', 't-earth-a', 'boss-forest-lord']);
    expect(sortBlocks(b, ids, 'element')).toHaveLength(3);
  });
});

describe('칸 · 틀', () => {
  it('메인 칸에는 못 놓고 서브 칸끼리는 자리를 바꾼다', () => {
    const b = newBuild();
    for (const id of ['t-water-a', 't-earth-b']) gainTrait(b, id, 'owned');
    syncFormMain(b, 't4:fire:physical', 'hollow');
    const at = (index: number) => ({ area: 'body' as const, index });
    expect(canPlace(b, at(0))).toBe(false);
    placeTrait(b, at(1), 't-water-a');
    placeTrait(b, at(2), 't-earth-b');
    placeTrait(b, at(2), 't-water-a', at(1));
    expect(b.slots.slice(1)).toEqual(['t-earth-b', 't-water-a', null]);
  });
  it('착용 화면 공용 부품을 쓰고 종족 분기·옛 낱말이 없다', () => {
    const src = read('src/ui/blockWear.ts');
    for (const part of ['wearSlot(', 'wearCard(', 'wearRight(', 'wearFoot(', 'wearDrag(', 'wearKeys(', 'pickWearSlot(']) expect(src).toContain(part);
    expect(src).not.toMatch(/faction(\.id)? === '/);
    expect(src).not.toMatch(/장착|끼우|더 있음/);
  });
  it('보스 카드 = 금색 테두리 + 분류 탭과 같은 낱말, 카드 4열 같은 크기', () => {
    const css = read('src/ui/bha/block-wear.css');
    expect(css).toMatch(/\.bha-blkcard\.is-boss \{ box-shadow: inset 0 0 0 var\(--bha-px, 1px\) var\(--bha-rare\); \}/);
    expect(css).toMatch(/\.bha-blkgrid \{[^}]*grid-auto-rows: calc\(\(100% - var\(--bha-sp-5\)\) \/ 2\)/);
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });
});
