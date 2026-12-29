// 착용 비교 창 공용 (GDD 9-3): 왼쪽 = 착용 중, 오른쪽 = 보고 있는 것. 장비·각인석·펫 특성이 같은 표를 쓴다 — 줄 내용은 부르는 쪽이 준다.
// 색은 기존 토큰(--bha-good·--bha-danger), 색 없이도 삼각형 방향과 +/− 로 읽힌다.
import { powerText } from '../../engine/combatPower';
import { shownName } from '../displayName';
import { h } from './dom';
import { categoryTabs, itemDialog } from './itemUi';

/** ▲ +120 / ▼ −80. text = 부호 뺀 수치. 변화 0 이면 null */
export function changeMark(delta: number, text: string, cls = ''): HTMLElement | null {
  if (delta === 0) return null;
  const up = delta > 0;
  const m = h('span', `bha-gearchg ${up ? 'is-up' : 'is-down'}${cls ? ` ${cls}` : ''}`);
  const tri = h('i', 'bha-gearchg__tri', up ? '▲' : '▼');
  tri.setAttribute('aria-hidden', 'true');
  m.append(tri, h('b', 'bha-num', `${up ? '+' : '−'}${text}`));
  return m;
}
export const powerMark = (delta: number, cls = ''): HTMLElement | null => changeMark(delta, powerText(Math.abs(delta)), cls);

export interface CompareSide { name: string; grade: string; gradeName: string; art: Element }
export interface CompareRow {
  key: string;
  label: string;
  /** 칸 글: 큰 값 + (능력치면) % */
  cur: { main: string; pct?: string };
  next: { main: string; pct?: string };
  delta: number;
  /** 부호 뺀 변화 수치 */
  change: string;
}
export interface CompareSpec {
  heading: string;
  id: string;
  /** 비교할 칸들 (하나면 고르기 줄 없음) */
  slots: readonly { id: string; name: string }[];
  slot: string;
  /** 보고 있는 것 · 그 머리 글 ('보고 있는 장비') */
  next: () => CompareSide;
  nextTag: string;
  /** 그 칸에 착용 중인 것 */
  cur: (slot: string) => CompareSide | undefined;
  power?: { now: number; at: (slot: string) => number };
  rows: (slot: string) => readonly CompareRow[];
  /** 맨 아래 글 줄 (고유 효과) */
  text?: (slot: string) => { key: string; label: string; cur: string[]; next: string[] } | null;
  /** 막힌 이유 */
  why: string | null;
  onWear: (slot: string) => void;
}

export function openCompare(o: CompareSpec): void {
  let slot = o.slot;
  const box = h('div', 'bha-gearcmp');
  const headOf = (tag: string, x: CompareSide | undefined): HTMLElement => {
    const c = h('div', `bha-gearcmp__item${x ? ` is-grade-${x.grade}` : ' is-empty'}`);
    const txt = h('span', 'bha-gearcmp__who');
    txt.append(h('small', '', tag), h('b', '', x ? shownName(x.name) : '비어 있음'), ...(x ? [h('small', `bha-lgv bha-lgv--${x.grade}`, x.gradeName)] : []));
    if (x) {
      const art = h('span', 'bha-gearcmp__art');
      art.append(x.art);
      c.append(art);
    }
    c.append(txt);
    return c;
  };
  const cell = (v: { main: string; pct?: string }, mark?: HTMLElement | null): HTMLElement => {
    const c = h('span', 'bha-gearcmp__val');
    const n = h('span', 'bha-gearcmp__num');
    n.append(h('b', 'bha-num', v.main), ...(v.pct ? [h('small', 'bha-num', v.pct)] : []));
    c.append(n, ...(mark ? [mark] : []));
    return c;
  };
  const rowOf = (key: string, label: string, a: HTMLElement, b: HTMLElement): HTMLElement => {
    const r = h('div', 'bha-gearcmp__row');
    r.dataset.cmp = key;
    r.append(h('span', 'bha-gearcmp__label', label), a, b);
    return r;
  };
  const fx = (lines: readonly string[]): HTMLElement => {
    const c = h('span', 'bha-gearcmp__fx');
    c.append(...(lines.length ? lines : ['없음']).map((t) => h('span', '', t)));
    return c;
  };

  /** 머리 줄 왼쪽 칸: 칸이 여럿일 때만 비교할 칸 번호 — 스탯 줄이 한 줄이라도 더 보이게 따로 줄을 쓰지 않는다 */
  const slotPick = (): HTMLElement => {
    const c = h('span', 'bha-gearcmp__label bha-gearcmp__slots');
    if (o.slots.length < 2) return c;
    const tabs = categoryTabs(o.slots.map((s, i) => ({ id: s.id, label: String(i + 1) })), slot, (id) => {
      slot = id;
      draw();
      box.querySelector<HTMLElement>('[role="tab"].is-on')?.focus({ preventScroll: true });
    }, '비교할 칸', true);
    tabs.querySelectorAll('[role="tab"]').forEach((t, i) => t.setAttribute('aria-label', o.slots[i]!.name));
    c.append(h('small', '', '비교할 칸'), tabs);
    return c;
  };

  const draw = (): void => {
    const heads = h('div', 'bha-gearcmp__row bha-gearcmp__heads');
    heads.append(slotPick(), headOf('착용 중', o.cur(slot)), headOf(o.nextTag, o.next()));
    const out: HTMLElement[] = [heads];
    if (o.power) {
      const after = o.power.at(slot);
      const power = rowOf('power', '전투력', cell({ main: powerText(o.power.now) }), cell({ main: powerText(after) }, powerMark(after - o.power.now)));
      power.classList.add('bha-gearcmp__power');
      out.push(power);
    }
    out.push(...o.rows(slot).map((r) => rowOf(r.key, r.label, cell(r.cur), cell(r.next, changeMark(r.delta, r.change)))));
    const t = o.text?.(slot);
    if (t) out.push(rowOf(t.key, t.label, fx(t.cur), fx(t.next)));
    box.replaceChildren(...out);
  };
  draw();

  const next = o.next();
  let close: () => void = () => {};
  close = itemDialog({
    heading: o.heading, id: o.id, name: next.name, art: next.art, cls: 'bha-gearcmpmodal', desc: '', content: [box],
    actions: [{ key: 'equip', label: () => '착용', variant: 'primary', disabled: o.why !== null, note: o.why ?? undefined, onClick: () => { close(); o.onWear(slot); } }],
  });
}
