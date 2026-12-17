// 타일 합성 창 (GDD 6-6 v6.375, C.648 — 사용자 2026-12-05 "타일 합성은, 합성 누르면 새 창 띄우고 그 밑에 재료로 쓸 3개칸, 위에 결과물로 나올 1개칸 띄우게 해.
// 그리고 같은 블록 3개 넣으면 그 블록 +로 바뀌고, 서로 다른 블록 3개 넣으면, ?로 띄우고 랜덤 +블록 나오게 해."):
// 가방 타일 탭 [합성] → 이 창. 위 = 결과 칸 1개(같은 3장 = 그 타일 '+', 다르면 '?'), 아래 = 재료 칸 3개(누르면 뺀다),
// 오른쪽 = 가진 바탕 타일(누르면 빈 재료 칸에 넣는다 — 같은 타일을 여러 칸에 넣을 수 있고 장수만큼만).
// 규칙·결과는 엔진(game.ts synthPreview·synthesizeTiles) — 이 파일은 그리기만. 종족 분기 없음(타일 이름은 tileName 이 종족 스킨으로).
import { BALANCE } from '../config/balance';
import { getTile, tileName } from '../data/tiles';
import { synthPreview, synthesizeTiles, type SaveData } from '../game';
import { tileKindOf, showToast } from './bha/nest';
import { button, el, icon } from './bha/dom';
import { trapModalFocus } from './bha/modalFocus';
import { getOverlayHost, registerLayer } from './bha/overlayHost';
import { variantModsText } from './labels';
import type { VariantMods } from '../engine/expedition';

/** 합성 재료가 되는 이 종족 바탕 타일 (가진 것만, 데이터 순서) */
function materialIds(save: SaveData, all: readonly string[]): string[] {
  return all.filter((id) => (save.tiles.collection[id] ?? 0) > 0);
}

/** 타일 한 장 표시 (아이콘 + 이름) — 재료 칸·결과 칸·목록이 같은 모양 */
function tileFace(id: string, factionId: string, n?: string): HTMLElement[] {
  const kind = tileKindOf(getTile(id));
  const ic = el('span', 'bha-deckrow__icon');
  ic.style.setProperty('--tile', `var(--bha-tile-${kind.cls})`);
  ic.append(icon(kind.icon));
  return [ic, el('span', 'bha-tsynth__name', tileName(id, factionId)), ...(n ? [el('small', 'bha-tsynth__n', n)] : [])];
}

/** 합성 창을 연다. bases = 합성할 수 있는 이 종족 바탕 타일 id(데이터 순서) · done = 합성한 뒤(저장·가방 다시 그리기). 돌려주는 함수는 창을 닫는다 */
export function openTileSynth(save: SaveData, bases: readonly string[], done: () => void): () => void {
  const cost = BALANCE.provisional.tileVariants.synthCost;
  const fid = save.factionId;
  const mats: (string | null)[] = Array.from({ length: cost }, () => null);
  const layer = el('div', 'bha-overlay bha-overlay--in-app bha-tsynth');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', '타일 합성');
  const win = el('div', 'bha-modal bha-win bha-tsynth__win');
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
  head.append(icon('i-plus'), el('b', 'bha-title', '타일 합성'));
  const x = button({ label: '닫기', iconOnly: true, icon: 'i-close', variant: 'ghost', onClick: close });
  x.classList.add('bha-tsynth__x');
  head.append(x);
  const body = el('div', 'bha-win-body bha-tsynth__body');
  const board = el('div', 'bha-tsynth__board');
  const list = el('div', 'bha-tsynth__list');
  list.setAttribute('aria-label', '가진 타일');
  body.append(board, list);
  const foot = el('div', 'bha-win-foot');
  const clear = button({ label: '비우기', variant: 'ghost', onClick: () => { mats.fill(null); draw(); } });
  clear.dataset.act = 'synth-clear';
  const go = button({ label: '합성', icon: 'i-plus', variant: 'primary', onClick: () => {
    const ids = mats.filter((m): m is string => m !== null);
    if (ids.length < cost) return;
    const r = synthesizeTiles(save, ids);
    if (!r.ok) return void showToast({ eyebrow: '타일 합성', title: '합성할 수 없습니다', meta: r.reason }, 0, 2400);
    showToast({ eyebrow: r.random ? '타일 합성 · 무작위' : '타일 합성', title: tileName(r.upgradedId, fid), meta: `${cost}장 → 1장` });
    layer.dataset.synthed = r.upgradedId; // 마지막으로 만든 타일 (타일 안내 합성 따라 하기가 '했다'를 본다 — GDD 13-6 v6.568, C.854)
    // 같은 재료를 한 번 더 넣을 수 있으면 그대로 두고(연달아 합성), 모자라면 비운다
    const need = new Map<string, number>();
    for (const id of ids) need.set(id, (need.get(id) ?? 0) + 1);
    if ([...need].some(([id, n]) => (save.tiles.collection[id] ?? 0) < n)) mats.fill(null);
    done();
    draw();
  } });
  go.dataset.act = 'synth-go';
  const closeBtn = button({ label: '닫기', onClick: close });
  foot.append(closeBtn, clear, go);
  win.append(head, body, foot);
  layer.append(win);
  layer.addEventListener('click', (e) => { if (e.target === layer) close(); });

  const used = (id: string) => mats.filter((m) => m === id).length;
  function draw(): void {
    // ── 왼쪽 판: 위 결과 칸 1개 · ↓ · 아래 재료 칸 3개 ──
    const pv = synthPreview(fid, mats);
    const res = el('div', `bha-tsynth__slot bha-tsynth__result${pv.kind === 'none' ? ' is-empty' : ''}${pv.kind === 'random' ? ' is-random' : ''}`);
    res.dataset.result = pv.kind;
    if (pv.kind === 'same') {
      res.append(...tileFace(pv.upgradedId, fid));
      res.dataset.tile = pv.upgradedId;
      const base = mats[0]!;
      const mods = BALANCE.provisional.tileVariants.upgrade[getTile(base).kind] as VariantMods | undefined;
      if (mods) res.title = variantModsText(mods, fid).join(' · ');
    } else if (pv.kind === 'random') {
      res.append(el('b', 'bha-tsynth__q', '?'), el('span', 'bha-tsynth__name', '무작위 + 타일'));
    } else res.append(el('span', 'bha-tsynth__hint', '결과'));
    res.setAttribute('aria-label', pv.kind === 'same' ? `결과: ${tileName(pv.upgradedId, fid)}` : pv.kind === 'random' ? '결과: 무작위 + 타일' : '결과: 재료를 넣습니다');
    const row = el('div', 'bha-tsynth__mats');
    mats.forEach((m, i) => {
      const b = el('button', `bha-tsynth__slot${m ? '' : ' is-empty'}`) as HTMLButtonElement;
      b.type = 'button';
      b.dataset.mat = String(i);
      if (m) {
        b.dataset.tile = m;
        b.append(...tileFace(m, fid));
        b.setAttribute('aria-label', `재료 ${i + 1}: ${tileName(m, fid)} (누르면 뺍니다)`);
        b.onclick = () => { mats[i] = null; draw(); };
      } else {
        b.append(el('span', 'bha-tsynth__hint', `재료 ${i + 1}`));
        b.setAttribute('aria-label', `재료 ${i + 1}: 비어 있음`);
        b.disabled = true;
      }
      row.append(b);
    });
    const rule = el('p', 'bha-tsynth__rule', `같은 타일 ${cost}장 → 그 타일 + · 서로 다르면 → 무작위 + 타일`);
    board.replaceChildren(res, el('span', 'bha-tsynth__arrow', '▲'), row, rule);
    // ── 오른쪽: 가진 바탕 타일 (누르면 빈 칸에) ──
    const owned = materialIds(save, bases);
    const full = mats.every((m) => m !== null);
    list.replaceChildren(...owned.map((id) => {
      const left = (save.tiles.collection[id] ?? 0) - used(id);
      const b = el('button', `bha-tsynth__item${left > 0 && !full ? '' : ' is-off'}`) as HTMLButtonElement;
      b.type = 'button';
      b.dataset.add = id;
      b.append(...tileFace(id, fid, `×${left}`));
      b.setAttribute('aria-label', `${tileName(id, fid)} ${left}장`);
      b.onclick = () => {
        if (left <= 0 || full) return;
        const at = mats.indexOf(null);
        if (at < 0) return;
        mats[at] = id;
        draw();
      };
      return b;
    }));
    if (owned.length === 0) list.append(el('p', 'bha-faint', '합성할 타일이 없습니다.'));
    go.disabled = !full;
    clear.disabled = mats.every((m) => m === null);
  }
  draw();
  getOverlayHost().append(layer);
  untrap = trapModalFocus(layer);
  unregister = registerLayer(layer, close);
  return close;
}
