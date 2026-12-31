// 아란칼화 / 만해 구상화 필드 (GDD 8-5, C.1008): 좌우로 긴 장면에 대상 12개 — 끌거나 기기 버튼으로 옮겨 가며 하나를 고른다.
// 대상 = 땅에 꽂힌 칼(종족 설정 ascension.trial.swords) 또는 서 있는 상대(foeLook). 글·그림은 종족 설정, 자리·규칙은 engine/ascensionTrial.ts
import { BALANCE } from '../config/balance';
import { trialLayout, trialSpotOpen, type AscensionTrial } from '../engine/ascensionTrial';
import bladesRaw from '../data/art/swordBlades.json';
import type { SceneBg } from '../data/art/backgrounds';
import type { FactionConfig, TrialPlant, TrialSword } from '../engine/faction';
import type { SaveData } from '../game';
import { artSrc } from './bha/artIcon';
import { foeArtOf } from './bha/battle';
import { parseCssColor } from './bha/artTint';
import { motionReduced } from './bha/cosmeticFx';
import { button, el, icon, meter, mountApp } from './bha/dom';
import { enableDragScrollX, revealInRow } from './bha/dragScroll';
import { selectLast } from './bha/lcdpage';
import { specialSceneBg, sceneBgEl } from './bha/sceneBg';
import { moreSides } from './bha/scrollArrows';
import { onScreenBack } from './bha/screenBack';
import { mainArtKey } from './weaponView';

/** 대상 하나가 차지하는 필드 폭 (px, 누르는 범위는 CSS .bha-trial__spot 84px — 이웃 최소 간격 0.6칸 = 84px 라 안 겹친다) */
export const TRIAL_CELL = 140;

/** 양 끝 화살표 한 번에 넘기는 폭 (보이는 폭 비율) */
const EDGE_STEP = 0.8;

export interface TrialViewHandlers {
  /** 처음 보일 자리 (방금 싸운 곳) */
  near?: number | undefined;
  /** 시험 모드: 진짜 표시 */
  reveal: boolean;
  onPick: (spot: number) => void;
  onQuit: () => void;
}

/** 필드에 쓸 칼 목록 (칼이 아니면 빈 목록). 내 칼과 같은 그림은 뺀다 — 모양으로 정답이 새지 않게 */
export function trialSwords(faction: FactionConfig, formId: string | null): TrialSword[] {
  const mine = mainArtKey(faction, formId);
  return (faction.ascension.trial.swords ?? []).filter((w) => w.art !== mine);
}

/** 이 자리의 칼 (칼이 아니면 null) — 필드와 전투가 같은 칼 */
export function trialSpotSword(faction: FactionConfig, s: Pick<SaveData, 'evolution'>, t: Pick<AscensionTrial, 'seed' | 'spots'>, spot: number): TrialSword | null {
  const swords = trialSwords(faction, s.evolution.formId);
  return swords.length > 0 ? swords[trialLayout(t.seed, t.spots, swords.length)[spot]!.art]! : null;
}

export const BLADE_RAMPS = bladesRaw.ramps as unknown as Record<string, readonly [string, string, string]>;
/** 칼 그림의 칼날 몸 색(검정 칼날 3색 · 은 칼날 2색) → 색띠의 몇 번째 */
const BLADE_BODY: Record<string, number> = { '#181c24': 0, '#272d37': 1, '#3b434f': 2, '#5d6774': 1, '#93a0ad': 2 };
/** 칼날이 시작하는 x (칼 그림 규격 — 왼쪽은 손잡이·코등이라 안 건드린다) */
const BLADE_X = 72;
const hex = (r: number, g: number, b: number): string => `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;

/** 칼날 몸 색만 바꾼다 (RGBA 바이트, 가로 w). 날 끝 빛·손잡이·코등이는 그대로 */
export function paintBlade(data: Uint8ClampedArray, w: number, ramp: readonly string[]): void {
  for (let i = 0; i < data.length; i += 4) {
    if ((i / 4) % w < BLADE_X || !data[i + 3]) continue;
    const at = BLADE_BODY[hex(data[i]!, data[i + 1]!, data[i + 2]!)];
    if (at !== undefined) data.set(parseCssColor(ramp[at]!)!, i);
  }
}

/** 칼이 꽂힌 자리 (그림 px): 날 끝에서 칼을 따라 전체 길이의 bury 만큼 올라온 곳의 칼 가운데 · gripX·gripY = 손잡이 끝 (RGBA 바이트, 가로 w) */
export function buryPoint(data: Uint8ClampedArray, w: number, bury: number): { x: number; y: number; gripX: number; gripY: number } {
  const mid: [number, number][] = [];
  for (let x = 0; x < w; x++) {
    let top = -1, end = -1;
    for (let y = 0; y < data.length / 4 / w; y++) if (data[(y * w + x) * 4 + 3]! > 100) { if (top < 0) top = y; end = y; }
    if (top >= 0) mid.push([x + 0.5, (top + end + 1) / 2]);
  }
  if (!mid.length) return { x: 0, y: 0, gripX: 0, gripY: 0 };
  const step = (i: number): number => Math.hypot(mid[i]![0] - mid[i - 1]![0], mid[i]![1] - mid[i - 1]![1]);
  let left = 0, i = mid.length - 1;
  for (let k = 1; k < mid.length; k++) left += step(k) * bury;
  for (; i > 0 && left > 0; i--) left -= step(i);
  return { x: mid[i]![0], y: mid[i]![1], gripX: mid[0]![0], gripY: mid[0]![1] };
}

/** 필드 화면 */
export function ascensionTrialView(root: HTMLElement, faction: FactionConfig, s: SaveData, h: TrialViewHandlers): void {
  const t = s.evolution.trial!;
  const A = faction.ascension;
  const swords = trialSwords(faction, s.evolution.formId);
  const row = el('div', 'bha-trial__row');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', A.name);
  const land = el('div', 'bha-trial__land');
  land.style.width = `${t.spots * TRIAL_CELL}px`;
  const [far, near] = A.trial.ground;
  land.style.setProperty('--far', String(far));
  land.style.setProperty('--near', String(near));
  const bg = specialSceneBg(A.trial.scene);
  if (bg) land.append(sceneBgEl(bg, false));
  const spots = trialLayout(t.seed, t.spots, swords.length);
  const btns: HTMLButtonElement[] = [];
  spots.forEach((p, i) => {
    if (!trialSpotOpen(t, i)) return;
    const b = el('button', 'bha-trial__spot') as HTMLButtonElement;
    b.type = 'button';
    b.dataset.spot = String(i);
    b.setAttribute('aria-label', `${A.trial.spot} ${i + 1}`);
    b.style.setProperty('--x', String(p.x));
    b.style.setProperty('--depth', p.depth.toFixed(3));
    b.style.zIndex = String(1 + Math.round(p.depth * 100));
    if (swords.length > 0) {
      const mark = markArt(bg, A.trial.plant!);
      if (mark) b.append(mark);
      b.append(swordArt(b, swords[p.art]!, A.trial.plant!, p.flip, p.tilt));
    } else b.append(figureArt(A.trial.foeLook, p.flip));
    if (h.reveal && i === t.answer) b.append(el('span', 'bha-trial__answer', '진짜'));
    b.addEventListener('bha-select', () => revealInRow(row, b));
    b.addEventListener('focus', () => revealInRow(row, b));
    b.addEventListener('click', () => h.onPick(i));
    btns.push(b);
    land.append(b);
  });
  row.append(edgeArrows(row), land);

  const hp = Math.max(1, Math.round(t.hp * 100));
  const items = el('span', 'bha-trial__items');
  items.append(icon('i-heal'), `${t.itemsLeft}/${BALANCE.provisional.ascension.trial.items}`);
  items.setAttribute('aria-label', `남은 소모품 사용 ${t.itemsLeft}번`);
  const head = el('header', 'bha-trial__head');
  head.append(el('h2', 'bha-plan__title', A.name), meter({ kind: 'player', label: '체력', value: hp, max: 100, valueText: `${hp}%`, compact: true }), items,
    selectLast(button({ label: '그만두기', variant: 'ghost', size: 'small', onClick: h.onQuit })));
  const app = mountApp(root, { fixed: true, cls: 'bha-trial' }, row, head);
  enableDragScrollX(row);
  onScreenBack({ alive: () => app.isConnected, run: h.onQuit });

  // 시작 자리: 방금 싸운 곳에서 가장 가까운 대상, 처음이면 왼쪽 끝 — 정답과 무관
  const from = h.near ?? 0;
  const start = btns.reduce<HTMLButtonElement | undefined>((a, b) => (!a || Math.abs(Number(b.dataset.spot) - from) < Math.abs(Number(a.dataset.spot) - from) ? b : a), undefined);
  if (!start) return;
  const center = (): void => { row.scrollLeft = spots[Number(start.dataset.spot)]!.x * t.spots * TRIAL_CELL - row.clientWidth / 2; };
  center();
  start.focus({ preventScroll: true });
}

/** 양 끝 화살표 (C.1013): 그쪽으로 필드가 더 있을 때만 보이고, 누르면 한 화면 가까이 넘어간다. 필드 칸 안에 붙어 있어 화살표 위에서 시작한 끌기도 그대로 먹는다.
 *  기기 버튼 선택에는 안 들어간다(data-dev-skip) */
function edgeArrows(row: HTMLElement): HTMLElement {
  const nav = el('div', 'bha-trial__nav');
  const arrows = (['left', 'right'] as const).map((side) => {
    const b = el('button', `bha-trial__edge bha-trial__edge--${side}`) as HTMLButtonElement;
    b.type = 'button';
    b.tabIndex = -1;
    b.hidden = true;
    b.setAttribute('data-dev-skip', '');
    b.setAttribute('aria-label', side === 'left' ? '왼쪽으로 넘기기' : '오른쪽으로 넘기기');
    b.append(icon(`i-chevron-${side}`));
    b.addEventListener('mousedown', (e) => e.preventDefault()); // 고른 대상의 초점을 뺏지 않는다
    b.addEventListener('click', () => row.scrollBy({ left: (side === 'left' ? -1 : 1) * row.clientWidth * EDGE_STEP, behavior: motionReduced() ? 'instant' : 'smooth' }));
    nav.append(b);
    return { side, b };
  });
  const sync = (): void => {
    const more = moreSides(row, 'x');
    for (const { side, b } of arrows) b.hidden = !more[side];
  };
  row.addEventListener('scroll', sync, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(sync).observe(row);
  return nav;
}

/** 꽂힌 자리의 흙 자국: 배경 그림의 갈라진 땅을 오려 작게 깐다 */
function markArt(bg: SceneBg | null, plant: TrialPlant): HTMLElement | null {
  const m = plant.mark, layer = bg?.layers.find((l) => l.speed === 1); // 빠르기 1 = 땅 층
  if (!m || !layer) return null;
  const [x, y, w, h] = m.box, W = m.width / w, H = W / layer.ratio;
  const e = el('span', 'bha-trial__mark');
  Object.assign(e.style, { width: `${m.width}px`, height: `${h * H}px`, backgroundImage: `url("${layer.url}")`, backgroundSize: `${W}px ${H}px`, backgroundPosition: `${-x * W}px ${-y * H}px` });
  return e;
}

/** 땅에 꽂힌 칼: 누운 칼 그림(왼쪽 = 손잡이)을 묻힌 자리 기준으로 세우고, 그 아래는 땅속이라 자른다(CSS). 묻힌 자리의 가로 = spot 의 --plant (그림자·흙 자국과 같이 쓴다) */
function swordArt(spot: HTMLElement, sword: TrialSword, plant: TrialPlant, flip: boolean, tilt: number): HTMLElement {
  const box = el('span', 'bha-trial__sword');
  const turn = tilt * 9 + (sword.lean ?? 0) * (flip ? -1 : 1);
  const img = el('img') as HTMLImageElement;
  const load = new Image();
  load.onload = () => {
    const c = document.createElement('canvas');
    c.width = load.naturalWidth;
    c.height = load.naturalHeight;
    const g = c.getContext('2d');
    if (!g) return void (img.src = load.src);
    g.drawImage(load, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    const at = buryPoint(d.data, c.width, sword.bury ?? plant.bury);
    img.style.setProperty('--bx', `${at.x}px`);
    img.style.setProperty('--by', `${at.y}px`);
    // 기운 칼도 누르는 칸 가운데에 서게: 손잡이 끝과 묻힌 자리의 가운데 = 칸 가운데
    const a = ((90 + turn) * Math.PI) / 180, side = flip ? -1 : 1;
    const gripDx = (at.gripX - at.x) * Math.cos(a) - (at.gripY - at.y) * side * Math.sin(a);
    spot.style.setProperty('--plant', `${(-gripDx / 2).toFixed(1)}px`);
    paintBlade(d.data, c.width, BLADE_RAMPS[sword.blade]!);
    g.putImageData(d, 0, 0);
    img.src = c.toDataURL();
  };
  load.src = artSrc(sword.art) ?? '';
  img.alt = '';
  img.draggable = false;
  img.style.setProperty('--tilt', `${turn.toFixed(1)}deg`);
  img.style.setProperty('--flip', flip ? '-1' : '1');
  box.append(img);
  return box;
}

/** 서 있는 상대: 전투와 같은 그림, 좌우 뒤집기만 */
function figureArt(look: string, flip: boolean): HTMLElement {
  const box = el('span', 'bha-trial__figure');
  const img = el('img') as HTMLImageElement;
  img.src = foeArtOf(look)?.src ?? '';
  img.alt = '';
  img.draggable = false;
  img.style.setProperty('--flip', flip ? '-1' : '1');
  box.append(img);
  return box;
}
