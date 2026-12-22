import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.319 걷기 왼쪽 위 = C.281 능력치 상태창 (GDD 197장 3)', () => {
  const view = uiSource('expeditionView');
  const css = read('src/ui/bha/walk-scene.css');

  it('판 = 사냥터(폭주·강적 칩) · 막대 줄 · 슬롯 줄 (C.281 순서 — 옛 스토리 목표 칩은 C.734 삭제), 아이콘은 C.281 그림', () => {
    expect(view).toContain('chips.append(where, meters, makeSlotsPane());'); // C.853: 판 슬롯 칸 = 머리 한 줄 + 속성 표시 한 줄
    expect(view).toContain('where.append(frenzyChip, aheadChip);');
    expect(view).toContain('keepOldIcons(chips);');
    expect(view).not.toContain('bha-exp__plate');
    expect(view).not.toContain('bha-exp__warn');
  });

  it('막대 줄 = 바퀴 · 배부름 · 컨디션(+공허) · 리스크 게이지 — 이름은 종족 설정, 체력은 발밑 막대에만', () => {
    const block = view.slice(view.indexOf('meters.replaceChildren('), view.indexOf('const hpPct'));
    expect(block).toContain("kind: 'sp', label: '바퀴'");
    expect(block).toContain('label: faction.fullnessName');
    expect(block).toContain("kind: 'cond', label: '컨디션'");
    expect(block).toContain('label: faction.riskGaugeName');
    expect(block).not.toContain("kind: 'player'");
    expect(view).toContain("const hpBox = el('div', 'bha-exp__hp');");
    expect(view).not.toMatch(/faction\.id === '(hollow|shinigami)'/);
  });

  it('판 CSS = C.281 값(폭 180px 고정 C.853 · 여백 sp-3/sp-4 · 모서리 r-md), 배경은 토큰만', () => {
    const rule = css.slice(css.indexOf('.bha-exp__chips {'), css.indexOf('}', css.indexOf('.bha-exp__chips {')));
    expect(rule).toContain('width: 180px; overflow: hidden;');
    expect(rule).toContain('padding: var(--bha-sp-3) var(--bha-sp-4)');
    expect(rule).toContain('border-radius: var(--bha-r-md); background: var(--bha-scene-box)');
    expect(rule).not.toMatch(/rgb\(|#[0-9a-fA-F]{3,6}/);
    expect(css).toContain('.bha-exp__chips .bha-meter--compact .bha-meter__track { height: 6px; }');
  });
});

describe('C.321 판 안 색 = C.281 밝기 (GDD 197장 3 보충)', () => {
  const css = read('src/ui/bha/walk-scene.css');
  const old = read('src/ui/bha/battle-c281.css');
  it('진행·배부름·컨디션·리스크 색을 판 안에서만 C.281 값(battle-c281.css 와 같은 값)으로', () => {
    for (const k of ['--bha-sp', '--bha-hunger', '--bha-cond', '--bha-risk']) {
      const v = old.match(new RegExp(`${k}:(#[0-9a-f]{6})`))![1];
      expect(css).toContain(`${k}: ${v};`);
    }
    expect(css).toMatch(/:root\[data-bha-theme="shinigami"\] \.bha-exp__chips \{ --bha-text-1: #e6ebf3;/);
    expect(css).toContain('.bha-exp__chips .bha-meter__track { border-radius: var(--bha-r-pill);');
  });
});
