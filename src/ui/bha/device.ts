// 다마고치형 기기 틀 + 항목 선택 시스템 (GDD 16장, T-1).
//   [왼쪽: 위/아래] [가운데: LCD 창] [오른쪽: 확정 / 작은 취소]. 버튼에는 글자 없이 아이콘만. 세로로 들면 기기 전체를 돌려 출력(viewport.ts).
// 화면은 두 가지로 항목을 알린다: (1) setItems 로 직접 등록(방 화면), (2) 등록이 없으면 LCD 안의 누를 수 있는 요소를 자동으로 찾는다(옛 화면).
// 위/아래는 하이라이트(.bha-sel)를 순서대로 옮기고(끝에서 순환), 확정은 실행(click), 취소는 열린 레이어 → 화면 스택 한 단계 뒤로.
// 전투 화면(.bha-battle)도 같다 (C.197, GDD 122장): ▲▼ = 머리 버튼 → 막기·소모품·장비·해방 → 블록 칸(왼쪽부터) 사이 커서, 못 쓰는 대상은 건너뜀, ✓ = 커서 대상을 누른 것, 뒤로 = 일시정지.
import { el, icon } from './dom';
import { keepSelection, nearestUsable, orderByRank, stepIndex, stepUsable, uiBox, visualOrder, type VisualBox } from './select';
import { setOverlayHost } from './overlayHost';
import { noteWindowChange } from './windowState';
import { BASE_H, BASE_W, currentViewState, isPcMode, loadViewScale, resolveViewScale, saveViewScale, setViewState, shortcutScale, VIEW_SCALE_EVENT } from '../viewScale';
import { actionFor, isNavAction } from '../shortcutMap';
import { KEY_HINTS_EVENT, loadKeyHints } from '../keyHints';
import { scrollRowByKey } from './dragScroll';
import { badgePlan, detectCtx, isTypingTarget, runAction, runCancelHooks, syncBadges } from './shortcuts';
import { computeFit, computePcFit, currentFit, fitTransform, pickViewport, pinScroll, setFit, type Fit } from './viewport';
import { installVirtualKeyboard } from './vkeyboard';
import { createTurnGate, isIphoneLike, needsTurn } from './turnGate';
import { skinLcdAt, type DeviceSkin } from './tamagoLogic';

export interface SelectItem {
  el: HTMLElement;
  /** 없으면 el.click() */
  activate?: () => void;
}

export interface DeviceOpts {
  /** 취소 버튼: 열린 레이어가 없을 때 불린다. 뒤로 갔으면 true */
  onCancel: () => boolean;
  /** 취소로 닫을 화면이 있는가 (버튼 표시용) */
  canCancel: () => boolean;
  /** 세로/가로가 바뀔 때부른다. true = 세로(기기를 돌려 놓음) */
  onRotate?: (rotated: boolean) => void;
}

/** 패드 키 = 기기 ▲ ▼ ✓ */
export type PadKey = 'up' | 'down' | 'ok';
export interface PadTarget {
  scope: HTMLElement;
  press: (key: PadKey) => void;
}

export interface Device {
  /** 화면 루트: 화면들은 mountApp(device.view, …) 로 그린다 */
  view: HTMLElement;
  lcd: HTMLElement;
  /** 화면이 선택 가능 항목을 등록한다. scope 가 화면에서 사라지면 등록은 저절로 풀리고 자동 탐색으로 돌아간다 */
  setItems(items: SelectItem[], scope: HTMLElement, onChange?: (item: SelectItem | null) => void, focus?: HTMLElement | null): void;
  move(dir: 1 | -1): void;
  /** 게임 패드 (C.1009 수련 '피하기'): 등록해 두면 ▲▼✓ 가 항목 이동 대신 press 로, 떼는 때가 아니라 누르는 순간 간다. 화면(scope)이 떠나거나 위에 창이 열리면 저절로 쉰다. null = 풀기 */
  setPad(pad: PadTarget | null): void;
  /** 버튼 하나를 패드 키로 잇는다 (그림 기기 틀의 누름 영역 tamago.ts 도 같은 규칙) */
  bindPad(btn: HTMLElement, key: PadKey): void;
  confirm(): void;
  cancel(): void;
  /** 다시 계산(화면 이동 뒤·상태 변화 뒤) */
  refresh(): void;
  /** LCD 밖에서 같이 고를 버튼 (다마고치 모드 아래 조작 줄, GDD 176장 10): 화면 항목 뒤에 붙는다(열린 창·전투 중엔 빼고). null = 없음 */
  setExtraItems(els: HTMLElement[] | null): void;
  /** 지금 기기 초점 칸의 표지 (GDD 176장 8): 화면을 쌓기 전에 받아 두었다가 돌아오면 restoreFocus 로 돌려준다 */
  focusMark(): FocusMark | null;
  /** 다음 다시 세기에서 이 표지와 같은 칸이 있으면 거기로 초점 (잠깐만 유효) */
  restoreFocus(mark: unknown): void;
  /** 기기 틀 요소 (.bha-dev: 버튼 + LCD). 다마고치 모드(GDD 27장)가 둘레에 몸체를 붙인다 */
  frame: HTMLElement;
  /**
   * 기기 transform 뒤에 붙일 무대 변환 (다마고치 모드 줌아웃·뒤집기). 맞춤을 다시 계산할 때마다 불러 그 결과를 붙인다. null = 없음.
   * 바꾼 뒤 restage() 로 바로 반영한다
   */
  setStage(fn: ((f: Fit) => string) | null): void;
  /** light = 크기·맞춤은 그대로 두고 무대 변환만 다시 붙인다 (뒤집기 도중: 배치·측정 없이 transform 하나만 바뀌게, GDD 31장 1) */
  restage(light?: boolean): void;
  /**
   * 그림 기기 틀 (GDD 31장 2·4): 입으면 LCD 를 skin.lcd 크기(게임 기준 844×390)로 고정하고, 화면 구멍 + 버튼 4개 상자(skin.crop)가 화면에 들어가게 맞춘다.
   * CSS 버튼·테는 숨고 그림 위 누름 영역이 버튼이 된다(tamago.ts). null = 기본형(지금 평소 화면 그대로)
   */
  setSkin(skin: DeviceSkin | null): void;
  destroy(): void;
}

/** 기기 초점 칸의 표지: 화면이 다시 그려져 요소가 새로 만들어져도 같은 칸을 찾는다 (같은 모양이 여럿이면 몇 번째인지) */
export interface FocusMark {
  sig: string;
  nth: number;
}

/** 칸의 모양 표지: 태그·클래스(상태 클래스 빼고)·data-*(기기용 빼고)·이름(숫자는 지움 — 개수가 바뀌어도 같은 칸) */
export function focusSig(e: HTMLElement): string {
  const cls = [...e.classList].filter((c) => c !== 'bha-sel' && !c.startsWith('is-')).sort().join('.');
  const data = [...e.attributes].filter((a) => a.name.startsWith('data-') && !a.name.startsWith('data-dev')).map((a) => `${a.name}=${a.value}`).sort().join(',');
  const name = (e.getAttribute('aria-label') ?? e.textContent ?? '').replace(/[\d.,%+−×/:·-]+/g, '#').replace(/\s+/g, ' ').trim().slice(0, 40);
  return `${e.tagName}|${cls}|${data}|${name}`;
}

/** 표지에 맞는 칸 자리 (없으면 -1) */
export function findMark(els: readonly HTMLElement[], mark: FocusMark): number {
  const same = els.map((e, i) => ({ s: focusSig(e), i })).filter((x) => x.s === mark.sig);
  if (same.length === 0) return -1;
  return same[Math.min(mark.nth, same.length - 1)]!.i;
}

const markOf = (els: readonly HTMLElement[], at: number): FocusMark | null => {
  const e = els[at];
  if (!e) return null;
  const sig = focusSig(e);
  return { sig, nth: els.slice(0, at).filter((x) => focusSig(x) === sig).length };
};

const isMark = (m: unknown): m is FocusMark => !!m && typeof (m as FocusMark).sig === 'string' && typeof (m as FocusMark).nth === 'number';

// [data-dev-press] = 버튼이 아닌 누를 대상(전투 블록 칸): ✓ 는 click 대신 'bha-press' 이벤트를 보낸다 (C.197)
/** 진입 보호 중 ✓ 를 누르면 지금부터 이만큼 다시 늘린다 (C.522 — 튜토리얼 카드 TUT_CONFIRM_HOLD_MS 와 같은 값) */
export const DEV_CONFIRM_HOLD_EXTEND_MS = 300;
const AUTO_SELECTOR = 'button, a[href], input, select, summary, [role="tab"], [data-dev-press]';

/** 지금 누를 수 없는 대상 (▲▼ 가 건너뛴다, GDD 122장 3): 흐린 버튼(is-disabled·aria-disabled), 빈·잠긴 블록 칸(data-dev-off). 전투에서만 본다 */
const unusable = (e: HTMLElement): boolean => e.hasAttribute('data-dev-off') || e.classList.contains('is-disabled') || e.getAttribute('aria-disabled') === 'true';

function visible(e: HTMLElement): boolean {
  if (e.closest('[hidden], [inert]')) return false;
  if (e instanceof HTMLButtonElement || e instanceof HTMLInputElement || e instanceof HTMLSelectElement) if (e.disabled) return false;
  if (e instanceof HTMLInputElement && e.type === 'hidden') return false;
  if (e.getClientRects().length === 0) return false;
  // 자리만 지키고 안 보이는 것(visibility: hidden — 바퀴 끝 창 뒤 모서리 버튼·말풍선 동안의 방 상태 칩)은 고르지 않는다 (GDD 176장 2·4)
  return !hiddenByVisibility(e);
}

function hiddenByVisibility(e: HTMLElement): boolean {
  try {
    return getComputedStyle(e).visibility === 'hidden';
  } catch {
    return false;
  }
}

/** 선택 순서 묶음: data-dev-order (기본 0, 작은 것부터) */
const devRank = (e: HTMLElement): number => Number(e.getAttribute('data-dev-order') ?? 0);

/**
 * 자동으로 찾는 항목의 순서는 화면(DOM) 순서다. 단, 위/아래로 고르지 않는 요소(보조 슬라이더 입력 등)에는 data-dev-skip 을 붙이고,
 * 나중에 고르게 하고 싶은 요소(탭·머리 버튼)에는 data-dev-order="1" 을 붙이면 같은 화면의 나머지 뒤로 간다 (손가락으로는 그대로 만진다).
 * 자유 배치 화면(`data-dev-layout="visual"` 가 있는 홈)은 DOM 순서 대신 보이는 위치 순서(GDD 63장, orderVisually). 다른 화면은 이미 DOM 순서 = 보이는 순서임을 확인했다(C.119).
 */
export function scanItems(scope: ParentNode, lcd?: HTMLElement): SelectItem[] {
  const found = [...scope.querySelectorAll<HTMLElement>(AUTO_SELECTOR)].filter((e) => visible(e) && !e.hasAttribute('data-dev-skip'));
  const rank = devRank;
  // 자유 배치 화면(홈: 물건을 자리에 놓음)은 DOM 순서가 화면 순서와 달라 보이는 위치 순서로 센다 (GDD 63장). 그 안에서도 rank 가 큰 것은 뒤로
  const free = !!lcd && (!!scope.querySelector('[data-dev-layout="visual"]') || (scope instanceof Element && !!scope.closest('[data-dev-layout="visual"]')));
  if (!free || !lcd) return orderByRank(found, rank).map((e) => ({ el: e }));
  return orderVisually(found, lcd, rank).map((e) => ({ el: e }));
}

/** 보이는 위치 순서 (GDD 63장): rank 가 작은 묶음부터, 묶음 안은 위→아래·같은 줄 왼→오. 세로 폰 회전 출력이면 회전된 화면 기준 */
export function orderVisually(els: readonly HTMLElement[], lcd: HTMLElement, rank: (e: HTMLElement) => number = () => 0): HTMLElement[] {
  const lr = lcd.getBoundingClientRect();
  const rotated = lcd.offsetWidth >= lcd.offsetHeight !== lr.width >= lr.height;
  const boxOf = (e: HTMLElement): VisualBox => uiBox(e.getBoundingClientRect(), lr, rotated);
  const ranks = [...new Set(els.map(rank))].sort((a, b) => a - b);
  return ranks.flatMap((k) => visualOrder(els.filter((e) => rank(e) === k), boxOf));
}

/** 스크롤 칸 끝까지 남은 거리가 이보다 작으면 ▲▼ 는 바로 다음 칸으로 (여백 몇 px 때문에 한 번 더 누르지 않게) */
const SCROLL_SLACK = 16;

/** 요소를 담은 가장 가까운 세로 스크롤 칸 (LCD 안, 넘치는 것만) */
function scrollBoxOf(e: HTMLElement | null, stop: HTMLElement): HTMLElement | null {
  for (let p = e?.parentElement ?? null; p && p !== stop; p = p.parentElement) {
    if (p.scrollHeight <= p.clientHeight + 1) continue;
    const oy = getComputedStyle(p).overflowY;
    if (oy === 'auto' || oy === 'scroll') return p;
  }
  return null;
}

/** dir 쪽으로 더 스크롤할 수 있는 거리 */
const scrollLeft = (box: HTMLElement, dir: 1 | -1): number => (dir > 0 ? box.scrollHeight - box.clientHeight - box.scrollTop : box.scrollTop);

/** 이전 항목에 없던 시작 자리 이름(data-dev-start 값)을 가진 새 항목 (GDD 176장 2) — 값이 빈 것(전투 첫 블록 칸)은 보지 않는다 */
function newStart(prev: readonly SelectItem[], next: readonly SelectItem[]): number {
  const had = new Set(prev.map((i) => i.el.getAttribute('data-dev-start')).filter((v): v is string => !!v));
  return next.findIndex((i) => {
    const v = i.el.getAttribute('data-dev-start');
    return !!v && !had.has(v);
  });
}

function devButton(cls: string, label: string, glyph: HTMLElement | SVGElement): HTMLButtonElement {
  const b = el('button', `bha-dev__btn ${cls}`);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.append(glyph);
  return b;
}

export function createDevice(root: HTMLElement, opts: DeviceOpts): Device {
  const upIcon = icon('i-chevron-down', undefined, 'bha-dev__flip');
  const up = devButton('bha-dev__btn--dir', '위', upIcon);
  const down = devButton('bha-dev__btn--dir', '아래', icon('i-chevron-down'));
  const ok = devButton('bha-dev__btn--ok', '확정', icon('i-check'));
  const back = devButton('bha-dev__btn--back', '취소', icon('i-chevron-left'));
  const left = el('div', 'bha-dev__side bha-dev__side--left');
  left.setAttribute('role', 'group');
  left.setAttribute('aria-label', '항목 이동 버튼');
  left.append(up, down);
  const right = el('div', 'bha-dev__side bha-dev__side--right');
  right.setAttribute('role', 'group');
  right.setAttribute('aria-label', '확정·취소 버튼');
  right.append(ok, back);

  const view = el('div', 'bha-lcd__view');
  const lcd = el('div', 'bha-lcd');
  lcd.setAttribute('role', 'region');
  lcd.setAttribute('aria-label', '게임 화면');
  lcd.append(view);
  const bezel = el('div', 'bha-dev__bezel');
  bezel.append(lcd);
  const dev = el('div', 'bha-dev');
  dev.append(left, bezel, right);

  root.replaceChildren(dev);
  // 틀·LCD 는 overflow: hidden 으로 자를 뿐 스크롤하지 않는다. 선택 항목 scrollIntoView 가 이 상자까지 밀어 그림 틀이 통째로 어긋났다 (C.93 QA)
  for (const box of [dev, bezel, lcd]) pinScroll(box);

  // ── 화면 맞춤 (GDD 14-2, C.554): 어느 기기든 기기 틀 전체(844×390)를 한 배율로만 키우거나 줄여 화면 가운데에 둔다 — LCD 화면비·버튼 상대 위치가 늘 같다.
  // 세로면 기기 전체를 돌린 뒤 같은 계산. 방향이 바뀌어도 화면은 다시 만들지 않고 틀만 다시 계산한다.
  // 뷰포트 크기는 고정 위치 프로브로 잰다: iOS Safari 의 주소창이 접히고 펴져 보이는 높이가 바뀌어도(100dvh 와 같은 값) 따라간다.
  // 프로브 padding 에 안전 영역(env)을 넣어 같이 읽어, 배율 계산에서 빼고 그 안에 맞춘다 (viewport-fit=cover 를 켰을 때만 0 이 아니다)
  const matchesMedia = (q: string): boolean => {
    try {
      return typeof matchMedia === 'function' && matchMedia(q).matches;
    } catch {
      return false;
    }
  };
  const safeStorage = (): Storage | null => {
    try {
      return localStorage;
    } catch {
      return null;
    }
  };
  const probe = el('div', 'bha-dev__probe');
  probe.setAttribute('aria-hidden', 'true');
  const iphone = typeof navigator !== 'undefined' && isIphoneLike(navigator);
  const turnGate = createTurnGate();
  let lastRotated: boolean | null = null;
  let stageFn: ((f: Fit) => string) | null = null;
  let skin: DeviceSkin | null = null;
  let lastFit: { f: Fit; pc: boolean } | null = null;
  /** 다마고치 모드(GDD 27장): 맞춤 변환 뒤에 줌아웃·뒤집기를 붙인다 (기기 안 좌표 기준이라 세로 회전·PC 배율에서도 같다) */
  const applyStage = () => {
    if (!lastFit) return;
    const { f, pc } = lastFit;
    const stage = stageFn ? stageFn(f) : '';
    if (pc) dev.style.transform = stage ? `translateZ(0) ${stage}` : 'translateZ(0)';
    else dev.style.transform = stage ? `${fitTransform(f)} ${stage}` : fitTransform(f);
  };
  const fitDevice = () => {
    const r = probe.getBoundingClientRect();
    const vp = pickViewport(r, window);
    // PC(마우스·넓은 창)는 기기를 기준 크기로 고정해 가운데에 두고, 배율은 CSS 변수 --bha-scale 로 키운다 (GDD 17-5, 설정 1배/2배). 터치 폰·태블릿은 화면에 맞춘 한 배율
    const pc = isPcMode(matchesMedia('(hover: hover)'), matchesMedia('(pointer: fine)'), vp.w, vp.h);
    const pref = loadViewScale(safeStorage());
    const view = resolveViewScale(pref, vp.w, vp.h);
    setViewState({ pc, pref, view });
    const crop = skin?.crop ?? null;
    const cs = getComputedStyle(probe);
    const safe = { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
    // 아이폰을 세로로 쥐면 돌려 그리지 않고 '가로로 돌려 주세요' (GDD 14절 '아이폰 = 가로로 들고 하기', C.628 — C.619 세로 아이폰 상태 바 방어 여백은 정리)
    turnGate.set(!pc && needsTurn(iphone, vp.w, vp.h));
    // 정수 칸 배율 (GDD 14-2 v6.507): 도트 1칸이 기기 화소 정수 개가 되게 — 남는 여백은 몸체 층 무늬(device.css)
    const dpr = typeof window.devicePixelRatio === 'number' ? window.devicePixelRatio : 1;
    const f = pc ? computePcFit(vp.w, vp.h, view.scale, BASE_W, BASE_H, crop, dpr) : computeFit(vp.w, vp.h, crop, safe, dpr);
    setFit(f);
    document.documentElement.classList.toggle('bha-pc', pc);
    dev.classList.toggle('is-pc', pc);
    dev.style.setProperty('--bha-scale', pc ? String(f.scale) : '1');
    dev.classList.toggle('is-rotated', f.rotated);
    if (f.rotated !== lastRotated) {
      const first = lastRotated === null; // 시작할 때의 방향은 "전환"이 아니다
      lastRotated = f.rotated;
      if (!first) opts.onRotate?.(f.rotated);
    }
    dev.style.width = `${f.w}px`;
    dev.style.height = `${f.h}px`;
    // 그림 기기: LCD 를 틀 상자 가운데 자리(구멍)에 고정 크기로
    dev.classList.toggle('is-skin', !!skin);
    if (skin) {
      // 테(베젤) = 그림의 화면 구멍 자리, LCD 는 그 가운데 고정 크기 (구멍이 더 크면 남는 띠는 베젤 색)
      const at = skinLcdAt(skin, f.w, f.h);
      dev.style.setProperty('--skin-x', `${at.x + skin.hole.x}px`);
      dev.style.setProperty('--skin-y', `${at.y + skin.hole.y}px`);
      dev.style.setProperty('--skin-w', `${skin.hole.w}px`);
      dev.style.setProperty('--skin-h', `${skin.hole.h}px`);
      dev.style.setProperty('--skin-lcd-w', `${skin.lcd.w}px`);
      dev.style.setProperty('--skin-lcd-h', `${skin.lcd.h}px`);
    }
    lastFit = { f, pc };
    applyStage();
    if (pc) {
      // zoom 은 레이아웃 크기를 실제로 키운다(글자·터치 영역 포함). left/top 도 zoom 단위라 배율로 나눠 넣는다
      dev.style.left = `${(f.ox ?? 0) / f.scale}px`;
      dev.style.top = `${(f.oy ?? 0) / f.scale}px`;
    } else {
      dev.style.left = '';
      dev.style.top = '';
    }
    dev.style.setProperty('--dev-scale', pc ? '1' : String(f.scale));
  };
  root.append(probe, turnGate.el);
  fitDevice();
  // 세로로 쥔 폰(기기를 돌려 그림)에서는 OS 키보드 대신 기기 칸 안 가로 키보드 (GDD 17절 아이폰 ②, C.599)
  installVirtualKeyboard({ isRotated: () => currentFit().rotated, watch: dev });
  // 방향 전환 직후에는 브라우저가 옛 크기를 잠깐 돌려주는 일이 있어(iOS) 한 프레임·0.3초 뒤에 한 번씩 더 계산한다
  const refit = () => {
    fitDevice();
    requestAnimationFrame(fitDevice);
    window.setTimeout(fitDevice, 300);
  };
  window.addEventListener('resize', fitDevice);
  window.addEventListener(VIEW_SCALE_EVENT, fitDevice);
  window.addEventListener('orientationchange', refit);
  window.visualViewport?.addEventListener('resize', fitDevice);
  // 가로 강제 전환(전체 화면 + 가로 고정, GDD 133장 2)은 orientationchange 없이 screen.orientation change·fullscreenchange 만 오기도 하고 크기가 늦게 바뀐다 — 같이 다시 맞춘다
  const so = typeof screen !== 'undefined' ? screen.orientation : undefined;
  so?.addEventListener?.('change', refit);
  document.addEventListener('fullscreenchange', refit);
  document.addEventListener('webkitfullscreenchange', refit);

  // ── 선택 상태 ──
  let items: SelectItem[] = [];
  let index = -1;
  let explicit: { scope: HTMLElement; items: SelectItem[]; onChange?: (i: SelectItem | null) => void } | null = null;
  const layers: { el: HTMLElement; onCancel: () => void; ret: FocusMark | null }[] = [];
  /** 돌아온 화면·닫힌 창 뒤에 돌려줄 초점 (GDD 176장 8). until 이 지나면 버린다 */
  let pending: { mark: FocusMark; until: number } | null = null;
  let extra: HTMLElement[] = [];
  const RESTORE_MS = 800;
  /** 떠 있는 튜토리얼 안내 레이어 (data-tut-guard, GDD 180장 1) — 위에 다른 창이 있어도 찾는다. 숨겨진(display:none) 안내는 뒤로를 붙잡지 않는다 (C.682) */
  const tutLayer = () => [...layers].reverse().find((l) => l.el.isConnected && l.el.hasAttribute('data-tut-guard') && l.el.style.display !== 'none');
  /** 기기 레이어에서 빠졌지만 입력 막기는 켜진 튜토리얼 안내 (C.891) — 초점 거르기에만 쓴다(뒤로는 원래 화면) */
  const guardInDom = (): { el: HTMLElement } | undefined => {
    const g = [...document.querySelectorAll<HTMLElement>('.bha-tut[data-tut-guard]')].reverse().find((e) => e.style.display !== 'none');
    return g ? { el: g } : undefined;
  };
  /**
   * 죽은 레이어 치우기 (C.682, 사용자 2026-12-07 "캐릭 첨만들고 튜토 이후에 뒤로가기키가 안먹네 … 함 껏다 켜야 먹어"):
   * 등록 해제 없이 문서에서 빠진 창·안내가 목록에 남으면 그 뒤 모든 뒤로(◀·Esc·Backspace·폰 뒤로)가 그 죽은 창의 닫기(빈 동작)로 가서
   * 새로 고침 전까지 무반응이 된다. 뒤로·다시 세기 전에 문서에 없는 레이어를 뺀다 — 어느 화면이 등록 해제를 빠뜨려도 뒤로가 막히지 않게
   */
  function pruneLayers(): void {
    for (let i = layers.length - 1; i >= 0; i--) if (!layers[i]!.el.isConnected) layers.splice(i, 1);
  }
  /** 전투 커서 중: ▲▼ 가 못 쓰는 대상을 건너뛴다 (GDD 122장 3) */
  let battle = false;

  let lastSel: HTMLElement | null = null;
  /** 탭의 이름표: 탭을 눌러 화면이 새로 그려져도 같은 탭에 선택을 돌려주려고 기억한다 (공용 탭: 세그먼트·카테고리 탭·하위 탭·제목 토글 — role=tab 이거나 .bha-viewtitle__btn) */
  const tabSig = (e: HTMLElement | undefined | null): string | null => {
    if (!e) return null;
    if (e.matches('.bha-viewtitle__btn')) return 'viewtitle';
    if (!e.matches('[role="tab"]')) return null;
    const id = e.dataset.id ?? e.dataset.tab;
    return id ? `${e.closest('[role="tablist"]')?.getAttribute('aria-label') ?? ''}|${id}` : null;
  };
  let lastTabSig: string | null = null;
  const unmark = (e: HTMLElement) => {
    e.classList.remove('bha-sel');
    e.removeAttribute('aria-current');
  };
  const markSel = () => {
    for (const it of items) unmark(it.el);
    const cur = items[index];
    lastTabSig = tabSig(cur?.el);
    if (cur) {
      cur.el.classList.add('bha-sel');
      cur.el.setAttribute('aria-current', 'true');
    }
    // 하이라이트가 새 항목으로 옮겨 가면 그 요소에 'bha-select' 를 보낸다 (목록 → 상세 화면이 따라 바뀐다, T-3)
    const now = cur?.el ?? null;
    if (now && now !== lastSel) {
      lastSel = now;
      now.dispatchEvent(new CustomEvent('bha-select'));
    } else if (!now) lastSel = null;
  };

  function refresh(): void {
    pruneLayers();
    document.documentElement.dataset.bhaLayers = String(layers.length); // 뒤로 검수 표지 (scripts/back-audit.cjs, C.682)
    const prev = items;
    const prevIdx = index;
    const layer = layers[layers.length - 1];
    // 전투 중 일시정지·승패 오버레이(.bha-overlay)가 열리면 그 안의 버튼을 고른다
    const ov = view.querySelector<HTMLElement>('.bha-battle .bha-overlay');
    const battleEl = view.querySelector<HTMLElement>('.bha-battle');
    // 튜토리얼 '직접 해 보기'(data-dev-pass)는 레이어가 열린 채 전투를 만진다: 전투 대상 + 레이어 버튼을 같이 고른다
    const passAny = !!layer && layer.el.hasAttribute('data-dev-pass');
    const pass = passAny && !!battleEl;
    const wasBattle = battle;
    battle = !!battleEl && !ov && (!layer || pass);
    if (explicit && !explicit.scope.isConnected) explicit = null;
    let next: SelectItem[];
    // 각본 전투 카드 (GDD 123장 5, C.199): data-dev-only 가 있으면 그 선택자에 맞는 전투 대상(막기 버튼·블록 칸)만
    const only = passAny ? layer!.el.dataset.devOnly : undefined;
    if (pass && only) next = [...scanItems(battleEl!, lcd).filter((i) => !!i.el.closest(only)), ...scanItems(layer!.el, lcd)];
    else if (pass) next = [...scanItems(battleEl!, lcd), ...scanItems(layer!.el, lcd)];
    else if (passAny) {
      // 전투 밖 튜토리얼 실제 조작 카드 (GDD 129-2 2, C.206): 카드를 연 채 뒤 화면 대상(data-dev-only 에 맞는 것)을 고르고, 카드 버튼([다음])도 같이
      const base = explicit?.scope.isConnected ? explicit.items.filter((i) => i.el.isConnected && visible(i.el)) : scanItems(view, lcd);
      next = [...base.filter((i) => !layer!.el.contains(i.el) && (!only || !!i.el.closest(only))), ...scanItems(layer!.el, lcd)];
    }
    else if (layer) next = scanItems(layer.el, lcd);
    else if (ov) next = scanItems(ov, lcd);
    else if (battle) next = scanItems(battleEl!, lcd);
    else if (explicit) {
      next = explicit.items.filter((i) => i.el.isConnected && !i.el.hasAttribute('hidden') && !hiddenByVisibility(i.el));
      // 자유 배치 화면(홈)은 등록 순서 대신 보이는 위치 순서로 (GDD 63장)
      if (explicit.scope.dataset.devLayout === 'visual') next = orderVisually(next.map((i) => i.el), lcd, devRank).map((e) => next.find((i) => i.el === e)!);
    }
    else next = scanItems(view, lcd);
    if (!layer && !ov && !battle && extra.length > 0) next = [...next, ...extra.filter(visible).map((e) => ({ el: e }))];
    // 튜토리얼 입력 막기 (GDD 180장 1): 안내가 떠 있으면 위에 다른 창(물건 상세 창 등)이 떠도 초점은 안내 창 버튼과 지금 누를 대상(data-dev-only)만
    // 길 안내 둘째 단계부터(C.854 backPass)는 ◀ 가 원래 화면으로 가도록 안내가 기기 레이어에서 빠지지만, 입력 막기(data-tut-guard)는 그대로다 —
    // ▲▼✓ 초점은 계속 안내 대상만 (C.891: 온천에 걸어 들어오는 사이 ✓ 가 '월드맵으로 돌아가기'를 눌러 온천에서 나가 버렸다)
    const tut = tutLayer() ?? guardInDom();
    if (tut) {
      const allow = tut.el.hasAttribute('data-dev-pass') ? tut.el.dataset.devOnly : undefined;
      next = next.filter((i) => tut.el.contains(i.el) || (!!allow && !!i.el.closest(allow)));
    }
    items = next;
    if (next.length > 0 && !prev.some((i) => i.el.isConnected && next.some((n) => n.el === i.el))) {
      // 새 화면(이전 항목이 하나도 안 남음): 키보드 초점이 이미 있는 항목이 있으면 그것, 없으면 첫 항목
      const focused = next.findIndex((i) => i.el === document.activeElement);
      // 탭을 눌러 화면이 통째로 다시 그려졌으면(상점·책장·출발 탭) 방금 그 탭에 선택을 둔다 — 안 그러면 첫 항목으로 돌아가 확정이 탭을 되돌린다
      const sameTab = lastTabSig === null ? -1 : next.findIndex((i) => tabSig(i.el) === lastTabSig);
      // 시작 자리를 정한 화면(전투 = 첫 블록 칸, GDD 122장 3)
      const start = next.findIndex((i) => i.el.hasAttribute('data-dev-start'));
      index = sameTab >= 0 ? sameTab : start >= 0 ? start : focused >= 0 ? focused : 0;
    } else if (battle && !wasBattle && next.some((i) => i.el.hasAttribute('data-dev-start'))) {
      // 전투 커서가 (다시) 켜졌다(튜토리얼 직접 해 보기 시작 등): 첫 블록 칸부터 (GDD 122장 3)
      index = next.findIndex((i) => i.el.hasAttribute('data-dev-start'));
    } else if (!battle && newStart(prev, next) >= 0) {
      // 화면 안에 새 창이 떴다(바퀴 끝 창 등, data-dev-start="<이름>"): 그 창의 시작 버튼으로 (GDD 176장 2). 같은 창이 다시 그려질 때는 그대로
      index = newStart(prev, next);
    } else {
      index = keepSelection(prev.map((i) => i.el), prevIdx, next.map((i) => i.el));
    }
    // 뒤로 돌아온 화면·닫힌 창: 들어갔던 칸으로 (GDD 176장 8)
    if (pending) {
      if (performance.now() > pending.until) pending = null;
      else {
        const at = findMark(next.map((i) => i.el), pending.mark);
        if (at >= 0) {
          index = at;
          pending = null;
        }
      }
    }
    // 전투: 블록이 쓰여 커서 칸이 비면 같은 자리에서 가장 가까운 블록으로 (GDD 122장 3)
    const curEl = next[index]?.el;
    if (battle && curEl?.hasAttribute('data-dev-press') && !curEl.firstElementChild) {
      const near = nearestUsable(index, next.map((i) => i.el.hasAttribute('data-dev-press') && !!i.el.firstElementChild));
      if (near >= 0) index = near; // 블록이 하나도 없으면(전투 시작 등) 그 칸에서 다음 블록을 기다린다
    }
    for (const p of prev) if (!next.includes(p)) unmark(p.el);
    markSel();
    const cur = items[index] ?? null;
    // C.163 (GDD 99장 1): 다시 세기(화면 글자·hidden 이 바뀔 때마다 돈다)에서는 스크롤하지 않는다 — 손가락·휠로 내려도 선택 항목 쪽으로 되돌아가던 문제.
    // 선택 위치로 스크롤은 ▲▼(방향키)로 선택을 바꿨을 때(move)만. 항목 객체는 다시 셀 때마다 새로 만들어지므로 요소로 비교한다
    const changed = (cur?.el ?? null) !== (prev[prevIdx]?.el ?? null);
    if (cur && changed && cur.el instanceof HTMLInputElement) cur.el.focus({ preventScroll: true });
    if (!layer && explicit?.onChange && changed) explicit.onChange(cur);
    const canMove = items.length > 0;
    // 누를 것 없는 글 창(ⓘ)이 넘치면 ▲▼ = 스크롤이라 켜 둔다 (GDD 168장 3)
    const canScroll = !canMove && !!layer && layer.el.scrollHeight > layer.el.clientHeight + 1;
    const padOn = livePad() !== null;
    up.classList.toggle('is-off', !canMove && !canScroll && !padOn);
    down.classList.toggle('is-off', !canMove && !canScroll && !padOn);
    // C.197 (GDD 122장 2): ▲▼ 는 전투 중에도 늘 보인다 (GDD 100장 #39 의 전투 중 숨김은 대체됨)
    ok.classList.toggle('is-off', !canMove && !padOn);
    back.classList.toggle('is-off', layers.length === 0 && !opts.canCancel() && !battle); // 전투: 뒤로 = 일시정지 (GDD 122장 4)
    for (const b of [up, down, ok, back]) b.setAttribute('aria-disabled', String(b.classList.contains('is-off')));
  }

  // 손가락으로 탭을 눌러도 키로 고른 것처럼 기억한다 (화면이 다시 그려진 뒤 선택이 첫 항목으로 돌아가 확정이 탭을 되돌리던 문제)
  view.addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target.closest<HTMLElement>('[role="tab"], .bha-viewtitle__item') : null;
    if (t && t.matches('[role="tab"]')) lastTabSig = tabSig(t);
    else if (t) lastTabSig = 'viewtitle';
  }, true);

  let raf = 0;
  const schedule = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      refresh();
    });
  };
  const mo = new MutationObserver(schedule);
  // hidden·disabled 가 바뀌어도(진화 연출 줄 → 결과 전환, 비활성 버튼) 항목을 다시 센다 (class 는 보지 않는다: 하이라이트 자신의 변화로 되돌아오지 않게)
  mo.observe(lcd, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'disabled', 'data-dev-skip', 'data-dev-pass', 'data-dev-off', 'data-dev-only', 'data-tut-guard'] });
  // 창 크기·방향이 바뀌면 화면 속 선택 항목을 다시 센다 (T-2, 세로 회전 출력은 T-3)
  window.addEventListener('resize', schedule);
  // C.139 (GDD 88장 9): 키보드 Tab 으로 초점이 옮겨 가면(모달 초점 순환) 선택도 따라간다 — 하이라이트가 둘로 갈라지지 않게.
  // 마우스·터치로 생긴 초점(:focus-visible 아님)은 보지 않는다. 방향키 선택은 그대로
  lcd.addEventListener('focusin', (e) => {
    const t = e.target as HTMLElement;
    const i = items.findIndex((it) => it.el === t);
    if (i < 0 || i === index) return;
    try {
      if (!t.matches(':focus-visible')) return;
    } catch {
      return;
    }
    index = i;
    markSel();
  });

  // ── 게임 패드 (C.1009) ──
  let pad: PadTarget | null = null;
  const livePad = (): PadTarget | null => {
    if (pad && !pad.scope.isConnected) pad = null;
    return pad && layers.length === 0 ? pad : null;
  };
  function bindPad(btn: HTMLElement, key: PadKey): void {
    let taken = false; // 누르는 순간 받은 누름은 뒤따르는 click 을 버린다 (한 번 누름 = 한 번)
    btn.addEventListener('pointerdown', (e) => {
      const p = e.button > 0 ? null : livePad();
      taken = !!p;
      p?.press(key);
    });
    btn.addEventListener('click', (e) => {
      if (!taken || e.detail === 0) return; // detail 0 = 키보드로 누른 click
      taken = false;
      e.stopImmediatePropagation();
    }, true);
  }
  function setPad(next: PadTarget | null): void {
    pad = next;
    schedule();
  }

  function move(dir: 1 | -1): void {
    const p = livePad();
    if (p) return p.press(dir < 0 ? 'up' : 'down');
    if (items.length === 0) {
      // 누를 것이 없는 글 창(ⓘ 설명 창 등)이 맨 위 레이어면 ▲▼ = 그 창 스크롤 (GDD 168장 3)
      const top = layers[layers.length - 1]?.el;
      if (top && top.scrollHeight > top.clientHeight + 1) top.scrollBy({ top: dir * Math.max(24, Math.round(top.clientHeight * 0.6)) });
      return;
    }
    if (battle) {
      const to = stepUsable(index, dir, items.map((i) => !unusable(i.el)));
      if (to < 0) return; // 지금 누를 수 있는 대상이 하나도 없다
      index = to;
    } else {
      const to = stepIndex(index, dir, items.length);
      // 열(스크롤 칸)의 마지막 초점 칸 아래에 글이 더 있으면 ▼ = 그 칸 스크롤 (GDD 176장 7, ⓘ 창 스크롤 화살표과 같은 방식). 끝까지 내리면 다음 칸으로
      const box = scrollBoxOf(items[index]?.el ?? null, lcd);
      const leaves = !!box && (!box.contains(items[to]!.el) || (dir > 0 ? to < index : to > index)); // 칸을 벗어나거나 처음으로 돈다
      if (box && leaves && scrollLeft(box, dir) > SCROLL_SLACK) {
        box.scrollBy({ top: dir * Math.min(scrollLeft(box, dir), Math.max(24, Math.round(box.clientHeight * 0.6))) });
        return;
      }
      index = to;
    }
    markSel();
    const cur = items[index]!;
    cur.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (cur.el instanceof HTMLInputElement) cur.el.focus({ preventScroll: true });
    if (!layers.length) explicit?.onChange?.(cur);
  }

  // 화면이 하이라이트를 특정 항목으로 옮겨 달라고 할 때 (목록에서 고른 행을 ✓ 로 한 번 더 → 오른쪽 상세 첫 버튼, lcdpage.masterDetail, C.182 UI 검수)
  lcd.addEventListener('bha-goto', (e) => {
    refresh();
    const i = items.findIndex((it) => it.el === e.target);
    if (i < 0) return;
    index = i;
    markSel();
    items[i]!.el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });

  function confirm(): void {
    const p = livePad();
    if (p) return p.press('ok');
    let cur = items[index];
    // 화면이 방금 바뀌어(창이 닫힘·새 창) 목록이 낡았으면 다시 세고 이번 ✓ 는 버린다 — 떼어진 버튼·창 뒤 버튼을 누르지 않게
    if (cur && !cur.el.isConnected) { refresh(); return; }
    const layer = layers[layers.length - 1];
    if (cur && layer?.el.isConnected && !layer.el.hasAttribute('data-dev-pass') && !layer.el.contains(cur.el)) { refresh(); return; }
    if (!cur) return;
    // 진입 보호 (C.522): data-dev-hold-until(performance.now 기준 ms) 전의 ✓ 는 받지 않고 그만큼 다시 늘린다 — 막 뜬 튜토리얼 카드를 연타로 넘기지 않게
    const hold = Number(cur.el.dataset.devHoldUntil ?? 0);
    if (hold > 0) {
      const now = performance.now();
      if (now < hold) {
        cur.el.dataset.devHoldUntil = String(now + DEV_CONFIRM_HOLD_EXTEND_MS);
        return;
      }
    }
    if (cur.activate) cur.activate();
    else if (cur.el.hasAttribute('data-dev-press')) cur.el.dispatchEvent(new CustomEvent('bha-press'));
    else cur.el.click();
  }

  function cancel(): void {
    pruneLayers();
    // 튜토리얼 중 뒤로 = 안내가 받는다(대상 깜빡임만) — 위에 뜬 물건 창도 닫지 않는다 (GDD 180장 1)
    const layer = tutLayer() ?? layers[layers.length - 1];
    if (layer) layer.onCancel();
    else if (!runCancelHooks(null, true)) opts.onCancel(); // 펼침 목록 같은 것이 열려 있으면 그것만 닫는다 (C.153)
    schedule();
  }

  /** 키보드 취소: 화면이 고른 것(배치판의 선택)을 먼저 풀어야 하면 그것만 하고 뒤로 가지 않는다 */
  function keyCancel(): void {
    pruneLayers();
    if (!tutLayer() && runCancelHooks(layers[layers.length - 1]?.el ?? null)) return;
    cancel();
  }

  up.onclick = () => move(-1);
  down.onclick = () => move(1);
  ok.onclick = confirm;
  bindPad(up, 'up');
  bindPad(down, 'down');
  bindPad(ok, 'ok');
  back.onclick = cancel;

  // 화면을 직접 만지면 그 항목을 하이라이트로 옮긴다 (실행은 항목 자신의 click 이 한다)
  lcd.addEventListener('pointerdown', (e) => {
    const t = e.target as Element | null;
    const at = items.findIndex((i) => i.el === t || i.el.contains(t));
    if (at >= 0 && at !== index) {
      index = at;
      markSel();
      explicit?.onChange?.(items[at]!);
    }
  }, true);

  const onKey = (e: KeyboardEvent) => {
    // PC: +/- 로 1배↔2배 (GDD 17-5). 입력칸에서 칠 때는 무시
    const t = e.target;
    const typing = isTypingTarget(t);
    const want = currentViewState().pc ? shortcutScale(e.key, { ctrl: e.ctrlKey, meta: e.metaKey, alt: e.altKey }, typing) : null;
    if (want !== null) {
      if (want !== currentViewState().pref) {
        saveViewScale(safeStorage(), want);
        fitDevice();
        window.dispatchEvent(new CustomEvent(VIEW_SCALE_EVENT));
      }
      e.preventDefault();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    // PC 단축키 (GDD 18-5): 물리 키(e.code) 기준이라 한글 입력기 상태에서도 같다. 글자 입력 중·반복 입력·조합 중에는 무시한다
    if (!e.defaultPrevented && !typing && !e.isComposing && currentViewState().pc) {
      const action = actionFor(detectCtx(view, layers.length > 0), e.code);
      if (action) {
        if (!e.repeat) {
          if (action === 'prev') move(-1);
          else if (action === 'next') move(1);
          else if (action === 'confirm') confirm();
          else if (action === 'cancel') keyCancel();
          else if (!isNavAction(action) && !tutLayer()) runAction(layers[layers.length - 1]?.el ?? view, action); // 튜토리얼 중엔 단축키로 다른 버튼을 누르지 않는다 (GDD 180장 1)
          schedule();
        }
        heldKeys.add(e.code);
        e.preventDefault();
        return;
      }
    }
    if (e.key === 'ArrowUp') move(-1);
    else if (e.key === 'ArrowDown') move(1);
    else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !typing && !e.defaultPrevented) { // 가로 줄(우라하라 카드 등) 옆으로 (GDD 14절 '스크롤')
      if (!scrollRowByKey(layers[layers.length - 1]?.el ?? view, items[index]?.el ?? null, e.key === 'ArrowRight' ? 1 : -1)) return;
    }
    else if (e.key === 'Enter') confirm();
    else if (e.key === 'Escape' || (e.key === 'Backspace' && !typing && !e.repeat)) keyCancel(); // Backspace = Esc 와 같은 뒤로 (C.666, GDD 14-4). 글자 입력 중엔 지우기
    else return;
    e.preventDefault();
  };
  window.addEventListener('keydown', onKey);
  // 처리한 키는 뗄 때도 브라우저 기본 동작(포커스 있는 버튼의 Space 클릭)을 막고, 창이 포커스를 잃으면 눌림 기록을 비운다
  const heldKeys = new Set<string>();
  const onKeyUp = (e: KeyboardEvent) => {
    if (heldKeys.delete(e.code)) e.preventDefault();
  };
  const onBlur = () => heldKeys.clear();
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  // 버튼 구석의 키 글자 배지: PC 모드에서만, [단축키 표시]가 켜져 있을 때만 (터치 폰에서는 없다)
  const hintStorage = (): Storage | null => {
    try {
      return localStorage;
    } catch {
      return null;
    }
  };
  let hintsOn = loadKeyHints(hintStorage());
  const updateBadges = () => {
    const on = hintsOn && currentViewState().pc;
    dev.classList.toggle('has-keycaps', on);
    syncBadges(view, on ? badgePlan(layers[layers.length - 1]?.el ?? view, detectCtx(view, layers.length > 0)) : new Map());
  };
  let badgeRaf = 0;
  const scheduleBadges = () => {
    if (badgeRaf) return;
    badgeRaf = requestAnimationFrame(() => {
      badgeRaf = 0;
      updateBadges();
    });
  };
  const onHints = () => {
    hintsOn = loadKeyHints(hintStorage());
    scheduleBadges();
  };
  window.addEventListener(KEY_HINTS_EVENT, onHints);
  const badgeMo = new MutationObserver((list) => {
    // 배지 자신을 붙이고 떼는 변화는 무시한다 (되먹임 방지)
    if (list.every((m) => [...m.addedNodes, ...m.removedNodes].every((n) => n instanceof HTMLElement && n.classList.contains('bha-keycap')))) return;
    scheduleBadges();
  });
  badgeMo.observe(lcd, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'disabled'] });
  window.addEventListener('resize', scheduleBadges);
  window.addEventListener(VIEW_SCALE_EVENT, scheduleBadges);
  scheduleBadges();

  setOverlayHost(lcd, (layerEl, onCancel) => {
    // 창이 닫히면 연 칸으로 돌아간다 (GDD 176장 8): 열 때의 초점 칸을 기억
    const entry = { el: layerEl, onCancel, ret: markOf(items.map((i) => i.el), index) };
    layers.push(entry);
    layerEl.dataset.devLayer = ''; // 기기에 등록된 레이어 표시 (UI 검수 scripts/ui-audit 가 맨 위 층을 찾는다, C.182)
    noteWindowChange(); // 방 캐릭터 대기 멈춤 (C.883)
    schedule();
    return () => {
      const i = layers.indexOf(entry);
      if (i >= 0) layers.splice(i, 1);
      delete layerEl.dataset.devLayer;
      noteWindowChange(); // 창이 닫히면 방 캐릭터가 바로 다시 움직인다 (C.883)
      if (entry.ret && i === layers.length) pending = { mark: entry.ret, until: performance.now() + RESTORE_MS }; // 맨 위 창이 닫힐 때만
      schedule();
    };
  });

  schedule();

  return {
    view,
    lcd,
    setItems(list, scope, onChange, focus) {
      explicit = { scope, items: list, onChange };
      items = [];
      index = -1;
      refresh();
      // 화면이 초점 자리를 정했으면(누른 돌보기 버튼·펼침을 연 버튼, GDD 176장 4) 거기로
      const at = focus ? items.findIndex((i) => i.el === focus) : -1;
      if (at >= 0 && at !== index) {
        index = at;
        markSel();
        if (!layers.length) explicit.onChange?.(items[at]!);
      }
    },
    move,
    setPad,
    bindPad,
    confirm,
    cancel,
    refresh,
    setExtraItems(els) {
      extra = els ?? [];
      schedule();
    },
    focusMark: () => markOf(items.map((i) => i.el), index),
    restoreFocus(mark) {
      pending = isMark(mark) ? { mark, until: performance.now() + RESTORE_MS } : null;
    },
    frame: dev,
    setStage(fn) {
      stageFn = fn;
    },
    restage(light = false) {
      if (light && lastFit) applyStage();
      else fitDevice();
    },
    setSkin(next) {
      if (JSON.stringify(next) === JSON.stringify(skin)) return;
      skin = next;
      fitDevice();
      schedule();
    },
    destroy() {
      mo.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener(KEY_HINTS_EVENT, onHints);
      window.removeEventListener('resize', scheduleBadges);
      window.removeEventListener(VIEW_SCALE_EVENT, scheduleBadges);
      badgeMo.disconnect();
      window.removeEventListener(VIEW_SCALE_EVENT, fitDevice);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('resize', fitDevice);
      window.removeEventListener('orientationchange', refit);
      window.visualViewport?.removeEventListener('resize', fitDevice);
      so?.removeEventListener?.('change', refit);
      document.removeEventListener('fullscreenchange', refit);
      document.removeEventListener('webkitfullscreenchange', refit);
      setOverlayHost(null);
    },
  };
}
