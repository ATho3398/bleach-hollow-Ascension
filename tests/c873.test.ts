// C.873 ui:audit 남은 문제 정리 (main 1f0d8a6 전체 990화면 22건): 배치는 그대로, 잘림·넘침·스크롤만 고침
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const css = (f: string) => readFileSync(`src/ui/bha/${f}`, 'utf8');

describe('C.873 ui:audit 남은 문제', () => {
  it('고르기 창 목록은 창보다 길면 목록만 스크롤 (펫 공통 특성 얻기 16종)', () => {
    expect(css('screens-lcd.css')).toMatch(/\.bha-lcd \.bha-confirm\.bha-shoppick \.bha-shoppick__list \{ flex: 0 1 auto; min-height: 0; overflow-y: auto;[^}]*scrollbar-gutter: stable;/);
  });
  it('펫 일괄 강화 줄 = 위 맞춤 (효과 글 줄 수가 달라도 이름·버튼 자리 같음)', () => {
    expect(css('screens-lcd.css')).toMatch(/\.bha-petbulk__row \{[^}]*align-items: start;/);
  });
  it('아이템 창 아이콘 칸 블록 속성 로고는 36px 칸 안', () => {
    expect(css('shop.css')).toContain('.bha-itemmodal__icon .bha-sgart .bha-eldot { right: calc(-1 * var(--bha-sp-1)); }');
  });
  it('챕터 목록 줄 터치 24px · 막대 자리 고정 · 더 있음 띠', () => {
    const c = css('chapterMap.css');
    expect(c).toContain('.bha-chmap__chrow { min-height: var(--bha-sp-8); }');
    expect(c).toContain('.bha-chmap__chbox { scrollbar-gutter: stable; }');
    expect(readFileSync('src/ui/chapterMapView.ts', 'utf8')).toContain("box.lastElementChild?.classList.add('bha-more--sticky')");
  });
  it('칭호 도감 탭 줄은 열이 스크롤해도 제자리 (sticky top 0)', () => {
    expect(css('screens-lcd.css')).toContain('.bha-titles-page .bha-titles__tabs { position: sticky; top: 0;');
  });
  it('결과 요약 칸: 막대 자리 고정 · 띠 탓에만 넘치면 띠 숨김 · 첫 화면은 줄 경계에서 끝남', () => {
    expect(css('absorb-status.css')).toMatch(/\.bha-result__scroll \{[^}]*scrollbar-gutter: stable;/);
    const v = readFileSync('src/ui/resultView.ts', 'utf8');
    expect(v).toContain('requestAnimationFrame(fitFirst)');
    expect(v).toContain('if (scroller.scrollHeight <= scroller.clientHeight + 2) return;');
  });
  it('화이트리스트: 수련장 훈련 인형(적 안 고름)의 적 그림 0 크기만 뺀다 — 다른 화면은 그대로 문제', () => {
    const WL = require('../scripts/ui-audit/whitelist.cjs');
    const issue = { kind: '그림 사라짐', key: 'span.bha-foe__body|', path: 'bha-unit > bha-unit__fig > bha-foe > bha-foe__body' };
    expect(WL.match({ ...issue, state: '방 › 수련장 › 훈련 인형. 훈련 인형이나 도감에서 만난 적을 불러 마 › 공격함 › 창 닫기' })?.why).toMatch(/훈련 인형/);
    expect(WL.match({ ...issue, state: '대본 전투' })).toBeNull();
    expect(WL.match(issue)).toBeNull();
  });
});
