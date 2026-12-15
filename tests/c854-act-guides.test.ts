// C.854 (GDD 13-6·13-7 v6.568): 해금·타일 안내 = 따라 하기 · 뒤로 갔다 돌아와도 카드 자리 고정 · 대상 없는 화면에서 숨김
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GUIDES } from '../src/data/help';
import { FEATURE_IDS, UNLOCK_GUIDES } from '../src/engine/unlocks';
import { memoFits, targetLost, type PlacedMemo } from '../src/ui/tutorialOverlay';
import { prevExplainIndex } from '../src/ui/actGuide';
import { newSaveData, tileGuideSynthTile } from '../src/game';
import { BALANCE } from '../src/config/balance';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('C.854 카드 자리 기억 (뒤로·이전에서 튀지 않음)', () => {
  const m: PlacedMemo = { screen: 'room', vw: 844, vh: 390, target: { left: 100, top: 200, width: 80, height: 60 }, card: { left: 10, top: 20, width: 240 }, side: 'above', below: false, aside: false };
  it('같은 화면·크기·대상이면 그 자리', () => {
    expect(memoFits(m, 'room', 844, 390, { left: 101, top: 199, width: 80, height: 61 })).toBe(true);
  });
  it('화면 크기(회전)·화면·대상 자리가 바뀌면 새로 잰다', () => {
    expect(memoFits(m, 'room', 390, 844, m.target)).toBe(false);
    expect(memoFits(m, 'bag', 844, 390, m.target)).toBe(false);
    expect(memoFits(m, 'room', 844, 390, { left: 140, top: 200, width: 80, height: 60 })).toBe(false);
    expect(memoFits(undefined, 'room', 844, 390, m.target)).toBe(false);
  });
});

describe('C.854 대상을 잃으면 숨김', () => {
  it('대상을 본 뒤 사라지면 숨기고, 다시 보이면 푼다', () => {
    expect(targetLost(true, true, false, false)).toBe(true);
    expect(targetLost(true, true, true, false)).toBe(false);
  });
  it('처음부터 대상이 없던 카드·다시 보기·대상 없는 카드는 숨기지 않는다', () => {
    expect(targetLost(true, false, false, false)).toBe(false);
    expect(targetLost(true, true, false, true)).toBe(false);
    expect(targetLost(false, true, false, false)).toBe(false);
  });
});

describe('C.854 따라 하기 안내 데이터', () => {
  const acted = [...FEATURE_IDS.map((id) => UNLOCK_GUIDES[id]).filter((g) => g !== 'unlock-gear'), 'hogyoku-appear', 'hogyoku-resonance'] as const;
  it('해금·타일 안내는 첫 장이 실제 조작(가방·수련장·월드맵·붕옥을 직접 누름)', () => {
    for (const g of acted) {
      const first = GUIDES[g].find((sc) => sc.act);
      expect(first, g).toBeTruthy();
      expect(first!.stages!.length, g).toBeGreaterThanOrEqual(1);
      expect(first!.act!.done.startsWith('@'), g).toBe(true);
    }
  });
  it('설명 장도 실제 화면 대상에 붙는다 (대상 없는 설명 카드는 붕옥 두 번째 트랙 1장뿐)', () => {
    const loose = acted.flatMap((g) => GUIDES[g].filter((sc) => !sc.act && !(sc.stages?.length) && sc.targets.length === 0).map((sc) => `${g}/${sc.id}`));
    expect(loose).toEqual(['hogyoku-appear/track']);
  });
  it('타일 안내 = 가방 → [타일] → [합성] → 재료 → [합성] → 결과 → 가져가기', () => {
    expect(GUIDES['tile-intro'].map((x) => x.id)).toEqual(['tiles', 'kinds', 'synth', 'result', 'place']);
    const synth = GUIDES['tile-intro'][2]!;
    expect(synth.stages!.map((s) => s.targets[0])).toEqual(['@.bha-prop--chest', '@.bha-lcdpage__aside .bha-itemtab[data-tab="tiles"]', '@[data-sc="synth"]', '@.bha-tsynth__item[data-add="{synthTile}"]:not(.is-off)', '@[data-act="synth-go"]:not(:disabled)']);
    expect(synth.act!.done).toBe('@.bha-tsynth[data-synthed]');
    expect(read('src/ui/tileSynthView.ts')).toContain('layer.dataset.synthed = r.upgradedId');
  });
  it('[이전]은 따라 하기 장을 건너뛴 앞 설명 장', () => {
    expect(prevExplainIndex([true, false, true, false, false], 3)).toBe(1);
    expect(prevExplainIndex([true, false], 1)).toBe(-1);
  });
});

describe('C.854 타일 합성 따라 하기 재료 지급 (provisional)', () => {
  it('같은 타일 3장이 없으면 시작 타일과 같은 타일을 1번만 준다', () => {
    for (const fid of ['hollow', 'shinigami']) {
      const s = newSaveData(fid, 0);
      const t = tileGuideSynthTile(s)!;
      expect(t).toBeTruthy();
      expect(s.tiles.collection[t]).toBe(BALANCE.provisional.tileVariants.guideSynthGrant);
      s.tiles.collection[t] = 1;
      expect(tileGuideSynthTile(s)).toBe(t);
      expect(s.tiles.collection[t]).toBe(1); // 두 번째는 안 준다
    }
  });
  it('이미 3장 가진 타일이 있으면 주지 않고 그 타일을 쓴다', () => {
    const s = newSaveData('hollow', 0);
    const id = BALANCE.provisional.expedition.starterTiles[1]!;
    s.tiles.collection[id] = 3;
    expect(tileGuideSynthTile(s)).toBe(id);
    expect(s.help.guides['tile-synth-grant']).toBeUndefined();
  });
});

describe('C.891 조작을 마친 카드는 대상이 사라져도 숨기지 않는다 (GDD 13-5 v6.603)', () => {
  it('마지막 구급상자를 써 칸이 사라져도 결과 카드는 보인다', () => {
    expect(targetLost(true, true, false, false, true)).toBe(false);
    expect(targetLost(true, true, false, false, false)).toBe(true);
  });
});
