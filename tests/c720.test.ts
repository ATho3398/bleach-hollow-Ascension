// C.720 검수 1208 고침 (GDD 6-2·5-5·14 v6.450): 결과 문장 '얻은 것은 모두 지킨다' 삭제 · 스테이지 결과 [둥지로] = 방 · 모험 준비 머리 = 스테이지·챕터 ·
// 챕터 선택 잠긴 어려움 = 흐림 + 알림 · 우라하라 [판매] = 보통 격자 · [사기] 옆 '더 있음' · 설정 머리 상태 줄 삭제 · 설명 글 삭제 · isStandalone · 테스트 챕터 잠금 풀기
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { endReasonText } from '../src/ui/labels';
import { FACTIONS } from '../src/data/factions';
import { chapterLockText } from '../src/ui/chapterMapView';
import { newTestSave, testClearChapters } from '../src/engine/testMode';
import { hardModeOpen, isChapterOpen, isStageOpen } from '../src/engine/adventure';
import { CHAPTERS } from '../src/data/adventure';

const read = (p: string) => readFileSync(p, 'utf8');
const REASONS = ['returned', 'forced-max-laps', 'battle-lost', 'exhausted', 'tutorial-clear', 'raid-clear', 'map-clear', 'abort', 'abandoned'] as const;

describe('C.720 #1 결과 화면 끝난 이유 문장', () => {
  it("어느 끝난 이유에도 '얻은 것은 모두 지킨다'·'얻은 것은 지키지만'이 없다 (튜토리얼 첫 모험 포함)", () => {
    for (const f of FACTIONS) {
      for (const r of REASONS) {
        const t = endReasonText(r, f);
        expect(t, `${f.id} ${r}`).not.toContain('얻은 것은 모두 지킵니다');
        expect(t, `${f.id} ${r}`).not.toContain('얻은 것은 지키지만');
      }
    }
  });
});

describe('C.720 #7 스테이지 결과 [둥지로] = 방', () => {
  it('결과 [둥지로] 뒤 챕터 맵으로 보내던 줄이 없다', () => {
    const app = read('src/ui/app.ts');
    expect(app).not.toContain("exp.outcome === 'returned' && save && !save.nest.collapsed && !save.nest.dead) chapterMapScreen(faction)");
  });
});

describe('C.720 #4 모험 준비 머리 = 스테이지 · 챕터 이름', () => {
  it('스테이지에서 들어오면 머리 = stageTitle(자유 모험/스토리 고르기 대신), 사냥터 칸 = 챕터 이름', () => {
    const v = read('src/ui/planView.ts');
    expect(v).toContain("const stageHead = h.stageTitle ? el('h2', 'bha-plan__title', h.stageTitle) : null;");
    expect(v).toContain('h.stageChapterName ?? groundName(');
    expect(read('src/ui/app.ts')).not.toContain("id: 'expedition-plan'"); // C.845: 모험 준비 화면 폐지(스토리·무한 모두 챕터 맵 창) — planView 는 남은 도우미
  });
});

describe('C.720 #5 챕터 선택 잠긴 어려움 = 흐림 + 알림 한 줄', () => {
  it('알림 문구: 일반 = 앞 챕터 보스, 어려움 = 같은 번호 일반 챕터', () => {
    expect(chapterLockText(2, 'normal')).toBe('1챕터 보스를 깨면 열립니다');
    expect(chapterLockText(1, 'hard')).toBe('일반 1챕터를 깨면 열립니다');
  });
  it('어려움 버튼은 disabled 대신 is-locked + aria-disabled + 누르면 알림', () => {
    const v = read('src/ui/chapterMapView.ts');
    expect(v).toContain("if (!open) { b.classList.add('is-locked'); b.setAttribute('aria-disabled', 'true'); }");
    expect(v).toContain('showToast({ eyebrow: DIFF_NAMES[m], title: chapterLockText(1, m) }');
    expect(v).not.toContain('disabled: !open, icon');
    expect(read('src/ui/bha/chapterMap.css')).toContain('.bha-chmap__modes .bha-btn.is-locked { opacity: 0.5; cursor: default; }');
  });
});

describe('C.720 #2·#3 우라하라', () => {
  it('큰 카드·가로 스크롤은 [사기] 탭만 — [판매] 탭은 보통 4열 격자', () => {
    const css = read('src/ui/bha/shop.css');
    expect(css).not.toMatch(/\.bha-shop\[data-shop="wanderer"\] \.bha-itemgrid/);
    expect(css).toContain('.bha-shop[data-shop="wanderer"][data-tab="wanderer"] .bha-itemgrid { grid-auto-flow: column;');
  });
  it("[사기] 탭 = 공용 '더 있음' 띠 가로판(▶)", () => {
    expect(read('src/ui/shopView.ts')).toContain("moreHint(grid, grid.parentElement, 'x')");
    const ui = read('src/ui/bha/itemUi.ts');
    expect(ui).toContain("if (axis === 'x') more.append('더 있음', icon('i-chevron-right'));");
    expect(ui).toContain('box.scrollWidth - box.clientWidth - box.scrollLeft <= 2');
  });
});

describe('C.720 #6 설정 머리 상태 줄', () => {
  it("'바꾼 설정이 있다 · 저장 안 됨' 줄이 없고 머리에 sub 가 없다 (탭 줄이 안 밀림)", () => {
    const v = read('src/ui/settingsView.ts');
    expect(v).not.toContain('바꾼 설정이 있습니다');
    expect(v).not.toContain('바꾼 뒤 저장합니다');
    expect(v).toContain("lcdHead({ title: '설정', aside })");
  });
});

describe('C.720 #8·#9 설명 글 삭제', () => {
  it('흐름 중 설명 줄', () => {
    expect(read('src/ui/absorbView.ts')).not.toContain('에게서 얻을 블록을 고릅니다');
    expect(read('src/ui/guideView.ts')).not.toContain('다음부터는 진짜');
    expect(read('src/ui/expeditionView.ts')).not.toContain('귀환은 휴식 칸에서만');
    expect(read('src/ui/expeditionView.ts')).not.toContain('기척으로 길을 고릅니다');
    expect(read('src/ui/labels.ts')).not.toContain('한 번 밟으면 사라집니다');
    expect(read('src/ui/app.ts')).not.toContain('이어하기로 다시 열 수 있습니다');
  });
  it('메뉴 설명 줄', () => {
    expect(read('src/ui/idleView.ts')).not.toContain('아직 한 바퀴를 다 돌지 못했습니다');
    expect(read('src/ui/idleView.ts')).not.toContain('body: idleRuleText()');
    expect(read('src/ui/rankView.ts')).not.toContain("el('p', 'bha-faint', rankStakeText(");
    expect(read('src/ui/trainingHallView.ts')).not.toContain("el('span', 'bha-thall__line'");
    expect(read('src/ui/hogyokuView.ts')).not.toContain('재료마다 따로 강화한다 ');
    expect(read('src/ui/buildPanel.ts')).not.toContain('하면 얻습니다');
    expect(read('src/ui/cloudView.ts')).not.toContain("el('p', 'bha-modal__body', GATE_TEXT.body)");
    expect(read('src/ui/slotView.ts')).not.toContain("el('p', 'bha-faint', t.help)");
    expect(read('src/ui/identityView.ts')).not.toContain('IDENTITY_LATER_LINE');
  });
  it("도움말·타일 안내에 옛 '타일 배치'·'길에 놓' 설명이 없다", () => {
    const guides = (JSON.parse(read('src/data/help/guides.json')) as { guides: Record<string, { body: string }[]> }).guides;
    for (const id of ['tile-intro', 'tile-draw']) for (const c of guides[id]!) {
      expect(c.body, id).not.toContain('[타일 배치] 탭'); // C.790: [타일 배치] = 모험 준비 버튼 이름(가져갈 타일 고르기)
      expect(c.body, id).not.toContain('길에 놓');
    }
    const screens = read('src/data/help/screens.json');
    expect(screens).not.toContain('가진 타일을 길에 놓은 뒤 출발합니다');
    expect(screens).not.toContain('가진 타일을 길 위의 칸에 놓아');
    expect(read('src/ui/app.ts')).toContain("run: chain(['tile-intro', 'tile-draw'])");
  });
});

describe('C.720 #10 isStandalone · 테스트 챕터 잠금 풀기', () => {
  it('testClearChapters(n): 1~n챕터 일반 클리어 → n+1챕터·어려움 열림, 0 = 모두 잠금', () => {
    const s = newTestSave('hollow', 0);
    expect(isChapterOpen(s.adventure, 2)).toBe(false);
    testClearChapters(s, 3);
    expect(isChapterOpen(s.adventure, 4)).toBe(true);
    expect(isChapterOpen(s.adventure, 5)).toBe(false);
    expect(hardModeOpen(s.adventure)).toBe(true);
    expect(isChapterOpen(s.adventure, 3, 'hard')).toBe(true);
    expect(s.adventure.chapterView).toBe(4);
    testClearChapters(s, CHAPTERS.length);
    for (const c of CHAPTERS) expect(isStageOpen(s.adventure, c.stages[c.stages.length - 1]!.id)).toBe(true);
    testClearChapters(s, 0);
    expect(isChapterOpen(s.adventure, 2)).toBe(false);
    expect(hardModeOpen(s.adventure)).toBe(false);
  });
  it('테스트 패널 [불러오기] 탭에 챕터 잠금 판', () => {
    expect(read('src/ui/testModePanel.ts')).toContain("panel({ title: '챕터 잠금'");
  });
});
