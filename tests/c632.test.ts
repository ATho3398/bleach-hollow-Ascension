// C.632 (GDD 6-12 v6.350): 공용 '획득 보상' 바둑판 — 얻은 물건은 글이 아니라 아이콘 바둑판(칸 = 그림 + 개수, 장비 = 등급 테두리), 칸 누르면 옆 말풍선 상세.
// 사용자 "그리고 보상창이든 모험 완료창이든, 이것처럼, 내가 얻은 템들 쫙 볼 수 있게 해. 택스트말고"
// 이번 패치 = 컴포넌트 + 보물 상자 · 모험 결산 · 특수던전(요일·보스전·토벌전) · 탑 결과. DOM 환경이 없어 화면은 코드 문자열·순수 함수로 본다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createExpedition } from '../src/engine/expedition';
import { rewardCountText, tipPlacement } from '../src/ui/bha/rewardGrid';
import { expeditionRewardSpecs, mergeRewardSpecs, specialRewardSpecs, towerRewardSpecs } from '../src/ui/rewardItems';
import { uiSource } from './helpers/uiSource';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const H = { id: 'hollow', families: {}, gearSlotNames: {} } as never;

describe('바둑판 (순수)', () => {
  it('개수 = 천 단위 쉼표', () => {
    expect(rewardCountText(3227)).toBe('3,227');
    expect(rewardCountText(5)).toBe('5');
  });
  it('말풍선 자리: 칸 오른쪽에 자리가 있으면 오른쪽, 없으면 왼쪽 · 위아래는 틀 안', () => {
    expect(tipPlacement({ left: 10, top: 20, width: 60, height: 60 }, { width: 200, height: 120 }, { width: 800, height: 380 })).toEqual({ left: 76, top: 20, side: 'right' });
    expect(tipPlacement({ left: 700, top: 300, width: 60, height: 60 }, { width: 200, height: 120 }, { width: 800, height: 380 })).toEqual({ left: 494, top: 260, side: 'left' });
  });
  it('같은 종류는 개수를 합치고(먹이·타일·재화), 장비·펫은 하나씩 · 0개는 뺀다', () => {
    expect(mergeRewardSpecs([{ kind: 'food', id: 'sushi', n: 1 }, { kind: 'gold', n: 0 }, { kind: 'food', id: 'sushi', n: 2 }, { kind: 'pet', id: 'pet-kon' }, { kind: 'pet', id: 'pet-kon' }]))
      .toEqual([{ kind: 'food', id: 'sushi', n: 3 }, { kind: 'pet', id: 'pet-kon' }, { kind: 'pet', id: 'pet-kon' }]);
  });
});

describe('결과 창마다 얻은 것 → 칸', () => {
  it('모험 결산: 지킨 골드·먹이·타일·영구 타일·장비·펫·수련권·출정품·각인석 (잃은 것은 칸이 아님)', () => {
    const e = createExpedition({ factionId: 'hollow', seed: 3, hunger: 10, condition: 100, deck: [] });
    Object.assign(e, { phase: 'ended', outcome: 'defeated', endReason: 'defeated', lap: 2 });
    e.goldLoot = [{ amount: 100, lap: 1 }];
    e.foodLoot = [{ food: 'sushi', lap: 1 }, { food: 'roast', lap: 2 }]; // 2바퀴 먹이 = 패배로 잃음
    e.acquired = [{ tileId: 'rest-a', lap: 1 }];
    e.permTile = 'env-training';
    e.petFinds = [{ petId: 'pet-kon', lap: 2 }];
    e.ticketFinds = [{ lap: 1, from: 'elite', enemyId: 'x' }];
    const kinds = expeditionRewardSpecs(e, H).map((s) => `${s.kind}${'id' in s ? `:${s.id}` : ''}`);
    expect(kinds).toContain('food:sushi');
    expect(kinds).not.toContain('food:roast');
    expect(kinds).toEqual(expect.arrayContaining(['tile:rest-a', 'tile:env-training', 'pet:pet-kon', 'ticket']));
  });
  it('특수던전·보스전·토벌전: 붕옥 재료·장비(가득이면 판 골드는 상세)·재료·제련석·골드', () => {
    expect(specialRewardSpecs({ gold: 50, materials: { shard: 2 }, gear: [{ kind: 'armor', grade: 'rare', star: 3, sold: 0 }], items: { 'mat-a': 1 }, refine: 4 }))
      .toEqual([{ kind: 'hogyoku', id: 'shard', n: 2 }, { kind: 'gear', gearKind: 'armor', grade: 'rare', legend: undefined, sold: 0 }, { kind: 'item', id: 'mat-a', n: 1 }, { kind: 'refine', n: 4 }, { kind: 'gold', n: 50 }]);
  });
  it('탑: 실제로 받은 것(첫 클리어 아니면 0) + 수련권', () => {
    expect(towerRewardSpecs({ gold: 30, food: ['hearty', 1], jade: 3, ticket: true })).toEqual([{ kind: 'gold', n: 30 }, { kind: 'food', id: 'hearty', n: 1 }, { kind: 'jade', n: 3 }, { kind: 'ticket', n: 1 }]);
    expect(towerRewardSpecs({ gold: 0, food: null, jade: 0, ticket: false })).toEqual([]);
  });
});

describe('화면 연결 (코드)', () => {
  it('말풍선 = 앱 덮개 층(잘리지 않게) · 다시 누름/밖 누름 = 닫힘 · 화면이 바뀌면 닫힘 · 칸 = 버튼(기기 커서)', () => {
    const g = src('src/ui/bha/rewardGrid.ts');
    expect(g).toContain("const host = wrap.closest<HTMLElement>('.bha-overlay, dialog') ?? getOverlayHost();"); // C.634: 창 안이면 그 창 층
    expect(g).toContain('cell.onclick = () => (openKey === it.key ? close() : open(it, cell));');
    expect(g).toContain("document.addEventListener('pointerdown', onOutside, true);");
    expect(g).toContain('if (!wrap.isConnected) close();');
    expect(g).toContain("const cell = el('button', `bha-rewards__cell");
  });
  it('모험 결산·특수던전·탑·보물 상자 = 같은 바둑판 (옛 글 줄 삭제)', () => {
    const r = src('src/ui/resultView.ts');
    expect(r).toContain("got.append(el('h3', 'bha-result__rewardsHead', '획득 보상'), rewardGrid(rewards");
    expect(r).not.toContain('function goldRow()');
    expect(r).not.toContain('function foodRow()');
    expect(uiSource('app')).toContain('rewardItemsOf(faction, save, expeditionRewardSpecs(exp, faction))');
    const sp = src('src/ui/specialDungeonView.ts');
    expect(sp).toContain("panel({ title: '획득 보상' }, rewardGrid(rewardItemsOf(faction, save, specialRewardSpecs(res))");
    expect(sp).not.toContain('won ? specialRewardText(res, faction)');
    const t = src('src/ui/towerView.ts');
    expect(t).toContain("[panel({ title: '획득 보상' }, rewardGrid(got))]");
    expect(t).not.toContain("value: '수련권 +1'");
    expect(uiSource('app')).toContain('rewardItemsOf(faction, save, towerRewardSpecs(res))');
    expect(uiSource('expeditionView')).toContain('body.append(rewardGrid(');
  });
  it('bha 토큰만 (새 색 없음) · 등급 색 = 가방 카드와 같은 토큰', () => {
    const css = src('src/ui/bha/rewards.css');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i);
    expect(css).toContain('.bha-rewards__cell.is-grade-epic { border-color: var(--bha-seal); }');
    expect(src('src/main.ts')).toContain("import './ui/bha/rewards.css';");
  });
});
