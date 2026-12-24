// 탑 그림 칸 (GDD 6-16): 층 그림 50장이 아래에서 위로 이어 붙은 한 탑 + 뒤에서 움직이는 배경(BGA).
// 위아래로 끌어 보고, 층을 누르면 고른다. 층 그림은 보이는 층 근처만 읽는다. 종족 무관 — 층 이름·상태는 부르는 화면이 넘긴다.
import { frameAt } from '../../data/art/anim';
import { sceneBg } from '../../data/art/backgrounds';
import { towerBga, towerFloorArt, towerZoneAt, type TowerBga } from '../../data/art/towerArt';
import { motionReduced } from '../fxSettings';
import { el, icon } from './dom';
import { enableDragScrollY } from './dragScroll';
import { moreHint } from './itemUi';

const ART_BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
/** 보이는 층 위아래로 이만큼 더 읽어 둔다 */
const NEAR = 4;
const CLIMB_MS = 900;
const MOVE_MS = 320;

export type TowerFloorState = 'cleared' | 'next' | 'locked';
export interface TowerSceneFloor {
  n: number;
  /** 읽어 주는 이름 ("13층, 강적, 잠김") */
  label: string;
  state: TowerFloorState;
}

export interface TowerScene {
  root: HTMLElement;
  /** 층을 고르고 가운데로 (animate = 움직여서) */
  select(n: number, animate?: boolean): void;
  /** 하이라이트가 상세창 버튼에 있는 동안: ▲ 가 고른 층으로 바로 돌아오게 이웃 층을 건너뛴다 */
  alone(): void;
  /** 화면에 붙은 뒤 한 번: n 층을 가운데에 둔다. from 이 있으면 그 층에서 올라오는 움직임 */
  start(n: number, from?: number | null): void;
}

/** 탑 뒤 배경 자리: 층이 바뀌면 그 층·구간의 배경으로. 화면 밖·앱 숨김·움직임 줄이기면 멈춘 그림 */
function bgaLayer(): { el: HTMLElement; show(floor: number): void } {
  const box = el('div', 'bha-towerv__bga');
  box.setAttribute('aria-hidden', 'true');
  let cur: TowerBga | null = null;
  let video: HTMLVideoElement | null = null;
  let onScreen = true;
  let raf = 0;
  let last = 0;
  let at = 0;
  const running = (): boolean => box.isConnected && onScreen && !document.hidden && !motionReduced();
  const tick = (now: number): void => {
    raf = 0;
    if (cur?.kind !== 'frames' || !running()) return;
    at += last ? Math.min(100, now - last) : 0;
    last = now;
    const img = box.querySelector('img');
    const url = cur.clip.frames[frameAt(cur.clip, at).index]!;
    if (img && img.getAttribute('src') !== url) img.src = url;
    raf = requestAnimationFrame(tick);
  };
  const sync = (): void => {
    const on = running();
    box.classList.toggle('is-paused', !on);
    if (video) {
      if (on) void video.play().catch(() => undefined);
      else video.pause();
    }
    if (on && cur?.kind === 'frames' && !raf) { last = 0; raf = requestAnimationFrame(tick); }
  };
  const onHide = (): void => {
    if (!box.isConnected) return document.removeEventListener('visibilitychange', onHide); // 화면을 떠났다
    sync();
  };
  document.addEventListener('visibilitychange', onHide);
  if (typeof IntersectionObserver !== 'undefined') {
    new IntersectionObserver((es) => { onScreen = es[es.length - 1]!.isIntersecting; sync(); }).observe(box);
  }
  const image = (src: string): HTMLImageElement => {
    const img = el('img');
    img.src = src;
    img.alt = '';
    img.draggable = false;
    return img;
  };
  return {
    el: box,
    show(floor) {
      const b = towerBga(floor, ART_BASE);
      if (cur?.id === b.id) return;
      cur = b;
      at = 0;
      video?.pause();
      video = null;
      box.dataset.bga = b.id;
      box.dataset.kind = b.kind;
      if (b.kind === 'video') {
        video = el('video');
        video.src = b.src;
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'auto';
        box.replaceChildren(video);
      } else if (b.kind === 'frames') box.replaceChildren(image(b.clip.frames[0]!));
      else if (b.kind === 'image') box.replaceChildren(image(b.src));
      else {
        const sky = el('span', 'bha-towerv__sky');
        const layer = sceneBg(b.scene, ART_BASE)?.layers[0];
        if (layer) {
          sky.style.setProperty('--bg-url', `url("${new URL(layer.url, document.baseURI).href}")`);
          sky.style.setProperty('--tile-ratio', String(layer.ratio));
        }
        box.replaceChildren(sky);
      }
      sync();
    },
  };
}

export function towerScene(floors: readonly TowerSceneFloor[], o: {
  label: string;
  floorText: (n: number) => string;
  onSelect: (n: number) => void;
  /** 고른 층에서 ✓ 를 한 번 더: 상세창의 버튼으로 하이라이트를 옮긴다 */
  onConfirm: () => void;
  /** 가운데 보이는 구간이 바뀜 */
  onZone: (zone: number) => void;
}): TowerScene {
  const root = el('div', 'bha-towerv');
  const bga = bgaLayer();
  const scroll = el('div', 'bha-towerv__scroll');
  scroll.setAttribute('role', 'listbox');
  scroll.setAttribute('aria-label', o.label);
  enableDragScrollY(scroll);
  root.append(bga.el, scroll);

  let sel = 0;
  let zone = -1;
  let anim = 0;
  let pressing = false;
  const byFloor = new Map<number, { b: HTMLButtonElement; img: HTMLImageElement }>();

  for (const f of [...floors].sort((a, b) => b.n - a.n)) {
    const b = el('button', `bha-towerv__floor is-${f.state}`);
    b.type = 'button';
    b.setAttribute('role', 'option');
    b.setAttribute('aria-label', f.label);
    b.dataset.floor = String(f.n);
    b.dataset.devSkip = '';
    const img = el('img', 'bha-towerv__img');
    img.alt = '';
    img.draggable = false;
    img.hidden = true;
    const mark = el('span', 'bha-towerv__mark');
    mark.append(icon(f.state === 'cleared' ? 'i-check' : f.state === 'next' ? 'i-attack' : 'i-lock'));
    b.append(img, el('span', 'bha-towerv__no bha-num', o.floorText(f.n)), mark);
    b.onclick = (e) => {
      if (sel === f.n && e.detail === 0) return o.onConfirm(); // 기기 ✓ (손가락 누름은 detail ≥ 1)
      select(f.n, true);
    };
    // ▲▼ 로 옮겨 오면 바로 고른다. 손가락으로 끌기 시작한 것이면 고르지 않는다(누름 = click 에서)
    b.addEventListener('bha-select', () => window.setTimeout(() => { if (!pressing) select(f.n, true); }, 0));
    scroll.append(b);
    byFloor.set(f.n, { b, img });
  }
  // 받침: 첫 층·꼭대기도 가운데에 올 수 있게 위아래 빈 자리는 CSS 여백
  scroll.addEventListener('pointerdown', () => { pressing = true; stop(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave'] as const) scroll.addEventListener(t, () => { pressing = false; });
  scroll.addEventListener('wheel', () => stop(), { passive: true });
  scroll.addEventListener('scroll', () => sync(), { passive: true });

  const centerOf = (n: number): number => {
    const b = byFloor.get(n)!.b;
    return Math.max(0, Math.min(scroll.scrollHeight - scroll.clientHeight, b.offsetTop + b.offsetHeight / 2 - scroll.clientHeight / 2));
  };

  /** 가운데 층 기준: 근처 그림 읽기 · 배경 · 구간 */
  function sync(): void {
    const first = byFloor.get(floors.length)!.b;
    const h = first.offsetHeight;
    if (!h) return;
    const mid = Math.min(floors.length, Math.max(1, floors.length - Math.floor((scroll.scrollTop + scroll.clientHeight / 2 - first.offsetTop) / h)));
    for (let n = Math.max(1, mid - NEAR); n <= Math.min(floors.length, mid + NEAR); n++) {
      const { b, img } = byFloor.get(n)!;
      if (!img.hidden || b.classList.contains('is-noart')) continue;
      const src = towerFloorArt(n, ART_BASE);
      if (src) { img.src = src; img.hidden = false; } else b.classList.add('is-noart');
    }
    bga.show(mid);
    const z = towerZoneAt(mid);
    if (z !== zone) { zone = z; o.onZone(z); }
  }

  function stop(): void {
    cancelAnimationFrame(anim);
    anim = 0;
  }
  function glide(to: number, ms: number): void {
    stop();
    const from = scroll.scrollTop;
    if (motionReduced() || Math.abs(to - from) < 2) { scroll.scrollTop = to; return sync(); }
    let t0 = 0;
    const step = (now: number): void => {
      if (!scroll.isConnected) return;
      t0 ||= now;
      const t = Math.min(1, (now - t0) / ms);
      scroll.scrollTop = from + (to - from) * (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
      anim = t < 1 ? requestAnimationFrame(step) : 0;
    };
    anim = requestAnimationFrame(step);
  }

  /** 기기 ▲▼ 가 갈 수 있는 층 = 고른 층의 위아래 한 층씩 (alone = 고른 층만) */
  function reach(alone: boolean): void {
    for (const [k, { b }] of byFloor) b.toggleAttribute('data-dev-skip', Math.abs(k - sel) > (alone ? 0 : 1));
  }
  function mark(n: number): void {
    if (sel === n) return reach(false);
    sel = n;
    for (const [k, { b }] of byFloor) {
      b.classList.toggle('is-selected', k === n);
      b.setAttribute('aria-selected', String(k === n));
    }
    reach(false);
    o.onSelect(n);
  }
  function select(n: number, animate = false): void {
    mark(n);
    if (!scroll.isConnected) return;
    if (animate) glide(centerOf(n), MOVE_MS);
    else { stop(); scroll.scrollTop = centerOf(n); sync(); }
  }

  return {
    root,
    select,
    alone: () => reach(true),
    start(n, from = null) {
      mark(n);
      byFloor.get(n)!.b.setAttribute('data-dev-start', '');
      requestAnimationFrame(() => {
        if (!scroll.isConnected) return;
        scroll.scrollTop = centerOf(from ?? n);
        sync();
        moreHint(scroll, root);
        if (from === null || from === n) return;
        byFloor.get(from)!.b.classList.add('is-fresh'); // 방금 이긴 층
        window.setTimeout(() => { if (scroll.isConnected && !pressing && sel === n) glide(centerOf(n), CLIMB_MS); }, 450);
      });
    },
  };
}
