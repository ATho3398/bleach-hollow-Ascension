// '게임에 반영' 탭 (C.976, GDD 17-5): 바뀐 것 확인 → 점검 → 올리기(열쇠 없이 / 열쇠로 한 번에) → 배포 지켜보기 → 이력·되돌리기.
import { button, el } from '../../ui/bha/dom';
import { parsePatch, patchHash, printPatch, PATCH_PATH, type PatchDoc, type PatchEntry } from '../../config/patch/core';
import type { ToolCtx, ToolTab } from '../ctx';
import { readKey, writeKey } from '../shared/key';
import { watchDeploy, type LiveState } from '../shared/live';
import { REPO, Repo, repoErrorText, type Commit } from '../shared/repo';
import { fieldsOf, type Field, type Item } from '../values/catalog';
import { checkDoc } from '../values/rules';
import { issueLine } from '../values/view';
import { precheck } from './precheck';

const EDIT_URL = `https://github.com/${REPO.owner}/${REPO.repo}/edit/${REPO.branch}/${PATCH_PATH}`;
const say = (e: PatchEntry['v'] | undefined): string => (e === undefined ? '' : typeof e === 'number' ? e.toLocaleString('ko-KR', { maximumFractionDigits: 6 }) : typeof e === 'boolean' ? (e ? '켜짐' : '꺼짐') : e.length > 40 ? `${e.slice(0, 40)}…` : e);

/** 경로 → 물건·칸 이름 */
export function whereIs(ctx: Pick<ToolCtx, 'catalog'>, path: string): { item: Item; field: Field } | null {
  for (const it of ctx.catalog.items) if (it.leaves.some((l) => l.path === path)) {
    const field = fieldsOf(it).find((f) => f.paths.includes(path));
    if (field) return { item: it, field };
  }
  return null;
}
/** 이력에 남는 한 줄: '왕건 고유 효과 등 3개 조정' */
export function commitLine(ctx: Pick<ToolCtx, 'catalog'>, paths: readonly string[]): string {
  const names = [...new Set(paths.map((p) => whereIs(ctx, p)?.item.name).filter((x): x is string => !!x))];
  const n = paths.length;
  return `patch(툴): ${names[0] ? `${names.slice(0, 2).join(', ')}${names.length > 2 ? ' 등' : ''} ` : ''}${n}개 조정`;
}

export const publishTab: ToolTab = {
  id: 'publish', name: '게임에 반영',
  mount(box, ctx) {
    const { draft, catalog } = ctx;
    const root = el('div', 'bha-pt-pub');
    const changes = el('section', 'bha-pt-panel');
    const up = el('section', 'bha-pt-panel');
    const state = el('section', 'bha-pt-panel');
    const past = el('section', 'bha-pt-panel');
    state.hidden = true;
    root.append(changes, up, state, past);
    box.append(root);
    let busy = false;
    let stopWatch: (() => void) | null = null;
    const repo = (): Repo => new Repo(readKey());

    function setState(s: LiveState): void {
      state.hidden = false;
      const p = el('p', `bha-pt-live is-${s.tone}`, s.text);
      p.setAttribute('role', 'status');
      state.replaceChildren(el('h2', 'bha-pt-h2', '반영 상태'), p);
      if (s.url) state.append(link(s.url, 'GitHub 에서 보기'));
      if (s.tone !== 'wait') void drawPast();
    }
    function link(href: string, text: string): HTMLAnchorElement {
      const a = el('a', 'bha-pt-link', text);
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      return a;
    }
    function watch(sha: string, doc: PatchDoc): void {
      stopWatch?.();
      stopWatch = watchDeploy({ sha, hash: patchHash(doc), repo: repo(), onState: setState, everyMs: (globalThis as { __ptPollMs?: number }).__ptPollMs });
    }

    // ── 바뀐 것 ──
    function drawChanges(): void {
      const diff = draft.diff();
      const issues = checkDoc(draft.mine, catalog);
      const blocks = issues.filter((i) => i.level === 'block');
      const list = el('ul', 'bha-pt-changes');
      const seen = new Set<Field['leaf']['path']>();
      for (const d of diff) {
        if (seen.has(d.path)) continue;
        const at = whereIs(ctx, d.path);
        for (const p of at?.field.paths ?? [d.path]) seen.add(p);
        const base = at?.field.leaf.base ?? d.to?.base ?? d.from?.base;
        const li = el('li', 'bha-pt-change');
        const name = at ? `${at.item.name} — ${[at.field.head, at.field.name].filter(Boolean).join(' · ')}` : '게임에서 없어진 칸';
        const a = button({ label: name, variant: 'ghost', size: 'small', onClick: () => at && ctx.go('values', at.item.id) });
        li.append(a, el('span', 'bha-pt-vals', `${say(d.from?.v ?? base)} → ${say(d.to?.v ?? base)}${d.to ? '' : ' (기본값)'}`));
        if (!at) li.append(button({ label: '줄 지우기', size: 'small', onClick: () => { draft.revert([d.path]); draw(); } }));
        list.append(li);
      }
      changes.replaceChildren(el('h2', 'bha-pt-h2', diff.length ? `아직 게임에 없는 변경 ${seen.size}개` : '아직 게임에 없는 변경이 없습니다'));
      if (diff.length) changes.append(list);
      const gone = Object.keys(draft.mine.values).filter((p) => !catalog.byPath.has(p) && !seen.has(p));
      if (gone.length) changes.append(el('p', 'bha-pt-note', `게임에서 없어진 칸을 고친 줄이 ${gone.length}개 있습니다.`), button({ label: '없어진 줄 지우기', size: 'small', onClick: () => { draft.revert(gone); draw(); } }));
      const moved = draft.moved();
      if (moved.length) {
        const m = el('div', 'bha-pt-moved');
        m.append(el('p', '', `툴에서 고친 뒤 게임의 원래 값이 바뀐 칸이 ${moved.length}개 있습니다. 지금은 툴에서 정한 값이 그대로 쓰입니다.`));
        for (const x of moved.slice(0, 12)) {
          const at = whereIs(ctx, x.path);
          m.append(el('p', 'bha-pt-note', `${at ? `${at.item.name} · ${at.field.name}` : '칸'}: 원래 ${say(x.was)} → ${say(x.base)}, 툴 값 ${say(draft.mine.values[x.path]?.v)}`));
        }
        const r = el('div', 'bha-pt-row');
        r.append(button({ label: '툴 값 유지', size: 'small', onClick: () => { draft.acceptBase(moved.map((x) => x.path)); draw(); } }), button({ label: '새 원래 값 쓰기', size: 'small', onClick: () => { draft.revert(moved.map((x) => x.path)); draw(); } }));
        m.append(r);
        changes.append(m);
      }
      const lines = new Map(issues.map((i) => {
        const at = i.path ? whereIs(ctx, i.path) : null;
        const text = `${at ? `${at.item.name} · ${at.field.name}: ` : ''}${i.text}`;
        return [text, { ...i, text }] as const;
      }));
      changes.append(...[...lines.values()].slice(0, 20).map(issueLine));
      const r = el('div', 'bha-pt-row');
      if (draft.start.values && diff.length) r.append(button({ label: '이번 변경 버리기', size: 'small', onClick: () => void ctx.ask('이번 변경을 버릴까요?', '지금 게임에 들어가 있는 상태로 돌아갑니다.', '버리기').then((y) => { if (y) { draft.load(draft.start); draw(); } }) }));
      const all = Object.keys(draft.mine.values).length;
      if (all) r.append(button({ label: `전부 기본값으로 (${all}칸)`, size: 'small', onClick: () => void ctx.ask('전부 기본값으로 되돌릴까요?', '툴에서 지금까지 고친 것을 모두 뺍니다. 반영하기 전에는 게임이 바뀌지 않습니다.', '되돌리기').then((y) => { if (y) { draft.revertAll(); draw(); } }) }));
      if (r.childElementCount) changes.append(r);
      ready = diff.length > 0 && blocks.length === 0;
    }
    let ready = false;
    let said = ''; // 마지막 안내 — 다시 그려도 남긴다

    /** 올리기 전: 최신 파일과 합치고 → 막을 값 없나 → 게임을 켜 본다. 못 올리면 null */
    async function prepare(note: (t: string) => void): Promise<PatchDoc | null> {
      note('저장소의 지금 패치를 확인하는 중입니다.');
      const theirs = parsePatch((await repo().file(PATCH_PATH)).text);
      if (patchHash(theirs) !== patchHash(draft.start) && !(await merge(theirs))) return null;
      if (patchHash(draft.mine) === patchHash(theirs)) {
        note('이미 저장소에 있는 내용과 같습니다.');
        return null;
      }
      if (checkDoc(draft.mine, catalog).some((i) => i.level === 'block')) {
        note('쓸 수 없는 값이 있습니다. 위의 [안 됨] 줄을 먼저 고쳐 주세요.');
        return null;
      }
      note('고친 값으로 게임을 켜 보는 중입니다. 10초쯤 걸립니다.');
      const bad = await precheck(draft.mine);
      if (bad.length) {
        note(`반영을 멈췄습니다 — ${bad.slice(0, 3).join(' / ')}`);
        return null;
      }
      return draft.mine;
    }
    /** 먼저 올라온 패치와 합치기. 같은 칸을 서로 다르게 고쳤으면 묻는다 */
    async function merge(theirs: PatchDoc): Promise<boolean> {
      const before = { start: draft.start, mine: draft.mine };
      const m = draft.rebase(theirs);
      if (m.conflicts.length) {
        const lines = m.conflicts.slice(0, 6).map((p) => { const at = whereIs(ctx, p); return `${at ? `${at.item.name} · ${at.field.name}` : '칸'}: 먼저 올라온 값 ${say(theirs.values[p]?.v ?? catalog.byPath.get(p)?.base)}, 내 값 ${say(draft.mine.values[p]?.v ?? catalog.byPath.get(p)?.base)}`; });
        const yes = await ctx.ask('다른 곳에서 같은 칸을 먼저 고쳤습니다', `${lines.join('\n')}${m.conflicts.length > 6 ? `\n그 밖 ${m.conflicts.length - 6}개` : ''}\n\n내 값으로 올릴까요?`, '내 값으로');
        if (!yes) {
          draft.load(before.mine, before.start);
          return false;
        }
      } else if (m.taken.length) ctx.toast(`먼저 올라온 변경 ${m.taken.length}개를 합쳤습니다.`);
      return true;
    }

    // ── 올리기 ──
    function drawUp(): void {
      const key = readKey();
      const note = el('p', 'bha-pt-note');
      note.setAttribute('role', 'status');
      note.textContent = said;
      const tell = (t: string): void => {
        said = t;
        for (const n of up.querySelectorAll('.bha-pt-said')) n.textContent = t;
      };
      note.classList.add('bha-pt-said');
      const guard = (b: HTMLButtonElement, f: () => Promise<void>): void => {
        b.disabled = !ready;
        b.onclick = () => {
          if (busy) return;
          busy = true;
          b.disabled = true;
          f().catch((e: unknown) => tell(repoErrorText(e, key))).finally(() => { busy = false; b.disabled = !ready; });
        };
      };
      up.replaceChildren(el('h2', 'bha-pt-h2', '게임에 반영'));
      if (!ready) up.append(el('p', 'bha-pt-note', draft.diff().length ? '[안 됨] 줄을 고치면 반영할 수 있습니다.' : '값을 바꾸면 여기서 게임에 올릴 수 있습니다.'));

      const free = el('div', 'bha-pt-way');
      free.append(el('h3', 'bha-pt-h3', '열쇠 없이'));
      const steps = el('ol', 'bha-pt-steps');
      for (const t of ['[복사하고 GitHub 열기]를 누릅니다. 고친 내용이 복사됩니다.', '열린 GitHub 글상자를 전부 지우고 붙여넣습니다. (전체 선택 → 붙여넣기)', '초록색 [Commit changes]를 두 번 누르고 여기로 돌아와 [올렸습니다]를 누릅니다.']) steps.append(el('li', '', t));
      const text = el('textarea', 'bha-pt-input bha-pt-copy');
      text.readOnly = true;
      text.hidden = true;
      const open = button({ label: '복사하고 GitHub 열기', variant: key ? undefined : 'primary' });
      const done = button({ label: '올렸습니다' });
      done.hidden = true;
      let sent: PatchDoc | null = null;
      guard(open, async () => {
        const doc = await prepare(tell);
        if (!doc) return draw();
        sent = doc;
        text.value = printPatch(doc);
        text.hidden = false;
        done.hidden = false;
        const ok = await copy(text);
        tell(ok ? '복사했습니다. GitHub 화면에 붙여넣어 주세요.' : '아래 글을 직접 복사해 GitHub 화면에 붙여넣어 주세요.');
        // 점검하느라 시간이 지나면 새 창이 막힐 수 있어 누를 링크도 둔다
        if (!window.open(EDIT_URL, '_blank', 'noopener')) go.hidden = false;
        go.hidden = false;
      });
      const go = link(EDIT_URL, 'GitHub 편집 화면 열기');
      go.hidden = true;
      done.onclick = () => void (async () => {
        const doc = sent;
        if (!doc) return;
        const now = await repo().file(PATCH_PATH);
        const live = parsePatch(now.text);
        if (patchHash(live) !== patchHash(doc)) return tell('저장소의 내용이 아직 복사한 것과 다릅니다. GitHub 에서 [Commit changes]까지 눌렀는지 봐 주세요.');
        const c = (await repo().history(PATCH_PATH, 1))[0];
        draft.load(live, live);
        draw();
        if (c) watch(c.sha, live);
      })().catch((e: unknown) => tell(e instanceof SyntaxError ? '붙여넣은 글이 깨졌습니다. 글상자를 비우고 다시 붙여넣어 주세요.' : repoErrorText(e, key)));
      const r1 = el('div', 'bha-pt-row');
      r1.append(open, go, done);
      free.append(steps, r1, text);

      const fast = el('div', 'bha-pt-way');
      fast.append(el('h3', 'bha-pt-h3', '한 번에 반영'));
      if (key) {
        const b = button({ label: '게임에 반영', variant: 'primary' });
        guard(b, async () => {
          const doc = await prepare(tell);
          if (!doc) return draw();
          tell('올리는 중입니다.');
          const paths = draft.diff().map((d) => d.path);
          let clash = false;
          const r = await repo().put(PATCH_PATH, commitLine(ctx, paths), (now) => {
            const theirs = parsePatch(now);
            if (patchHash(theirs) === patchHash(draft.start)) return printPatch(draft.mine);
            clash = true; // 점검하는 사이 또 올라왔다 — 처음부터 다시
            return null;
          });
          if (!r || clash) return tell('그 사이 다른 변경이 올라왔습니다. [게임에 반영]을 한 번 더 눌러 주세요.');
          const live = parsePatch(r.text);
          draft.load(live, live);
          draw();
          watch(r.sha, live);
        });
        const r = el('div', 'bha-pt-row');
        r.append(b, button({ label: '열쇠 지우기', onClick: () => { writeKey(null); ctx.toast('이 브라우저에서 열쇠를 지웠습니다.'); draw(); } }));
        fast.append(el('p', 'bha-pt-note', '열쇠가 이 브라우저에 저장돼 있습니다.'), r);
      } else {
        const d = el('details', 'bha-pt-adv');
        const s = el('ol', 'bha-pt-steps');
        const first = el('li');
        first.append(link('https://github.com/settings/personal-access-tokens/new', 'GitHub 열쇠 만들기'), ' 를 엽니다.');
        s.append(first);
        for (const t of [`Repository access 에서 Only select repositories 를 고르고 ${REPO.repo} 하나만 고릅니다.`, 'Permissions 에서 Contents 를 Read and write 로 바꿉니다. 다른 권한은 주지 않습니다.', '[Generate token]을 눌러 나온 글자를 아래에 넣습니다.']) s.append(el('li', '', t));
        const inp = el('input', 'bha-pt-input');
        inp.type = 'password';
        inp.autocomplete = 'off';
        inp.placeholder = '열쇠 붙여넣기';
        inp.setAttribute('aria-label', '열쇠');
        const save = button({ label: '이 브라우저에 저장', onClick: () => {
          const v = inp.value.trim();
          inp.value = '';
          if (!/^(github_pat_|gh[pousr]_)\w+$/.test(v)) return tell('열쇠 모양이 아닙니다. github_pat_ 으로 시작하는 글자를 넣어 주세요.');
          if (!writeKey(v)) return tell('이 브라우저가 저장을 막고 있습니다.');
          ctx.toast('열쇠를 저장했습니다.');
          draw();
        } });
        const r = el('div', 'bha-pt-row');
        r.append(inp, save);
        d.append(el('summary', '', '열쇠를 넣으면 버튼 하나로 반영됩니다'), s, r, el('p', 'bha-pt-note', '열쇠는 이 브라우저에만 저장되고 GitHub 말고는 어디에도 보내지 않습니다. 언제든 지울 수 있습니다.'));
        fast.append(d);
      }
      up.append(...(key ? [fast, free] : [free, fast]), note);
    }

    // ── 이력 ──
    async function drawPast(): Promise<void> {
      const head = el('h2', 'bha-pt-h2', '지난 패치');
      const list = el('div', 'bha-pt-past');
      past.replaceChildren(head, list);
      list.append(el('p', 'bha-pt-note', '불러오는 중입니다.'));
      try {
        const all = await repo().history(PATCH_PATH);
        list.replaceChildren(...(all.length ? all.map((c, i) => pastRow(c, i === 0)) : [el('p', 'bha-pt-note', '아직 올린 패치가 없습니다.')]));
      } catch (e) {
        list.replaceChildren(el('p', 'bha-pt-note', repoErrorText(e, readKey())));
      }
    }
    function pastRow(c: Commit, latest: boolean): HTMLElement {
      const row = el('div', 'bha-pt-pastrow');
      const t = el('div', 'bha-pt-pastrow__t');
      const when = new Date(c.at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      t.append(el('b', '', c.message.replace(/^patch\((툴|tool)\):\s*/, '')), el('span', 'bha-pt-note', `${when}${latest ? ' · 지금 저장소' : ''}`));
      row.append(t);
      const b = button({ label: latest ? '불러오기' : '이때로 되돌리기', size: 'small', onClick: () => {
        b.disabled = true;
        void (async () => {
          const doc = parsePatch((await repo().file(PATCH_PATH, c.sha)).text);
          if (!(await ctx.ask('그때의 값을 불러올까요?', '툴의 값만 바뀝니다. 확인한 뒤 [게임에 반영]을 눌러야 게임이 바뀝니다. 지금 고치던 것은 없어집니다.', '불러오기'))) return;
          draft.load(doc);
          ctx.toast('불러왔습니다. 확인하고 반영해 주세요.');
          draw();
          root.scrollIntoView({ block: 'start' });
        })().catch((e: unknown) => ctx.toast(repoErrorText(e, readKey()), 'fail')).finally(() => { b.disabled = false; });
      } });
      row.append(b);
      return row;
    }

    function draw(): void {
      drawChanges();
      drawUp();
    }
    let loaded = false;
    return {
      show() {
        if (!busy) draw();
        if (!loaded) { loaded = true; void drawPast(); }
      },
    };
  },
};

async function copy(t: HTMLTextAreaElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(t.value);
    return true;
  } catch {
    t.focus();
    t.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }
}
