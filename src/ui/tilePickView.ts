// 가져갈 타일 고르기 창 (GDD 6-17 ① v6.514, C.790 — 사용자 2026-12-10 "모험 출발or자동 모험 누르면 타일 배치 버튼 따로 만들어서 눌러서 할 수 있게해"):
// 모험 준비 [타일 배치] → 이 창. 가진 타일 카드 격자(그림 크게 · 이름 · 고른 수/가진 수) — 누를 때마다 하나 더, 다 고른 종류(또는 최대)면 그 종류 빼기. [비우기] [확인].
// [확인] = 고른 목록을 돌려준다(출발 때 사라지는 것은 엔진 spendBranchTiles). 닫기·바깥 누르기 = 바꾸지 않고 닫는다. 종족 무관 — 이름·그림은 타일 데이터에서.
import { BALANCE } from '../config/balance';
import { getTile, tileName } from '../data/tiles';
import { button, el, icon } from './bha/dom';
import { tileCss, tileIconId } from './bha/expedition';
import { placeArtOf } from './bha/walkAhead';
import { trapModalFocus } from './bha/modalFocus';
import { getOverlayHost, registerLayer } from './bha/overlayHost';

/** 미로에 방이 있는 타일만 가져갈 수 있다 (메아리 등은 못 가져감) */
export function pickableTile(id: string): boolean {
  return !!BALANCE.provisional.maze.rooms.boostByKind[getTile(id).kind];
}

/** 고르기 한 번 (순수): 그 종류를 하나 더 — 가진 수를 다 골랐거나 최대면 그 종류를 모두 뺀다 */
export function togglePick(picked: readonly string[], id: string, have: number, max: number): string[] {
  const n = picked.filter((x) => x === id).length;
  if (n >= have || picked.length >= max) return picked.filter((x) => x !== id);
  return [...picked, id];
}

/** 고르기 창 한 줄 (GDD 6-17 — 엔진 sureSpot) */
export const TILE_SURE_TEXT = '가져간 타일 중 하나는 반드시 나옵니다';

export interface TilePickOpts {
  factionId: string;
  /** 가진 타일 (장수만큼 반복된 id 목록 — exp.deck) */
  deck: readonly string[];
  picked: readonly string[];
  max: number;
  onConfirm: (picked: string[]) => void;
}

export function openTilePick(o: TilePickOpts): () => void {
  let picked = [...o.picked];
  const owned = new Map<string, number>();
  for (const id of o.deck) if (pickableTile(id)) owned.set(id, (owned.get(id) ?? 0) + 1);
  const layer = el('div', 'bha-overlay bha-overlay--in-app bha-tpick');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', '타일 배치');
  layer.dataset.tilePick = '';
  const win = el('div', 'bha-modal bha-win bha-tpick__win');
  let closed = false;
  let untrap: () => void = () => {};
  let unregister: () => void = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    unregister();
    layer.remove();
    untrap();
  };
  const head = el('div', 'bha-win-head');
  const count = el('b', 'bha-num bha-tpick__count');
  head.append(icon('i-deck'), el('b', 'bha-title', '타일 배치'), count);
  const x = button({ label: '닫기', iconOnly: true, icon: 'i-close', variant: 'ghost', onClick: close });
  x.classList.add('bha-tpick__x');
  head.append(x);
  const grid = el('div', 'bha-win-body bha-tpick__grid');
  grid.setAttribute('aria-label', '가진 타일');
  const foot = el('div', 'bha-win-foot');
  const clear = button({ label: '비우기', variant: 'ghost', onClick: () => { picked = []; draw(); } });
  clear.dataset.act = 'pick-clear';
  const ok = button({ label: '확인', icon: 'i-check', variant: 'primary', onClick: () => { o.onConfirm([...picked]); close(); } });
  ok.dataset.act = 'pick-ok';
  foot.append(clear, el('p', 'bha-small bha-tpick__note', TILE_SURE_TEXT), ok);
  win.append(head, grid, foot);
  layer.append(win);
  layer.addEventListener('click', (e) => { if (e.target === layer) close(); });

  function card(id: string, have: number): HTMLButtonElement {
    const t = getTile(id);
    const css = tileCss(t.kind);
    const n = picked.filter((p) => p === id).length;
    const b = el('button', `bha-tpick__card bha-tpick__card--${css}${n > 0 ? ' is-on' : ''}`) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.tile = id;
    b.setAttribute('aria-pressed', String(n > 0));
    const art = el('span', 'bha-tpick__art');
    const pa = placeArtOf(id, o.factionId);
    if (pa?.src) {
      const img = el('img', 'bha-tpick__img') as HTMLImageElement;
      img.src = pa.src;
      img.alt = '';
      art.append(img);
    } else art.append(icon(tileIconId(css)));
    b.append(art, el('span', 'bha-tpick__name', tileName(id, o.factionId)), el('small', 'bha-num bha-tpick__n', n > 0 ? `${n}/${have}` : `×${have}`));
    if (n > 0) b.append(el('span', 'bha-badge bha-tpick__mark', String(n)));
    b.setAttribute('aria-label', `${tileName(id, o.factionId)} ${n}/${have}`);
    b.onclick = () => { picked = togglePick(picked, id, have, o.max); draw(); };
    return b;
  }
  function draw(): void {
    count.textContent = `${picked.length}/${o.max}`;
    grid.replaceChildren(...[...owned].map(([id, have]) => card(id, have)));
    if (owned.size === 0) grid.append(el('p', 'bha-faint', '가진 타일이 없습니다.'));
    clear.disabled = picked.length === 0;
  }
  draw();
  getOverlayHost().append(layer);
  untrap = trapModalFocus(layer);
  unregister = registerLayer(layer, close);
  return close;
}
