// PC 단축키의 DOM 쪽 (GDD 18-5): 지금 화면이 어떤 맥락인지 알아내고, 액션을 화면 요소 클릭 또는 등록된 처리기로 옮기고, 버튼 구석에 키 글자 배지를 붙인다.
// 매핑 데이터·충돌 검사는 shortcutMap.ts(순수). 이 파일은 DOM 만 안다. 종족과 무관하다.
import { keyLabel, keysOf, type ShortcutAction, type ShortcutCtx } from '../shortcutMap';

const CLICKABLE = 'button, a[href], input, select, summary, [role="tab"]';

export function isTypingTarget(t: EventTarget | null): boolean {
  const e = t as HTMLElement | null;
  if (!e || !e.tagName) return false;
  if (e.tagName === 'TEXTAREA' || e.isContentEditable) return true;
  if (e.tagName === 'INPUT') {
    // 슬라이더·체크박스처럼 글자를 치지 않는 입력은 단축키를 막지 않는다
    return !['range', 'checkbox', 'radio', 'button', 'submit', 'reset'].includes((e as HTMLInputElement).type);
  }
  return false;
}

function shown(e: HTMLElement, withDisabled = false): boolean {
  if (e.closest('[hidden], [inert]')) return false;
  if (!withDisabled && ((e instanceof HTMLButtonElement || e instanceof HTMLInputElement || e instanceof HTMLSelectElement) && e.disabled)) return false;
  return e.getClientRects().length > 0;
}

/** 지금 화면의 단축키 맥락. 열린 레이어·일시정지/결과 오버레이·튜토리얼이 있으면 메뉴(이동·확정·취소) 키 */
export function detectCtx(view: ParentNode, layerOpen: boolean): ShortcutCtx {
  if (layerOpen) return 'menu';
  if (view.querySelector('.bha-battle')) {
    return view.querySelector('.bha-battle .bha-overlay, .bha-tut') ? 'menu' : 'battle';
  }
  if (view.querySelector('.bha-homedock')) return 'room';
  if (view.querySelector('[data-screen="expedition-plan"]')) return 'plan';
  return 'menu';
}

// ── 취소 키(Q·Esc) 가로채기: 화면이 '고른 것'을 먼저 풀어야 할 때(배치판) 쓴다. 풀었으면 true → 뒤로 가지 않는다. 'gone' 이면 화면이 사라진 것이라 등록을 지운다 ──
type CancelHook = (topLayer: Element | null) => boolean | 'gone';
/** 화면의 취소 처리기. 기본은 키보드(Q·Esc)만, button 이 true 면 화면의 [뒤로] 버튼에도 먼저 불린다 (예 펼침 목록 닫기, C.153) */
const cancelHooks = new Map<CancelHook, { button: boolean; last: boolean; alive?: () => boolean; seen: boolean }>();

/** 떠난 화면의 고리를 치운다: 한 번이라도 살아 있던(seen) 화면이 사라졌으면 'gone' 을 물을 기회(취소 누름)를 기다리지 않는다.
 *  안 치우면 방을 떠날 때마다 떨어진 화면 한 벌이 메모리에 남는다 (점검 P1). 고리를 한 번 불러 화면 쪽 뒷정리(전투 멈춤)도 하게 한다 */
function sweepCancelHooks(): void {
  for (const [h, e] of [...cancelHooks]) {
    if (!e.alive) continue;
    if (e.alive()) e.seen = true;
    else if (e.seen) {
      cancelHooks.delete(h);
      h(null);
    }
  }
}
/** 남아 있는 고리 수 (누수 검사) */
export function cancelHookCount(): number {
  return cancelHooks.size;
}
/** alive = 이 고리의 화면이 아직 붙어 있나 — 넘기면 화면이 사라진 뒤 다음 화면이 고리를 걸 때 저절로 지운다.
 *  last = 다른 고리가 아무것도 안 닫았을 때만 (다마고치 모드 끄기, GDD 176장 10 — 펼친 줄 닫기와 한 번에 같이 일어나지 않게) */
export function registerCancelHook(h: CancelHook, o: { button?: boolean; last?: boolean; alive?: () => boolean } = {}): () => void {
  sweepCancelHooks();
  cancelHooks.set(h, { button: !!o.button, last: !!o.last, seen: false, ...(o.alive ? { alive: o.alive } : {}) });
  if (o.alive) setTimeout(sweepCancelHooks, 0); // 보통 걸고 바로 화면에 붙는다 — 붙은 것을 한 번 봐 둔다
  return () => cancelHooks.delete(h);
}
export function runCancelHooks(topLayer: Element | null, fromButton = false): boolean {
  let used = false;
  const all = [...cancelHooks];
  for (const pass of [false, true]) {
    if (pass && used) break;
    for (const [h, o] of all) {
      if (o.last !== pass) continue;
      if (fromButton && !o.button) continue;
      const r = h(topLayer);
      if (r === 'gone') cancelHooks.delete(h);
      else if (r) used = true;
    }
  }
  return used;
}

// ── 액션 처리기: 화면(전투)이 직접 등록한다. 처리했으면 true ──
const handlers = new Map<ShortcutAction, () => boolean | void>();
export function registerShortcutHandlers(h: Record<ShortcutAction, () => boolean | void>): () => void {
  const keys = Object.keys(h);
  for (const k of keys) handlers.set(k, h[k]!);
  return () => {
    for (const k of keys) if (handlers.get(k) === h[k]) handlers.delete(k);
  };
}

/** 번호 목록(data-sc-list): 보이는 것 중 마지막(가장 안쪽에 열린 것). 번호는 꺼진(disabled) 항목도 세어 자리가 밀리지 않게 하고, 꺼진 항목은 눌러도 아무 일도 없다 */
function listItems(scope: ParentNode): HTMLElement[] {
  const lists = [...scope.querySelectorAll<HTMLElement>('[data-sc-list]')].filter((e) => shown(e, true));
  const list = lists[lists.length - 1];
  if (!list) return [];
  return [...list.querySelectorAll<HTMLElement>(CLICKABLE)].filter((e) => shown(e, true));
}

/** 이름 붙은 요소([data-sc="이름"])를 누른다. 누를 수 있는 요소가 없으면 false */
function clickNamed(scope: ParentNode, name: string): boolean {
  const target = [...scope.querySelectorAll<HTMLElement>('[data-sc]')].find((e) => e.dataset.sc === name && shown(e));
  if (!target) return false;
  target.click();
  return true;
}

/** 이동·확정·취소가 아닌 액션 실행. 처리했으면 true */
export function runAction(scope: ParentNode, action: ShortcutAction): boolean {
  const h = handlers.get(action);
  if (h) return h() !== false;
  const pick = /^pick\.(\d+)$/.exec(action);
  if (pick) {
    const item = listItems(scope)[Number(pick[1]) - 1];
    if (!item || !shown(item)) return false;
    item.click();
    return true;
  }
  return clickNamed(scope, action);
}

// ── 키 글자 배지 ──
const CAP = 'bha-keycap';

export function makeCap(text: string): HTMLElement {
  const k = document.createElement('kbd');
  k.className = CAP;
  k.setAttribute('aria-hidden', 'true');
  k.textContent = text;
  return k;
}

/** 배지가 붙을 요소와 글자: 이름 붙은 요소는 맥락의 전용 키, 번호 목록은 1부터 */
export function badgePlan(scope: ParentNode, ctx: ShortcutCtx): Map<HTMLElement, string> {
  const want = new Map<HTMLElement, string>();
  for (const e of scope.querySelectorAll<HTMLElement>('[data-sc]')) {
    if (!shown(e)) continue;
    const code = keysOf(ctx, e.dataset.sc!)[0];
    if (code) want.set(e, keyLabel(code));
  }
  listItems(scope).slice(0, 9).forEach((e, i) => shown(e) && want.set(e, String(i + 1)));
  return want;
}

/** 배지를 맞춘다. 이미 맞으면 DOM 을 건드리지 않아(관찰자 되먹임 방지) 여러 번 불러도 된다 */
export function syncBadges(root: ParentNode, want: Map<HTMLElement, string>): void {
  for (const cap of root.querySelectorAll<HTMLElement>(`.${CAP}`)) {
    const host = cap.parentElement;
    if (!host || want.get(host) !== cap.textContent) cap.remove();
  }
  for (const [e, text] of want) {
    const cur = [...e.children].find((c) => c.classList.contains(CAP));
    if (cur) continue;
    if (getComputedStyle(e).position === 'static') e.style.position = 'relative';
    e.append(makeCap(text));
  }
}
