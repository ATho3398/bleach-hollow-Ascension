// '게임에 반영' 탭 (C.976 · C.978, GDD 17-5): 수치·문구 + UI 배치 + 그림을 한꺼번에. 바뀐 것 확인 → 점검 → 올리기(열쇠 없이 / 열쇠로 한 번에) → 배포 지켜보기 → 이력·되돌리기.
import { button, el } from '../../ui/bha/dom';
import { emptyPatch, fxListNow, isFxList, parsePatch, patchHash, PATCH_PATH, type PatchDoc, type PatchValue } from '../../config/patch/core';
import { FACTIONS } from '../../data/factions';
import { ARCHIVE_DIR, ART_PLACE_PATH, stampOf } from '../../studio/plan';
import { LAYOUT_PATH, layoutErrors, parseLayout, printLayout, sameLayout } from '../../ui/bha/layoutFile';
import type { LayoutDraft } from '../../ui/bha/layoutDraft';
import type { ToolTab } from '../ctx';
import { readKey, writeKey } from '../shared/key';
import { isLive, watchDeploy, type Expect, type LiveState } from '../shared/live';
import { REPO, Repo, RepoError, repoErrorText, type Commit } from '../shared/repo';
import { checkDoc } from '../values/rules';
import { outLink as link } from '../links';
import { CLASH, jsonMark, layoutAt, layoutUploads, picsNeedKey, placeOnly, planBundle, textFiles, toUpload, type TextFile } from './bundle';
import { commitLine, drawChanges, say, whereIs } from './changes';
import { precheck } from './precheck';

const editUrl = (path: string): string => `https://github.com/${REPO.owner}/${REPO.repo}/edit/${REPO.branch}/${path}`;
const layoutMark = (d: LayoutDraft): string => jsonMark(printLayout(d));

export const publishTab: ToolTab = {
  id: 'publish', name: '게임에 반영',
  mount(box, ctx) {
    const { draft, layout, art, catalog } = ctx;
    const root = el('div', 'bha-pt-pub');
    const changes = el('section', 'bha-pt-panel');
    const up = el('section', 'bha-pt-panel');
    const state = el('section', 'bha-pt-panel');
    const past = el('section', 'bha-pt-panel');
    state.hidden = true;
    root.append(changes, up, state, past);
    box.append(root);
    let busy = false;
    let ready = false;
    let said = ''; // 마지막 안내 — 다시 그려도 남긴다
    let sent: TextFile[] = []; // 열쇠 없이: 복사하라고 준 글들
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
    function watch(sha: string, want: Expect): void {
      stopWatch?.();
      stopWatch = watchDeploy({ sha, live: () => isLive(want), repo: repo(), onState: setState, everyMs: (globalThis as { __ptPollMs?: number }).__ptPollMs });
    }

    /** 올리기 전: 최신 파일과 합치고 → 막을 값 없나 → 게임을 켜 본다. 못 올리면 false */
    async function prepare(note: (t: string) => void, withPics: boolean): Promise<boolean> {
      note('저장소의 지금 값을 확인하는 중입니다.');
      const theirs = parsePatch((await repo().file(PATCH_PATH)).text);
      const spots = await layoutAt(repo());
      if (!(await merge(theirs, spots))) return false;
      if (!ctx.pending()) {
        note('이미 저장소에 있는 내용과 같습니다.');
        return false;
      }
      if (checkDoc(draft.mine, catalog).some((i) => i.level === 'block') || layoutErrors(layout.form(withPics), FACTIONS).length) {
        note('쓸 수 없는 값이 있습니다. 위의 [안 됨] 줄을 먼저 고쳐 주세요.');
        return false;
      }
      if (!draft.diff().length) return true; // 수치가 그대로면 켜 볼 것이 없다
      note('고친 값으로 게임을 켜 보는 중입니다. 10초쯤 걸립니다.');
      const bad = await precheck(draft.mine);
      if (bad.length) note(`반영을 멈췄습니다 — ${bad.slice(0, 3).join(' / ')}`);
      return !bad.length;
    }
    const valueIn = (d: PatchDoc, p: string): PatchValue | undefined => { const b = catalog.byPath.get(p)?.base; return isFxList(b) ? fxListNow(p, b, d.values) : d.values[p]?.v ?? b; };
    /** 먼저 올라온 것과 합치기. 같은 칸을 서로 다르게 고쳤으면 묻는다 */
    async function merge(theirs: PatchDoc, spots: LayoutDraft): Promise<boolean> {
      const newer = patchHash(theirs) !== patchHash(draft.start);
      const moved = !sameLayout(spots, layout.start);
      if (!newer && !moved) return true;
      const before = { start: draft.start, mine: draft.mine, spots: layout.start, my: layout.mine };
      const m = newer ? draft.rebase(theirs) : { conflicts: [], taken: [] };
      const l = moved ? layout.rebase(spots) : { conflicts: [], taken: [] };
      ctx.undo.clear();
      const n = m.conflicts.length + l.conflicts.length;
      if (n) {
        const lines = m.conflicts.slice(0, 6).map((p) => { const at = whereIs(ctx, p); return `${at ? `${at.item.name} · ${at.field.name}` : '칸'}: 먼저 올라온 값 ${say(valueIn(theirs, p))}, 내 값 ${say(valueIn(draft.mine, p))}`; });
        if (l.conflicts.length) lines.push(...layout.changes().filter((c) => c.paths.some((p) => l.conflicts.includes(p))).slice(0, 6).map((c) => `${c.name}: ${c.what}`));
        const yes = await ctx.ask('다른 곳에서 같은 칸을 먼저 고쳤습니다', `${lines.join('\n')}${n > lines.length ? `\n그 밖 ${n - lines.length}개` : ''}\n\n내 값으로 올릴까요?`, '내 값으로');
        if (!yes) {
          draft.load(before.mine, before.start);
          layout.load(before.my, before.spots);
          return false;
        }
      } else if (m.taken.length + l.taken.length) ctx.toast(`먼저 올라온 변경 ${m.taken.length + l.taken.length}개를 합쳤습니다.`);
      return true;
    }

    /** 열쇠로 한 번에: 전부 한 커밋 */
    async function sendAll(tell: (t: string) => void): Promise<void> {
      if (!(await prepare(tell, true))) return draw();
      tell('올리는 중입니다.');
      const pics = art.list;
      const uploads = [...new Map([...(await layoutUploads(layout.pics)), ...pics.map(toUpload)].map((u) => [u.item.stem, u])).values()];
      const form = layout.form(true);
      const b = { patch: draft.mine, layout: form, uploads, stamp: stampOf(new Date()), message: commitLine(ctx, draft.diff().map((d) => d.path), [...layout.changes().map((c) => c.name), ...pics.map((p) => `${p.name} 그림`)]) };
      const from = { patch: draft.start, layout: layout.start };
      let stopped: 'clash' | 'same' | null = null;
      let place: string | undefined;
      const r = await repo().commit(async (head) => {
        const plan = await planBundle(repo(), head, b, from);
        stopped = plan === CLASH ? 'clash' : plan ? null : 'same';
        if (plan === CLASH || !plan) return null;
        const t = plan.changes.find((c) => c.path === ART_PLACE_PATH);
        place = t && 'text' in t ? jsonMark(t.text) : undefined;
        return plan;
      });
      if (stopped === 'clash') return tell('그 사이 다른 변경이 올라왔습니다. [게임에 반영]을 한 번 더 눌러 주세요.');
      draft.load(b.patch, b.patch);
      layout.published(form, true);
      art.published(pics, true);
      ctx.undo.clear();
      if (!r) tell('이미 저장소에 있는 내용과 같습니다.');
      else {
        tell('올렸습니다.');
        watch(r.sha, {
          marks: { patch: patchHash(b.patch), layout: layoutMark(form), ...(place ? { place } : {}) },
          pics: uploads.filter((u) => u.bytes || u.remove).map((u) => ({ file: `${u.item.stem}.${u.ext ?? 'png'}`, bytes: u.bytes ?? null })),
        });
      }
      draw();
    }

    /** 열쇠 없이: 붙여넣은 글이 저장소에 들어갔나 */
    async function confirmPasted(tell: (t: string) => void): Promise<void> {
      const left: TextFile[] = [];
      const marks: Expect['marks'] = {};
      let last = '';
      for (const f of sent) {
        const text = (await repo().file(f.path)).text;
        if (jsonMark(text) !== f.mark) {
          left.push(f);
          continue;
        }
        last = f.path;
        if (f.path === PATCH_PATH) {
          const live = parsePatch(text);
          marks.patch = patchHash(live);
          draft.load(live, live);
        } else if (f.path === LAYOUT_PATH) {
          marks.layout = f.mark;
          layout.published(parseLayout(text), false);
        } else {
          marks.place = f.mark;
          art.published(placeOnly(art.list), false);
        }
      }
      sent = left;
      if (last) {
        ctx.undo.clear();
        const c = (await repo().history(last, 1))[0];
        if (c) watch(c.sha, { marks, pics: [] });
      }
      tell(left.length ? `[${left.map((f) => f.name).join('], [')}] 글이 저장소와 아직 다릅니다. GitHub 에서 [Commit changes]까지 눌렀는지 봐 주세요.` : '저장소에 들어간 것을 확인했습니다.');
      draw();
    }

    // ── 올리기 ──
    function drawUp(): void {
      const key = readKey();
      const note = el('p', 'bha-pt-note bha-pt-said', said);
      note.setAttribute('role', 'status');
      const tell = (t: string): void => {
        said = t;
        for (const n of up.querySelectorAll('.bha-pt-said')) n.textContent = t;
      };
      const guard = (b: HTMLButtonElement, on: boolean, f: () => Promise<void>): void => {
        b.disabled = !on;
        b.onclick = () => {
          if (busy) return;
          busy = true;
          b.disabled = true;
          f().catch((e: unknown) => tell(e instanceof SyntaxError ? '붙여넣은 글이 깨졌습니다. 글상자를 비우고 다시 붙여넣어 주세요.' : repoErrorText(e, key))).finally(() => { busy = false; b.disabled = !on; });
        };
      };
      up.replaceChildren(el('h2', 'bha-pt-h2', '게임에 반영'));
      if (!ready) up.append(el('p', 'bha-pt-note', ctx.pending() ? '[안 됨] 줄을 고치면 반영할 수 있습니다.' : '값·배치·그림을 바꾸면 여기서 게임에 올릴 수 있습니다.'));

      const free = el('div', 'bha-pt-way');
      free.append(el('h3', 'bha-pt-h3', '열쇠 없이'));
      const pics = picsNeedKey(ctx);
      const hasText = draft.diff().length > 0 || !sameLayout(layout.form(false), layout.start) || placeOnly(art.list).length > 0;
      if (pics) free.append(el('p', 'bha-pt-note', `그림 ${pics}장은 열쇠가 있어야 올라갑니다. GitHub 글상자에는 글자만 붙여넣을 수 있습니다.`));
      const steps = el('ol', 'bha-pt-steps');
      for (const t of ['[복사하고 GitHub 열기]를 누릅니다. 고친 내용이 복사됩니다.', '열린 GitHub 글상자를 전부 지우고 붙여넣습니다. (전체 선택 → 붙여넣기)', '초록색 [Commit changes]를 두 번 누르고 여기로 돌아와 [올렸습니다]를 누릅니다.']) steps.append(el('li', '', t));
      const files = el('div', 'bha-pt-files');
      const text = el('textarea', 'bha-pt-input bha-pt-copy');
      text.readOnly = true;
      text.hidden = true;
      const give = async (f: TextFile): Promise<void> => {
        text.value = f.text;
        text.hidden = false;
        const ok = await copy(text);
        tell(ok ? `[${f.name}] 글을 복사했습니다. GitHub 화면에 붙여넣어 주세요.` : '아래 글을 직접 복사해 GitHub 화면에 붙여넣어 주세요.');
        window.open(editUrl(f.path), '_blank', 'noopener');
      };
      const done = button({ label: '올렸습니다' });
      guard(done, true, () => confirmPasted(tell));
      const drawFiles = (): void => {
        done.hidden = !sent.length;
        files.replaceChildren(...sent.map((f) => {
          const r = el('div', 'bha-pt-row');
          // 점검하느라 시간이 지나면 새 창이 막힐 수 있어 누를 링크도 둔다
          r.append(el('b', '', f.name), button({ label: '다시 복사', size: 'small', onClick: () => void give(f) }), link(editUrl(f.path), 'GitHub 편집 화면 열기'));
          return r;
        }));
      };
      const open = button({ label: '복사하고 GitHub 열기', variant: key ? undefined : 'primary' });
      guard(open, ready && hasText, async () => {
        if (!(await prepare(tell, false))) return draw();
        sent = await textFiles(ctx, repo());
        if (!sent.length) return tell('이미 저장소에 있는 내용과 같습니다.');
        await give(sent[0]!);
        if (sent.length > 1) tell(`붙여넣을 글이 ${sent.length}개입니다. 하나씩 [다시 복사]로 복사해 각각 올린 뒤 [올렸습니다]를 눌러 주세요. 지금은 [${sent[0]!.name}] 글이 복사돼 있습니다.`);
        drawFiles();
      });
      drawFiles();
      const r1 = el('div', 'bha-pt-row');
      r1.append(open, done);
      free.append(steps, r1, files, text);

      const fast = el('div', 'bha-pt-way');
      fast.append(el('h3', 'bha-pt-h3', '한 번에 반영'));
      if (key) {
        const b = button({ label: '게임에 반영', variant: 'primary' });
        guard(b, ready, () => sendAll(tell));
        const r = el('div', 'bha-pt-row');
        r.append(b, button({ label: '열쇠 지우기', onClick: () => { writeKey(null); ctx.toast('이 브라우저에서 열쇠를 지웠습니다.'); draw(); } }));
        fast.append(el('p', 'bha-pt-note', '열쇠가 이 브라우저에 저장돼 있습니다.'), r);
      } else fast.append(keyForm(tell));
      up.append(...(key ? [fast, free] : [free, fast]), note);
    }
    function keyForm(tell: (t: string) => void): HTMLElement {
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
      return d;
    }

    // ── 이력 ──
    async function drawPast(): Promise<void> {
      const head = el('h2', 'bha-pt-h2', '지난 패치');
      const list = el('div', 'bha-pt-past');
      past.replaceChildren(head, list);
      list.append(el('p', 'bha-pt-note', '불러오는 중입니다.'));
      try {
        const seen = new Map<string, Commit>();
        for (const p of [PATCH_PATH, LAYOUT_PATH, ART_PLACE_PATH, ARCHIVE_DIR]) for (const c of await repo().history(p)) seen.set(c.sha, c);
        const all = [...seen.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20);
        list.replaceChildren(...(all.length ? all.map((c, i) => pastRow(c, i === 0)) : [el('p', 'bha-pt-note', '아직 올린 패치가 없습니다.')]));
      } catch (e) {
        list.replaceChildren(el('p', 'bha-pt-note', repoErrorText(e, readKey())));
      }
    }
    function pastRow(c: Commit, latest: boolean): HTMLElement {
      const row = el('div', 'bha-pt-pastrow');
      const t = el('div', 'bha-pt-pastrow__t');
      const when = new Date(c.at).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      t.append(el('b', '', c.message.replace(/^(patch|art)\((툴|tool|studio)\):\s*/, '')), el('span', 'bha-pt-note', `${when}${latest ? ' · 지금 저장소' : ''}`));
      row.append(t);
      const b = button({ label: latest ? '불러오기' : '이때로 되돌리기', size: 'small', onClick: () => {
        b.disabled = true;
        void (async () => {
          const doc = await patchAt(c.sha);
          const spots = await layoutAt(repo(), c.sha);
          if (!(await ctx.ask('그때의 값을 불러올까요?', '수치·문구와 배치를 그때 값으로 바꿉니다. 그림은 [그림 바꾸기]의 예전 그림에서 골라 주세요. [게임에 반영]을 눌러야 게임이 바뀝니다.', '불러오기'))) return;
          draft.load(doc);
          layout.load(spots);
          ctx.undo.clear();
          ctx.toast('불러왔습니다. 확인하고 반영해 주세요.');
          draw();
          root.scrollIntoView({ block: 'start' });
        })().catch((e: unknown) => ctx.toast(repoErrorText(e, readKey()), 'fail')).finally(() => { b.disabled = false; });
      } });
      row.append(b);
      return row;
    }

    /** 그때의 수치·문구 (패치 툴이 생기기 전 = 전부 기본값) */
    async function patchAt(sha: string): Promise<PatchDoc> {
      try {
        return parsePatch((await repo().file(PATCH_PATH, sha)).text);
      } catch (e) {
        if (e instanceof RepoError && e.status === 404) return emptyPatch();
        throw e;
      }
    }

    function draw(): void {
      ready = drawChanges(changes, ctx, draw);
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
