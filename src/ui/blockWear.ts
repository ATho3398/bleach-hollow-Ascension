// 가방 [블록] 탭 (GDD 8-3): 장비 탭·각인·펫 화면과 같은 착용 틀(bha/wear.ts) — 왼쪽 = 메인 칸(고정) + 서브 칸 3, 오른쪽 = 분류 탭·정렬 + 가진 블록 4열,
// 아래 줄 = 고른 블록의 위력 지금 칸 → 새 값 · 등장 확률 전 → 후 · [상세] [착용]/[해제].
// 칸·착용 규칙은 engine/absorb, 놓기·옮기기는 buildPanel(placeTrait), 등장 확률은 blockShares. 종족 무관 — 계열·칸 이름은 종족 설정.
import { cellShares } from '../blockShares';
import { ELEMENT_IDS, elementName } from '../data/elements';
import { numLine } from '../data/help/textFormat';
import { getTrait, traitAbbr, traitDescription } from '../data/traits';
import { blockPowerInAttacks, cloneBuild, enhanceLevel, isMainSlot, type BuildState } from '../engine/absorb';
import { formBlockOfTrait } from '../engine/evolution/formBlock';
import type { FactionConfig } from '../engine/faction';
import { BLANK_BLOCK, hasBlankBlock, type SaveData } from '../game';
import { changeMark } from './bha/compareBox';
import { button, h, icon } from './bha/dom';
import { elementDot, paintElement } from './bha/element';
import { itemDialog } from './bha/itemUi';
import { lazyGrid } from './bha/lazyGrid';
import { showToast } from './bha/nest';
import { blockButton, pickWearSlot, sortButton, wearCard, wearCol, wearDrag, wearFoot, wearKeys, wearLeft, wearRestore, wearRight, wearSlot } from './bha/wear';
import { blockCells, cellCountText, LOCKED_SEAT_NOTE, mainLockText, type BlockCell } from './blockCells';
import { BLANK_ID, blockPowerText, canPlace, clearCell, idAt, placeTrait, traitBlockName, traitBlockTile, traitIconId, traitNumberLines, type SlotCell } from './buildPanel';
import { plainText } from './displayName';

export type BlockSort = 'power' | 'enhance' | 'element';
export const BLOCK_SORT_NAMES: Record<BlockSort, string> = { power: '위력순', enhance: '강화순', element: '속성순' };
/** 분류 탭: 전체 · 보스 · 계열(종족 설정) · 기타(계열 없는 블록과 빈 블록) */
export const BOSS_TAB = 'boss';
export const ETC_TAB = 'etc';

/** 화면 상태: 고른 서브 칸 · 고른 블록(없으면 고른 칸의 블록을 본다) · 탭 · 정렬 */
export interface BlockWearState {
  slot?: number;
  pick?: string | null;
  tab?: string;
  sort?: BlockSort;
  focus?: string | null;
  /** 다시 그려도 지킬 목록 스크롤 */
  top?: number;
}

export interface BlockWearHost {
  /** 저장하고 다시 그린다 */
  onChange: () => void;
  /** 저장 없이 다시 그린다 (고르기만) */
  redraw: () => void;
  scope: () => HTMLElement;
  signal: AbortSignal;
}

export interface BlockWearParts { left: HTMLElement; right: HTMLElement; foot: HTMLElement; restore: () => void }

const pct = (x: number): string => `${x}%`;

/** 칸마다 등장 % — 소수 한 자리로 내리고 남은 0.1% 를 나머지가 큰 칸부터 줘서 합이 그대로 100 이 되게 (순수) */
export function sharePercents(shares: readonly number[]): number[] {
  const raw = shares.map((s) => s * 1000);
  const out = raw.map((x) => Math.floor(x + 1e-6));
  const left = Math.round(raw.reduce((a, x) => a + x, 0)) - out.reduce((a, x) => a + x, 0);
  const order = raw.map((x, i) => ({ i, rest: x - out[i]! })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (let n = 0; n < left; n++) out[order[n % order.length]!.i]!++;
  return out.map((x) => x / 10);
}

/** 이 블록이 그 분류 탭에 보이나 (순수). 보스 블록은 보스 탭과 자기 계열 탭 둘 다, 계열 없는 블록은 기타 */
export function inBlockTab(id: string, tab: string): boolean {
  if (tab === 'all') return true;
  if (id === BLANK_ID) return tab === ETC_TAB;
  const t = getTrait(id);
  if (tab === BOSS_TAB) return !!t.boss;
  return tab === ETC_TAB ? !t.family : t.family === tab;
}

/** 정렬 (순수): 고른 기준 → 위력 → 강화 → 속성 → id */
export function sortBlocks(build: BuildState, ids: readonly string[], sort: BlockSort): string[] {
  const by: Record<BlockSort, (a: string, b: string) => number> = {
    power: (a, b) => blockPowerInAttacks(build, b) - blockPowerInAttacks(build, a),
    enhance: (a, b) => enhanceLevel(build, getTrait(b).element) - enhanceLevel(build, getTrait(a).element),
    element: (a, b) => ELEMENT_IDS.indexOf(getTrait(a).element) - ELEMENT_IDS.indexOf(getTrait(b).element),
  };
  return [...ids].sort((a, b) => by[sort](a, b) || by.power(a, b) || by.enhance(a, b) || by.element(a, b) || a.localeCompare(b));
}

/** 블록 그림: 그림 없는 블록은 이름과 겹치는 글자 대신 계열 아이콘, 계열도 없으면 속성 로고 */
function blockArt(faction: FactionConfig, id: string, size: 'sm' | 'md' | 'lg'): HTMLElement {
  const box = h('span', `bha-blkart bha-blkart--${size}`);
  if (id === BLANK_ID) {
    box.append(icon('i-minus'));
    return box;
  }
  const t = getTrait(id);
  const tile = paintElement(traitBlockTile(faction, id, size) ?? h('span'), t.element);
  const text = tile.querySelector('.bha-btile__text');
  if (text) {
    const mark = h('span', 'bha-blkart__mark');
    mark.append(t.family ? icon(traitIconId(faction, id)) : elementDot(t.element, faction.id));
    text.replaceWith(mark);
  }
  box.append(tile);
  return box;
}

export function blockWearTab(faction: FactionConfig, save: SaveData, state: BlockWearState, hd: BlockWearHost, tierIndex = 0, formId: string | null = null): BlockWearParts {
  const build = save.build;
  const cells = blockCells(build);
  const subs = cells.filter((c) => c.kind !== 'main');
  const cellOf = (index: number): SlotCell => ({ area: 'body', index });
  const usable = subs.filter((c) => canPlace(build, cellOf(c.index)));
  const ownsBlank = hasBlankBlock(save);
  const owned = build.owned.filter((id) => id !== build.main);
  const wornAt = (id: string): BlockCell | undefined => subs.find((c) => idAt(build, cellOf(c.index)) === id);

  // 고른 칸은 늘 하나 (처음 = 비어 있는 첫 칸, 없으면 첫 칸)
  if (!usable.some((c) => c.index === state.slot)) state.slot = (usable.find((c) => c.kind === 'basic') ?? usable[0])?.index;
  if (state.pick && !(state.pick === BLANK_ID || owned.includes(state.pick))) state.pick = null;
  const slot = cells[state.slot ?? -1];
  const sort = state.sort ?? 'power';

  const nameOf = (id: string): string => (id === BLANK_ID ? BLANK_BLOCK.name : traitBlockName(faction, id, tierIndex, formId));
  const shortOf = (id: string): string => (id !== BLANK_ID && getTrait(id).boss ? traitAbbr(id, faction.id) ?? nameOf(id) : nameOf(id));
  const powerOf = (id: string | null): number => (id === null || id === BLANK_ID ? 0 : blockPowerInAttacks(build, id));
  const raw = cellShares(save); // null = 전용 블록만 쓰는 초월자 몸
  const shares = raw && sharePercents(raw);
  const familyName = (id: string): string => faction.families.find((f) => f.id === getTrait(id).family)?.abbr ?? '';

  const change = (focus: string): void => { state.focus = focus; hd.onChange(); };
  const look = (focus: string): void => { state.focus = focus; hd.redraw(); };
  const wear = (id: string, index: number): void => {
    if (id === BLANK_ID && !ownsBlank) return;
    const from = wornAt(id);
    if (!canPlace(build, cellOf(index)) || !placeTrait(build, cellOf(index), id, from ? cellOf(from.index) : null).ok) return;
    state.slot = index;
    state.pick = id;
    change(`slot:${index}`);
  };
  const takeOff = (index: number): void => {
    clearCell(build, cellOf(index)); // 빈 블록도 같이 빠진다 (setSlot)
    state.slot = index;
    state.pick = null;
    change(`slot:${index}`);
  };
  /** 이 칸에 놓은 뒤의 칸별 등장 % */
  const sharesAfter = (id: string, index: number): number[] | null => {
    const next = cloneBuild(build);
    const from = wornAt(id);
    if (!placeTrait(next, cellOf(index), id, from ? cellOf(from.index) : null).ok) return null;
    const s = cellShares(save, next);
    return s && sharePercents(s);
  };

  // ── 상세 창 ──
  const openDetail = (id: string, at: BlockCell | null): void => {
    const heading = at ? `${faction.slotName} ${at.no} 칸` : '블록 상세';
    const shareLine = at && shares ? [numLine('등장 확률', pct(shares[at.index]!))] : [];
    const actions: Parameters<typeof itemDialog>[0]['actions'] = [];
    let close: () => void = () => {};
    const worn = at && (at.kind === 'block' || at.kind === 'blank');
    const locked = id === BLANK_ID && !ownsBlank;
    if (worn) {
      const others = usable.filter((c) => c.index !== at.index);
      actions.push({ key: 'unequip', label: () => '해제', variant: 'ghost', onClick: () => { close(); takeOff(at.index); } });
      if (others.length) actions.push({ key: 'move', label: () => '다른 칸으로', variant: 'primary', onClick: () => {
        close();
        pickWearSlot(hd.scope(), others.map((c) => subCol.querySelector<HTMLElement>(`[data-slot="${c.index}"]`)!), (s) => wear(id, Number(s)));
      } });
    } else if (!at && !locked && slot) actions.push({ key: 'equip', label: () => '착용', variant: 'primary', onClick: () => { close(); wear(id, slot.index); } });
    if (id === BLANK_ID) {
      close = itemDialog({
        heading, name: BLANK_BLOCK.name, art: blockArt(faction, id, 'sm'), actions,
        desc: [BLANK_BLOCK.description, ownsBlank ? '강화·판매·합성하지 않는 블록입니다' : `얻는 조건: ${BLANK_BLOCK.condition.text}`].join('\n'),
      });
      return;
    }
    const t = getTrait(id);
    const main = at?.kind === 'main';
    // 진화체 고유 블록(GDD 8-7): 원래 이름과 바뀐 기술 설명. 데이터 설명의 위력 줄은 수치 줄과 겹쳐 뺀다
    const fb = formBlockOfTrait(formId, faction.id, id);
    const text = fb ? [`진화체 고유 블록 · 원래 ${traitBlockName(faction, id, tierIndex, null)}`, ...(fb.description ? [plainText(fb.description)] : [])]
      : [plainText(traitDescription(id, faction.id)).split('\n').filter((l) => !/회분/.test(l)).join('\n')];
    close = itemDialog({
      heading: `${heading}${main ? ' · 진화체 메인 블록' : ''}`, name: nameOf(id), art: blockArt(faction, id, 'sm'), actions,
      desc: [
        [t.boss ? '보스' : '', faction.families.find((f) => f.id === t.family)?.name ?? '공격', `${elementName(t.element, faction.id)} 속성`].filter(Boolean).join(' · '),
        main ? '진화체가 바뀔 때까지 해제할 수 없습니다' : at?.kind === 'basic' ? '이 칸에 다른 블록을 착용하면 이 블록은 나오지 않습니다' : '',
        ...text, ...traitNumberLines(faction, build, id), ...shareLine,
      ].filter(Boolean).join('\n'),
    });
  };
  const openLock = (cell: BlockCell | null): void => {
    const art = h('span', 'bha-blkart');
    art.append(icon('i-lock'));
    itemDialog({
      heading: cell ? `${faction.slotName} ${cell.no} 칸` : '메인 칸', name: cell ? cell.text : '메인 블록', art, actions: [],
      desc: cell ? LOCKED_SEAT_NOTE : `진화체 고유 블록이 들어가는 칸입니다\n${mainLockText(faction, tierIndex)}`,
    });
  };

  // ── 고른 블록 ──  카드를 골랐으면 그 블록, 아니면 고른 칸에서 나오는 블록
  const seen = state.pick ?? (slot ? idAt(build, cellOf(slot.index)) ?? slot.id : null);
  const seenAt = state.pick ? wornAt(state.pick) ?? null : slot ?? null;
  const locked = seen === BLANK_ID && !ownsBlank;
  const candidate = seen !== null && !seenAt && !locked;
  const after = candidate && slot && shares ? sharesAfter(seen, slot.index) : null;

  // ── 왼쪽: 메인 칸 · 서브 칸 ──
  const shareEl = (index: number): HTMLElement => {
    const s = h('small', 'bha-blkslot__share bha-num', shares ? pct(shares[index]!) : '');
    if (shares && after && after[index] !== shares[index]) {
      s.textContent = `${pct(shares[index]!)}→${pct(after[index]!)}`;
      s.classList.add('is-next');
    }
    return s;
  };
  const slotEl = (c: BlockCell): HTMLElement => {
    const main = c.kind === 'main';
    const id = c.kind === 'blank' ? BLANK_ID : c.id;
    const boss = id !== null && id !== BLANK_ID && !!getTrait(id).boss;
    const name = id === null ? '' : id === BLANK_ID ? '—' : main ? nameOf(id) : shortOf(id);
    const b = wearSlot({
      slot: String(c.index), label: c.text, icon: 'i-minus', locked: c.kind === 'locked', fixed: main, on: !main && c.index === state.slot,
      ...(id ? { name, art: blockArt(faction, id, main ? 'lg' : 'sm') } : {}),
      cls: `bha-blkslot bha-blkslot--${c.kind}${boss ? ' is-boss' : ''}`,
      aria: `${faction.slotName} ${c.no} 칸 ${id ? nameOf(id) : c.text}${c.kind === 'basic' ? ' (기본)' : ''}${main ? ' · 고정' : ''}${shares && c.kind !== 'locked' ? ` · 등장 ${pct(shares[c.index]!)}` : ''}`,
      title: id ? nameOf(id) : c.text,
      onClick: () => {
        if (main) return openDetail(id!, c);
        if (c.kind === 'locked') return openLock(c);
        state.slot = c.index;
        state.pick = null;
        look(`slot:${c.index}`);
      },
    });
    b.dataset.kind = c.kind;
    if (id && id !== BLANK_ID) {
      paintElement(b, getTrait(id).element);
      b.append(elementDot(getTrait(id).element, faction.id));
    }
    if (!main) b.append(h('small', 'bha-blkslot__no bha-num', c.no.replace('번', '')));
    if (c.kind !== 'locked') b.append(shareEl(c.index));
    return b;
  };
  const mainLock = (): HTMLElement => {
    const b = wearSlot({ slot: 'main', label: mainLockText(faction, tierIndex), icon: 'i-lock', locked: true, cls: 'bha-blkslot bha-blkslot--main', aria: `메인 칸 잠김 · ${mainLockText(faction, tierIndex)}`, onClick: () => openLock(null) });
    b.dataset.kind = 'main-locked';
    return b;
  };
  const mainCol = wearCol([cells[0] && isMainSlot(build, 0) ? slotEl(cells[0]) : mainLock()], '메인 · 고정');
  const subCol = wearCol(subs.map(slotEl), '블록 착용');
  subCol.setAttribute('aria-label', `${faction.slotName} ${cellCountText(build)}`);
  const { left, doll } = wearLeft(mainCol, h('span'), subCol);
  doll.classList.add('bha-blkdoll');
  doll.replaceChildren(mainCol, subCol); // 가운데 대상 그림 없음 — 메인 칸이 그 자리

  // ── 오른쪽: 분류 탭 · 정렬 · 바둑판 ──
  const card = (id: string): HTMLElement => {
    const at = wornAt(id);
    const blank = id === BLANK_ID;
    const t = blank ? null : getTrait(id);
    const lock = blank && !ownsBlank;
    const el = wearCard({
      id, name: shortOf(id), art: blockArt(faction, id, 'md'), drag: 'block', grade: 'normal',
      badge: t?.boss ? `보스${at ? ` ${at.no}` : ''}` : at ? `${at.no} 착용` : undefined, state: lock ? 'locked' : at ? 'worn' : undefined,
      foot: t ? `위력 ${blockPowerText(powerOf(id))}` : lock ? '잠김' : '등장 0%',
      nums: t ? [`${enhanceLevel(build, t.element)}강`] : undefined,
      onClick: () => {
        state.pick = id;
        if (at) state.slot = at.index;
        look(`item:${id}`);
      },
    });
    el.classList.add('bha-blkcard');
    el.classList.toggle('is-picked', state.pick === id);
    el.title = nameOf(id);
    if (lock) delete el.dataset.drag;
    if (t) {
      paintElement(el, t.element);
      el.append(elementDot(t.element, faction.id));
    }
    el.classList.toggle('is-boss', !!t?.boss);
    return el;
  };
  const order = (ids: readonly string[]): string[] => sortBlocks(build, ids, sort);
  const all = [...order(owned.filter((id) => wornAt(id))), ...order(owned.filter((id) => !wornAt(id))), BLANK_ID];
  const tabs = [{ id: 'all', label: '전체' }, { id: BOSS_TAB, label: '보스' }, ...faction.families.map((f) => ({ id: f.id, label: f.abbr })), { id: ETC_TAB, label: '기타' }];
  const tab = tabs.some((t) => t.id === state.tab) ? state.tab! : 'all';
  const shown = all.filter((id) => inBlockTab(id, tab));
  const lazy = lazyGrid(shown.map((id) => ({ key: id, make: () => card(id) })), '비어 있음');
  lazy.grid.classList.add('bha-blkgrid');
  lazy.grid.addEventListener('scroll', () => { state.top = lazy.grid.scrollTop; }, { passive: true });
  // 수 = 블록만 (빈 블록은 블록 수에 세지 않는다)
  const { right, tabs: tabRow } = wearRight(tabs.map((t) => ({ ...t, count: owned.filter((id) => inBlockTab(id, t.id)).length })), tab, (id) => {
    state.tab = id;
    state.pick = null;
    state.top = 0;
    hd.redraw();
  }, '블록 분류', lazy.grid, hd.signal);
  const bar = h('div', 'bha-blkbar');
  tabRow.replaceWith(bar);
  bar.append(tabRow, sortButton(sort, (next) => { state.sort = next; state.top = 0; look('act:sort'); }, BLOCK_SORT_NAMES));

  // ── 아래 줄 ──
  const info = h('span', 'bha-blkinfo');
  const part = (label: string, ...nodes: (Node | string)[]): HTMLElement => {
    const p = h('span', 'bha-blkinfo__part');
    p.append(h('small', '', label), ...nodes);
    return p;
  };
  if (seen !== null) {
    info.append(h('b', 'bha-blkinfo__name', nameOf(seen)));
    if (seen === BLANK_ID) info.append(h('small', '', locked ? '잠김' : '등장 안 함'));
    else {
      info.append(h('small', '', [elementName(getTrait(seen).element, faction.id), familyName(seen)].filter(Boolean).join(' · ')));
      if (!candidate) info.append(part('위력', h('b', 'bha-num', blockPowerText(powerOf(seen)))));
    }
    if (candidate && slot) {
      const [a, b] = [powerOf(slot.id), powerOf(seen)].map((x) => Math.round(x * 10) / 10) as [number, number];
      const mark = changeMark(b - a, blockPowerText(Math.abs(b - a)));
      info.append(part('위력', h('b', 'bha-num', `${blockPowerText(a)} → ${blockPowerText(b)}`), ...(mark ? [mark] : [])));
      if (shares && after) for (const c of cells) {
        if ((c === slot || c.kind === 'main') && after[c.index] !== shares[c.index]) info.append(part(`${c.no} 등장`, h('b', 'bha-num', `${pct(shares[c.index]!)} → ${pct(after[c.index]!)}`)));
      }
    } else if (seenAt && shares) info.append(part('등장', h('b', 'bha-num', pct(shares[seenAt.index]!))));
  }
  const detail = button({ label: '상세', size: 'small', variant: 'ghost', disabled: seen === null, onClick: () => openDetail(seen!, seenAt) });
  detail.dataset.act = 'detail';
  const on = seenAt && seenAt.kind !== 'basic';
  const act = button({ label: on ? '해제' : '착용', size: 'small', variant: on ? 'ghost' : 'primary', onClick: () => (on ? takeOff(seenAt.index) : slot && wear(seen!, slot.index)) });
  act.dataset.act = on ? 'unequip' : 'equip';
  if (!on) blockButton(act, locked ? BLANK_BLOCK.condition.text : !candidate ? '착용할 블록을 고르세요' : null, (reason) => showToast({ eyebrow: '블록', title: locked ? '잠겨 있습니다' : '착용', meta: reason }, 0, 2400));
  const foot = wearFoot({ text: info, aria: info.textContent ?? '' }, [detail, act]);
  foot.classList.add('bha-blkfoot');

  // ── 끌어다 놓기 · 좌우 키 ──
  wearDrag({
    page: hd.scope(), roots: [left, right], locked: false, slots: usable.map((c) => String(c.index)),
    worn: (s) => { const c = subs.find((x) => String(x.index) === s); return !!c && (c.kind === 'block' || c.kind === 'blank'); },
    onWear: (id, s) => wear(id, Number(s)), onTakeOff: (s) => takeOff(Number(s)),
    onMove: (a, b) => { const id = idAt(build, cellOf(Number(a))); if (id && a !== b) wear(id, Number(b)); },
  });
  wearKeys({ scope: hd.scope, doll, leftCount: 1, tabs: tabRow, grid: lazy.grid, signal: hd.signal });

  return {
    left, right, foot,
    restore: () => {
      if (state.top) lazy.scrollTo(state.top);
      const key = state.focus ?? null;
      state.focus = null;
      wearRestore(key, { doll, foot: key === 'act:sort' ? bar : foot, reveal: (id) => lazy.reveal(id) });
    },
  };
}
