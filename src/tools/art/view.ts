// '그림 바꾸기' 탭 (C.828 → C.978, GDD 17-5 — 사용자 2026-12-10 "거기에 넣으면 자동으로 게임에 반영되게"): 목록 → 물건 창 → PNG 올리기·배율·각도·위치.
// 고치는 대로 이 브라우저에 저장되고(ArtStore), 올리기는 [게임에 반영] 탭이 수치·배치와 한 번에 한다. 목록은 게임 데이터에서 그대로 모은다.
import '../../ui/bha/shop.css';
import '../../studio/studio.css';
import { ART_FILES } from '../../data/art/files';
import { canvasOf, currentFile, matchItem, STUDIO_GROUPS, studioCatalog, type StudioGroup, type StudioItem } from '../../studio/catalog';
import { placeEditor } from '../../studio/placeEditor';
import { isDefaultPlace, placeOf, tagPlace, type ArtPlace } from '../../ui/bha/artPlace';
import { button, el, icon } from '../../ui/bha/dom';
import { iconArt, itemCard, pixelFit } from '../../ui/bha/itemUi';
import type { PicEdit } from '../../config/patch/tryArt';
import type { ToolTab } from '../ctx';
import { ROOT } from '../shared/root';
import { historyList } from './history';
import { pixels, readPng, type PicFile } from './read';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export const artTab: ToolTab = {
  id: 'art', name: '그림 바꾸기',
  mount(box, ctx) {
    const store = ctx.art;
    const items = studioCatalog();
    const ui = { group: 'food' as StudioGroup | 'all', q: '' };
    const page = el('div', 'bha-studio');
    const tabs = el('nav', 'bha-studio-tabs');
    const list = el('div', 'bha-studio-list');
    const layer = el('div', 'bha-studio-layer');
    layer.hidden = true;
    const scroll = el('div', 'bha-pt-scroll');
    scroll.append(page);
    box.append(scroll, layer);

    /** 게임에 지금 있는 그림 (방금 올린 것 포함) */
    const nowSrc = (it: StudioItem): string | null => {
      const f = currentFile(it.stem, ART_FILES);
      return store.sent.get(it.stem) ?? (f ? `${ROOT}art/${f}` : null);
    };
    function artOf(it: StudioItem): HTMLElement {
      const p = store.pics.get(it.stem);
      const src = p?.remove ? null : (p && store.url(p)) ?? nowSrc(it);
      if (!src) return iconArt(it.fallbackIcon);
      const img = el('img', 'bha-itemart bha-itemart--img bha-itemart--item');
      img.src = src;
      img.alt = '';
      img.draggable = false;
      return p?.place !== undefined ? tagPlace(img, p.place) : tagPlace(img);
    }

    // ── 목록 ──
    const search = el('input', 'bha-pt-input bha-studio-search');
    search.type = 'search';
    search.placeholder = '이름으로 찾기';
    search.setAttribute('aria-label', '그림 찾기');
    search.oninput = () => { ui.q = search.value; drawList(); };
    page.append(el('p', 'bha-pt-note', '그림을 눌러 PNG 를 올리거나 크기·각도·위치를 맞춥니다. 고친 것은 바로 저장되고, [게임에 반영] 탭에서 한 번에 올립니다.'), search, tabs, list);
    function drawTabs(): void {
      tabs.replaceChildren(...([...STUDIO_GROUPS, ['all', '전체']] as [StudioGroup | 'all', string][]).map(([g, label]) => {
        const b = button({ label: `${label} ${items.filter((x) => g === 'all' || x.group === g).length}`, size: 'small', on: ui.group === g, onClick: () => { ui.group = g; drawTabs(); drawList(); } });
        b.dataset.group = g;
        return b;
      }));
    }
    function drawList(): void {
      const cards = items.filter((x) => (ui.q ? true : ui.group === 'all' || x.group === ui.group) && matchItem(x, ui.q)).map((it) => {
        const p = store.pics.get(it.stem);
        const badge = p ? '바꿈' : placeOf(it.stem) ? '배치' : currentFile(it.stem, ART_FILES) ? '그림' : '아이콘';
        const c = itemCard({ id: it.id, name: it.name, art: artOf(it), badge, onClick: () => open(it) });
        c.classList.add('bha-studio-card');
        if (p) c.classList.add('is-queued');
        return c;
      });
      const grid = el('div', 'bha-itemgrid bha-studio-grid');
      grid.append(...(cards.length ? cards : [el('p', 'bha-pt-note', '찾는 그림이 없습니다.')]));
      list.replaceChildren(grid);
      pixelFit(grid);
    }

    // ── 물건 창 ──
    let shown: StudioItem | null = null;
    let redraw: (() => void) | null = null;
    let own = false;
    const close = (): void => {
      shown = redraw = null;
      layer.hidden = true;
      layer.replaceChildren();
      drawList();
    };
    layer.onclick = (e) => { if (e.target === layer) close(); };
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && shown) close(); });

    /** 바뀐 칸을 저장한다. 남은 변경이 없으면 뺀다 */
    function save(it: StudioItem, next: Partial<PicEdit>, key = ''): void {
      const was = store.pics.get(it.stem);
      const p: PicEdit = {
        stem: it.stem, id: it.id, name: it.name, artKey: it.artKey, fallbackIcon: it.fallbackIcon, ...(it.iconId ? { iconId: it.iconId } : {}),
        ext: 'png', width: 0, height: 0, warnings: [], ...was, ...next,
      };
      if (same(p.place, placeOf(it.stem))) delete p.place;
      own = true;
      if (!p.bytes && !p.remove && p.place === undefined) store.drop(it.stem);
      else store.set(p, key);
      own = false;
    }

    function open(it: StudioItem): void {
      shown = it;
      layer.hidden = false;
      const cv = canvasOf(it);
      const win = el('section', 'bha-studio-win');
      win.dataset.itemWin = it.id;
      const head = el('header', 'bha-studio-win__head');
      head.append(el('h2', 'bha-studio-h2', it.name), el('span', 'bha-studio-id', it.note ?? ''), button({ label: '닫기', size: 'small', onClick: close }));
      const msg = el('p', 'bha-studio-msg');
      msg.setAttribute('role', 'status');
      const acts = el('div', 'bha-studio-row');
      const body = el('div', 'bha-studio-win__body');
      const take = (f: PicFile): void => {
        save(it, { ...f, remove: false });
        draw();
      };
      const say = (bad = ''): void => {
        const p = store.pics.get(it.stem);
        const parts = bad ? [bad] : [
          ...(p?.bytes ? [`새 그림 ${p.width}×${p.height} · ${Math.ceil(p.bytes.length / 1024)}KB`, ...p.warnings] : []),
          ...(p?.remove ? ['그림을 지우고 기본 아이콘으로 바꿉니다'] : []),
          ...(p?.place !== undefined ? ['배치 바뀜'] : []),
        ];
        msg.className = `bha-studio-msg${bad ? ' is-fail' : p?.warnings.length && p.bytes ? ' is-wait' : ''}`;
        msg.textContent = parts.join(' · ');
        const undo = button({ label: '이 그림 변경 버리기', size: 'small', onClick: () => { own = true; store.drop(it.stem); own = false; draw(); } });
        undo.dataset.dropOne = '';
        acts.replaceChildren(...(p ? [undo] : []));
      };
      const draw = (): void => {
        const p = store.pics.get(it.stem);
        const game = placeOf(it.stem);
        const start = p?.place === undefined ? game : p.place;
        let last: ArtPlace | null = start;
        body.replaceChildren(placeEditor({
          item: it, nowSrc: nowSrc(it), nowPlace: game, newSrc: p ? store.url(p) : null, start: start ?? { scale: 1, rot: 0, x: 0, y: 0, snap: true },
          onChange: (v) => {
            const pl = isDefaultPlace(v) ? null : v;
            if (same(pl, last)) return;
            last = pl;
            save(it, { place: pl }, `place ${it.stem}`);
            say();
          },
        }));
        say();
      };
      const zone = dropZone(async (file) => {
        const r = await readPng(it, file);
        if (shown !== it) return;
        if (typeof r === 'string') say(r);
        else take(r);
      }, `PNG 고르기 또는 끌어다 놓기 (${cv.w}×${cv.h}, 투명 배경 권장)`);
      const old = el('details', 'bha-pt-adv');
      old.append(el('summary', '', '예전 그림으로 되돌리기'));
      old.dataset.history = '';
      old.ontoggle = () => {
        if (!old.open || old.childElementCount > 1) return;
        old.append(historyList(it.stem, (o) => void pixels(o.bytes, o.ext).then((px) => take({ bytes: o.bytes, ext: o.ext, width: px?.width ?? cv.w, height: px?.height ?? cv.h, warnings: [] })), (all) => {
          // 처음부터 그림이 있던 물건은 지우지 않고 처음 그림으로 되돌린다
          if (all.some((e) => e.stamp === 'orig') || !currentFile(it.stem, ART_FILES)) return;
          const rm = button({ label: '그림 지우기 (기본 아이콘으로)', size: 'small', variant: 'danger', onClick: () => { save(it, { bytes: undefined, remove: true, warnings: [] }); draw(); } });
          rm.dataset.remove = '';
          old.append(rm);
        }));
      };
      win.append(head, zone, msg, acts, body, old);
      layer.replaceChildren(win);
      redraw = draw;
      draw();
    }

    store.onChange(() => {
      if (store.blocked) ctx.toast('이 브라우저가 저장을 막고 있습니다. 창을 닫으면 바꾼 그림이 없어집니다.', 'warn');
      if (!own && !box.hidden) {
        if (redraw) redraw();
        else drawList();
      }
    });
    drawTabs();
    return {
      show(id) {
        if (shown) close();
        drawList();
        const it = id && items.find((x) => x.id === id);
        if (it) open(it);
      },
    };
  },
};

function dropZone(onFile: (f: File) => void, text: string): HTMLElement {
  const zone = el('label', 'bha-studio-drop');
  const input = el('input');
  input.type = 'file';
  input.accept = 'image/png';
  input.hidden = true;
  input.dataset.file = '';
  input.onchange = () => { if (input.files?.[0]) onFile(input.files[0]); input.value = ''; };
  zone.append(icon('i-plus'), el('span', '', text), input);
  zone.ondragover = (e) => { e.preventDefault(); zone.classList.add('is-over'); };
  zone.ondragleave = () => zone.classList.remove('is-over');
  zone.ondrop = (e) => {
    e.preventDefault();
    zone.classList.remove('is-over');
    const f = e.dataTransfer?.files[0];
    if (f) onFile(f);
  };
  return zone;
}
