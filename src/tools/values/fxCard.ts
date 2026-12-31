// 옵션 칸 (C.1003, GDD 17-5): 물건의 효과가 한 줄씩. [종류·세부 ▾] 로 바꾸고, 수치를 고치고, 위아래로 옮기고, 빼고, [+ 옵션 추가]로 넣는다.
import type { PatchFx, PatchFxList } from '../../config/patch/core';
import { button, el, icon } from '../../ui/bha/dom';
import type { ToolCtx } from '../ctx';
import { detailOf, fxPowerRatio, fxText, fxWarnings, matchFx, speedNote, STRONG_RATIO } from './fxCatalog';
import { fxInputs } from './fxInputs';
import { openFxPicker } from './fxPicker';
import type { Leaf } from './leaves';

const HELP_KEY = 'bha-patch-fx-help';
const pct = (r: number): string => `${r >= 1 ? '+' : '−'}${Math.abs(Math.round((r - 1) * 1000) / 10)}%`;

export function fxCard(leaf: Leaf, ctx: ToolCtx, after: () => void): HTMLElement {
  const { draft } = ctx;
  const base = leaf.base as PatchFxList;
  const now = (): PatchFxList => draft.get(leaf) as PatchFxList;
  const root = el('section', 'bha-pt-fx');
  root.dataset.path = leaf.path;
  const head = el('div', 'bha-pt-fxhead');
  const title = el('h3', 'bha-pt-h3');
  const reset = button({ label: '원래대로', icon: 'i-return', onClick: () => { draft.revert([leaf.path]); dropped = null; draw(); } });
  head.append(title, reset);
  const rows = el('div', 'bha-pt-fxrows');
  const foot = el('div', 'bha-pt-issues');
  const add = button({ label: '옵션 추가', icon: 'i-plus', variant: 'primary', block: true, onClick: () => openFxPicker({ anchor: add, list: now(), done: (fx) => {
    const at = now().length;
    save([...now(), fx]);
    focusRow(at, '.bha-pt-fxkind');
  } }) });
  add.classList.add('bha-pt-fxadd');
  root.append(head, help(), rows, add, foot);

  /** 방금 뺀 줄 — 그 자리에 [되돌리기] */
  let dropped: { at: number; fx: PatchFx } | null = null;
  /** 줄을 넣고·빼고·옮기고·바꿈 = 되돌리기 한 번씩 */
  function save(list: PatchFxList, keep = false): void {
    if (!keep) dropped = null;
    draft.set([leaf.path], list, '');
    draw();
  }
  const focusRow = (i: number, sel: string): void => {
    const r = rows.querySelectorAll<HTMLElement>('.bha-pt-fxrow')[i];
    r?.scrollIntoView({ block: 'nearest' });
    (r?.querySelector<HTMLButtonElement>(`${sel}:not(:disabled)`) ?? r?.querySelector<HTMLElement>('.bha-pt-fxkind'))?.focus({ preventScroll: true });
  };

  function line(fx: PatchFx, i: number, count: number, was: PatchFx | null): HTMLElement {
    const hit = detailOf(fx);
    const r = el('div', 'bha-pt-fxrow');
    const kind = el('button', 'bha-pt-fxkind');
    kind.type = 'button';
    const name = hit ? (hit.group.details.length > 1 ? hit.detail.name : hit.group.name) : '모르는 옵션';
    const t = el('span', 'bha-pt-fxkind__t');
    if (hit && hit.group.details.length > 1) t.append(el('small', '', hit.group.name));
    t.append(el('b', '', name));
    kind.append(icon(hit?.group.icon ?? 'i-unknown'), t, icon('i-chevron-down', 'sm'));
    kind.setAttribute('aria-haspopup', 'dialog');
    kind.setAttribute('aria-label', `${[hit?.group.name, name].filter(Boolean).join(' ')} — 다른 옵션으로 바꾸기`);
    kind.onclick = () => openFxPicker({ anchor: kind, list: now(), replace: now()[i], done: (f) => { save(now().map((x, k) => (k === i ? f : x))); focusRow(i, '.bha-pt-fxkind'); } });
    const say = el('p', 'bha-pt-fxline');
    const msg = el('div', 'bha-pt-issues');
    const sync = (): void => {
      const f = now()[i]!;
      const changed = !was || fxText(was) !== fxText(f);
      r.classList.toggle('is-changed', changed);
      say.replaceChildren(fxText(f));
      if (changed) say.append(el('span', 'bha-pt-fxwas', was ? `원래 ${fxText(was)}` : '새로 넣음'));
      const err = inputs?.error();
      const real = err ? '' : speedNote(f);
      msg.replaceChildren(...(real ? [el('p', 'bha-pt-issue is-note', real)] : []), ...(err ? [el('p', 'bha-pt-issue is-block', `${err} 아직 안 바뀌었습니다.`)] : []), ...fxWarnings(f).map((x) => { const p = el('p', 'bha-pt-issue is-warn'); p.append(el('b', '', '주의'), ` ${x}`); return p; }));
    };
    const inputs = hit ? fxInputs(hit.detail, fx, {
      name,
      onChange: (f, key) => { dropped = null; rows.querySelector('.bha-pt-fxgone')?.remove(); draft.set([leaf.path], now().map((x, k) => (k === i ? f : x)), `${leaf.path}/${i}/${key}`); },
      onState: () => { sync(); totals(); },
    }) : null;
    const move = (dir: -1 | 1): HTMLButtonElement => {
      const b = button({ label: dir < 0 ? '↑' : '↓', disabled: dir < 0 ? i === 0 : i === count - 1, onClick: () => {
        const list = [...now()];
        const [x] = list.splice(i, 1);
        list.splice(i + dir, 0, x!);
        save(list);
        focusRow(i + dir, dir < 0 ? '.is-up' : '.is-down');
      } });
      b.classList.add('bha-pt-fxbtn', dir < 0 ? 'is-up' : 'is-down');
      b.setAttribute('aria-label', dir < 0 ? '위로' : '아래로');
      return b;
    };
    const del = button({ label: '빼기', onClick: () => {
      dropped = { at: i, fx: now()[i]! };
      save(now().filter((_, k) => k !== i), true);
      rows.querySelector<HTMLElement>('.bha-pt-fxgone button')?.focus({ preventScroll: true });
    } });
    del.classList.add('bha-pt-fxbtn');
    del.setAttribute('aria-label', `${name} 빼기`);
    const acts = el('div', 'bha-pt-fxacts');
    acts.append(move(-1), move(1), del);
    r.append(kind, inputs?.el ?? el('span'), acts, say, msg);
    sync();
    return r;
  }

  function goneLine(g: { at: number; fx: PatchFx }): HTMLElement {
    const p = el('div', 'bha-pt-fxgone');
    p.setAttribute('role', 'status');
    p.append(el('span', '', `뺐습니다: ${fxText(g.fx)}`), button({ label: '되돌리기', icon: 'i-return', onClick: () => {
      const list = [...now()];
      list.splice(g.at, 0, g.fx);
      save(list);
      focusRow(g.at, '.bha-pt-fxkind');
    } }));
    return p;
  }

  /** 줄 수 · 원래와 다른 점 · 전투력 어림 */
  function totals(): void {
    const list = now();
    const m = matchFx(base, list);
    title.textContent = `옵션 ${list.length}개`;
    reset.hidden = !draft.changed(leaf.path);
    const out: HTMLElement[] = [];
    const rest = m.gone.filter((f) => f !== dropped?.fx);
    if (rest.length) out.push(el('p', 'bha-pt-note', `뺀 원래 옵션: ${rest.map(fxText).join(' · ')}`));
    if (m.moved) out.push(el('p', 'bha-pt-note', '원래와 순서가 다릅니다. 효과는 같고 보이는 순서만 바뀝니다.'));
    if (draft.changed(leaf.path)) {
      const a = fxPowerRatio(base);
      const b = fxPowerRatio(list);
      out.push(el('p', 'bha-pt-note bha-pt-fxpower', `이 옵션들이 올리는 전투력(어림): 원래 ${pct(a)} → 지금 ${pct(b)}`));
      if (b / a > STRONG_RATIO) {
        const p = el('p', 'bha-pt-issue is-warn');
        p.append(el('b', '', '주의'), ` 전투력이 원래보다 ${pct(b / a)} 됩니다. 너무 셀 수 있습니다. 해보기로 확인해 주세요.`);
        out.push(p);
      }
    }
    foot.replaceChildren(...out);
    after();
  }

  function draw(): void {
    const list = now();
    const m = matchFx(base, list);
    const out: HTMLElement[] = list.map((f, i) => line(f, i, list.length, m.was[i]!));
    if (dropped) out.splice(Math.min(dropped.at, out.length), 0, goneLine(dropped));
    if (!list.length && !dropped) out.push(el('p', 'bha-pt-note', '아직 옵션이 없습니다. 아래 [옵션 추가]를 눌러 넣어 보세요.'));
    rows.replaceChildren(...out);
    totals();
  }
  const run = after;
  after = () => undefined; // 처음 그릴 때는 카드가 한 번에 검사한다
  draw();
  after = run;
  return root;
}

/** 쓰는 법 세 줄 — 처음에만 펼쳐 둔다 */
function help(): HTMLElement {
  const d = el('details', 'bha-pt-fxhelp');
  d.append(el('summary', '', '쓰는 법'), el('p', 'bha-pt-note', '[옵션 추가] → 큰 종류 → 세부 → 수치 순서로 고릅니다.\n줄 왼쪽 이름을 누르면 다른 옵션으로 바뀌고, [빼기]를 잘못 눌렀으면 바로 [되돌리기]를 누르세요.\n[내 게임에서 해보기]로 확인한 뒤 [게임에 반영] 탭에서 올립니다.'));
  try {
    d.open = !localStorage.getItem(HELP_KEY);
    localStorage.setItem(HELP_KEY, '1');
  } catch {
    d.open = true;
  }
  return d;
}
