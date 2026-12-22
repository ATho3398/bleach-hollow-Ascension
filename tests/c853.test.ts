import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.853 전설 장비 큰 그림 창 · 걷기 판 폭 고정 · 상태 창 위쪽 띠 · 속성 로고 기준선', () => {
  it('전설 장비 상세 창 = 큰 그림 창(hero), 고유 효과 칸은 틀 맨 위 전체 폭', () => {
    const v = read('src/ui/legendGearView.ts');
    expect(v).toMatch(/cls: 'bha-petmodal bha-legendmodal', hero: true/);
    expect(v).toContain('box.append(uniq, left, right);');
    const css = read('src/ui/bha/shop.css');
    expect(css).toContain('.bha-legendmodal .bha-itemmodal__art { box-shadow: 0 0 0 1px var(--bha-rare); }');
    expect(css).toContain('.bha-legendmodal .bha-lguniq { grid-column: 1 / -1;');
  });

  it('걷기 왼쪽 위 판: 폭 고정 · 폭주 블록 확률 문구 없음 · 슬롯 칸 = 머리 + 속성 표시 줄', () => {
    const v = uiSource('expeditionView');
    expect(v).not.toMatch(/riskBonus\(/);
    expect(v).toContain("el('div', 'bha-exp__slots bha-exp__slots--pane')");
    const css = read('src/ui/bha/walk-scene.css');
    expect(css).toContain('.bha-exp__chips .bha-meter--compact { grid-template-columns: auto minmax(40px, 1fr) minmax(0, auto); }');
    expect(css).toMatch(/\.bha-exp__slotdots \{[^}]*flex-wrap: nowrap;[^}]*overflow: hidden;/);
  });

  it('상태 창 오른쪽 칸 = 아래·위 화살표', () => {
    expect(uiSource('lcdScreens')).toContain('moreHint(rightScroll, rightScroll.parentElement);');
    expect(read('src/ui/bha/scrollArrows.ts')).toContain('coverHalfLines(box, a, side);'); // 위 끝에 걸친 줄도 덮는다
  });

  it('속성 로고 동그라미는 글자 크기를 0 으로 줄이지 않는다(글자와 기준선이 같다)', () => {
    const rule = read('src/ui/bha/components/components.css').split('\n').find((l) => l.startsWith('.bha-eldot--logo {'))!;
    expect(rule).toContain('color: transparent');
    expect(rule).not.toContain('font-size: 0');
  });
});
