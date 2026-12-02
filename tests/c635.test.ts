// C.635: 확인 창 넘침 고침 — 대기 보상 창(바둑판 + 글 줄)이 창 높이를 넘어 [닫기][받기]가 창 밖으로 잘리던 것 (마스터 C.633 캡처 04 지적).
// 확인 창 내용 칸(content)은 줄어들며 스크롤, 제목·버튼 줄은 늘 보인다 — 바둑판이 든 다른 확인 창(귀환·실패 카드·타일 뽑기)도 같은 규칙
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('확인 창 내용 칸 = 스크롤, 버튼 줄은 늘 보인다', () => {
  it('confirmDialog 내용 칸에 bha-modal__content · CSS = 줄어들며 스크롤(제목·버튼 줄은 flex: none 그대로)', () => {
    expect(src('src/ui/confirmDialog.ts')).toContain("o.content.classList.add('bha-modal__content');");
    const css = src('src/ui/bha/components/components.css');
    expect(css).toContain('.bha-modal > .bha-modal__content:not(.bha-modal__title) { flex: 0 1 auto; min-height: 0; overflow-y: auto;');
    expect(css).toMatch(/\.bha-modal__actions:where\(:not\(\.bha-root \*\)\) \{ flex: none;/);
  });
  it('대기 보상 글 줄은 한 줄로 묶는다 (진화 걸음 · 노력치 · 장비 · 자동 모험)', () => {
    expect(src('src/ui/idleView.ts')).toContain("if (rest.length) ul.append(el('li', '', rest.join(' · ')));");
  });
});
