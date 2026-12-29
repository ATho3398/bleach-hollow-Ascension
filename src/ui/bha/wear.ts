// 착용 화면 공용 부품 (GDD 9-3): 장비 탭(equipView)·각인 화면(engraveWear)·펫 화면(petView)이 같은 칸·같은 틀·같은 조작을 쓴다.
//  왼쪽 = 대상 그림 가운데 + 양옆 세로 칸(bha-eqdoll) / 오른쪽 = 분류 탭 + 바둑판(bha-eqright) / 아래 = 고정 줄(bha-eqfoot).
// 종족·물건 무관 — 이름·그림·동작은 부르는 쪽이 준다.
import { numText } from '../../numText';
import { shownName } from '../displayName';
import { changeMark, powerMark } from './compareBox';
import { button, h, icon } from './dom';
import { enableDrag } from './dragdrop';
import { enableDragScroll, revealInRow } from './dragScroll';
import { categoryTabs, itemCard, type ItemCardSpec, type ItemDialogSpec, type TabSpec } from './itemUi';
import { lcdHead, lcdPageParts, selectLast } from './lcdpage';
import { trapModalFocus } from './modalFocus';
import { getOverlayHost, registerLayer } from './overlayHost';
import { scrollArrows } from './scrollArrows';

export type WearSort = 'grade' | 'kind' | 'plus';
export const WEAR_SORT_NAMES: Record<WearSort, string> = { grade: '등급순', kind: '종류순', plus: '강화순' };

/** 정렬 버튼: 누를 때마다 다음 기준 (기본 = 등급 → 종류 → 강화, names 순서대로) */
export function sortButton<S extends string = WearSort>(sort: S, onSort: (next: S) => void, names: Record<S, string> = WEAR_SORT_NAMES as Record<S, string>): HTMLButtonElement {
  const all = Object.keys(names) as S[];
  const b = button({ label: names[sort], icon: 'i-swap', size: 'small', onClick: () => onSort(all[(all.indexOf(sort) + 1) % all.length]!) });
  b.dataset.act = 'sort';
  return b;
}

export interface WearSlotSpec {
  /** data-slot — 놓을 곳·칸 고르기·초점 되돌리기가 이 이름으로 찾는다 */
  slot: string;
  /** 칸 이름 (빈 칸 글자) */
  label: string;
  /** 착용한 것의 이름 — 없으면 빈 칸 */
  name?: string;
  art?: Element;
  /** 빈 칸 아이콘 */
  icon: string;
  grade?: string;
  /** 오른쪽 위 작은 글자 ('+3' · '×2') */
  plus?: string;
  /** 아직 안 열린 칸 = 자물쇠 */
  locked?: boolean;
  /** 바꿀 수 없는 칸 (강화만) — 끌기·칸 고르기 대상이 아니다 */
  fixed?: boolean;
  /** 착용할 칸으로 고름 — 굵은 테두리 + 밝은 바탕 + '선택' */
  on?: boolean;
  cls?: string;
  /** aria-label 전체 (없으면 '칸 이름: 이름') */
  aria?: string;
  title?: string;
  onClick: () => void;
}

/** 착용 칸 하나: 그림 + 이름 + 등급 테두리 + 강화 표시. 빈 칸 = 종류 아이콘 + 칸 이름, 잠긴 칸 = 자물쇠 + 칸 이름 */
export function wearSlot(s: WearSlotSpec): HTMLButtonElement {
  const full = s.name !== undefined && !s.locked;
  const b = h('button', ['bha-eqslot', s.cls, full ? s.grade && `is-grade-${s.grade}` : 'is-empty', s.locked && 'is-locked', s.fixed && 'is-fixed', s.on && 'is-on'].filter(Boolean).join(' '));
  b.type = 'button';
  b.dataset.slot = s.slot;
  if (!s.locked && !s.fixed) b.dataset.drag = 'slot';
  b.append(s.locked ? icon('i-lock') : full && s.art ? s.art : icon(s.icon), h('span', 'bha-eqslot__name', full ? shownName(s.name!) : s.label));
  if (full && s.plus) b.append(h('b', 'bha-eqslot__plus', s.plus));
  if (s.on !== undefined) b.setAttribute('aria-pressed', String(s.on));
  if (s.on) b.append(h('span', 'bha-eqslot__on', '선택'));
  b.setAttribute('aria-label', s.aria ?? `${s.label}: ${s.locked ? '잠김' : full ? s.name! : '비어 있음'}`);
  if (s.title) b.title = s.title;
  b.onclick = s.onClick;
  return b;
}

/** 세로 칸 줄. caption = 줄 위 작은 글자 ('강화 전용' · '착용') */
export function wearCol(slots: readonly HTMLElement[], caption?: string): HTMLElement {
  const c = h('div', 'bha-eqcol');
  if (caption) c.append(h('small', 'bha-eqcol__cap', caption));
  c.append(...slots);
  return c;
}

/** 가운데 대상: 그림 칸 + 이름 줄들 */
export function wearFigure(art: Element, who: readonly Node[]): HTMLElement {
  const f = h('div', 'bha-eqfigure');
  const w = h('div', 'bha-eqfigure__who');
  w.append(...who);
  f.append(art, w);
  return f;
}

/** 왼쪽 반: 칸 줄 · 대상 · 칸 줄. note = 아래 한 줄 (모험 중 등) */
export function wearLeft(colL: HTMLElement, figure: HTMLElement, colR: HTMLElement, note?: string | null): { left: HTMLElement; doll: HTMLElement } {
  const doll = h('div', 'bha-eqdoll');
  doll.append(colL, figure, colR);
  const left = h('div', 'bha-eqleft');
  left.append(doll);
  if (note) left.append(h('p', 'bha-eqnote', note));
  return { left, doll };
}

/** 오른쪽 반: 분류 탭 줄(좁히지 않고 가로로 끌어 본다 · 넘친 쪽 화살표) + 바둑판. slotName = 고른 칸 이름 (없으면 없음) — '장신구 2에 착용' 은 탭 줄 오른쪽 끝,
 *  그 자리를 aside(블록 탭의 정렬 버튼)가 쓰면 바둑판 위 한 줄 */
export function wearRight(specs: TabSpec[], current: string, onPick: (id: string) => void, label: string, slotName: string | null, grid: HTMLElement, signal: AbortSignal, aside?: HTMLElement): { right: HTMLElement; tabs: HTMLElement; bar: HTMLElement } {
  const tabs = categoryTabs(specs, current, onPick, label);
  enableDragScroll(tabs, signal);
  requestAnimationFrame(() => {
    if (!tabs.isConnected || !tabs.parentElement) return;
    scrollArrows(tabs, tabs.parentElement, 'x');
    const on = tabs.querySelector<HTMLElement>('.is-on');
    if (on) revealInRow(tabs, on);
  });
  grid.classList.add('bha-itemgrid--equip');
  const right = h('div', 'bha-eqright');
  const bar = h('div', 'bha-eqbar');
  const head = slotName ? [h('b', 'bha-eqright__head', `${slotName}에 착용`)] : [];
  bar.append(tabs, ...(aside ? [aside] : head));
  right.append(bar, ...(aside ? head : []), grid);
  return { right, tabs, bar };
}

/** 아래 고정 줄: 왼쪽 끝 = 가진 수, 오른쪽 = 버튼들 */
export function wearFoot(count: { text: string | Node; aria: string }, buttons: readonly HTMLElement[]): HTMLElement {
  const foot = h('div', 'bha-eqfoot');
  const c = h('span', 'bha-chip bha-eqfoot__count');
  c.append(count.text);
  c.setAttribute('aria-label', count.aria);
  foot.append(c, ...buttons);
  return foot;
}

/** 착용할 칸 (GDD 9-3): 고른 칸이 이 종류를 받으면 그 칸, 아니면 빈 칸 → 앞 칸. picked = 먼저 볼 순서 (지금 고른 칸 · 이 종류에서 마지막으로 고른 칸) */
export function wearTarget<S extends string>(picked: readonly (string | null | undefined)[], slots: readonly S[], empty: (s: S) => boolean): S {
  for (const p of picked) if (slots.includes(p as S)) return p as S;
  return slots.find(empty) ?? slots[0]!;
}

/** 상세 창 한 줄: 고른 칸에 지금 착용한 것과 비교한 변화 ('장신구 2 | 착용 중: 영웅 힘 장신구 대비 | 전투력 ▲ +120'). cur = 착용 중인 이름(빈 칸 = null) */
export function wearVersus(slotName: string, cur: string | null, marks: readonly { label: string; mark: HTMLElement | null }[]): HTMLElement {
  const p = h('p', 'bha-wearvs');
  p.dataset.wearVs = '';
  p.append(h('b', 'bha-wearvs__slot', slotName), h('span', '', cur === null ? '빈 칸 대비' : `착용 중: ${shownName(cur)} 대비`));
  const changed = marks.filter((m) => m.mark !== null);
  if (!changed.length) p.append(h('span', 'bha-wearvs__mark', '변화 없음'));
  for (const m of changed) {
    const s = h('span', 'bha-wearvs__mark', m.label);
    s.append(m.mark!);
    p.append(s);
  }
  return p;
}

export interface WearCardSpec extends ItemCardSpec {
  /** 끌기 이름 (data-drag) */
  drag: string;
  /** 그림 왼쪽 작은 숫자 줄들 (강화 단계 '+3' · 가진 수 '×4') */
  nums?: readonly string[];
  /** 고른 칸에 착용했을 때 전투력 변화 (0 = 표시 없음) */
  power?: number;
  /** 전투력이 아닌 변화 (펫 특성: 같은 종류끼리의 효과 차이) */
  change?: { delta: number; text: string };
}
/** 바둑판 카드 (자리가 하나도 안 겹친다): 맨 윗줄 = 배지('n번 착용') 또는 오른쪽 전투력 ▲▼ / 그림 — 옆에 숫자 / 이름 · 등급 테두리 */
export function wearCard(s: WearCardSpec): HTMLElement {
  const card = itemCard(s);
  card.dataset.drag = s.drag;
  let aria = card.getAttribute('aria-label') ?? '';
  if (s.nums?.length) {
    const n = h('span', 'bha-itemcard__nums');
    n.append(...s.nums.map((t) => h('b', '', t)));
    card.append(n);
    aria += ` ${s.nums.join(' ')}`;
  }
  const mark = s.change ? changeMark(s.change.delta, s.change.text, 'bha-itemcard__power') : powerMark(s.power ?? 0, 'bha-itemcard__power');
  if (mark) {
    card.append(mark);
    aria += s.change ? ` 효과 ${s.change.delta > 0 ? '+' : '−'}${s.change.text}` : ` 전투력 ${s.power! > 0 ? '+' : '−'}${numText(Math.abs(s.power!))}`;
  }
  card.setAttribute('aria-label', aria);
  return card;
}

export interface WearActionsSpec {
  /** 착용 중인 것을 보고 있나 → [해제]만 */
  worn: boolean;
  /** 고른 칸에 다른 것이 있나 — 버튼 글자 '착용 (교체)' */
  full: boolean;
  /** 못 바꾸는 이유 · 비교할 수 없는 이유 (버튼은 흐리게 남는다) */
  why: string | null;
  compareWhy?: string | null;
  compareLabel?: string;
  close: () => void;
  onWear: () => void;
  onTakeOff: () => void;
  onCompare: () => void;
}
/** 상세 창 [착용]/[착용 (교체)]/[해제] · [착용한 것과 비교] — 장비·각인석·펫 특성이 같은 버튼. [착용] = 고른 칸에 바로, 비교 = 착용 중인 것을 볼 때만 없음 */
export function wearItemActions(o: WearActionsSpec): ItemDialogSpec['actions'] {
  const lock = { disabled: o.why !== null, note: o.why ?? undefined };
  if (o.worn) return [{ key: 'unequip', label: () => '해제', variant: 'ghost', ...lock, onClick: () => { o.close(); o.onTakeOff(); } }];
  const cmp = o.compareWhy ?? null;
  return [
    { key: 'equip', label: () => `착용${o.full ? ' (교체)' : ''}`, variant: 'primary', ...lock, onClick: () => { o.close(); o.onWear(); } },
    { key: 'compare', label: () => o.compareLabel ?? '착용한 것과 비교', variant: 'ghost', disabled: cmp !== null, note: cmp ?? undefined, onClick: o.onCompare },
  ];
}

/** 끌어다 놓기: 카드 → 칸 = 착용, 칸 → 오른쪽 바둑판 = 해제(onTakeOff 가 있을 때), 칸 → 다른 칸 = 옮기기(onMove 가 있을 때) */
export function wearDrag(o: { page: HTMLElement; roots: readonly HTMLElement[]; locked: boolean; worn: (slot: string) => boolean; slots: readonly string[]; onWear: (id: string, slot: string) => void; onTakeOff?: (slot: string) => void; onMove?: (from: string, to: string) => void }): void {
  for (const root of o.roots) enableDrag<{ slot?: string; id?: string }>({
    root,
    scope: () => o.page,
    sourceOf: (n) => {
      if (o.locked) return null;
      if (n.dataset.item) return { id: n.dataset.item };
      return n.dataset.slot && o.worn(n.dataset.slot) ? { slot: n.dataset.slot } : null;
    },
    targetSelector: '.bha-eqslot[data-slot], .bha-eqright',
    onDrop: (src, target) => {
      const to = target?.dataset.slot;
      if (src.id && to && o.slots.includes(to)) o.onWear(src.id, to);
      else if (src.slot && to && o.slots.includes(to)) o.onMove?.(src.slot, to);
      else if (src.slot && target?.classList.contains('bha-eqright')) o.onTakeOff?.(src.slot);
    },
  });
}

/** 다시 그린 뒤 하이라이트를 방금 만진 칸·카드·버튼으로 ('slot:…' · 'act:…' · 'item:…') */
export function wearRestore(key: string | null, at: { doll: HTMLElement; foot: HTMLElement; reveal: (id: string) => HTMLElement | null }): void {
  if (!key) return;
  const cut = key.indexOf(':');
  const [kind, id] = [key.slice(0, cut), key.slice(cut + 1)];
  const el = kind === 'slot' ? at.doll.querySelector<HTMLElement>(`.bha-eqslot[data-slot="${id}"]`)
    : kind === 'act' ? at.foot.querySelector<HTMLElement>(`[data-act="${id}"]`)
    : at.reveal(id);
  // 기기 선택은 새 화면에서 키보드 초점이 있는 항목을 고른다 (device.ts refresh)
  el?.focus({ preventScroll: true });
}

/** 못 쓰는 아래 줄 버튼 = 흐리게 자리 유지, 누르면 이유 (C.291, PROMPT 5절 4) */
export function blockButton(b: HTMLButtonElement, reason: string | null, tell: (reason: string) => void): void {
  if (!reason) return;
  b.classList.add('is-disabled');
  b.setAttribute('aria-disabled', 'true');
  b.onclick = () => tell(reason);
}

export interface WearKeysSpec {
  scope: () => HTMLElement;
  doll: HTMLElement;
  /** 왼쪽 세로줄 칸 수 */
  leftCount: number;
  tabs: HTMLElement;
  grid: HTMLElement;
  signal: AbortSignal;
  /** 하이라이트를 그 항목으로 (기본 = 기기에 'bha-goto') */
  go?: (from: HTMLElement, to: HTMLElement) => void;
}

/** 좌우 키 (GDD 108장 5번): 왼쪽 세로줄 ↔ 오른쪽 세로줄 ↔ 바둑판, 분류 탭 위에서는 옆 탭 */
export function wearKeys(o: WearKeysSpec): void {
  const { doll, tabs, grid, leftCount: nL } = o;
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (document.querySelector('.bha-itemdialog, .bha-confirm')) return;
    const cur = o.scope().querySelector<HTMLElement>('.bha-sel');
    if (!cur || !(doll.contains(cur) || tabs.contains(cur) || grid.contains(cur))) return;
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    if (cur.matches('[role="tab"]')) {
      const all = [...tabs.querySelectorAll<HTMLElement>('[role="tab"]')];
      all[(all.indexOf(cur) + dir + all.length) % all.length]?.click();
      e.preventDefault();
      return;
    }
    let target: HTMLElement | null = null;
    const slots = [...doll.querySelectorAll<HTMLElement>('.bha-eqslot')];
    const cards = [...grid.querySelectorAll<HTMLElement>('.bha-itemcard')];
    if (slots.includes(cur)) {
      const i = slots.indexOf(cur);
      if (dir > 0) target = i < nL ? slots[Math.min(slots.length - 1, i + nL)]! : cards[0] ?? tabs.querySelector<HTMLElement>('[aria-selected="true"]');
      else target = i >= nL ? slots[Math.min(nL - 1, i - nL)]! : null;
    } else {
      const i = cards.indexOf(cur);
      if (dir < 0) {
        const cols = Math.max(1, Math.round(grid.clientWidth / Math.max(1, cards[0]?.offsetWidth ?? 1)));
        target = i >= 0 && i % cols !== 0 ? cards[i - 1]! : slots[nL] ?? null;
      } else target = i >= 0 && i + 1 < cards.length ? cards[i + 1]! : null;
    }
    if (!target) return;
    e.preventDefault();
    if (o.go) o.go(cur, target);
    else target.dispatchEvent(new CustomEvent('bha-goto', { bubbles: true }));
  }, { signal: o.signal });
}

export interface WearPageParts {
  left: HTMLElement;
  right: HTMLElement;
  foot: HTMLElement;
  /** 붙인 뒤 한 번 (초점·스크롤 되돌리기) */
  restore?: () => void;
}
export interface WearPage {
  /** 화면 (칸 고르기·끌기 범위) */
  app: HTMLElement;
  /** 지금 값으로 다시 그린다 */
  draw(): void;
  close(): void;
}

/** 가방 장비 탭과 같은 틀의 전체 화면 (지금 화면 위에 덮는 층 — 어느 화면에서 열어도 같다). 닫기 = × · 뒤로 */
export function openWearPage(o: { id: string; title: string; chips: () => HTMLElement[]; aside?: () => HTMLElement[]; build: (page: WearPage, signal: AbortSignal) => WearPageParts; onClose?: () => void }): WearPage {
  const layer = h('div', 'bha-layer bha-wearlayer');
  layer.dataset.wearPage = o.id;
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', o.title);
  const app = h('main', '');
  layer.append(app);
  let ctl = new AbortController();
  let closed = false;
  let untrap: () => void = () => {};
  let unregister: () => void = () => {};
  const close = (): void => {
    if (closed) return;
    closed = true;
    ctl.abort();
    unregister();
    layer.remove();
    untrap();
    o.onClose?.();
  };
  const x = button({ label: '닫기', iconOnly: true, icon: 'i-close', variant: 'ghost', size: 'small', onClick: close });
  x.dataset.act = 'close';
  const head = lcdHead({ title: o.title, aside: [h('div')] });
  const aside = head.querySelector<HTMLElement>('.bha-lcdpage__aside')!;
  const parts = lcdPageParts({ cls: 'bha-equip-page', cols: '252px minmax(0, 1fr)' }, head, [], []);
  app.className = `bha-app ${parts.cls}`;
  app.append(...parts.nodes);
  const page: WearPage = {
    app,
    close,
    draw: () => {
      if (closed) return;
      ctl.abort();
      ctl = new AbortController();
      const top = parts.right.querySelector('.bha-itemgrid')?.scrollTop ?? 0;
      const p = o.build(page, ctl.signal);
      aside.replaceChildren(...(o.aside?.() ?? []).map((n) => selectLast(n)), ...o.chips(), selectLast(x));
      parts.left.replaceChildren(p.left);
      parts.right.replaceChildren(p.right);
      app.querySelector(':scope > .bha-eqfoot')?.remove();
      app.append(p.foot);
      const grid = p.right.querySelector('.bha-itemgrid');
      if (grid && top > 0) grid.scrollTop = top;
      p.restore?.();
    },
  };
  getOverlayHost().append(layer);
  page.draw();
  untrap = trapModalFocus(layer);
  unregister = registerLayer(layer, close);
  return page;
}
