// 패치 툴 (C.976, GDD 17-5 — 사용자 2026-12-24 "너 안통해도, 그냥 그 툴에서 각종 수치 지정할 수 있게 해줘"): <게임>/tools/patch/.
// AI 세션 없이 수치·가격·글을 고쳐 보고 게임에 올린다. 껍데기 = 위 막대 + 탭. 새 탭은 TABS 에 한 줄 (docs/tools/patch-tool.md).
import '../ui/bha/design-system/tokens.css';
import '../ui/bha/design-system/themes';
import '../ui/bha/design-system/base.css';
import '../ui/bha/components/components.css';
import '../ui/bha/components/bha-v2.css';
import '../ui/bha/components/v2-shared.css';
import '../ui/bha/icons/icons.css';
import './tool.css';
import committed from '../config/patch/patch.json';
import { parsePatch, patchHash, printPatch, PATCH_PATH } from '../config/patch/core';
import { TRY_DOC_KEY, TRY_PARAM } from '../config/patch/tryout';
import { button, el } from '../ui/bha/dom';
import { mountSprite } from '../ui/bha/sprite';
import { publishTab } from './publish/view';
import { readKey } from './shared/key';
import { Repo } from './shared/repo';
import { ROOT } from './shared/root';
import type { ToolCtx, ToolTab } from './ctx';
import { buildCatalog } from './values/catalog';
import { Draft } from './values/draft';
import { loadAllTrees } from './values/leaves';
import { checkDoc } from './values/rules';
import { valuesTab } from './values/view';

/** 탭 목록 — 2단계 도구(UI 배치·그림·이펙트·종이인형)는 여기에 한 줄씩 */
const TABS: readonly ToolTab[] = [valuesTab, publishTab];

async function start(): Promise<void> {
  mountSprite();
  const root = el('main', 'bha-pt');
  root.append(el('p', 'bha-pt-note bha-pt-empty', '게임 값을 읽는 중입니다.'));
  document.body.append(root);
  await loadAllTrees();
  const catalog = buildCatalog();
  let store: Storage | null = null;
  try {
    store = localStorage;
  } catch {
    /* 저장소 막힘 */
  }
  const draft = new Draft(catalog.byPath, parsePatch(committed), store);

  const toasts = el('div', 'bha-pt-toasts');
  toasts.setAttribute('role', 'status');
  const views = new Map<string, { box: HTMLElement; show(item?: string): void }>();
  const body = el('div', 'bha-pt-body');
  const nav = el('nav', 'bha-pt-tabs');
  const count = el('span', 'bha-pt-badge');
  let now = '';

  const ctx: ToolCtx = {
    catalog, draft,
    go(id, item) {
      const tab = TABS.find((t) => t.id === id) ?? TABS[0]!;
      now = tab.id;
      let v = views.get(tab.id);
      if (!v) {
        const box = el('div', 'bha-pt-view');
        body.append(box);
        views.set(tab.id, (v = { box, ...tab.mount(box, ctx) }));
      }
      for (const [k, x] of views) x.box.hidden = k !== tab.id;
      drawNav();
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
      const bad = checkDoc(draft.mine, catalog).filter((i) => i.level === 'block');
      if (bad.length) return ctx.toast('쓸 수 없는 값이 있습니다. [게임에 반영] 탭에서 [안 됨] 줄을 확인해 주세요.', 'fail');
      try {
        localStorage.setItem(TRY_DOC_KEY, printPatch(draft.mine));
      } catch {
        return ctx.toast('이 브라우저가 저장을 막고 있어 해볼 수 없습니다.', 'fail');
      }
      window.open(`${ROOT}?${TRY_PARAM}=1`, 'bha-patch-try');
    },
  };

  const drawNav = (): void => {
    nav.replaceChildren(...TABS.map((t) => {
      const b = button({ label: t.name, on: t.id === now, onClick: () => ctx.go(t.id) });
      b.setAttribute('aria-current', t.id === now ? 'page' : 'false');
      if (t.id === 'publish') b.append(count);
      return b;
    }));
    const n = draft.diff().length;
    count.textContent = String(n);
    count.hidden = !n;
  };
  draft.onChange(() => {
    drawNav();
    if (draft.blocked) ctx.toast('이 브라우저가 저장을 막고 있습니다. 창을 닫으면 고친 것이 없어집니다.', 'warn');
  });

  const top = el('header', 'bha-pt-top');
  const hub = el('a', 'bha-pt-link', '도구 허브');
  hub.href = '../';
  top.append(el('h1', 'bha-pt-h1', '패치 툴'), nav, button({ label: '내 게임에서 해보기', icon: 'i-play', variant: 'primary', onClick: ctx.tryOut }), hub);
  root.replaceChildren(top, body, toasts);
  ctx.go(TABS[0]!.id);

  // 배포된 툴보다 저장소가 앞서 있으면(방금 다른 곳에서 올림) 받아 온다 — 내가 고친 칸은 그대로. 못 받아도 반영할 때 다시 확인한다
  try {
    const live = parsePatch((await new Repo(readKey()).file(PATCH_PATH)).text);
    if (patchHash(live) !== patchHash(draft.start) && draft.diff().length === 0) {
      draft.rebase(live);
      ctx.go(now);
    }
  } catch {
    /* 오프라인·횟수 제한 */
  }
}

void start().catch((e: unknown) => {
  const p = el('p', 'bha-pt-note', `툴을 열지 못했습니다. 새로고침해 주세요. (${e instanceof Error ? e.message : String(e)})`);
  document.body.append(p);
});
