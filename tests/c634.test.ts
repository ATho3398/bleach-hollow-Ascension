// C.634 (GDD 6-12 v6.350): 획득 보상 바둑판 3차 — 남은 글 목록 곳(마스터 "목표 미리보기·수련 결과·타일 뽑기 등도 다음 패치로 이어서 바둑판으로")
// 전투 승리 창 수련권 · 튜토리얼 목표 보상(받기 전 미리보기 · 받은 보상) · 타일 뽑기 받은 타일 = 칸. 수련 결과 노력치 = 결산·탑과 같은 칩(물건이 아니라 칸 대신 칩)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { goalRewardSpecs } from '../src/ui/rewardItems';
import { uiSource } from './helpers/uiSource';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('목표 보상 칸 (순수)', () => {
  it('먹이(표·목록 둘 다)·골드·목표 영옥 → 칸, 0개는 뺀다', () => {
    expect(goalRewardSpecs({ food: { sushi: 2, roast: 0 }, gold: 34 }, 5)).toEqual([{ kind: 'food', id: 'sushi', n: 2 }, { kind: 'gold', n: 34 }, { kind: 'jade', n: 5 }]);
    expect(goalRewardSpecs({ food: [['snack', 1]] }, 0)).toEqual([{ kind: 'food', id: 'snack', n: 1 }]);
  });
});

describe('화면 연결 (코드)', () => {
  it('전투 승리 창: 얻은 것 = 바둑판 칸 (옛 \'수련권 +1\' 글 칩) — 모험·탑 둘 다', () => {
    const b = uiSource('battleView');
    expect(b).toContain('winRewards?: RewardItem[];');
    expect(b).toContain("const row = rewardGrid(opts.winRewards, { label: '얻은 것' });");
    const app = uiSource('app');
    expect(app).toContain("towerTicketDrop(f, s.seed) ? { winRewards: rewardItemsOf(faction, save, [{ kind: 'ticket', n: 1 }]) }");
    expect(app).not.toContain("winRewards: ['수련권 +1']");
  });
  it('튜토리얼 목표 상세: 보상 = 칸 (받기 전 = 미리보기, 받은 뒤 = 받은 보상)', () => {
    const g = src('src/ui/tutorialGoalsView.ts');
    expect(g).toContain('rewardGrid(rewardItemsOf(faction, save, goalRewardSpecs(def.reward, BALANCE.shop.tutorialJade)))');
    expect(g).not.toContain('`보상: ${rewardText(def.reward, faction)}');
  });
  it('타일 뽑기: 받은 타일 = 칸(말풍선에 보유 n장) — 옛 \'이름 → 가방 (보유 n장)\' 글', () => {
    const v = src('src/ui/guideView.ts');
    expect(v).toContain("rewardItemsOf(faction, null, [{ kind: 'tile', id: tileId, n: 1 }]).map((it) => ({ ...it, count: null, label: it.name, isNew: count === 1, have: `보유 ${count}장` }))");
    expect(v).not.toContain('→ 가방 (보유');
  });
  it('수련 결과: 노력치 = 결산·탑과 같은 칩 (글 줄 아님)', () => {
    const t = src('src/ui/trainingView.ts');
    expect(t).toContain('evChipRow(faction.id, { gains:');
    expect(t).not.toContain("labeled('노력치 ', evText(evStr))");
  });
  it('창 안 바둑판(확인 창·타일 뽑기)의 말풍선 = 그 창 층에 붙고 창 위 z — 창 뒤로 숨지 않음 (C.633 대기 보상·귀환 카드도)', () => {
    expect(src('src/ui/bha/rewardGrid.ts')).toContain("const host = wrap.closest<HTMLElement>('.bha-overlay, dialog') ?? getOverlayHost();");
    expect(src('src/ui/bha/rewards.css')).toContain('z-index: calc(var(--bha-z-modal) + 1);');
  });
});
