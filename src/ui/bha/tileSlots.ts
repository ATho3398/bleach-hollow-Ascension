// 가져갈 타일 칸 n개 (GDD 6-2 v6.559, C.844 — 마스터AW 지시: 스테이지 창 가운데 '고른 타일 칸 5개, 누르면 고르기 창, 빈 칸 +'):
// 고른 타일 = 그림 카드(타일 데이터 그림 · 없으면 종류 아이콘), 빈 칸 = '+'. 어느 칸을 눌러도 가져갈 타일 고르기 창(openTilePick), 확인하면 칸을 다시 그린다.
// 칸 수 = maze.picksMax 고정 — 고른 수와 상관없이 칸 자리·폭이 같다. 잠김(첫 진화 전) = 칸 흐림 + 자물쇠, 눌러도 안 열림. 종족 무관.
import { BALANCE } from '../../config/balance';
import { getTile, tileName } from '../../data/tiles';
import { openTilePick } from '../tilePickView';
import { el, icon } from './dom';
import { tileCss, tileIconId } from './expedition';
import { placeArtOf } from './walkAhead';

export interface TileSlotsOpts {
  factionId: string;
  deck: readonly string[];
  /** 가져갈 타일 — 그 자리에서 바꾼다 */
  picked: string[];
  /** 첫 진화 전 타일 잠김 */
  locked?: boolean;
}

export function tileSlots(o: TileSlotsOpts): HTMLElement {
  const max = BALANCE.provisional.maze.picksMax;
  const wrap = el('div', 'bha-tslots');
  wrap.dataset.tileSlots = '';
  const head = el('div', 'bha-tslots__head');
  const count = el('span', 'bha-badge bha-num bha-plan__tilecount');
  head.append(el('span', 'bha-label', '가져갈 타일'), count);
  const row = el('div', 'bha-tslots__row');
  const open = (): void => {
    if (o.locked) return;
    openTilePick({ factionId: o.factionId, deck: o.deck, picked: o.picked, max, onConfirm: (ids) => { o.picked.splice(0, o.picked.length, ...ids); paint(); } });
  };
  function slot(id: string | undefined, i: number): HTMLButtonElement {
    const b = el('button', `bha-tslots__slot${id ? ` is-on bha-tpick__card--${tileCss(getTile(id).kind)}` : ''}${o.locked ? ' is-locked' : ''}`) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.tileSlot = String(i);
    if (o.locked) { b.setAttribute('aria-disabled', 'true'); b.append(icon('i-lock', 'sm')); b.setAttribute('aria-label', '타일 잠김'); }
    else if (id) {
      const pa = placeArtOf(id, o.factionId);
      if (pa?.src) { const img = el('img', 'bha-tpick__img') as HTMLImageElement; img.src = pa.src; img.alt = ''; b.append(img); }
      else b.append(icon(tileIconId(tileCss(getTile(id).kind))));
      b.title = tileName(id, o.factionId);
      b.setAttribute('aria-label', `${tileName(id, o.factionId)} — 바꾸기`);
    } else { b.append(el('span', 'bha-tslots__plus', '+')); b.setAttribute('aria-label', '빈 칸 — 타일 고르기'); }
    b.onclick = open;
    return b;
  }
  function paint(): void {
    count.textContent = `${o.picked.length}/${max}`;
    wrap.dataset.tilePicked = String(o.picked.length);
    row.replaceChildren(...Array.from({ length: max }, (_, i) => slot(o.picked[i], i)));
  }
  paint();
  wrap.append(head, row);
  return wrap;
}
