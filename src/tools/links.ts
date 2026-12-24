// 아직 툴 밖에 있는 도구 (C.978): 이펙트·종이인형은 탭에서 연다. 그림을 만드는 일(도트·코등이·스킬 아이콘·레이아웃 시안)은 맨 아래 작은 링크로 둔다.
import { el } from '../ui/bha/dom';
import type { ToolTab } from './ctx';

const GIT = 'https://github.com/atho3398/bleach-hollow-Ascension';
export function outLink(href: string, text: string, cls = 'bha-pt-link'): HTMLAnchorElement {
  const a = el('a', cls, text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function linkTab(id: string, name: string, about: string[], links: [string, string][]): ToolTab {
  return {
    id, name,
    mount(box) {
      const page = el('div', 'bha-pt-pub');
      const p = el('section', 'bha-pt-panel');
      const row = el('div', 'bha-pt-row');
      row.append(...links.map(([t, url]) => outLink(url, t, 'bha-btn bha-btn--primary')));
      p.append(el('h2', 'bha-pt-h2', name), ...about.map((t) => el('p', 'bha-pt-note', t)), row);
      page.append(p);
      box.append(page);
      return { show: () => undefined };
    },
  };
}
export const fxTab = linkTab('fx', '이펙트', ['전투 이펙트의 위치·크기·각도·때를 맞춥니다. 지금은 따로 된 화면에서 열립니다.', '여기서 고친 것은 [게임에 반영]에 안 나옵니다. 고친 뒤 AI 세션에 게임에 넣어 달라고 해 주세요.'], [['이펙트 툴 열기', 'https://claude.ai/artifact/8zYJY6nUzygqcDZGRG32to']]);
export const dollTab = linkTab('doll', '종이인형', ['몸의 관절·동작·부위 그림을 맞춥니다. 지금은 따로 된 화면에서 열립니다.', '여기서 고친 것은 [게임에 반영]에 안 나옵니다. 고친 뒤 AI 세션에 게임에 넣어 달라고 해 주세요.'], [['관절 편집기 열기', 'https://claude.ai/artifact/9GzByhNrUmxaZfn7tgYfP7'], ['시험 화면 열기', 'https://claude.ai/artifact/42DLdjssrAnZP1wFshLbvx']]);

export function footLinks(): HTMLElement {
  const f = el('footer', 'bha-pt-foot');
  f.append(el('span', '', '그림 만들기'), ...([
    ['도트 움직임', 'https://claude.ai/artifact/LEHraSHpkzcpCSfvfxyP4f'], ['도트 안내', `${GIT}/blob/main/docs/tools/pixel-art.md`], ['코등이', `${GIT}/blob/main/docs/tools/tsuba.md`],
    ['스킬 아이콘', `${GIT}/blob/main/docs/tools/skill-icons.md`], ['레이아웃 시안', `${GIT}/blob/main/docs/layouts/README.md`],
  ] as const).map(([t, u]) => outLink(u, t)));
  return f;
}
