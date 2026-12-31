// 옵션 고르는 창 (C.1003, GDD 17-5): 1단계 큰 종류 → 2단계 세부 → 3단계 수치. 세부가 하나면 건너뛴다. 누른 단추 가까이에 뜨고 화면 밖으로 나가지 않는다.
// 키보드: 화살표로 옮기고 Enter 로 고르고 Esc 로 한 단계 뒤로.
import type { PatchFx, PatchFxList } from '../../config/patch/core';
import { button, el, icon } from '../../ui/bha/dom';
import { detailOf, freshFx, fxDetail, fxText, fxWarnings, FX_GROUPS, newDetails, realSpeedPct, sameFx, searchFx, speedNote, type FxDetail, type FxGroup } from './fxCatalog';
import { fxInputs } from './fxInputs';

const RECENT_KEY = 'bha-patch-fx-recent';
const RECENT_MAX = 5;
function recent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!fxDetail(x)).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
function remember(id: string): void {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...recent().filter((x) => x !== id)].slice(0, RECENT_MAX)));
  } catch {
    /* 저장 못 해도 고르는 데는 상관없다 */
  }
}

export interface PickOpts {
  /** 이 단추 가까이에 */
  anchor: HTMLElement;
  /** 지금 있는 옵션 */
  list: PatchFxList;
  /** 바꿀 줄 (없으면 새로 넣기) */
  replace?: PatchFx;
  done(fx: PatchFx): void;
}

export function openFxPicker(o: PickOpts): void {
  const box = el('dialog', 'bha-pt-fxpick');
  box.setAttribute('aria-label', o.replace ? '옵션 바꾸기' : '옵션 추가');
  const mouse = matchMedia('(pointer: fine)').matches; // 폰에서는 열자마자 글자판이 뜨지 않게
  const close = (): void => {
    removeEventListener('resize', place);
    box.close();
    box.remove();
  };
  let back: (() => void) | null = null;

  function place(): void {
    const gap = 8;
    const a = o.anchor.getBoundingClientRect();
    const w = box.offsetWidth;
    const hgt = box.offsetHeight;
    const below = a.bottom + gap;
    const top = below + hgt <= innerHeight - gap ? below : a.top - gap - hgt >= gap ? a.top - gap - hgt : innerHeight - gap - hgt;
    box.style.left = `${Math.max(gap, Math.min(a.left, innerWidth - gap - w))}px`;
    box.style.top = `${Math.max(gap, top)}px`;
  }
  /** 머리줄 + 내용. 돌아갈 곳이 있으면 ‹ */
  function page(title: string, prev: (() => void) | null, ...body: Node[]): void {
    back = prev;
    const head = el('header', 'bha-pt-fxpick__head');
    if (prev) head.append(button({ label: '뒤로', icon: 'i-chevron-left', iconOnly: true, onClick: prev }));
    const x = button({ label: '닫기', icon: 'i-close', iconOnly: true, onClick: close });
    head.append(el('h3', 'bha-pt-h3', title), x);
    box.replaceChildren(head, ...body);
    place();
  }
  const row = (cls: string, ic: string | null, name: string, desc: string, on: boolean, go: () => void): HTMLButtonElement => {
    const b = el('button', `bha-pt-fxopt ${cls}`);
    b.type = 'button';
    if (ic) b.append(icon(ic));
    const t = el('span', 'bha-pt-fxopt__t');
    t.append(el('b', '', name));
    if (desc) t.append(el('small', '', desc));
    b.append(t);
    if (on) b.setAttribute('aria-current', 'true');
    b.onclick = go;
    return b;
  };
  const now = o.replace ? detailOf(o.replace) : undefined;
  const has = (det: FxDetail): boolean => o.list.some((f) => f !== o.replace && detailOf(f)?.detail === det);
  const realText = (f: PatchFx): string => { const v = realSpeedPct(f); return v === null ? '' : `실제 약 ${v.toFixed(0)}%`; };
  const detailRow = (group: FxGroup, det: FxDetail, path: boolean, prev: () => void): HTMLButtonElement =>
    row('', group.icon, path && group.details.length > 1 ? `${group.name} › ${det.name}` : det.name, [fxText(freshFx(det, o.replace)), realText(freshFx(det, o.replace)), has(det) ? '이미 있음' : ''].filter(Boolean).join(' · '), now?.detail === det, () => choose(group, det, prev));
  const groupRow = (g: FxGroup): HTMLButtonElement => row('is-group', g.icon, g.name, g.desc, now?.group === g, () => (newDetails(g).length === 1 ? choose(g, newDetails(g)[0]!, kinds) : details(g)));

  /** 1단계: 찾기 · 최근 쓴 것 · 큰 종류 */
  function kinds(): void {
    const find = el('input', 'bha-pt-input bha-pt-fxfind');
    find.type = 'search';
    find.placeholder = '찾기 (힘, 회복, 보호막 …)';
    find.setAttribute('aria-label', '옵션 찾기');
    const out = el('div', 'bha-pt-fxopts');
    const chips = el('div', 'bha-pt-fxrecent');
    const last = recent().map((id) => fxDetail(id)!).filter((x) => !x.detail.old);
    if (last.length) chips.append(el('span', 'bha-pt-note', '최근'), ...last.map((x) => button({ label: x.group.details.length > 1 && x.group.id !== 'stat' && x.group.id !== 'speed' ? `${x.group.name} › ${x.detail.name}` : x.detail.name, onClick: () => choose(x.group, x.detail, kinds) })));
    chips.hidden = !last.length;
    const fill = (): void => {
      const q = find.value.trim();
      chips.hidden = !last.length || !!q;
      if (!q) return out.replaceChildren(...FX_GROUPS.map(groupRow));
      const hit = searchFx(q);
      out.replaceChildren(...(hit.length ? hit.map((x) => detailRow(x.group, x.detail, true, () => { kinds(); })) : [el('p', 'bha-pt-note bha-pt-empty', '그런 옵션이 없습니다. 다른 말로 찾아 보세요.')]));
      out.scrollTop = 0;
    };
    find.oninput = () => { fill(); place(); };
    find.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (find.value.trim()) out.querySelector('button')?.click(); }
      if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); out.querySelector('button')?.focus(); }
    };
    fill();
    page(o.replace ? '옵션 바꾸기' : '옵션 추가', null, find, chips, out);
    if (mouse) find.focus();
    else out.querySelector('button')?.focus({ preventScroll: true });
  }

  /** 2단계: 세부 */
  function details(g: FxGroup): void {
    const out = el('div', 'bha-pt-fxopts');
    out.append(...newDetails(g).map((x) => detailRow(g, x, false, () => details(g))));
    page(g.name, kinds, out);
    (out.querySelector<HTMLElement>('[aria-current]') ?? out.querySelector('button'))?.focus();
  }

  /** 세부를 골랐다: 바꾸기면 바로 끝(수치는 줄에서 고친다), 새로 넣기면 3단계 */
  function choose(g: FxGroup, det: FxDetail, prev: () => void): void {
    if (o.replace) {
      remember(det.id);
      close();
      return o.done(freshFx(det, o.replace));
    }
    numbers(g, det, prev);
  }

  /** 3단계: 수치 — 기본값이 들어 있어 바로 넣을 수 있다 */
  function numbers(g: FxGroup, det: FxDetail, prev: () => void): void {
    let fx = freshFx(det);
    const say = el('p', 'bha-pt-fxsay');
    const more = el('div', 'bha-pt-issues');
    const add = button({ label: '이 옵션 넣기', variant: 'primary', block: true, onClick: () => {
      if (inputs.error()) return;
      remember(det.id);
      close();
      o.done(fx);
    } });
    const draw = (): void => {
      const err = inputs.error();
      say.textContent = fxText(fx);
      add.disabled = !!err;
      const lines: [string, string][] = [
        ...(err ? [['is-block', err] as [string, string]] : []),
        ...(o.list.some((f) => sameFx(f, fx)) ? [['is-note', `${det.stack ?? '이미 있음 — 더해집니다'}.`] as [string, string]] : []),
        ...(speedNote(fx) ? [['is-note', speedNote(fx)] as [string, string]] : []),
        ...(det.note ? [['is-note', `${det.note}.`] as [string, string]] : []),
        ...fxWarnings(fx).map((t) => ['is-warn', t] as [string, string]),
      ];
      more.replaceChildren(...lines.map(([c, t]) => el('p', `bha-pt-issue ${c}`, t)));
      place();
    };
    const inputs = fxInputs(det, fx, { range: true, name: det.name, onChange: (f) => { fx = f; }, onState: () => draw(), onEnter: () => add.click() });
    const mid = el('div', 'bha-pt-fxnums');
    mid.append(inputs.el, el('small', 'bha-pt-note', '게임에 이렇게 보입니다'), say, more);
    page(g.details.length > 1 ? `${g.name} › ${det.name}` : det.name, prev, mid, add);
    draw();
    if (mouse) box.querySelector<HTMLInputElement>('input')?.focus();
    else add.focus({ preventScroll: true });
  }

  box.oncancel = (e) => {
    e.preventDefault();
    if (back) back();
    else close();
  };
  // 바깥을 누르면 닫는다 (안에서 누르기 시작해 밖에서 뗀 것은 빼고)
  box.onpointerdown = (e) => {
    const r = box.getBoundingClientRect();
    if (e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close();
  };
  box.onkeydown = (e) => {
    const dir = { ArrowDown: 'y', ArrowUp: '-y', ArrowRight: 'x', ArrowLeft: '-x' }[e.key];
    const all = [...box.querySelectorAll<HTMLElement>('.bha-pt-fxopt')];
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (!dir || at < 0) return;
    e.preventDefault();
    const top = all[0]!.offsetTop;
    const cols = Math.max(1, all.filter((b) => b.offsetTop === top).length);
    const next = at + (dir.endsWith('y') ? cols : 1) * (dir.startsWith('-') ? -1 : 1);
    if (next < 0 && dir === '-y') box.querySelector<HTMLElement>('input')?.focus();
    else all[Math.min(all.length - 1, Math.max(0, next))]!.focus();
  };
  document.body.append(box);
  addEventListener('resize', place);
  box.showModal();
  if (now && now.group.details.length > 1) details(now.group);
  else kinds();
}
