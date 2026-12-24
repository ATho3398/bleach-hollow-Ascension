// 그림 바꾸기 도구 페이지 (C.828, GDD 17절 — 사용자 2026-12-10 "소모품 이미지 바꿀 수 있는 설정 사이트 하나 만들어라 걍. 거기에 넣으면 자동으로 게임에 반영되게").
// 주소 = 배포본/art-studio/ (게임 화면에서는 링크하지 않는다 · 서비스 워커가 건드리지 않는다).
// 흐름: 목록(게임 데이터) → 카드 → PNG 올리기(검사·미리보기) → [게임에 반영] = GitHub API 로 main 에 한 커밋 → Actions(검사·빌드·배포) 상태 표시.
// 토큰은 이 브라우저 localStorage 에만 둔다(저장소·코드·기록 어디에도 남기지 않는다)
import '../ui/bha/design-system/tokens.css';
import '../ui/bha/design-system/themes';
import '../ui/bha/design-system/base.css';
import '../ui/bha/components/components.css';
import '../ui/bha/components/bha-v2.css';
import '../ui/bha/components/v2-shared.css';
import '../ui/bha/icons/icons.css';
import '../ui/bha/shop.css';
import './studio.css';
import { mountSprite } from '../ui/bha/sprite';
import { button, el, icon } from '../ui/bha/dom';
import { iconArt, itemCard, pixelFit } from '../ui/bha/itemUi';
import { ART_FILES } from '../data/art/files';
import { canvasOf, currentFile, matchItem, STUDIO_GROUPS, studioCatalog, type StudioGroup, type StudioItem } from './catalog';
import { artSpecWarnings, checkPng, hasTransparency } from './png';
import { historyOf, planRemove, planRevert, planUpload, stampOf, type HistoryEntry, type Upload } from './plan';
import { placeEditor } from './placeEditor';
import { isDefaultPlace, placeOf, tagPlace, type ArtPlace } from '../ui/bha/artPlace';
import { explainError, runLabel, STUDIO_REPO, StudioGitHub, type RunStatus } from './github';
import { FACTIONS } from '../data/factions';

const TOKEN_KEY = 'bha-studio-gh-token';
const POLL_MS = Number((globalThis as { __studioPollMs?: number }).__studioPollMs) || 6000; // 확인 스크립트는 짧게
const POLL_MAX = 200; // 약 20분

const readToken = (): string => { try { return localStorage.getItem(TOKEN_KEY) ?? ''; } catch { return ''; } };
const writeToken = (t: string | null): void => { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* 저장 막힘 */ } };

const artUrl = (file: string) => new URL(`../art/${file}`, location.href).href;
const h = (tag: string, cls?: string, text?: string) => el(tag as 'div', cls, text);

/** 담은 것: 새 그림(bytes·url) 그리고/또는 배치값(place) */
interface Pending extends Upload { url?: string; warnings: string[] }

const catalog = studioCatalog();
const queue = new Map<string, Pending>();
const ui = { group: 'food' as StudioGroup | 'all', q: '', files: [...ART_FILES] as string[] };
let archive: Record<string, string> | null = null; // 보관 폴더 (토큰 있을 때 읽는다)

function gh(): StudioGitHub | null {
  const t = readToken();
  return t ? new StudioGitHub(t) : null;
}

// ── 그림 칸 ──
function artOf(it: StudioItem, src: string | null): HTMLElement {
  if (!src) return iconArt(it.fallbackIcon);
  const img = el('img', 'bha-itemart bha-itemart--img bha-itemart--item') as HTMLImageElement;
  img.src = src;
  img.alt = '';
  img.draggable = false;
  return tagPlace(img); // 지금 게임 배치값 그대로
}
function nowSrc(it: StudioItem): string | null {
  const f = currentFile(it.stem, ui.files);
  return f ? artUrl(f) : null;
}

// ── 토큰 안내 ──
function tokenPanel(onDone: () => void): HTMLElement {
  const box = h('section', 'bha-studio-panel bha-studio-token');
  box.dataset.token = '';
  box.append(h('h2', 'bha-studio-h2', 'GitHub 토큰 넣기 (처음 한 번)'));
  const steps = h('ol', 'bha-studio-steps');
  for (const s of [
    'github.com 에 로그인 → 오른쪽 위 프로필 사진 → Settings',
    '왼쪽 메뉴 맨 아래 Developer settings → Personal access tokens → Fine-grained tokens → [Generate new token]',
    'Token name: 아무 이름(예 그림도구) · Expiration: 원하는 기간(예 90 days)',
    `Repository access: Only select repositories → ${STUDIO_REPO.owner}/${STUDIO_REPO.repo} 하나만 고른다`,
    'Permissions → Repository permissions: Contents = Read and write, Actions = Read-only (Metadata 는 자동으로 Read)',
    '[Generate token] → 나온 github_pat_… 글자를 복사해 아래 칸에 붙여 넣고 [저장]',
  ]) steps.append(h('li', '', s));
  const note = h('p', 'bha-faint', '토큰은 이 브라우저에만 저장된다(저장소·게임에는 안 들어감). 다른 기기에서는 다시 넣는다. 잃어버렸거나 의심되면 github.com 같은 화면에서 토큰을 지우고 새로 만든다.');
  const input = el('input', 'bha-studio-input') as HTMLInputElement;
  input.type = 'password';
  input.placeholder = 'github_pat_…';
  input.autocomplete = 'off';
  input.dataset.tokenInput = '';
  const msg = h('p', 'bha-studio-msg');
  const save = button({
    label: '저장', variant: 'primary', onClick: async () => {
      const t = input.value.trim();
      if (!t) return;
      msg.textContent = '확인 중…';
      try {
        const r = await new StudioGitHub(t).check();
        if (!r.canPush) { msg.textContent = '이 토큰은 쓰기 권한이 없다 (Contents: Read and write)'; return; }
        writeToken(t);
        input.value = '';
        onDone();
      } catch (e) { msg.textContent = explainError(e); }
    },
  });
  save.dataset.tokenSave = '';
  const row = h('div', 'bha-studio-row');
  row.append(input, save);
  box.append(steps, note, row, msg);
  return box;
}

// ── 반영 상태 ──
const status = h('section', 'bha-studio-panel bha-studio-status');
status.dataset.status = '';
status.hidden = true;

function showStatus(title: string, commitUrl: string | null, run: RunStatus | null, err?: string): void {
  status.hidden = false;
  status.replaceChildren(h('h2', 'bha-studio-h2', title));
  if (commitUrl) {
    const a = el('a', 'bha-studio-link', '커밋 보기') as HTMLAnchorElement;
    a.href = commitUrl;
    a.target = '_blank';
    a.rel = 'noopener';
    status.append(a);
  }
  if (err) status.append(h('p', 'bha-studio-msg is-fail', err));
  if (!run) return;
  const steps = h('ol', 'bha-studio-runsteps');
  const at = run.status === 'completed' ? 2 : run.status === 'in_progress' ? 1 : 0;
  ['대기', '진행', run.status === 'completed' && run.conclusion !== 'success' ? '실패' : '성공'].forEach((s, i) => {
    const li = h('li', i < at ? 'is-done' : i === at ? 'is-now' : '', s);
    steps.append(li);
  });
  const lab = runLabel(run);
  const line = h('p', `bha-studio-msg is-${lab.tone}`, lab.text);
  line.dataset.run = lab.tone;
  status.append(steps, line);
  if (run.url) {
    const a = el('a', 'bha-studio-link', lab.tone === 'fail' ? '실패 이유 보기 (Actions)' : 'Actions 실행 보기') as HTMLAnchorElement;
    a.href = run.url;
    a.target = '_blank';
    a.rel = 'noopener';
    status.append(a);
  }
}

async function follow(g: StudioGitHub, sha: string, commitUrl: string, title: string): Promise<void> {
  let run: RunStatus = { status: 'none', conclusion: null, url: null };
  showStatus(title, commitUrl, run);
  for (let i = 0; i < POLL_MAX; i++) {
    await new Promise((r) => setTimeout(r, POLL_MS));
    try { run = await g.runOf(sha); } catch { continue; }
    showStatus(title, commitUrl, run);
    if (run.status === 'completed') return;
  }
}

/** 커밋 하나 만들고 상태를 따라간다 */
async function doCommit(title: string, build: Parameters<StudioGitHub['commit']>[0], needsIcons: boolean, after?: () => void): Promise<void> {
  const g = gh();
  if (!g) { render(); return; }
  showStatus(title, null, null);
  status.append(h('p', 'bha-studio-msg', '커밋 만드는 중…'));
  try {
    const c = await g.commit(build, needsIcons);
    archive = null; // 기록 다시 읽기
    after?.();
    await follow(g, c.sha, c.url, title);
  } catch (e) {
    showStatus(title, null, null, explainError(e));
  }
}

// ── 올리기 ──
async function readUpload(it: StudioItem, file: File): Promise<Pending | string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const c = checkPng(bytes, file.name);
  if (!c.ok) return c.errors.join(' · ');
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "image/png" }));
  const warnings = [...c.warnings];
  let specDone = false;
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const cv = document.createElement('canvas');
    cv.width = c.width;
    cv.height = c.height;
    const cx = cv.getContext('2d');
    if (cx) {
      cx.drawImage(img, 0, 0);
      const rgba = cx.getImageData(0, 0, c.width, c.height).data;
      if (!hasTransparency(rgba) && !warnings.some((w) => w.startsWith('투명'))) warnings.push('투명한 칸이 하나도 없다 — 배경까지 그려진 그림이면 카드에서 네모로 보인다');
      specDone = true;
      warnings.push(...artSpecWarnings(c.width, c.height, rgba, it.group === 'gear' || !!it.canvas, canvasOf(it))); // 그림 규격 64×64 (GDD 9-1 v6.574)
    }
  } catch { /* 미리보기만 못 함 */ }
  if (!specDone) warnings.push(...artSpecWarnings(c.width, c.height, null, it.group === 'gear' || !!it.canvas, canvasOf(it)));
  return { item: it, bytes, width: c.width, height: c.height, url, warnings };
}

function dropZone(onFiles: (files: File[]) => void, multiple: boolean, text: string): HTMLElement {
  const zone = el('label', 'bha-studio-drop');
  const input = el('input') as HTMLInputElement;
  input.type = 'file';
  input.accept = 'image/png';
  input.multiple = multiple;
  input.hidden = true;
  input.dataset.file = '';
  input.onchange = () => { if (input.files?.length) onFiles([...input.files]); input.value = ''; };
  zone.append(icon('i-plus'), h('span', '', text), input);
  zone.ondragover = (e) => { e.preventDefault(); zone.classList.add('is-over'); };
  zone.ondragleave = () => zone.classList.remove('is-over');
  zone.ondrop = (e) => {
    e.preventDefault();
    zone.classList.remove('is-over');
    const fs = [...(e.dataTransfer?.files ?? [])];
    if (fs.length) onFiles(fs);
  };
  return zone;
}

// ── 아이템 창 ──
const layer = h('div', 'bha-studio-layer');
layer.hidden = true;
layer.onclick = (e) => { if (e.target === layer) closeItem(); };
function closeItem(): void {
  layer.hidden = true;
  layer.replaceChildren();
  render();
}

async function loadArchive(g: StudioGitHub): Promise<Record<string, string>> {
  if (!archive) {
    const head = await g.headSha();
    const s = await g.state(head, false);
    archive = s.archive;
    ui.files = [...new Set([...ART_FILES, ...Object.keys(s.art)])].sort(); // 지금 main 기준 (배포 전 그림 포함)
  }
  return archive;
}

function openItem(it: StudioItem): void {
  layer.hidden = false;
  const win = h('section', 'bha-studio-win');
  win.dataset.itemWin = it.id;
  const head = h('header', 'bha-studio-win__head');
  head.append(h('h2', 'bha-studio-h2', it.name), h('code', 'bha-studio-id', it.id), button({ label: '닫기', size: 'small', onClick: closeItem }));
  const info = h('p', 'bha-faint', `그림 파일: public/art/${it.stem}.png${it.iconId ? ` · 아이콘 항목 ${it.iconId}` : ''}${it.note ? ` · ${it.note}` : ''} · 규격 ${canvasOf(it).w}×${canvasOf(it).h} 투명 캔버스${it.group === 'gear' || it.canvas ? '' : `, 그림 긴 쪽이 ${canvasOf(it).w}칸 꽉 채움`}`);
  const body = h('div', 'bha-studio-win__body');
  const msg = h('p', 'bha-studio-msg');
  const gamePlace = placeOf(it.stem); // 지금 게임 배치값 (이 배포본 기준)
  // 편집 중 값: 담은 것 → 지금 게임 값 → 기본
  let draft: { bytes?: Uint8Array; width: number; height: number; url?: string; warnings: string[]; place: ArtPlace | null } = (() => {
    const q = queue.get(it.id);
    return q ? { ...q, place: q.place === undefined ? gamePlace : q.place } : { width: 0, height: 0, warnings: [], place: gamePlace };
  })();
  const changed = () => !!draft.bytes || JSON.stringify(draft.place ?? null) !== JSON.stringify(gamePlace ?? null);
  const toPending = (): Pending => ({ item: it, bytes: draft.bytes, width: draft.width, height: draft.height, url: draft.url, warnings: draft.warnings, ...(JSON.stringify(draft.place ?? null) !== JSON.stringify(gamePlace ?? null) ? { place: draft.place } : {}) });
  const note = () => {
    msg.className = 'bha-studio-msg';
    const parts = [];
    if (draft.bytes) parts.push(`새 그림 ${draft.width}×${draft.height}px · ${Math.ceil(draft.bytes.length / 1024)}KB`, ...draft.warnings);
    if (JSON.stringify(draft.place ?? null) !== JSON.stringify(gamePlace ?? null)) parts.push('배치 바뀜');
    msg.textContent = parts.join(' · ');
    if (draft.warnings.length) msg.classList.add('is-wait');
  };
  const draw = () => {
    body.replaceChildren(placeEditor({
      item: it, nowSrc: nowSrc(it), nowPlace: gamePlace, newSrc: draft.url ?? null, start: draft.place ?? { scale: 1, rot: 0, x: 0, y: 0, snap: true },
      onChange: (pl) => { draft.place = isDefaultPlace(pl) ? null : pl; note(); },
    }));
    note();
  };
  const zone = dropZone(async (files) => {
    const r = await readUpload(it, files[0]!);
    if (typeof r === 'string') { msg.className = 'bha-studio-msg is-fail'; msg.textContent = r; return; }
    if (draft.url) URL.revokeObjectURL(draft.url);
    draft = { ...draft, bytes: r.bytes, width: r.width, height: r.height, url: r.url, warnings: r.warnings };
    draw();
  }, false, 'PNG 고르기 또는 끌어다 놓기 (16~256px · 투명 배경 권장 · 받은 그대로 넣는다) — 그림 없이 배치만 바꿔도 된다');
  const acts = h('div', 'bha-studio-row');
  const keep = button({
    label: '담기 (여러 개 한 번에 반영)', size: 'small', onClick: () => {
      if (!changed()) { queue.delete(it.id); msg.textContent = '바뀐 것이 없다'; renderQueue(); return; }
      queue.set(it.id, toPending());
      renderQueue();
      closeItem();
    },
  });
  keep.dataset.queueOne = '';
  const now = button({
    label: '이것만 바로 게임에 반영', variant: 'primary', onClick: () => {
      if (!changed()) { msg.className = 'bha-studio-msg is-fail'; msg.textContent = '먼저 PNG 를 올리거나 배치를 바꿔 주세요'; return; }
      const p = toPending();
      queue.delete(it.id);
      renderQueue();
      closeItem();
      void doCommit(`${it.name} ${p.bytes ? '그림 교체' : '배치 조정'}`, (s) => planUpload([p], s, stampOf(new Date())), !!it.iconId && !!p.bytes);
    },
  });
  now.dataset.commitOne = '';
  acts.append(keep, now);
  const hist = h('div', 'bha-studio-hist');
  hist.dataset.history = '';
  win.append(head, info, zone, msg, acts, body, h('h3', 'bha-studio-h3', '교체 기록 · 되돌리기'), hist);
  layer.replaceChildren(win);
  draw();
  void drawHistory(it, hist);
}

async function drawHistory(it: StudioItem, box: HTMLElement): Promise<void> {
  const g = gh();
  if (!g) { box.replaceChildren(h('p', 'bha-faint', '토큰을 넣으면 교체 기록이 보인다')); return; }
  box.replaceChildren(h('p', 'bha-faint', '기록 읽는 중…'));
  let list: HistoryEntry[];
  try { list = historyOf(it.stem, await loadArchive(g)); } catch (e) { box.replaceChildren(h('p', 'bha-studio-msg is-fail', explainError(e))); return; }
  const rows: HTMLElement[] = [];
  for (const [i, e] of list.entries()) {
    const row = h('div', 'bha-studio-hrow');
    row.dataset.hist = e.name;
    const thumb = h('span', 'bha-studio-fit bha-studio-fit--thumb');
    row.append(thumb, h('span', 'bha-studio-hrow__t', `${e.label}${i === 0 && e.stamp !== 'orig' ? ' (지금)' : ''}`));
    const btn = button({
      label: '이 그림으로 되돌리기', size: 'small', onClick: async () => {
        const bytes = await g.readBlob(e.sha);
        const c = checkPng(bytes);
        closeItem();
        void doCommit(`${it.name} 그림 되돌리기`, (s) => planRevert(it, e, s, Math.max(c.width, c.height) || 64), !!it.iconId);
      },
    });
    btn.dataset.revert = e.name;
    if (i === 0 && e.stamp !== 'orig') btn.disabled = true;
    row.append(btn);
    rows.push(row);
    // 작은 그림 (보관 폴더는 배포본에 없어서 API 로 읽는다)
    void g.readBlob(e.sha).then((b) => {
      thumb.append(artOf(it, URL.createObjectURL(new Blob([b as BlobPart], { type: e.name.endsWith('.webp') ? 'image/webp' : 'image/png' }))));
      pixelFit(thumb);
    }).catch(() => undefined);
  }
  if (rows.length === 0) rows.push(h('p', 'bha-faint', '아직 이 도구로 바꾼 적이 없다'));
  const hasOrig = list.some((e) => e.stamp === 'orig');
  if (!hasOrig && currentFile(it.stem, ui.files)) {
    const rm = button({ label: '그림 지우기 (원래 아이콘으로)', size: 'small', variant: 'danger', onClick: () => { closeItem(); void doCommit(`${it.name} 그림 지우기`, (s) => planRemove(it, s), false); } });
    rm.dataset.remove = '';
    rows.push(rm);
  }
  box.replaceChildren(...rows);
}

// ── 담은 그림 줄 (여러 장 한 커밋) ──
const queueBar = h('footer', 'bha-studio-queue');
queueBar.dataset.queue = '';
function renderQueue(): void {
  queueBar.hidden = queue.size === 0;
  const names = [...queue.values()].map((p) => p.item.name);
  const go = button({
    label: `${queue.size}개 게임에 반영`, variant: 'primary', onClick: () => {
      const ups = [...queue.values()];
      queue.clear();
      renderQueue();
      render();
      void doCommit(`${ups[0]!.item.name}${ups.length > 1 ? ` 외 ${ups.length - 1}개` : ''} 반영`, (s) => planUpload(ups, s, stampOf(new Date())), ups.some((u) => !!u.item.iconId && !!u.bytes));
    },
  });
  go.dataset.commitAll = '';
  const clear = button({ label: '모두 빼기', size: 'small', onClick: () => { for (const p of queue.values()) if (p.url) URL.revokeObjectURL(p.url); queue.clear(); renderQueue(); render(); } });
  queueBar.replaceChildren(h('span', 'bha-studio-queue__names', `담은 것: ${names.join(', ')}`), clear, go);
}

// ── 목록 ──
const main = h('main', 'bha-studio');
const listBox = h('div', 'bha-studio-list');
function render(): void {
  const token = readToken();
  const top = h('header', 'bha-studio-top');
  top.append(h('h1', 'bha-studio-h1', '그림 바꾸기 도구'), h('span', `bha-chip${token ? '' : ' bha-chip--danger'}`, token ? '토큰 있음' : '토큰 없음'));
  if (token) {
    const clear = button({ label: '토큰 지우기', size: 'small', onClick: () => { writeToken(null); archive = null; render(); } });
    clear.dataset.tokenClear = '';
    top.append(clear);
  }
  const search = el('input', 'bha-studio-input bha-studio-search') as HTMLInputElement;
  search.type = 'search';
  search.placeholder = '이름·id 검색';
  search.value = ui.q;
  search.dataset.search = '';
  search.oninput = () => { ui.q = search.value; drawList(); };
  const tabs = h('nav', 'bha-studio-tabs');
  const groups: [StudioGroup | 'all', string][] = [...STUDIO_GROUPS, ['all', '전체']];
  for (const [g, label] of groups) {
    const n = catalog.filter((x) => g === 'all' || x.group === g).length;
    const b = button({ label: `${label} ${n}`, size: 'small', on: ui.group === g, onClick: () => { ui.group = g; render(); } });
    b.dataset.group = g;
    tabs.append(b);
  }
  const hint = h('p', 'bha-faint', '카드를 눌러 PNG 를 올리거나 배율·각도·위치를 조절한다 → 여러 칸 미리보기 확인 → [게임에 반영]. 여러 개를 담아 한 번에 반영할 수도 있다. 반영하면 검사·배포가 끝난 뒤(보통 몇 분) 게임을 새로고침하면 보인다.');
  main.replaceChildren(top, ...(token ? [] : [tokenPanel(render)]), status, hint, search, tabs, listBox);
  drawList();
  renderQueue();
}
function drawList(): void {
  const rows = catalog.filter((x) => (ui.q ? true : ui.group === 'all' || x.group === ui.group) && matchItem(x, ui.q));
  const cards = rows.map((it) => {
    const p = queue.get(it.id);
    const has = !!currentFile(it.stem, ui.files);
    const c = itemCard({ id: it.id, name: it.name, art: artOf(it, p?.url ?? nowSrc(it)), badge: p ? '담음' : placeOf(it.stem) ? '배치' : has ? '그림' : '아이콘', onClick: () => openItem(it) });
    c.classList.add('bha-studio-card');
    c.append(h('small', 'bha-studio-cardid', it.id)); // 카드에 id (게임 카드 설명 줄은 격자에서 숨는다)
    if (p) c.classList.add('is-queued');
    return c;
  });
  const grid = h('div', 'bha-itemgrid bha-studio-grid');
  grid.append(...cards);
  if (cards.length === 0) grid.append(h('p', 'bha-faint', '찾는 물건이 없다'));
  listBox.replaceChildren(grid);
  pixelFit(grid);
}

export function startStudio(): void {
  document.documentElement.dataset.bhaTheme = FACTIONS[0]?.theme ?? 'hollow';
  mountSprite();
  document.body.append(main, layer, queueBar);
  render();
}

startStudio();
