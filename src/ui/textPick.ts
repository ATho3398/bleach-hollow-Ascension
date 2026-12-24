// 글 고치기 (C.979, GDD 17-5): 해보기용 게임(try.html)에만 들어간다 — 빌드 플러그인이 main.ts 끝에 붙인다. 평소 게임에는 이 파일도 이 CSS 도 없다.
// 띠의 [글 고치기]를 켜고 화면 글자를 누르면, 그 글이 적힌 코드 자리(또는 데이터 칸)를 찾아 고칠 칸을 띄운다. 켠 동안은 누름이 게임으로 가지 않는다.
import '../tools/textPick.css';
import { parsePatch, pathOf, printPatch, readAt, splitPath, walkTree, writeAt, type PatchEntry } from '../config/patch/core';
import { PATCH_TREES } from '../config/patch/runtime';
import { readTryDoc, TRY_DOC_KEY, TRY_INBOX_KEY } from '../config/patch/tryout';
import { findText, putText, textBase, textNow, type Hit } from '../config/patch/uiText';
import { checkText } from '../config/patch/uiTextCore';
import { fixParticles } from '../engine/josa';
import { editable } from '../tools/values/leaves';
import { button, el } from './bha/dom';

interface Pick { base: string; now: string; count: number; save(v: string): void }

let on = false;
let panel: HTMLElement | null = null;

/** 편집본과 툴 받는 칸에 적는다 */
function store(path: string, e: PatchEntry): boolean {
  try {
    const doc = readTryDoc() ?? { format: 1 as const, values: {} };
    if (e.v === e.base) delete doc.values[path];
    else doc.values[path] = e;
    localStorage.setItem(TRY_DOC_KEY, printPatch(doc));
    const raw = localStorage.getItem(TRY_INBOX_KEY);
    const box = raw ? parsePatch(raw) : { format: 1 as const, values: {} };
    box.values[path] = e;
    localStorage.setItem(TRY_INBOX_KEY, printPatch(box));
    return true;
  } catch {
    return false;
  }
}

/** 누른 자리의 글자 */
function textAt(x: number, y: number): Text | null {
  const top = document.elementFromPoint(x, y);
  const range = document.createRange();
  const hits: Text[] = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    const host = n.parentElement;
    if (!n.data.trim() || !host || host.closest('.bha-textpick, .bha-testband, script, style')) continue;
    range.selectNodeContents(n);
    if (![...range.getClientRects()].some((r) => x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6)) continue;
    // 위에 뜬 창에 가린 글은 뺀다: 맨 위 물건과 이어져 있거나, 누름을 안 받는 글
    if (top && !top.contains(host) && !host.contains(top) && getComputedStyle(host).pointerEvents !== 'none') continue;
    if (host.checkVisibility && !host.checkVisibility({ opacityProperty: true, visibilityProperty: true } as CheckVisibilityOptions)) continue;
    hits.push(n);
  }
  return hits.sort((a, b) => Number(!!top?.contains(b)) - Number(!!top?.contains(a)) || a.data.length - b.data.length)[0] ?? null;
}

/** 데이터·밸런스의 글 (물건 이름·설명): 이미 '수치·문구'로 고칠 수 있는 칸 */
function dataPicks(shown: string, redraw: (from: string, to: string) => void): Pick[] {
  const t = shown.trim();
  const by = new Map<string, string[]>();
  for (const [tree, root] of PATCH_TREES) walkTree(root, (segs, v) => {
    if (typeof v !== 'string' || v.length < 2 || !/[가-힣]/.test(v) || !t.includes(fixParticles(v)) || !editable(tree, segs, v)) return;
    (by.get(v) ?? by.set(v, []).get(v)!).push(pathOf(tree, segs));
  });
  return [...by].sort((a, b) => b[0].length - a[0].length).slice(0, 3).map(([now, paths]) => {
    const was = readTryDoc()?.values;
    const bases = paths.map((p) => String(was?.[p]?.base ?? now));
    const base = bases[0]!;
    let cur = now;
    return {
      base, now, count: paths.length,
      save(v) {
        paths.forEach((p, i) => {
          const s = splitPath(p)!;
          if (typeof readAt(PATCH_TREES.get(s.tree), s.segs) === 'string') writeAt(PATCH_TREES.get(s.tree), s.segs, v);
          store(p, { v, base: bases[i]! });
        });
        redraw(fixParticles(cur), fixParticles(v));
        cur = v;
      },
    };
  });
}

function picksOf(node: Text): Pick[] {
  const host = node.parentElement!;
  const seen = new Set<string>();
  const out: Pick[] = [];
  const redraw = (from: string, to: string): void => {
    if (node.isConnected && from) node.data = node.data.replace(from, () => to);
  };
  const add = (hits: readonly Hit[]): void => {
    const by = new Map<string, Hit[]>();
    for (const h of hits) {
      const b = textBase(h.path);
      if (!seen.has(b)) (by.get(b) ?? by.set(b, []).get(b)!).push(h);
    }
    for (const [base, group] of by) {
      if (out.length >= 5) return;
      seen.add(base);
      const paths = [...new Map(group.map((h) => [h.path, h])).values()];
      let shown = group[0]!.shown;
      out.push({
        base, now: textNow(paths[0]!.path), count: paths.length,
        save(v) {
          const made = paths.map((h) => putText(h, v));
          for (const h of paths) store(h.path, { v, base });
          const next = fixParticles(made[0]!).trim();
          redraw(shown, next);
          shown = next;
        },
      });
    }
  };
  // 눌린 글자 그대로 → 없으면 그 글을 담은 상자의 글(글자마다 나눠 그린 것) 순으로 찾는다
  const direct = findText(node.data, fixParticles);
  // 통째로 찾았으면 나머지는 그 글에 끼워진 조각({글}·{이름} 자리)만 — '4' + '단계' 를 '4단계' 라는 다른 글로 오해하지 않게
  const full = direct.filter((h) => h.whole);
  const inHole = (t: string): boolean => !full.length || full.some((h) => h.args.some((a) => typeof a === 'string' && fixParticles(a).includes(t)));
  add(direct.filter((h) => h.whole || inHole(h.shown)));
  const data = dataPicks(node.data, redraw).filter((d) => fixParticles(d.now) === node.data.trim() || inHole(fixParticles(d.now)));
  if (!direct.length && !data.length) for (let e: HTMLElement | null = host, i = 0; e && i < 3 && !out.length; e = e.parentElement, i++) if ((e.textContent ?? '').length < 200) add(findText(e.textContent ?? '', fixParticles));
  // 통째로 같은 데이터 글(물건 이름)은 섞인 글보다 앞에
  const whole = data.filter((d) => fixParticles(d.now) === node.data.trim());
  return [...whole, ...out, ...data.filter((d) => !whole.includes(d))].slice(0, 6);
}

function close(): void {
  panel?.remove();
  panel = null;
}

function row(p: Pick): HTMLElement {
  const box = el('div', 'bha-textpick__row');
  const input = el('textarea', 'bha-textpick__in');
  input.value = p.now;
  input.rows = Math.min(4, Math.max(1, Math.ceil(p.now.length / 28)));
  input.dataset.vkbSkip = '';
  input.setAttribute('aria-label', '바꿀 글');
  const msg = el('div', 'bha-textpick__msg');
  const save = button({ label: '바꾸기', variant: 'primary', size: 'small', onClick: () => put(input.value) });
  const back = button({ label: '원래대로', size: 'small', onClick: () => { input.value = p.base; put(p.base); } });
  const say = (lines: readonly string[]): void => msg.replaceChildren(...lines.map((t) => el('p', '', t)));
  const check = (): boolean => {
    const bad = checkText(p.base, input.value);
    say(bad.map((i) => `${i.level === 'block' ? '안 됨' : '주의'} · ${i.text}`));
    save.disabled = bad.some((i) => i.level === 'block');
    return !save.disabled;
  };
  function put(v: string): void {
    if (!check()) return;
    p.save(v);
    msg.prepend(el('p', '', v === p.base ? '원래 글로 되돌렸습니다.' : '바꿨습니다. 다시 그려지는 화면부터 새 글로 나오고, 툴의 [게임에 반영]에 담겼습니다.'));
  }
  input.oninput = () => void check();
  const acts = el('div', 'bha-textpick__acts');
  acts.append(save, back);
  box.append(el('p', 'bha-textpick__was', p.base), input, msg, acts);
  if (p.count > 1) box.insertBefore(el('p', 'bha-textpick__note', `이 글을 쓰는 ${p.count}곳이 함께 바뀝니다. 한 곳만 바꾸려면 툴에서 이 글을 찾아 주세요.`), acts);
  return box;
}

function open(node: Text | null, y: number): void {
  close();
  const p = (panel = el('div', `bha-textpick${y > innerHeight / 2 ? ' is-top' : ''}`)); // 누른 글자를 가리지 않게 반대쪽에
  p.setAttribute('role', 'dialog');
  p.setAttribute('aria-label', '글 고치기');
  const head = el('div', 'bha-textpick__head');
  head.append(el('b', '', '글 고치기'), button({ label: '닫기', size: 'small', onClick: close }));
  p.append(head);
  const list = node ? picksOf(node) : [];
  p.append(...list.map(row));
  if (!node) p.append(el('p', 'bha-textpick__note', '글자를 눌러 주세요. 그림에 그려진 글은 고칠 수 없습니다.'));
  else if (!list.length) p.append(el('p', 'bha-textpick__note', `'${node.data.trim().slice(0, 40)}'은(는) 여기서 고칠 수 없는 글입니다. 숫자이거나, 게임이 구별·저장에 쓰는 글입니다.`));
  // 게임의 단축키가 글 쓰는 동안 안 눌리게
  for (const k of ['keydown', 'keyup', 'keypress'] as const) p.addEventListener(k, (e) => { e.stopPropagation(); if (k === 'keydown' && e.key === 'Escape') close(); });
  document.body.append(p);
}

const mine = (e: Event): boolean => e.target instanceof Element && !!e.target.closest('.bha-textpick, .bha-testband');
function hold(e: Event): void {
  if (!on || mine(e)) return;
  e.stopImmediatePropagation();
  if (e.type === 'click' || e.type === 'contextmenu') e.preventDefault();
  if (e.type === 'pointerup') open(textAt((e as PointerEvent).clientX, (e as PointerEvent).clientY), (e as PointerEvent).clientY);
}
for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click', 'dblclick', 'contextmenu']) addEventListener(k, hold, { capture: true, passive: false });

function mount(): void {
  const band = document.querySelector('.bha-testband.is-try');
  if (!band) return void setTimeout(mount, 200);
  const b = el('button', 'bha-testband__off', '글 고치기');
  b.type = 'button';
  b.setAttribute('aria-pressed', 'false');
  b.onclick = () => {
    on = !on;
    b.setAttribute('aria-pressed', String(on));
    b.textContent = on ? '글자를 누르세요 · 그만' : '글 고치기';
    if (!on) close();
  };
  band.append(b);
}
mount();
