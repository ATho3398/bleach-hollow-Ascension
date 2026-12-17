// C.909 검수490(docs/qa/qa-1217.md) 고칠 점 1·2·8·9·10: 구급상자 상점 판매 · 흡수 화면 보스 표기 · 튜토리얼 문구·하위 쪽 번호 · 상태 화면 모험 무대 · 1챕터 보스방 강적
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { SHOP_KIND_TABS } from '../src/data/shop';
import { buyShopItem, goldRows } from '../src/shop';
import { newSaveData } from '../src/game';
import { cureStatus } from '../src/engine/nest';
import { stageBossFoe, stageFoes } from '../src/data/adventure/maps';
import { getStage, storyPlaceLabel } from '../src/data/adventure';
import { getEnemy } from '../src/data/enemies';
import { createExpedition, playExpedition, stageGoalWon } from '../src/engine/expedition';
import { absorbFoeKindLabel } from '../src/ui/absorbView';
import { subStepLabel } from '../src/ui/tutorialOverlay';
import { TUTORIAL_LINES } from '../src/data/tutorial';

const H = 1_800_000_000_000;

describe('1번 구급상자 = 소모품 상점 약 탭 상시 판매 (두 종족)', () => {
  for (const fid of ['hollow', 'shinigami']) {
    it(`${fid}: 약 탭에 구급상자만, 골드로 사서 빈사를 푼다`, () => {
      const s = newSaveData(fid, 0);
      const f = getFaction(fid);
      expect(SHOP_KIND_TABS.consumable).toContain('medicine');
      const rows = goldRows(s, f);
      const cure = rows.find((r) => r.id === 'med-cure')!;
      expect(cure.price).toBe(BALANCE.provisional.nest.medicinePrices['med-cure']);
      for (const id of ['med-iv', 'med-energy', 'calm', 'wake']) expect(rows.some((r) => r.id === id), id).toBe(false);
      s.shared.tradeCoins = 10000; // C.915 ×25
      const have = s.shared.items['med-cure'] ?? 0;
      expect(buyShopItem(s, f, 'med-cure', H).ok).toBe(true);
      expect(s.shared.items['med-cure']).toBe(have + 1);
      s.nest.collapsed = true;
      expect(cureStatus(s.nest, 'collapsed')).toBe(true);
      expect(s.nest.collapsed).toBe(false);
    });
  }
  it('값 = 1챕터 한 판 골드(클리어 1-1 975 · 1-2 1200 — C.915 ×25) 1~2판 분량 (C.910)', () => {
    const p = BALANCE.provisional.nest.medicinePrices['med-cure']!;
    for (const runGold of [39 * 25, 48 * 25]) {
      expect(p / runGold).toBeGreaterThanOrEqual(1);
      expect(p / runGold).toBeLessThanOrEqual(2);
    }
  });
});

describe('2번 흡수 화면 적 칸 종류', () => {
  it('챕터 보스 = 보스, 강적 = 강적, 일반 = 일반', () => {
    expect(absorbFoeKindLabel({ enemyId: 'sand-maw', elite: true })).toBe('보스');
    expect(absorbFoeKindLabel({ enemyId: 'br-grand-fisher', elite: true })).toBe('보스');
    expect(absorbFoeKindLabel({ enemyId: 'thunder-heavy-seal', elite: true })).toBe('강적');
    expect(absorbFoeKindLabel({ enemyId: 'normal-basic', elite: false })).toBe('일반');
  });
});

describe('8번 튜토리얼', () => {
  it('4/8 카드가 막기 성공 뒤와 맞는 말(연달아 맞아서 없음, 네루 말투 ~유)', () => {
    const txt = JSON.stringify(TUTORIAL_LINES); // C.918: 대사 = lines.json
    expect(txt).not.toContain('강공격을 연달아 맞아서');
    expect(txt).toContain('막았는데도 강공격이 계속 몰아쳐서 체력이 얼마 안 남았어유!');
  });
  it('한 장 안에서 바뀌는 카드는 하위 번호', () => {
    expect(subStepLabel('회복 안내 3 / 5', 2, 3)).toBe('회복 안내 3-2 / 5');
    expect(subStepLabel('홈 안내 3 / 3', 1, 2)).toBe('홈 안내 3-1 / 3');
    expect(subStepLabel('회복 안내 1 / 5', 1, 1)).toBe('회복 안내 1 / 5');
  });
});

describe('9번 상태 화면 모험 무대 = 스토리 챕터', () => {
  it('마지막 스테이지 챕터, 없으면 1챕터 — 챕터 지도 띠와 같은 꼴', () => {
    expect(storyPlaceLabel(undefined)).toBe('웨코문도 1 · 사막숲');
    expect(storyPlaceLabel('1-3')).toBe('웨코문도 1 · 사막숲');
    expect(storyPlaceLabel('2-1')).toMatch(/ 2 · /);
  });
});

describe('10번 1챕터 보스방', () => {
  it('1~3화 보스방 = 서로 다른 그림 있는 강적(칸 강적과도 다름), 1-4 = 챕터 보스', () => {
    const ids = ['1-1', '1-2', '1-3'].map((id) => stageBossFoe(id)!);
    expect(new Set(ids).size).toBe(3);
    for (const [i, id] of ids.entries()) {
      expect(getEnemy(id).class).toBe('elite');
      expect(stageFoes(`1-${i + 1}`)).not.toContain(id);
    }
    expect(stageBossFoe('1-4')).toBeNull();
    expect(getStage('1-4')!.kind).toBe('boss');
  });
  it('보스방 강적을 이기면 스테이지 클리어 (1-1, 새 몸)', () => {
    const s = newSaveData('hollow', 0);
    const exp = createExpedition({ factionId: 'hollow', seed: 5000, runId: 1, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal' }, branch: { auto: true } });
    playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', absorbWanted: () => true });
    const last = exp.battles[exp.battles.length - 1]!;
    expect(last.enemyId).toBe(stageBossFoe('1-1'));
    expect(last.won).toBe(true);
    expect(stageGoalWon(exp)).toBe(true);
    expect(exp.endReason).toBe('map-clear');
  });
});

describe('C.910 보스방 강적 클리어 골드 = 옛 보스방 골드', () => {
  it('1-1 새 몸 클리어 골드 = 변경 전(아레나 보라스) 39 (C.917 드랍 골드 롤백)', () => {
    const s = newSaveData('hollow', 0);
    const exp = createExpedition({ factionId: 'hollow', seed: 5000, runId: 1, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal' }, branch: { auto: true } });
    playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', absorbWanted: () => true });
    expect(exp.endReason).toBe('map-clear');
    const last = exp.goldLoot!.at(-1)!.amount;
    expect(last).toBe(3); // C.917 롤백 · 보스방 강적 20 × 전투 보상 3 × gold 0.05 = 옛 보스 100 × 0.03
    expect((exp.goldLoot ?? []).reduce((a, g) => a + g.amount, 0)).toBe(39);
  });
});
