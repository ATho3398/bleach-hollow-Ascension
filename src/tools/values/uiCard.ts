// 화면 글 카드 (C.979, GDD 17-5): 원래 글과 바꿀 글을 나란히. 같은 글이 여러 곳이면 '모두 바꾸기 / 한 곳만'.
import { button, el } from '../../ui/bha/dom';
import type { ToolCtx } from '../ctx';
import type { Item } from './catalog';
import { checkValue } from './rules';
import { placeNames } from './uiTexts';
import { issueLine } from './view';

const HOLES: readonly [RegExp, string][] = [
  [/\{숫자\d*'*\}/, '{숫자} = 게임이 채우는 숫자'], [/\{이름\d*'*\}/, '{이름} = 게임이 채우는 이름'], [/\{글\d*'*\}/, '{글} = 상황마다 바뀌는 글'], [/\{조사\d*'*\}/, '{조사} = 앞말에 맞춰 바뀌는 을/를 같은 글자. 앞말 바로 뒤에 두세요'],
];

export function uiCard(it: Item, ctx: ToolCtx, after: () => void): HTMLElement {
  const { draft } = ctx;
  const base = it.leaves[0]!.base as string;
  const all = it.leaves.map((l) => l.path);
  const names = placeNames(it);
  const same = (): boolean => new Set(it.leaves.map((l) => draft.get(l))).size === 1;
  let one = !same();
  const root = el('div', 'bha-pt-ui');
  const body = el('div', 'bha-pt-fields');

  const row = (paths: readonly string[], leafAt: number, name: string): HTMLElement => {
    const leaf = it.leaves[leafAt]!;
    const r = el('div', 'bha-pt-uirow');
    r.dataset.path = leaf.path;
    const was = el('div', 'bha-pt-uiwas');
    was.append(el('span', 'bha-pt-field__name', '원래 글'), el('p', '', base));
    const box = el('label', 'bha-pt-uinow');
    const t = el('textarea', 'bha-pt-input bha-pt-text');
    t.rows = Math.min(6, Math.max(2, Math.ceil(base.length / 26) + base.split('\n').length - 1));
    box.append(el('span', 'bha-pt-field__name', name), t);
    const undo = button({ label: '되돌리기', size: 'small', variant: 'ghost', onClick: () => { draft.revert(paths); fill(); sync(); } });
    const msg = el('div', 'bha-pt-issues');
    const fill = (): void => { t.value = draft.get(leaf) as string; };
    const sync = (): void => {
      const on = paths.some((p) => draft.changed(p));
      r.classList.toggle('is-changed', on);
      undo.hidden = !on;
      msg.replaceChildren(...(on ? checkValue(leaf, draft.get(leaf)) : []).map(issueLine));
      after();
    };
    t.oninput = () => { draft.set(paths, t.value); sync(); };
    fill();
    r.append(was, box, undo, msg);
    sync();
    return r;
  };
  const draw = (): void => {
    const head: Node[] = [];
    if (it.leaves.length > 1) {
      const pick = el('div', 'bha-pt-row');
      const go = (v: boolean) => () => { one = v; draw(); };
      const many = button({ label: `모두 바꾸기 (${it.leaves.length}곳)`, on: !one, onClick: go(false) });
      const single = button({ label: '한 곳만', on: one, onClick: go(true) });
      many.setAttribute('aria-pressed', String(!one));
      single.setAttribute('aria-pressed', String(one));
      pick.append(many, single);
      head.push(pick);
      if (!one && !same()) head.push(el('p', 'bha-pt-note', '곳마다 다르게 고친 글입니다. 여기에 쓰면 모두 같은 글이 됩니다.'));
      if (one) head.push(el('p', 'bha-pt-note', '어느 자리인지 헷갈리면 [내 게임에서 해보기]에서 [글 고치기]를 켜고 그 글자를 누르면 바로 찾습니다.'));
    }
    const holes = HOLES.filter(([re]) => re.test(base)).map(([, t]) => t);
    if (holes.length) head.push(el('p', 'bha-pt-note', `${holes.join(' · ')}. 자리는 옮겨도 되지만 지우면 안 됩니다.`));
    body.replaceChildren(...(one ? it.leaves.map((l, i) => row([l.path], i, names[i]!)) : [row(all, 0, '바꿀 글')]));
    root.replaceChildren(...head, body);
  };
  draw();
  return root;
}
