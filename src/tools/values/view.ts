// '수치·문구' 탭 (C.976, GDD 17-5): 분류 → 물건 목록 → 물건 카드(그림·이름·칸). 폰은 목록과 카드를 번갈아, PC 는 나란히.
import { button, el, icon } from '../../ui/bha/dom';
import { isFxList, type PatchScalar, type PatchValue } from '../../config/patch/core';
import type { ToolTab, ToolCtx } from '../ctx';
import { artOf } from './art';
import { autoLines } from './auto';
import { CATS, fieldsOf, matches, searchText, type CatId, type Field, type Item } from './catalog';
import { fxCard } from './fxCard';
import { checkDoc, checkValue, type Issue } from './rules';
import { uiCard } from './uiCard';
import { isUiItem, leafScreen, SCREEN_ORDER } from './uiTexts';

const PAGE = 120;
const show = (v: PatchScalar): string => (typeof v === 'number' ? v.toLocaleString('ko-KR', { maximumFractionDigits: 6 }) : typeof v === 'boolean' ? (v ? '켜짐' : '꺼짐') : v);
/** 0~1 사이 비율이면 % 로 읽어 준다 */
const asPct = (base: PatchValue, v: PatchValue): string => (typeof base === 'number' && typeof v === 'number' && !Number.isInteger(base) && Math.abs(base) < 3 ? `= ${Math.round(v * 10000) / 100}%` : '');

export const changedIn = (ctx: ToolCtx, it: Item): number => it.leaves.reduce((n, l) => n + (ctx.draft.changed(l.path) ? 1 : 0), 0);

export const valuesTab: ToolTab = {
  id: 'values', name: '수치·문구',
  mount(box, ctx) {
    const { catalog, draft } = ctx;
    const ui = { cat: 'gear' as CatId, q: '', only: false, open: null as string | null, limit: PAGE, screen: '' };
    const hay = new Map<string, string>();
    const hayOf = (it: Item): string => hay.get(it.id) ?? hay.set(it.id, searchText(it) + (it.cat === 'rest' ? fieldsOf(it).map((f) => (f.head + f.name).replace(/\s+/g, '')).join(' ').toLowerCase() : '')).get(it.id)!;

    const root = el('div', 'bha-pt-values');
    const side = el('div', 'bha-pt-side');
    const card = el('div', 'bha-pt-card');
    const cats = el('div', 'bha-pt-cats');
    cats.setAttribute('role', 'tablist');
    const search = el('input', 'bha-pt-input bha-pt-search');
    search.type = 'search';
    search.placeholder = '이름·글로 찾기 (예: 왕건, 각성제)';
    search.setAttribute('aria-label', '찾기');
    const only = button({ label: '바뀐 것만', size: 'small', onClick: () => { ui.only = !ui.only; ui.limit = PAGE; list(); } });
    const rows = el('div', 'bha-pt-list');
    const bar = el('div', 'bha-pt-row');
    bar.append(search, only);
    // '문구' 분류에서만: 어느 화면 글인지 좁히기 (C.979)
    const screens = el('select', 'bha-pt-input bha-pt-screens');
    screens.setAttribute('aria-label', '어느 화면 글');
    const per = new Map<string, number>();
    for (const it of catalog.items) for (const s of it.screens ?? []) per.set(s, (per.get(s) ?? 0) + 1);
    const opt = (value: string, text: string): HTMLOptionElement => { const o = el('option', '', text); o.value = value; return o; };
    screens.append(opt('', '문구 전체'), ...SCREEN_ORDER.filter((s) => per.has(s)).map((s) => opt(s, `화면 글 · ${s} (${per.get(s)})`)), opt('-', '물건 이름·설명·대사'));
    screens.onchange = () => { ui.screen = screens.value; ui.limit = PAGE; rows.scrollTop = 0; list(); };
    side.append(cats, bar, screens, rows);
    root.append(side, card);
    box.append(root);
    let timer = 0;
    search.oninput = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => { ui.q = search.value.trim(); ui.limit = PAGE; list(); }, 150);
    };

    function drawCats(): void {
      cats.replaceChildren(...CATS.map(([id, name, ic]) => {
        const n = catalog.items.reduce((a, it) => a + (it.cat === id && id !== 'rest' && changedIn(ctx, it) ? 1 : 0), 0);
        const b = el('button', 'bha-pt-cat');
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(ui.cat === id && !ui.q));
        b.append(icon(ic, 'sm'), name);
        if (n) b.append(el('span', 'bha-pt-badge', String(n)));
        b.onclick = () => { ui.cat = id; ui.q = search.value = ''; ui.limit = PAGE; rows.scrollTop = 0; list(); };
        return b;
      }));
    }

    function list(): void {
      drawCats();
      screens.hidden = ui.cat !== 'text' || !!ui.q;
      only.classList.toggle('is-on', ui.only);
      only.setAttribute('aria-pressed', String(ui.only));
      const inScope = (it: Item): boolean => (ui.q || (ui.only && ui.cat !== 'rest') ? it.cat !== 'rest' || ui.cat === 'rest' : it.cat === ui.cat && (ui.cat !== 'text' || !ui.screen || (ui.screen === '-' ? !it.screens : !!it.screens?.includes(ui.screen))));
      const ok = (it: Item): boolean => (!ui.q || matches(hayOf(it), ui.q)) && (!ui.only || changedIn(ctx, it) > 0);
      const hit = catalog.items.filter((it) => inScope(it) && (ui.cat !== 'rest' || !ui.q || it.cat === 'rest') && ok(it));
      // 찾은 글과 똑같은 화면 글이 맨 앞
      if (ui.q) {
        const q = ui.q.replace(/\s+/g, '');
        const near = (it: Item): number => (it.screens ? (it.name.replace(/\s+/g, '') === q ? 0 : 1) : 1);
        hit.sort((a, b) => near(a) - near(b));
      }
      const out: Node[] = [];
      let group = '';
      const wide = ui.q || ui.only;
      for (const it of hit.slice(0, ui.limit)) {
        const g = wide ? `${CATS.find(([id]) => id === it.cat)![1]} · ${it.group}` : it.group;
        if (g !== group) out.push(el('h3', 'bha-pt-group', (group = g)));
        const b = el('button', 'bha-pt-item');
        b.type = 'button';
        b.dataset.item = it.id;
        b.setAttribute('aria-current', String(ui.open === it.id));
        b.append(artOf(it.art), el('span', 'bha-pt-item__name', it.name || '이름 없는 물건'));
        const n = changedIn(ctx, it);
        if (n) b.append(el('span', 'bha-pt-badge', `${n}개 바꿈`));
        b.onclick = () => open(it.id);
        out.push(b);
      }
      if (hit.length > ui.limit) out.push(button({ label: `더 보기 (${hit.length - ui.limit}개)`, block: true, onClick: () => { ui.limit += PAGE * 2; list(); } }));
      if (!hit.length) out.push(el('p', 'bha-pt-note', ui.only ? '바뀐 것이 없습니다.' : '찾는 것이 없습니다.'));
      if (ui.q && ui.cat !== 'rest') out.push(button({ label: '그 밖 전체에서 찾기', block: true, variant: 'ghost', onClick: () => { ui.cat = 'rest'; ui.limit = PAGE; list(); } }));
      rows.replaceChildren(...out);
    }

    function open(id: string | null): void {
      ui.open = id;
      root.classList.toggle('is-open', !!id);
      for (const b of rows.querySelectorAll<HTMLElement>('[data-item]')) b.setAttribute('aria-current', String(b.dataset.item === id));
      drawCard();
      card.scrollTop = 0;
    }

    function drawCard(): void {
      const it = catalog.items.find((x) => x.id === ui.open);
      if (!it) {
        card.replaceChildren(el('p', 'bha-pt-note bha-pt-empty', '왼쪽에서 고칠 것을 고르세요. 값을 바꾸면 여기에만 저장되고, [내 게임에서 해보기]로 먼저 볼 수 있습니다.'));
        return;
      }
      const head = el('header', 'bha-pt-head');
      const title = el('div', 'bha-pt-head__t');
      title.append(el('h2', 'bha-pt-h2', it.name || '이름 없는 물건'), el('p', 'bha-pt-note', `${CATS.find(([c]) => c === it.cat)![1]} · ${it.group}`));
      const back = button({ label: '목록', icon: 'i-chevron-left', size: 'small', onClick: () => open(null) });
      back.classList.add('bha-pt-back');
      const undo = button({ label: '이 물건 되돌리기', size: 'small', onClick: () => { draft.revert(it.leaves.map((l) => l.path)); drawCard(); } });
      head.append(back, artOf(it.art), title, undo);
      if (isUiItem(it)) {
        title.lastElementChild!.textContent = `화면 글 · ${[...new Set(it.leaves.map(leafScreen))].join(' · ')}`;
        const note = (): void => { undo.disabled = !changedIn(ctx, it); };
        card.replaceChildren(head, uiCard(it, ctx, note));
        note();
        return;
      }

      const auto = el('dl', 'bha-pt-auto');
      const drawAuto = (): void => {
        const lines = autoLines(it);
        auto.hidden = !lines.length;
        auto.replaceChildren(...lines.flatMap((l) => [el('dt', '', l.label), el('dd', '', l.text)]));
      };
      const groupMsg = el('div', 'bha-pt-issues');
      const refresh = (): void => {
        const mine = new Set(it.leaves.map((l) => l.path));
        const own = new Set(all.flatMap((f) => checkValue(f.leaf, draft.get(f.leaf)).map((i) => i.text)));
        const extra = checkDoc(draft.mine, catalog).filter((i) => (i.path === null || mine.has(i.path)) && !own.has(i.text));
        groupMsg.replaceChildren(...extra.map(issueLine));
        undo.disabled = !changedIn(ctx, it);
        drawAuto();
      };

      const all = fieldsOf(it);
      const options = all.filter((f) => isFxList(f.leaf.base));
      const fields = all.filter((f) => !isFxList(f.leaf.base));
      const body = el('div', 'bha-pt-fields');
      const draw = (host: HTMLElement, fs: Field[]): void => {
        let sub = '';
        for (const f of fs) {
          if (f.head !== sub) {
            sub = f.head;
            if (sub) host.append(el('h3', 'bha-pt-sub', sub));
          }
          host.append(fieldRow(ctx, f, refresh));
        }
      };
      draw(body, fields.filter((f) => !f.advanced));
      const adv = fields.filter((f) => f.advanced);
      if (adv.length) {
        const d = el('details', 'bha-pt-adv');
        if (adv.some((f) => f.paths.some((p) => draft.changed(p)))) d.open = true;
        const inner = el('div', 'bha-pt-fields');
        d.append(el('summary', '', `고급 (${adv.length}개) — 뜻을 모르면 그대로 두세요`), inner);
        d.ontoggle = () => { if (d.open && !inner.childElementCount) draw(inner, adv); };
        if (d.open) draw(inner, adv);
        body.append(d);
      }
      card.replaceChildren(head, ...(it.note ? [el('p', 'bha-pt-note bha-pt-itemnote', it.note)] : []), ...options.map((f) => fxCard(f.leaf, ctx, refresh)), auto, groupMsg, body);
      refresh();
    }

    // 되돌리기·합치기로 값이 통째로 바뀌면 열려 있는 카드도 새 값으로 (C.1003)
    let loads = draft.loads;
    draft.onChange(() => {
      if (loads === draft.loads) return;
      loads = draft.loads;
      const at = card.scrollTop;
      drawCard();
      card.scrollTop = at;
    });
    draft.onChange(() => { clearTimeout(timer); timer = window.setTimeout(list, 200); });
    return {
      show(item) {
        if (item) {
          const it = catalog.items.find((x) => x.id === item);
          if (it) { ui.cat = it.cat; ui.q = search.value = ''; ui.only = false; ui.screen = screens.value = ''; ui.limit = Math.max(PAGE, catalog.items.filter((x) => x.cat === it.cat).indexOf(it) + 20); }
          list();
          open(item);
          rows.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'center' });
          return;
        }
        list();
        drawCard();
      },
    };
  },
};

export function issueLine(i: Issue): HTMLElement {
  const p = el('p', `bha-pt-issue is-${i.level}`);
  p.append(el('b', '', i.level === 'block' ? '안 됨' : '주의'), ` ${i.text}`);
  return p;
}

/** 칸 한 줄: 이름 · 입력 · 원래 값 · 되돌리기 · 바로 아래 알림 */
export function fieldRow(ctx: ToolCtx, f: Field, after: () => void): HTMLElement {
  const { draft } = ctx;
  const { leaf } = f;
  const row = el('div', 'bha-pt-field');
  row.dataset.path = leaf.path;
  const id = `f-${Math.random().toString(36).slice(2)}`;
  const label = el('label', 'bha-pt-field__name', f.name);
  label.htmlFor = id;
  const box = el('div', 'bha-pt-field__box');
  const meta = el('div', 'bha-pt-field__meta');
  const msg = el('div', 'bha-pt-issues');
  const undo = button({ label: '되돌리기', size: 'small', variant: 'ghost', onClick: () => { draft.revert(f.paths); fill(); sync(); } });
  let input: HTMLInputElement | HTMLTextAreaElement;
  let typed: string | null = null; // 숫자가 아닌 글자를 친 상태

  if (typeof leaf.base === 'boolean') {
    const b = button({ label: '', size: 'small', onClick: () => { draft.set(f.paths, !draft.get(leaf)); fill(); sync(); } });
    b.id = id;
    box.append(b);
  } else if (typeof leaf.base === 'number') {
    const t = el('input', 'bha-pt-input bha-pt-num');
    t.type = 'text';
    t.inputMode = 'decimal';
    t.autocomplete = 'off';
    input = t;
    const step = Number.isInteger(leaf.base) ? (Math.abs(leaf.base) >= 1000 ? 100 : Math.abs(leaf.base) >= 100 ? 10 : 1) : Math.abs(leaf.base) < 0.1 ? 0.01 : 0.05;
    const nudge = (d: number): void => { draft.set(f.paths, Math.round(((draft.get(leaf) as number) + d * step) * 1e6) / 1e6); fill(); sync(); };
    const minus = button({ label: '−', size: 'small', onClick: () => nudge(-1) });
    const plus = button({ label: '+', size: 'small', onClick: () => nudge(1) });
    minus.setAttribute('aria-label', `${f.name} 줄이기`);
    plus.setAttribute('aria-label', `${f.name} 늘리기`);
    box.append(minus, t, plus);
  } else {
    const t = el('textarea', 'bha-pt-input bha-pt-text');
    const text = String(leaf.base);
    t.rows = Math.min(6, Math.max(1, Math.ceil(text.length / 34) + text.split('\n').length - 1));
    input = t;
    box.append(t);
  }
  if (input!) {
    input.id = id;
    input.oninput = () => {
      if (typeof leaf.base === 'string') draft.set(f.paths, input.value);
      else {
        const s = input.value.trim().replace(/,/g, '').replace(/^(-?[\d.]+)\s*%$/, (_, n: string) => (Math.abs(leaf.base as number) <= 1 && !Number.isInteger(leaf.base) ? String(Number(n) / 100) : n));
        typed = s !== '' && /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? null : input.value;
        if (typed === null) draft.set(f.paths, Number(s));
      }
      sync();
    };
    input.onblur = () => { if (typed !== null) { typed = null; fill(); sync(); } };
  }
  function fill(): void {
    const v = draft.get(leaf);
    if (typeof v === 'boolean') box.querySelector('button')!.textContent = v ? '켜짐' : '꺼짐';
    else input.value = String(v);
  }
  function sync(): void {
    const v = draft.get(leaf) as PatchScalar;
    const changed = f.paths.some((p) => draft.changed(p));
    row.classList.toggle('is-changed', changed);
    undo.hidden = !changed;
    const bits = [asPct(leaf.base, v), changed ? `원래 ${show(leaf.base as PatchScalar)}` : '', f.paths.length > 1 ? `같은 값 ${f.paths.length}곳이 함께 바뀝니다` : ''].filter(Boolean);
    meta.replaceChildren(...bits.map((t) => el('span', '', t)), undo);
    const issues: Issue[] = typed !== null ? [{ path: leaf.path, level: 'block', text: '숫자만 넣을 수 있습니다. 아직 안 바뀌었습니다.' }] : changed ? checkValue(leaf, v) : [];
    msg.replaceChildren(...issues.map(issueLine));
    after();
  }
  fill();
  row.append(label, box, meta, msg);
  // 처음 그릴 때는 카드가 한 번에 검사한다
  const run = after;
  after = () => undefined;
  sync();
  after = run;
  return row;
}
