// 패치 툴 (C.976 · C.978, GDD 17-5 — 사용자 2026-12-24 "너 안통해도, 그냥 그 툴에서 각종 수치 지정할 수 있게 해줘 … 게임 내에서 조정하는 툴들 하나로 합쳐"): <게임>/tools/.
// AI 세션 없이 수치·글·배치·그림을 고쳐 보고 게임에 올린다. 껍데기 = 위 막대 + 탭. 새 탭은 TABS 에 한 줄 (docs/tools/patch-tool.md).
import '../ui/bha/design-system/tokens.css';
import '../ui/bha/design-system/themes';
import '../ui/bha/design-system/base.css';
import '../ui/bha/components/components.css';
import '../ui/bha/components/bha-v2.css';
import '../ui/bha/components/v2-shared.css';
import '../ui/bha/icons/icons.css';
import './tool.css';
import committedLayout from '../config/patch/layout.json';
import committed from '../config/patch/patch.json';
import { parsePatch, patchHash, printPatch, PATCH_PATH } from '../config/patch/core';
import texts from 'virtual:bha-ui-texts';
import { TRY_DOC_KEY, TRY_INBOX_KEY, TRY_PAGE, TRY_PARAM } from '../config/patch/tryout';
import { FACTIONS } from '../data/factions';
import { button, el } from '../ui/bha/dom';
import { layoutErrors, LAYOUT_PATH, parseLayout, sameLayout } from '../ui/bha/layoutFile';
import { mountSprite } from '../ui/bha/sprite';
import { ArtStore } from './art/store';
import { artTab } from './art/view';
import { LayoutStore } from './layout/store';
import { layoutTab } from './layout/view';
import { dollTab, footLinks, fxTab } from './links';
import { publishTab } from './publish/view';
import { readKey } from './shared/key';
import { Repo } from './shared/repo';
import { ROOT } from './shared/root';
import { Undo } from './shared/undo';
import type { ToolCtx, ToolTab } from './ctx';
import { buildCatalog } from './values/catalog';
import { Draft } from './values/draft';
import { loadAllTrees } from './values/leaves';
import { checkDoc, setReserved } from './values/rules';
import { addUiTexts } from './values/uiTexts';
import { valuesTab } from './values/view';

/** 탭 목록 — 주소 뒤 #id 로도 열린다 */
const TABS: readonly ToolTab[] = [valuesTab, layoutTab, artTab, fxTab, dollTab, publishTab];

async function start(): Promise<void> {
  document.documentElement.dataset.bhaTheme = FACTIONS[0]?.theme ?? 'hollow';
  mountSprite();
  const root = el('main', 'bha-pt');
  root.append(el('p', 'bha-pt-note bha-pt-empty', '게임 값을 읽는 중입니다.'));
  document.body.append(root);
  await loadAllTrees();
  const catalog = buildCatalog();
  addUiTexts(catalog, texts);
  setReserved(texts.reserved);
  let store: Storage | null = null;
  try {
    store = localStorage;
  } catch {
    /* 저장소 막힘 */
  }
  const undo = new Undo();
  const draft = new Draft(catalog.byPath, parsePatch(committed), store, undo);
  const layout = new LayoutStore(FACTIONS, parseLayout(committedLayout), store, undo);
  // 옛 배치 도구에서 바꾼 이름은 수치·문구와 같은 칸으로 옮긴다 (같은 값을 두 곳에서 고치지 않게)
  for (const n of layout.takeNames((p) => catalog.byPath.has(p))) draft.set([n.path], n.name);
  undo.clear();
  const art = new ArtStore(undo);
  await art.load();

  const toasts = el('div', 'bha-pt-toasts');
  toasts.setAttribute('role', 'status');
  const views = new Map<string, { box: HTMLElement; show(item?: string): void }>();
  const body = el('div', 'bha-pt-body');
  const nav = el('nav', 'bha-pt-tabs');
  const count = el('span', 'bha-pt-badge');
  let now = '';

  const ctx: ToolCtx = {
    catalog, draft, layout, art, undo,
    pending: () => draft.diff().length + layout.changes().length + art.list.length,
    go(id, item) {
      const tab = TABS.find((t) => t.id === id) ?? TABS[0]!;
      now = tab.id;
      root.dataset.tab = now;
      history.replaceState(null, '', `#${now}`);
      let v = views.get(tab.id);
      if (!v) {
        const box = el('div', 'bha-pt-view');
        body.append(box);
        views.set(tab.id, (v = { box, ...tab.mount(box, ctx) }));
      }
      for (const [k, x] of views) x.box.hidden = k !== tab.id;
      drawNav();
      nav.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      v.show(item);
    },
    toast(text, tone = 'ok') {
      const t = el('p', `bha-pt-toast is-${tone}`, text);
      toasts.append(t);
      setTimeout(() => t.remove(), 4000);
    },
    ask(title, text, yes) {
      return new Promise((done) => {
        const d = el('dialog', 'bha-pt-dialog');
        const r = el('div', 'bha-pt-row');
        const end = (v: boolean): void => { d.close(); d.remove(); done(v); };
        r.append(button({ label: '취소', onClick: () => end(false) }), button({ label: yes, variant: 'primary', onClick: () => end(true) }));
        d.append(el('h2', 'bha-pt-h2', title), el('p', 'bha-pt-dialog__b', text), r);
        d.oncancel = (e) => { e.preventDefault(); end(false); };
        document.body.append(d);
        d.showModal();
      });
    },
    tryOut() {
      if (checkDoc(draft.mine, catalog).some((i) => i.level === 'block') || layoutErrors(layout.mine, FACTIONS).length) return ctx.toast('쓸 수 없는 값이 있습니다. [게임에 반영] 탭에서 [안 됨] 줄을 확인해 주세요.', 'fail');
      if (layout.blocked || art.blocked) return ctx.toast('이 브라우저가 저장을 막고 있어 해볼 수 없습니다.', 'fail');
      try {
        localStorage.setItem(TRY_DOC_KEY, printPatch(draft.mine));
      } catch {
        return ctx.toast('이 브라우저가 저장을 막고 있어 해볼 수 없습니다.', 'fail');
      }
      void art.saving.then(() => window.open(`${ROOT}${TRY_PAGE}?${TRY_PARAM}=1`, 'bha-patch-try'));
    },
  };

  const back = button({ label: '되돌리기', icon: 'i-return', onClick: () => {
    const what = undo.undo();
    if (what) ctx.toast(`${what} — 되돌렸습니다.`);
  } });
  back.dataset.undo = '';
  const drawNav = (): void => {
    const at = nav.scrollLeft;
    nav.replaceChildren(...TABS.map((t) => {
      const b = button({ label: t.name, on: t.id === now, onClick: () => ctx.go(t.id) });
      b.setAttribute('aria-current', t.id === now ? 'page' : 'false');
      b.dataset.tab = t.id;
      if (t.id === 'publish') b.append(count);
      return b;
    }));
    nav.scrollLeft = at;
    const n = ctx.pending();
    count.textContent = String(n);
    count.hidden = !n;
    back.disabled = !undo.last;
  };
  let warned = false;
  const changed = (): void => {
    drawNav();
    const bad = draft.blocked || layout.blocked;
    if (bad && !warned) ctx.toast('이 브라우저에 더 저장할 수 없습니다. 창을 닫으면 고친 것이 없어집니다. 먼저 반영하거나 큰 그림을 빼 주세요.', 'warn');
    warned = bad;
  };
  draft.onChange(changed);
  layout.onChange(changed);
  art.onChange(changed);
  undo.onChange = drawNav;

  const top = el('header', 'bha-pt-top');
  const acts = el('div', 'bha-pt-acts');
  acts.append(back, button({ label: '내 게임에서 해보기', icon: 'i-play', variant: 'primary', onClick: ctx.tryOut }));
  top.append(el('h1', 'bha-pt-h1', '패치 툴'), nav, acts);
  root.replaceChildren(top, body, footLinks(), toasts);
  ctx.go(location.hash.slice(1));
  addEventListener('hashchange', () => { if (location.hash.slice(1) !== now) ctx.go(location.hash.slice(1)); });

  // 해보기 게임의 '글 고치기'에서 고친 글을 받는다 (툴이 떠 있으면 바로, 아니면 다음에 열 때)
  const takeInbox = (): void => {
    try {
      const raw = store?.getItem(TRY_INBOX_KEY);
      if (!raw) return;
      store!.removeItem(TRY_INBOX_KEY);
      const got = Object.entries(parsePatch(raw).values).filter(([p]) => catalog.byPath.has(p));
      const by = new Map<string, string[]>();
      for (const [p, e] of got) (by.get(JSON.stringify(e.v)) ?? by.set(JSON.stringify(e.v), []).get(JSON.stringify(e.v))!).push(p);
      for (const [v, paths] of by) draft.set(paths, JSON.parse(v) as string);
      if (!got.length) return;
      ctx.toast(`해보기 게임에서 고친 글 ${got.length}곳을 받았습니다.`);
      if (now === 'values' || now === 'publish') ctx.go(now);
    } catch {
      /* 깨진 칸은 버린다 */
    }
  };
  takeInbox();
  addEventListener('storage', (e) => { if (e.key === TRY_INBOX_KEY && e.newValue) takeInbox(); });

  // 배포된 툴보다 저장소가 앞서 있으면(방금 다른 곳에서 올림) 받아 온다 — 내가 고친 칸은 그대로. 못 받아도 반영할 때 다시 확인한다
  const repo = new Repo(readKey());
  try {
    const live = parsePatch((await repo.file(PATCH_PATH)).text);
    if (patchHash(live) !== patchHash(draft.start) && draft.diff().length === 0) {
      draft.rebase(live);
      if (now !== 'layout') ctx.go(now);
    }
    const spots = parseLayout((await repo.file(LAYOUT_PATH)).text);
    if (!sameLayout(spots, layout.start) && !layout.dirty) layout.rebase(spots);
  } catch {
    /* 오프라인·횟수 제한 */
  }
}

void start().catch((e: unknown) => {
  const p = el('p', 'bha-pt-note', `툴을 열지 못했습니다. 새로고침해 주세요. (${e instanceof Error ? e.message : String(e)})`);
  document.body.append(p);
});
