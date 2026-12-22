// 12칸 길 배치판 (GDD 17-1): 원정 시작 직전 카드 배치 단계와 바퀴 끝 배치 팝업이 같이 쓴다.
// 원정 중 걷는 화면에는 길 구조를 보이지 않는다 — 칸 순서가 보이는 곳은 여기뿐이다.
import { BALANCE } from '../../config/balance';
import { getTile } from '../../data/tiles';
import { isTempCell, moveTile, placedCount, placeTile, swapTiles, tempHandCount, swapWithHand, synergyMods, synergyPairs, unplaceTile, type ExpeditionState, type SynergyPair } from '../../engine/expedition';
import { fixParticles } from '../../engine/josa';
import { tileHint, variantModsText } from '../labels';
import { el, emptyState, fitOneLine, icon } from './dom';
import { canPlaceAt, tileCss, tileIconId } from './expedition';
import { registerCancelHook } from './shortcuts';

export interface RoadPlanner {
  el: HTMLElement;
  /** 상태가 바뀐 뒤 다시 그린다 */
  refresh(): void;
  /** 고른 타일을 풀고 안내 문구를 비운다. 지금까지 놓은 타일은 확정된 것으로 보아 더는 옮기거나 되돌릴 수 없다 */
  reset(): void;
  /** 이 배치판에서 놓은(아직 옮기거나 되돌릴 수 있는) 타일이 있는가 */
  canEdit(): boolean;
  /** 고른 것(손 타일 또는 놓은 칸)을 푼다. 풀 것이 있었으면 true (키보드 Q·Esc) */
  cancelSelection(): boolean;
  /** 바깥(프리셋 불러오기)에서 바꾼 길을 받아들인다 (C.140) */
  adopt(): void;
}

export interface RoadPlannerOpts {
  exp: ExpeditionState;
  tileName: (id: string) => string;
  /** 타일을 놓았을 때 (저장 등) */
  onPlaced?: () => void;
  /** 안내 문구가 바뀌었을 때 (호스트 화면이 따로 보이고 싶을 때). 안 주면 planner 안에 한 줄로 보인다 */
  caption?: string;
  /** 인접 시너지 이름 (GDD 25-5 ②). 주면 타일 변수가 켜진 원정에서 붙은 두 칸 사이에 이름을 미리 보인다 */
  synergyName?: (id: string) => string;
}

/** 배치판에 보일 시너지 짝 (순수): 타일 변수가 꺼졌거나 이름 함수가 없으면 없음 */
export function roadSynergies(exp: Pick<ExpeditionState, 'slots' | 'tileVariants'>, withNames: boolean): SynergyPair[] {
  return exp.tileVariants && withNames ? synergyPairs(exp.slots) : [];
}

/** 배치판 한 칸의 상태: 놓인 타일 / 놓을 수 있음 / 비어 있음 (순수) */
export function roadCellMode(o: { slot: string | null; index: number; pos: number; hasSelected: boolean }): 'placed' | 'can' | 'empty' {
  if (o.slot) return 'placed';
  return canPlaceAt({ slot: o.slot, index: o.index, pos: o.pos, phase: 'moving', hasSelected: o.hasSelected }) ? 'can' : 'empty';
}

/** 지금 고른 것: 손의 타일 / 놓은 칸 / 없음 */
export type RoadSelection = { kind: 'hand'; tileId: string } | { kind: 'cell'; cell: number } | null;

/** 배치판 칸을 눌렀을 때 할 일 (순수, GDD 18-8 — 터치·마우스·키보드 F 모두 같은 규칙):
 *  타일이 있는 칸 — 이 배치판에서 놓은 것(editable)이면: 아무것도 안 골랐으면 선택 / 같은 칸을 다시 누르면 손으로 복귀 / 다른 놓은 칸을 골라 둔 상태면 서로 교체 / 손 타일을 골라 둔 상태면 그 칸과 교체.
 *  이전 바퀴에서 확정된 타일이면 안내만(선택은 그대로).
 *  빈 칸 — 놓은 칸을 골라 둔 상태면 이동, 손 타일을 골라 둔 상태면 놓기, 아무것도 안 골랐으면 안내 */
export type CellAction = 'info' | 'select-placed' | 'return-hand' | 'swap-cells' | 'swap-hand' | 'move' | 'place' | 'need-pick';
export function cellAction(o: { slot: string | null; editable: boolean; selection: RoadSelection; index: number }): CellAction {
  const sel = o.selection;
  if (o.slot) {
    if (!o.editable) return 'info';
    if (sel?.kind === 'cell') return sel.cell === o.index ? 'return-hand' : 'swap-cells';
    if (sel?.kind === 'hand') return 'swap-hand';
    return 'select-placed';
  }
  if (sel?.kind === 'cell') return 'move';
  return sel?.kind === 'hand' ? 'place' : 'need-pick';
}

/** 손에 든 타일을 종류별로 센다 (순수): 같은 id 는 한 칩으로 묶는다 */
export function handCounts(hand: readonly string[]): { id: string; count: number }[] {
  const out: { id: string; count: number }[] = [];
  for (const id of hand) {
    const e = out.find((x) => x.id === id);
    if (e) e.count++;
    else out.push({ id, count: 1 });
  }
  return out;
}

/** 고정 칸(처음부터 놓였거나 앞 바퀴에서 확정된 칸)을 눌렀을 때 안내 (GDD 121장 1) */
export const LOCKED_NOTE = '고정 칸 — 바꿀 수 없습니다';

/** 고정 칸 구석의 작은 자물쇠 */
function lockBadge(): HTMLElement {
  const b = el('span', 'bha-road__lock');
  b.setAttribute('aria-hidden', 'true');
  b.append(icon('i-lock'));
  return b;
}

export function roadPlanner(o: RoadPlannerOpts): RoadPlanner {
  const { exp } = o;
  const L = BALANCE.expedition.loopTiles;
  let selected: string | null = null;
  /** 놓은 타일 중 옮기거나 되돌릴 수 있게 골라 둔 칸 */
  let selectedCell: number | null = null;
  /** 이 배치판에서 놓은 칸 (확정 전까지 수정 가능) */
  const placedHere = new Set<number>();
  let note = o.caption ?? '';

  const road = el('div', 'bha-road');
  road.dataset.help = 'plan.road'; // 타일 안내 장면의 하이라이트 대상 (C.120)
  road.setAttribute('role', 'group');
  road.setAttribute('aria-label', '길');
  const cells: HTMLElement[] = [];
  for (let i = 0; i < L; i++) {
    if (i === 0) {
      // 둥지 칸 = 처음부터 놓인 고정 칸 (GDD 121장 1): 자물쇠 표시, 누르면 안내만
      const nest = el('button', 'bha-road__cell bha-road__cell--nest is-locked');
      nest.type = 'button';
      nest.dataset.nest = ''; // data-cell 이 없어 끌어 놓기 대상이 아니다
      nest.setAttribute('aria-label', '0번 칸 (출발, 고정 칸)');
      nest.title = `${LOCKED_NOTE} (출발 칸)`;
      nest.append(icon('i-nest'), lockBadge());
      nest.onclick = () => {
        note = `${LOCKED_NOTE} (출발 칸)`;
        refresh();
      };
      cells.push(nest);
      road.append(nest);
      continue;
    }
    const b = el('button', 'bha-road__cell');
    b.type = 'button';
    b.dataset.cell = String(i);
    b.onclick = () => onCell(i);
    cells.push(b);
    road.append(b);
  }
  const noteEl = el('p', 'bha-road__note');
  noteEl.setAttribute('aria-live', 'polite');
  const noteRow = el('div', 'bha-road__noterow');
  noteRow.append(noteEl);
  const hand = el('div', 'bha-exp__hand bha-road__hand');
  // 목록이 자리보다 길면 바닥에 '▼ 더 있음' (ⓘ 창·흡수 설명과 같은 방식, GDD 168장 3 · 173장 1) — 끝까지 내리면 숨김 (C.267)
  const handMore = el('div', 'bha-more bha-more--sticky bha-road__more', '▼ 더 있음'); // 공용 띠 (C.296)
  handMore.setAttribute('aria-hidden', 'true');
  const syncMore = (): void => { handMore.hidden = hand.scrollTop + hand.clientHeight >= hand.scrollHeight - 2; };
  hand.addEventListener('scroll', syncMore, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(syncMore).observe(hand);
  hand.dataset.scList = '';
  hand.dataset.help = 'plan.hand';
  dragScroll(hand);
  dragScroll(road); // C.213 (GDD 136장 3): 길도 한 줄 가로 밀기 — 마우스로 끌어도 넘어간다
  // 시너지 목록 한 줄 (칸 사이 이름표 + 효과 요약)
  const synLine = el('p', 'bha-road__synline');
  const root = el('div', 'bha-road__wrap');
  root.append(road, synLine, noteRow, hand);

  const selection = (): RoadSelection => (selectedCell !== null ? { kind: 'cell', cell: selectedCell } : selected ? { kind: 'hand', tileId: selected } : null);

  function onCell(i: number): void {
    const id = exp.slots[i] ?? null;
    const act = cellAction({ slot: id, editable: placedHere.has(i), selection: selection(), index: i });
    if (act === 'info') note = `${LOCKED_NOTE} · ${o.tileName(id!)}: ${tileHint(getTile(id!), exp.factionId)}`;
    else if (act === 'select-placed') {
      selectedCell = i;
      selected = null;
      note = `${i}번 칸의 ${o.tileName(id!)} 선택: 빈 칸을 누르면 이동, 다른 놓은 타일을 누르면 교체, 같은 칸을 다시 누르면 손으로 돌아옵니다`;
    } else if (act === 'return-hand') {
      const r = unplaceTile(exp, i);
      note = r.ok ? `${o.tileName(id!)}을(를) ${i}번 칸에서 손으로 되돌렸습니다` : r.reason;
      if (r.ok) {
        placedHere.delete(i);
        selectedCell = null;
        o.onPlaced?.();
      }
    } else if (act === 'swap-cells') {
      const from = selectedCell!;
      const r = swapTiles(exp, from, i);
      note = r.ok ? `${from}번 칸과 ${i}번 칸의 타일을 서로 바꿨습니다` : r.reason;
      if (r.ok) {
        selectedCell = null;
        o.onPlaced?.();
      }
    } else if (act === 'swap-hand') {
      const r = swapWithHand(exp, selected!, i);
      note = r.ok ? `${i}번 칸의 ${o.tileName(id!)}은(는) 손으로, ${o.tileName(selected!)}을(를) 그 칸에 놓았습니다` : r.reason;
      if (r.ok) {
        o.onPlaced?.();
        if (!exp.hand.includes(selected!)) selected = null;
      }
    } else if (act === 'move') {
      const from = selectedCell!;
      const tid = exp.slots[from]!;
      const r = moveTile(exp, from, i);
      note = r.ok ? `${o.tileName(tid)}을(를) ${from}번 → ${i}번 칸으로 옮겼습니다` : r.reason;
      if (r.ok) {
        placedHere.delete(from);
        placedHere.add(i);
        selectedCell = null;
        o.onPlaced?.();
      }
    } else if (act === 'place') {
      const placed = selected!;
      const r = placeTile(exp, placed, i);
      note = r.ok ? `${o.tileName(placed)}을(를) ${i}번 칸에 놓았습니다 (눌러서 옮기거나 되돌릴 수 있습니다)` : r.reason;
      if (r.ok) {
        placedHere.add(i);
        o.onPlaced?.();
        if (!exp.hand.includes(placed)) selected = null;
        refresh();
        // 놓으면 기기 초점 = 다음 카드 (GDD 176장 14): 같은 타일이 남았으면 그 카드, 아니면 손의 첫 카드
        const chips = [...hand.querySelectorAll<HTMLElement>('.bha-tilecard')];
        gotoEl(chips.find((c) => c.dataset.tile === placed) ?? chips[0] ?? null);
        return;
      }
    } else note = '아래 타일을 먼저 고르세요 (놓은 타일을 눌러도 됩니다)';
    refresh();
  }

  /** 기기 초점을 이 칸으로 옮긴다 (기기가 있으면 — device.ts 의 bha-goto) */
  function gotoEl(t: HTMLElement | null): void {
    t?.dispatchEvent(new CustomEvent('bha-goto', { bubbles: true }));
  }

  function cancelSelection(): boolean {
    if (selected === null && selectedCell === null) return false;
    selected = null;
    selectedCell = null;
    note = '';
    refresh();
    return true;
  }
  // 판 바깥 빈 곳(안내 줄·칸 사이)을 누르면 선택만 풀린다. 타일은 그대로
  root.addEventListener('click', (e) => {
    // 눌린 칸·칩은 눌린 직후 다시 그려져 target 이 떨어져 나갈 수 있어, 눌린 순간의 경로로 판정한다
    const onTile = e.composedPath().some((n) => n instanceof Element && n.matches('.bha-road__cell, .bha-tilecard'));
    if (!onTile) cancelSelection();
  });
  // 키보드 Q·Esc: 이 배치판이 화면에 있고 고른 것이 있을 때만 선택 취소로 쓴다 (없으면 평소처럼 뒤로)
  let wasShown = false;
  registerCancelHook((top) => {
    if (root.isConnected) wasShown = true;
    else return wasShown ? 'gone' : false;
    if (top && !top.contains(root)) return false; // 다른 레이어(도움말 등)가 위에 열려 있으면 그것이 먼저 닫힌다
    return cancelSelection();
  }, { alive: () => root.isConnected });

  /** 임시 타일 표시 (GDD 121장 4 ②): 기존 시계 아이콘을 구석에 작게 */
  function tempMark(): HTMLElement {
    const m = el('span', 'bha-tempmark');
    m.setAttribute('aria-label', '이번 모험만 쓰는 타일');
    m.append(icon('i-timer'));
    return m;
  }

  function refresh(): void {
    if (selected && !exp.hand.includes(selected)) selected = null;
    if (selectedCell !== null && (!placedHere.has(selectedCell) || !exp.slots[selectedCell])) selectedCell = null;
    // 놓을 수 있는 수를 다 놓았으면(배치 단계 planLimit, GDD 193장 19) 남은 빈 칸은 흐리게 — 놓을 수 없다는 것이 칸에서 보인다
    const full = exp.planLimit !== undefined && placedCount(exp) >= exp.planLimit;
    for (let i = 1; i < L; i++) {
      const id = exp.slots[i];
      const mode = roadCellMode({ slot: id ?? null, index: i, pos: exp.pos, hasSelected: selected !== null && !(full && !id) });
      const dim = full && !id;
      const css = id ? tileCss(getTile(id).kind) : null;
      const b = cells[i]!;
      const canMove = mode === 'empty' && selectedCell !== null && canPlaceAt({ slot: null, index: i, pos: exp.pos, phase: 'moving', hasSelected: true });
      const locked = Boolean(id) && !placedHere.has(i);
      b.className = `bha-road__cell${css ? ` is-has bha-road__cell--${css}` : ''}${mode === 'can' || canMove ? ' is-can' : ''}${selectedCell === i ? ' is-selected' : ''}${id && placedHere.has(i) ? ' is-editable' : ''}${locked ? ' is-locked' : ''}${dim ? ' is-full' : ''}`;
      // 놓인 타일 = 아이콘 + 칸 번호만 (GDD 121장 2 — 칸이 좁아 이름이 잘렸다). 이름은 안내 줄·title·aria 에서
      b.replaceChildren(icon(css ? tileIconId(css) : 'i-plus'), ...(locked ? [lockBadge()] : []), el('span', 'bha-road__num', String(i)));
      // 임시 타일 (GDD 121장 4 ②): 이번 원정만 — 구석에 작은 시계 아이콘
      if (id && isTempCell(exp, i)) b.append(tempMark());
      if (id && placedHere.has(i)) b.dataset.drag = 'cell';
      else delete b.dataset.drag;
      b.title = id ? `${o.tileName(id)}${isTempCell(exp, i) ? ' (이번 모험만)' : ''} — ${tileHint(getTile(id), exp.factionId)}${locked ? ` (${LOCKED_NOTE})` : ''}` : dim ? `빈 칸 — 놓을 수 있는 ${exp.planLimit}칸을 다 놓았습니다` : '빈 칸';
      b.setAttribute('aria-label', `${i}번 칸${id ? ` (${o.tileName(id)}${placedHere.has(i) ? ', 눌러서 선택' : ', 고정 칸'})` : mode === 'can' || canMove ? ' (놓을 수 있음)' : dim ? ' (더 놓을 수 없음)' : ' (비어 있음)'}`);
    }
    // 인접 시너지 (GDD 25-5 ②): 붙은 두 칸을 테두리로 묶고 오른쪽 칸 왼쪽 위(두 칸 사이)에 이름표. 줄이 바뀌는 짝(6열 경계)은 오른쪽 칸 모서리에
    const pairs = roadSynergies(exp, Boolean(o.synergyName));
    synLine.hidden = pairs.length === 0;
    synLine.replaceChildren();
    road.querySelectorAll(':scope > .bha-road__syn').forEach((x) => x.remove());
    const byName = new Map<string, { n: number; b: HTMLElement }>();
    const details: string[] = [];
    for (const p of pairs) {
      const name = o.synergyName!(p.id);
      for (const c of [p.left, p.right]) cells[c]!.classList.add('has-syn');
      // C.298 (GDD 189장 폰 점검 '판 밖 0'): 이름표는 칸 안이 아니라 길 줄에 붙여 두 칸 경계 위 가운데에 놓는다 (칸 테두리 밖으로 안 나감)
      const badge = el('span', 'bha-road__syn', name);
      badge.setAttribute('aria-hidden', 'true');
      badge.style.setProperty('--at', String(p.right));
      badge.style.setProperty('--n', String(cells.length));
      road.append(badge);
      cells[p.right]!.setAttribute('aria-label', `${cells[p.right]!.getAttribute('aria-label')} · 시너지 ${name}`);
      details.push(`${name}(${p.left}·${p.right}) ${variantModsText(synergyMods(p.id), exp.factionId).join(' · ')}`);
      const seen = byName.get(name);
      if (seen) {
        seen.n++;
        seen.b.textContent = `${name} ×${seen.n}`;
        continue;
      }
      // C.298 (GDD 189장 폰 점검): 한 줄 = 시너지 이름(같은 것은 ×n) + 첫 효과. 칸 번호·전체 효과는 title
      const item = el('span', 'bha-road__synitem');
      const nameEl = el('b', '', name);
      byName.set(name, { n: 1, b: nameEl });
      item.append(nameEl, el('span', 'bha-road__synmods', ` ${variantModsText(synergyMods(p.id), exp.factionId).join(' · ')}`));
      synLine.append(item);
    }
    synLine.title = details.join('\n');
    // 조사는 타일 이름 받침에 맞게 ('영혼을(를)' → '영혼을', C.196)
    noteEl.textContent = fixParticles(note || (full && exp.hand.length > 0 ? `놓을 수 있는 ${exp.planLimit}칸을 다 놓았습니다 · 놓은 타일은 옮기거나 바꿀 수 있습니다` : exp.hand.length > 0 ? '타일을 고른 뒤 빈 칸을 누르면 놓입니다' : placedHere.size > 0 ? '놓은 타일을 눌러 옮기거나 교체하거나 손으로 되돌릴 수 있습니다' : '놓을 타일이 없습니다'));
    noteEl.title = noteEl.textContent; // 한 줄로 잘려도 전체 안내는 올리면 보인다 (C.182)
    hand.replaceChildren();
    if (exp.hand.length === 0) hand.append(emptyState('손에 든 타일 없음', { icon: 'i-deck' })); // 빈 상태 (GDD 100장 #87)
    for (const { id, count } of handCounts(exp.hand)) {
      const css = tileCss(getTile(id).kind);
      // 타일 카드 (C.141, GDD 85장 11번): 큰 아이콘 · 이름 · 장수 · 한 줄 효과. 눌러서 고르거나 끌어서 칸에 놓는다
      const chip = el('button', `bha-tilecard bha-tilecard--${css}${selected === id ? ' is-selected' : ''}`);
      chip.type = 'button';
      chip.dataset.drag = 'hand';
      chip.dataset.tile = id;
      chip.setAttribute('aria-pressed', String(selected === id));
      const ic = el('span', 'bha-tilecard__icon');
      ic.append(icon(tileIconId(css)));
      chip.append(ic, fitOneLine(el('b', 'bha-tilecard__name', o.tileName(id))), el('small', 'bha-tilecard__hint', tileHint(getTile(id), exp.factionId)), el('span', 'bha-tilecard__count', `×${count}`));
      const temp = tempHandCount(exp, id);
      // 설명 전체는 title (바퀴 끝 창에서는 설명이 2줄 말줄임 — C.359, 뽑기 카드 C.308 과 같은 규칙)
      chip.title = `${o.tileName(id)} — ${tileHint(getTile(id), exp.factionId)}`;
      if (temp > 0) {
        chip.append(tempMark());
        chip.title = `${chip.title} · 이번 모험 타일 ${temp}장 — 이번 모험 동안만 놓을 수 있습니다`;
      }
      chip.onclick = () => {
        selected = selected === id ? null : id;
        selectedCell = null;
        // 다 놓았으면(GDD 193장 19) 빈 칸 대신 놓은 타일과 바꾸는 법을 말한다
        const isFull = exp.planLimit !== undefined && placedCount(exp) >= exp.planLimit;
        note = selected ? `${o.tileName(id)}: ${tileHint(getTile(id), exp.factionId)}. ${isFull ? `${exp.planLimit}칸을 다 놓았습니다 — 놓은 타일을 누르면 바꿉니다` : '빈 칸(＋)을 누르거나 끌어서 놓습니다'}` : '';
        refresh();
        // 카드를 고르면 기기 초점 = 놓을 수 있는 첫 빈 칸 (GDD 176장 14 — 기기 버튼 약 25번 → 몇 번)
        if (selected) gotoEl(cells.find((c) => c.classList.contains('is-can')) ?? null);
      };
      hand.append(chip);
    }
    hand.append(handMore);
    requestAnimationFrame(syncMore);
  }

  // 끌어서 놓기 (C.141, GDD 85장 11번): 손 카드 → 칸 / 놓은 칸 → 다른 칸(이동·교체) / 놓은 칸 → 손(되돌리기). 터치는 잠깐 눌러야 끌리고(그 전에는 화면 스크롤), 마우스는 5px 끌면 시작한다.
  // 놓는 동작은 눌러서 고르기와 같은 규칙(onCell)을 그대로 쓴다 — 선택을 흉내 낸 뒤 칸을 누른 것으로 처리한다
  type Src = { kind: 'hand'; id: string } | { kind: 'cell'; cell: number };
  let pending: { src: Src; el: HTMLElement; x: number; y: number; pointerId: number; touch: boolean; timer: number } | null = null;
  let dragging: { src: Src; ghost: HTMLElement; over: HTMLElement | null } | null = null;
  let suppressClick = false;
  const DRAG_HOLD_MS = 200;
  const targetAt = (x: number, y: number): HTMLElement | null => {
    const t = document.elementFromPoint(x, y)?.closest<HTMLElement>('.bha-road__cell[data-cell], .bha-road__hand');
    return t && root.contains(t) ? t : null;
  };
  const startDrag = () => {
    if (!pending) return;
    const { src, el: from, x, y } = pending;
    pending = null;
    selected = null;
    selectedCell = null;
    // 끌고 가는 표시는 아이콘 원 하나 (기기 화면이 가로로 돌려 보이므로, 글자가 든 카드를 복사하면 옆으로 누워 보인다)
    const ghost = el('span', 'bha-drag-ghost');
    ghost.style.setProperty('--tile', getComputedStyle(from).getPropertyValue('--tile') || 'var(--bha-bg-3)');
    const srcIcon = from.querySelector('svg');
    if (srcIcon) ghost.append(srcIcon.cloneNode(true));
    ghost.style.left = `${x}px`;
    ghost.style.top = `${y}px`;
    document.body.append(ghost);
    from.classList.add('is-dragging');
    dragging = { src, ghost, over: null };
    root.classList.add('is-dragging-tile');
  };
  const endDrag = (drop: boolean, x: number, y: number) => {
    window.clearTimeout(pending?.timer);
    pending = null;
    const d = dragging;
    if (!d) return;
    dragging = null;
    d.ghost.remove();
    d.over?.classList.remove('is-drop');
    root.classList.remove('is-dragging-tile');
    root.querySelectorAll('.is-dragging').forEach((n) => n.classList.remove('is-dragging'));
    suppressClick = true;
    window.setTimeout(() => { suppressClick = false; }, 0);
    const t = drop ? targetAt(x, y) : null;
    if (!t) return refresh();
    if (t.classList.contains('bha-road__hand')) {
      if (d.src.kind === 'cell') {
        selectedCell = d.src.cell;
        onCell(d.src.cell); // 같은 칸을 다시 누른 것 = 손으로 되돌리기
      } else refresh();
      return;
    }
    const i = Number(t.dataset.cell);
    if (d.src.kind === 'cell') {
      if (d.src.cell === i) return refresh();
      selectedCell = d.src.cell;
      selected = null;
    } else {
      selected = d.src.id;
      selectedCell = null;
    }
    onCell(i);
  };
  const srcOf = (t: HTMLElement): Src | null => {
    if (t.dataset.drag === 'hand' && t.dataset.tile) return { kind: 'hand', id: t.dataset.tile };
    if (t.dataset.drag === 'cell' && t.dataset.cell) return { kind: 'cell', cell: Number(t.dataset.cell) };
    return null;
  };
  // window 리스너는 누르고 있는 동안(끌기 대기·끌기 중)에만 건다 — 배치판을 만들 때마다 걸어 두면 화면을 닫아도 남아 쌓였다 (C.509, 점검B 1)
  /** 누름이 끝났으면(대기도 끌기도 없음) window 리스너를 푼다 */
  const settle = (): void => {
    if (!pending && !dragging) gesture.unlisten();
  };
  const onWinMove = (e: PointerEvent): void => {
    if (pending && e.pointerId === pending.pointerId) {
      const dx = e.clientX - pending.x;
      const dy = e.clientY - pending.y;
      if (pending.touch) {
        if (Math.hypot(dx, dy) > 10) { window.clearTimeout(pending.timer); pending = null; } // 먼저 움직이면 스크롤
      } else if (Math.hypot(dx, dy) > 5) {
        // 손 목록이 옆으로 넘칠 때 가로로 끌면 목록 스크롤(dragScroll), 세로·대각선이면 카드 끌기
        if (pending.src.kind === 'hand' && Math.abs(dx) > Math.abs(dy) && hand.scrollWidth > hand.clientWidth) pending = null;
        else startDrag();
      }
    }
    if (!dragging) return settle();
    dragging.ghost.style.left = `${e.clientX}px`;
    dragging.ghost.style.top = `${e.clientY}px`;
    const over = targetAt(e.clientX, e.clientY);
    if (over !== dragging.over) {
      dragging.over?.classList.remove('is-drop');
      over?.classList.add('is-drop');
      dragging.over = over;
    }
  };
  const onWinUp = (e: PointerEvent): void => {
    if (dragging) endDrag(true, e.clientX, e.clientY);
    else if (pending) { window.clearTimeout(pending.timer); pending = null; }
    settle();
  };
  const onWinCancel = (): void => {
    if (dragging) endDrag(false, 0, 0);
    else if (pending) { window.clearTimeout(pending.timer); pending = null; }
    settle();
  };
  const gesture = gestureListeners(window, { move: onWinMove, up: onWinUp, cancel: onWinCancel });
  root.addEventListener('pointerdown', (e) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-drag]');
    const src = t ? srcOf(t) : null;
    if (!t || !src || pending || dragging) return;
    const touch = e.pointerType !== 'mouse';
    pending = { src, el: t, x: e.clientX, y: e.clientY, pointerId: e.pointerId, touch, timer: touch ? window.setTimeout(startDrag, DRAG_HOLD_MS) : 0 };
    gesture.listen();
  });
  // 터치로 끌기가 시작된 뒤에는 화면이 같이 스크롤되지 않게
  root.addEventListener('touchmove', (e) => { if (dragging && e.cancelable) e.preventDefault(); }, { passive: false });
  root.addEventListener('click', (e) => {
    if (!suppressClick) return;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  refresh();
  return {
    el: root,
    refresh,
    reset: () => {
      selected = null;
      selectedCell = null;
      placedHere.clear();
      note = o.caption ?? '';
      refresh();
    },
    canEdit: () => placedHere.size > 0,
    /** 바깥(프리셋 불러오기 등)에서 바꾼 길을 받아들인다: 지금 놓인 앞쪽 칸을 모두 '이번에 놓은 칸'(옮기기·되돌리기 가능)으로 */
    adopt: () => {
      placedHere.clear();
      for (let i = Math.max(1, exp.pos + 1); i < L; i++) if (exp.slots[i]) placedHere.add(i);
      selected = null;
      selectedCell = null;
      refresh();
    },
    cancelSelection,
  };
}

export interface GestureListeners {
  listen(): void;
  unlisten(): void;
  readonly active: boolean;
}

/** 끌기 한 번 동안만 target(window)에 pointermove·pointerup·pointercancel 을 건다 (C.509, 점검B 1).
 *  listen 을 여러 번 불러도 한 벌만 걸리고, unlisten 하면 모두 풀린다 — 배치판을 몇 번 만들고 닫아도 window 리스너가 쌓이지 않는다 */
export function gestureListeners(target: EventTarget, on: { move(e: PointerEvent): void; up(e: PointerEvent): void; cancel(): void }): GestureListeners {
  let ctl: AbortController | null = null;
  return {
    listen() {
      if (ctl) return;
      ctl = new AbortController();
      const signal = ctl.signal;
      target.addEventListener('pointermove', (e) => on.move(e as PointerEvent), { signal });
      target.addEventListener('pointerup', (e) => on.up(e as PointerEvent), { signal });
      target.addEventListener('pointercancel', () => on.cancel(), { signal });
    },
    unlisten() {
      ctl?.abort();
      ctl = null;
    },
    get active() {
      return ctl !== null;
    },
  };
}

/** 가로로 넘치는 목록을 끌어서·휠로 옆으로 넘긴다 (GDD 85장 11번 버그: 손 타일이 많으면 오른쪽 타일을 못 골랐다). 5px 넘게 끌면 그 뒤 클릭은 먹는다 */
export function dragScroll(box: HTMLElement): void {
  let startX = 0;
  let startLeft = 0;
  let dragging = false;
  let moved = false;
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || box.scrollWidth <= box.clientWidth) return; // 터치는 브라우저 가로 스크롤 그대로
    dragging = true;
    moved = false;
    startX = e.clientX;
    startLeft = box.scrollLeft;
  });
  box.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 5) moved = true;
    if (moved) box.scrollLeft = startLeft - dx;
  });
  const end = () => { dragging = false; };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointerleave', end);
  box.addEventListener('click', (e) => {
    if (!moved) return;
    moved = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  box.addEventListener('wheel', (e) => {
    if (box.scrollWidth <= box.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    box.scrollLeft += e.deltaY;
    e.preventDefault();
  }, { passive: false });
}
