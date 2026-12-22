// 뽑기 연출 = 가라퐁 (GDD 5-3 v6.650, C.932 — 사용자 2026-12-22 "가챠 45도 잡은거로 모션 넣자. 배경도 넣어줄래? 상점 가판대배경"):
// 가판대 배경(gacha-stall) 위에 가라퐁(gacha-garapon, 구슬 티어별 -t1~-t4)을 같은 기준점에 놓고 한 바퀴만 재생한 뒤 결과 창. 뽑은 결과·저장은 부르기 전에 이미 끝나 있다 — 여기선 '언제 결과 창을 낼지'만 정한다.
// 위쪽(runGachaFx·gachaFxScale)은 DOM 없는 순수 흐름이라 단위 테스트한다 (tests/c932.test.ts).
import { h } from './bha/dom';
import { trapModalFocus } from './bha/modalFocus';
import { coverTutorials, getOverlayHost, registerLayer } from './bha/overlayHost';
import { loadPixelFx, mountPixelFx, pivotBox, pixelFxImageOk, pixelFxKeyframes, sheetDurationMs, type PixelFxSheet } from './bha/pixelFx';
import type { GachaBall } from '../data/shop';
import { prefersReducedMotion } from './fxSettings';

const STALL = 'gacha-stall';
/** 가라퐁 시트 이름: 구슬 티어 1 흰 · 2 파랑 · 3 보라 · 4 금(주변 이펙트까지), 못 정한 뽑기(null) = 빨강 구슬 */
export const garaponSheet = (ball: GachaBall | null): string => (ball === null ? 'gacha-garapon' : `gacha-garapon-t${ball}`);
/** 권장 배율 (화면에 안 들어가면 정수로 낮춘다) */
const MAX_SCALE = 2;
/** 그림을 이만큼 기다려도 못 받으면 연출 없이 결과 창 */
export const GACHA_FX_LOAD_MS = 1500;
/** 끝 알림이 안 올 때(애니메이션 취소 등)를 위한 여유 */
export const GACHA_FX_GRACE_MS = 600;

/** 상자(w×h)에 들어가는 정수 배율 1~2 */
export function gachaFxScale(w: number, hgt: number, frame: readonly [number, number]): number {
  return Math.max(1, Math.min(MAX_SCALE, Math.floor(Math.min(w / frame[0], hgt / frame[1]))));
}

export interface GachaFxDeps<S> {
  /** 움직임 줄이기 = 연출 생략 */
  reduced: () => boolean;
  /** 입력을 막는 덮개를 깐다. 누름·뒤로·화면이 사라짐 = onSkip. 돌려주는 함수로 걷는다 */
  cover: (onSkip: () => void) => () => void;
  /** 그림 받기 (못 받으면 null) */
  load: () => Promise<S | null>;
  /** 한 바퀴 재생, 끝나면 onEnd. 돌려주는 함수로 지운다 */
  play: (sheets: S, onEnd: () => void) => { ms: number; stop: () => void };
  /** ms 뒤 fn. 돌려주는 함수로 취소 */
  after: (ms: number, fn: () => void) => () => void;
}

/** 연출 한 번: 끝까지 봄·건너뜀·화면 사라짐·그림 없음·오류 — 어떤 길로 끝나도 onDone 은 정확히 한 번 */
export function runGachaFx<S>(d: GachaFxDeps<S>, onDone: () => void): void {
  if (d.reduced()) return onDone();
  let done = false;
  let uncover: () => void = () => {};
  let stop: () => void = () => {};
  let untime: () => void = () => {};
  const finish = (): void => {
    if (done) return;
    done = true;
    untime();
    stop();
    uncover();
    onDone();
  };
  uncover = d.cover(finish);
  untime = d.after(GACHA_FX_LOAD_MS, finish);
  d.load().then((sheets) => {
    if (done) return;
    if (!sheets) return finish();
    untime();
    const p = d.play(sheets, finish);
    stop = p.stop;
    untime = d.after(p.ms + GACHA_FX_GRACE_MS, finish);
  }).catch(finish);
}

// ── DOM ──

interface Sheets { stall: PixelFxSheet; garapon: PixelFxSheet }
const cache = new Map<string, Promise<PixelFxSheet | null>>();
/** 시트 한 장 (그림까지 읽혀야 한다). 못 읽으면 다음에 다시 시도한다 */
function sheetOf(name: string): Promise<PixelFxSheet | null> {
  let p = cache.get(name);
  if (!p) {
    p = loadPixelFx(name).then(async (s) => (s && (await pixelFxImageOk(s)) ? s : null));
    cache.set(name, p);
    void p.then((s) => { if (!s) cache.delete(name); }, () => cache.delete(name));
  }
  return p;
}
/** 가판대 + 그 구슬의 가라퐁 */
export async function loadGachaFx(ball: GachaBall | null): Promise<Sheets | null> {
  const [stall, garapon] = await Promise.all([sheetOf(STALL), sheetOf(garaponSheet(ball))]);
  return stall && garapon ? { stall, garapon } : null;
}
/** 뽑기 화면을 열 때 미리 받기: 자주 나오는 구슬부터 한 장씩. 금색은 용량이 커서 나왔을 때만 읽는다(늦으면 연출 없이 결과 창) */
export async function preloadGachaFx(): Promise<void> {
  for (const b of [1, 2, 3] as const) await loadGachaFx(b);
}

/** 움직임 줄이기: 기기 설정 또는 게임 설정(html[data-calm], fxSettings applyCalmMode) */
export const gachaFxReduced = (): boolean => prefersReducedMotion() || document.documentElement.hasAttribute('data-calm');

/** LCD 전체 투명 덮개: 어디를 눌러도 건너뛰기, 기기 ✓·◀·Esc·폰 뒤로도 건너뛰기(화면은 그대로 — 결과 창이 뜬다) */
function coverScreen(stage: HTMLElement, onSkip: () => void): () => void {
  const layer = h('div', 'bha-layer bha-gachafx');
  layer.dataset.gachaFx = '';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', '뽑는 중');
  const skip = h('button', 'bha-gachafx__skip');
  skip.type = 'button';
  skip.setAttribute('aria-label', '건너뛰기');
  skip.onclick = onSkip;
  layer.append(skip);
  getOverlayHost().append(layer);
  const uncover = coverTutorials(layer);
  const untrap = trapModalFocus(layer);
  const unregister = registerLayer(layer, onSkip);
  // 다른 까닭으로 화면이 바뀌어 장면·덮개가 문서에서 빠지면 바로 결과 창으로
  const watch = window.setInterval(() => { if (!layer.isConnected || !stage.isConnected) onSkip(); }, 200);
  return () => {
    window.clearInterval(watch);
    unregister();
    layer.remove();
    uncover();
    untrap();
  };
}

/** 장면 칸(wrap)에 가판대 + 가라퐁을 같은 기준점에 놓은 상자를 그린다. 배율이 그대로면(scale) 다시 그리지 않고 null */
function drawBox(wrap: HTMLElement, s: Sheets, scale: number): { scale: number; garapon: HTMLElement } | null {
  const cs = getComputedStyle(wrap);
  const next = gachaFxScale(wrap.clientWidth, wrap.clientHeight - (parseFloat(cs.paddingTop) || 0), s.stall.frame);
  if (next === scale) return null;
  const box = h('div', 'bha-gachafx__box');
  box.style.width = `${s.stall.frame[0] * next}px`;
  box.style.height = `${s.stall.frame[1] * next}px`;
  // 두 그림의 기준점을 같은 점에: 가판대 왼쪽 위가 (0,0) 이 되는 점
  const x = s.stall.pivot[0] * next;
  const y = s.stall.pivot[1] * next;
  const put = (sheet: PixelFxSheet): HTMLElement => {
    const b = pivotBox(sheet, x, y, next);
    return mountPixelFx(box, sheet, { cx: b.left + b.width / 2, cy: b.top + b.height / 2, scale: next });
  };
  put(s.stall).style.opacity = '1';
  const garapon = put(s.garapon);
  wrap.replaceChildren(box);
  return { scale: next, garapon };
}

const sceneWrap = (cls = ''): HTMLElement => {
  const wrap = h('div', `bha-gachafx__scene${cls}`);
  wrap.setAttribute('aria-hidden', 'true');
  return wrap;
};

/** 뽑기 전 장면 (C.949): 멈춘 가라퐁 첫 장 + 가판대. 재생과 같은 자리·배율이라 뽑으면 그대로 돌기 시작한다. 그림을 못 읽으면 빈 칸(배경만) */
export function gachaIdleScene(): HTMLElement {
  const wrap = sceneWrap(' bha-gacha__idle');
  void loadGachaFx(1).then((s) => { // 첫 장은 구슬 색과 상관없이 같다 — 어차피 미리 받는 흰 구슬 시트
    if (!s) return;
    let scale = 0;
    const draw = (): void => {
      const d = wrap.isConnected ? drawBox(wrap, s, scale) : null;
      if (!d) return;
      scale = d.scale;
      d.garapon.style.opacity = '1'; // 첫 장 = 시트 왼쪽 위
    };
    draw();
    if (typeof ResizeObserver === 'function') new ResizeObserver(draw).observe(wrap);
  });
  return wrap;
}

/** 장면(stage) 가운데에 가판대 + 가라퐁. 창 크기·방향이 바뀌면 배율만 다시 잡고 보던 데서 잇는다 */
function playIn(stage: HTMLElement, s: Sheets, onEnd: () => void): { ms: number; stop: () => void } {
  const ms = sheetDurationMs(s.garapon);
  const wrap = sceneWrap();
  stage.classList.add('is-drawing');
  stage.append(wrap);
  let anim: Animation | null = null;
  let scale = 0;
  const draw = (): void => {
    const at = anim?.currentTime ?? 0;
    const d = drawBox(wrap, s, scale);
    if (!d) return;
    scale = d.scale;
    if (anim) { anim.onfinish = null; anim.cancel(); }
    anim = d.garapon.animate(pixelFxKeyframes(s.garapon, scale), { duration: ms, fill: 'forwards' });
    anim.currentTime = at;
    anim.onfinish = onEnd;
  };
  const stop = (): void => {
    window.removeEventListener('resize', draw);
    if (anim) { anim.onfinish = null; anim.cancel(); }
    wrap.remove();
    stage.classList.remove('is-drawing');
  };
  try {
    draw();
  } catch (e) {
    stop();
    throw e; // runGachaFx 가 받아 결과 창으로
  }
  window.addEventListener('resize', draw);
  return { ms, stop };
}

/** 뽑기 연출을 장면 자리에서 한 번 재생하고 onDone(결과 창). ball = 뽑은 것 중 가장 높은 티어 (gachaDraw.gachaBall) */
export function playGachaFx(stage: HTMLElement, ball: GachaBall | null, onDone: () => void): void {
  runGachaFx<Sheets>({
    reduced: gachaFxReduced,
    cover: (skip) => coverScreen(stage, skip),
    load: () => loadGachaFx(ball),
    play: (s, end) => playIn(stage, s, end),
    after: (ms, fn) => { const t = window.setTimeout(fn, ms); return () => window.clearTimeout(t); },
  }, onDone);
}
