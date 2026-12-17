// 게임 안 가로 키보드 (GDD 17절 '아이폰 두 가지' ②, v6.301): 화면을 90° 돌려 그리는 중(세로로 쥔 폰)에는 기기(OS) 키보드가 세로로 떠
// 게임을 가리므로, 글자·숫자 칸을 누르면 기기 칸(LCD) 안 아래쪽에 가로 키보드를 띄운다. 가로로 쥔 폰·PC·태블릿(돌리지 않을 때)은 지금처럼 OS 키보드.
// 이렇게 이해했다: OS 키보드 막기 = 돌려 그리는 동안 게임의 모든 글자 칸에 readonly + inputmode="none"(iOS·안드로이드 모두 키보드를 안 띄움)을 붙이고,
// 돌림이 풀리면 원래 값으로 되돌린다. 값은 이 키보드가 바꾸고 'input'·'change' 이벤트를 그대로 보내 화면 코드(이름 검사·개수 계산)는 손대지 않는다.
// 숫자 칸(type=number 또는 inputmode numeric/decimal) = 숫자 패드(0~9·지우기·확인, 상한 max), 글자 칸 = 두벌식 한글·영문·숫자 기호 전환.
// 붙여넣기·자동완성은 없음(임시, GDD). 칸이 키보드 밑에 가려도 키보드 맨 위 줄에 지금 글이 보인다. bha 컴포넌트·토큰만.
import { el } from './dom';
import { DIGITS_ROWS, DUBEOL, DUBEOL_SHIFT, QWERTY, backspace, typeDigit, typeKey, type ImeState } from './hangulIme';
import { getOverlayHost, registerLayer } from './overlayHost';

/** 자체 키보드를 붙이는 칸 (범위·파일·체크 칸 제외) */
export const VKB_FIELDS = 'input:not([type]), input[type="text"], input[type="number"], input[type="email"], input[type="password"], input[type="search"], input[type="tel"], textarea';

type Field = HTMLInputElement | HTMLTextAreaElement;
type Lang = 'ko' | 'en' | 'sym';

/** 숫자 칸인가: type=number 이거나, 원래 inputmode 가 숫자 */
export function isNumericField(f: { type?: string; dataset: DOMStringMap; inputMode?: string }): boolean {
  const mode = f.dataset.vkbMode ?? f.inputMode ?? '';
  return f.type === 'number' || mode === 'numeric' || mode === 'decimal';
}

/** 자판 첫 언어 (검수490 3): 이메일·비밀번호 칸은 영문, 그 밖은 한글이 있거나 빈 칸이면 한글 */
export function startLang(f: { type?: string; value: string }): Lang {
  if (f.type === 'email' || f.type === 'password') return 'en';
  return /[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(f.value) || !f.value ? 'ko' : 'en';
}

/** 돌림 상태에 맞춰 칸 하나를 잠그거나 푼다 (잠금 = OS 키보드 안 뜸). 되돌릴 원래 값은 data-vkb-* 에 */
export function lockField(f: Field, rotated: boolean): void {
  const locked = f.dataset.vkb === '1';
  if (rotated && !locked) {
    f.dataset.vkb = '1';
    f.dataset.vkbMode = f.inputMode || f.getAttribute('inputmode') || '';
    f.dataset.vkbRo = f.readOnly ? '1' : '0';
    f.inputMode = 'none';
    f.readOnly = true;
  } else if (!rotated && locked) {
    const mode = f.dataset.vkbMode ?? '';
    if (mode) f.inputMode = mode;
    else f.removeAttribute('inputmode');
    f.readOnly = f.dataset.vkbRo === '1';
    delete f.dataset.vkb;
    delete f.dataset.vkbMode;
    delete f.dataset.vkbRo;
  }
}

/** 키보드를 단다. isRotated = 지금 기기를 돌려 그리는가, watch = 돌림이 바뀔 때 class 가 바뀌는 기기 틀. 돌려주는 함수로 뗀다 */
export function installVirtualKeyboard(o: { isRotated: () => boolean; watch: HTMLElement }): () => void {
  if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return () => {};
  let open: { field: Field; layer: HTMLElement; close: () => void } | null = null;
  const fields = (): Field[] => [...document.querySelectorAll<Field>(VKB_FIELDS)];
  const sync = () => {
    const rot = o.isRotated();
    for (const f of fields()) if (f.dataset.vkbSkip === undefined) lockField(f, rot);
    if (!rot) open?.close();
  };
  let queued = false;
  const later = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      sync();
    });
  };
  const mo = new MutationObserver(later);
  mo.observe(document.body, { childList: true, subtree: true });
  const mo2 = new MutationObserver(later);
  mo2.observe(o.watch, { attributes: true, attributeFilter: ['class'] });
  sync();

  // C.619 (GDD 17절 '아이폰 다시 확인' ②): 실제 누름(click — 손가락 탭·기기 ✓ 의 click())에서만 연다. 예전엔 focusin 에서도 열어,
  // [확인]으로 닫자마자 기기 선택 커서가 '연 칸'으로 초점을 되돌리면(device.ts RESTORE) 곧바로 다시 열려 [확인]이 안 먹는 것처럼 보였다.
  // [확인] 뒤 보내는 Enter 가 기기 ✓(confirm → 칸 click)로 이어져도 그 칸은 HOLD_MS 동안 다시 열지 않는다
  let hold: { f: Field; until: number } | null = null;
  const onPress = (e: Event) => {
    const f = e.target;
    if (!(f instanceof HTMLInputElement || f instanceof HTMLTextAreaElement) || f.dataset.vkb !== '1' || f.disabled) return;
    if (open?.field === f) return;
    if (hold && hold.f === f && performance.now() < hold.until) return;
    open?.close();
    open = showKeyboard(f, (how) => {
      open = null;
      hold = { f, until: performance.now() + HOLD_MS };
      if (how === 'ok') pressEnter(f);
    });
  };
  document.addEventListener('click', onPress, true);
  // 키보드·칸 밖을 누르면 닫는다
  const onDown = (e: PointerEvent) => {
    if (!open) return;
    const t = e.target as Node | null;
    if (t && (open.layer.contains(t) || open.field.contains(t))) return;
    open.close();
  };
  document.addEventListener('pointerdown', onDown, true);
  return () => {
    mo.disconnect();
    mo2.disconnect();
    document.removeEventListener('click', onPress, true);
    document.removeEventListener('pointerdown', onDown, true);
    open?.close();
  };
}

const fire = (f: Field, type: 'input' | 'change') => f.dispatchEvent(new Event(type, { bubbles: true }));
/** [확인]으로 닫은 뒤 그 칸을 다시 열지 않는 시간 (ms) */
export const HOLD_MS = 600;
/** OS 키보드의 [return] 과 같게: 칸에 Enter 를 보낸다 — 화면마다 Enter = 다음(이름 → 성별·시작, 삭제 확인 → 예, 프리셋 이름 → 확인), 받는 곳이 없으면 기기 ✓ */
export function pressEnter(f: Field): void {
  for (const type of ['keydown', 'keyup'] as const) f.dispatchEvent(new KeyboardEvent(type, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
}
/** 키보드가 닫힌 까닭: ok = [확인], cancel = 기기 ◀·칸 밖 누름·돌림 풀림 */
export type CloseHow = 'ok' | 'cancel';

/** 칸 하나에 키보드를 띄운다 */
export function showKeyboard(field: Field, onClosed: (how: CloseHow) => void): { field: Field; layer: HTMLElement; close: () => void } {
  const numeric = isNumericField(field as HTMLInputElement);
  const layer = el('div', `bha-vkb${numeric ? ' bha-vkb--num' : ''}`);
  layer.setAttribute('role', 'group');
  layer.setAttribute('aria-label', numeric ? '숫자 패드' : '키보드');
  layer.dataset.vkbLayer = numeric ? 'num' : 'text';
  // 버튼을 눌러도 칸의 초점이 빠지지 않게
  layer.addEventListener('pointerdown', (e) => e.preventDefault());
  layer.addEventListener('mousedown', (e) => e.preventDefault());
  const label = field.getAttribute('aria-label') || field.placeholder || '';
  // 이름표와 자리표시가 같으면 자리표시는 안 그린다 ('이메일 이메일' 겹침, 검수490 3)
  const hint = field.placeholder && field.placeholder !== label ? field.placeholder : '';
  const shown = el('div', 'bha-vkb__shown');
  const shownText = el('span', 'bha-vkb__text');
  shown.append(el('span', 'bha-vkb__label bha-faint', label), shownText);
  const keys = el('div', 'bha-vkb__keys');
  layer.append(shown, keys);

  let st: ImeState = { text: field.value, composing: false };
  const home = startLang(field as HTMLInputElement);
  let lang: Lang = home;
  const secret = (field as HTMLInputElement).type === 'password';
  let shift = false;
  const max = Number((field as HTMLInputElement).max);
  const maxLen = field.maxLength > 0 ? field.maxLength : Infinity;

  const paintShown = () => {
    shownText.textContent = secret ? '•'.repeat(field.value.length) : field.value || '';
    shownText.classList.toggle('is-empty', !field.value);
    shownText.dataset.placeholder = hint;
  };
  const set = (text: string) => {
    if (text.length > maxLen) return;
    field.value = text;
    fire(field, 'input');
    paintShown();
  };
  const key = (lab: string, onPress: () => void, cls = ''): HTMLButtonElement => {
    const b = el('button', `bha-btn bha-vkb__key${cls ? ` ${cls}` : ''}`);
    b.type = 'button';
    b.textContent = lab;
    b.dataset.vkbKey = lab;
    b.addEventListener('click', onPress);
    return b;
  };
  let closed = false;
  const close = (how: CloseHow = 'cancel') => {
    if (closed) return;
    closed = true;
    st = { ...st, composing: false };
    unreg();
    layer.remove();
    fire(field, 'change');
    field.blur();
    onClosed(how);
  };
  const backKey = () => key('⌫', () => {
    if (numeric) set(field.value.slice(0, -1));
    else {
      st = backspace({ text: field.value, composing: st.composing });
      set(st.text);
    }
  }, 'bha-vkb__key--wide');
  const okKey = () => key('확인', () => close('ok'), 'bha-btn--primary bha-vkb__key--ok');

  const paint = () => {
    keys.replaceChildren();
    if (numeric) {
      const row = el('div', 'bha-vkb__row');
      for (const d of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) row.append(key(d, () => set(typeDigit(field.value, d, Number.isFinite(max) && (field as HTMLInputElement).max !== '' ? max : null))));
      const row2 = el('div', 'bha-vkb__row');
      row2.append(backKey(), okKey());
      keys.append(row, row2);
      return;
    }
    const rows = lang === 'ko' ? DUBEOL : lang === 'en' ? QWERTY : DIGITS_ROWS;
    for (const r of rows) {
      const row = el('div', 'bha-vkb__row');
      for (const k0 of r) {
        const k = lang === 'ko' && shift ? (DUBEOL_SHIFT[k0] ?? k0) : lang === 'en' && shift ? k0.toUpperCase() : k0;
        row.append(key(k, () => {
          st = typeKey({ text: field.value, composing: st.composing }, k);
          set(st.text);
          if (shift) {
            shift = false;
            paint();
          }
        }));
      }
      keys.append(row);
    }
    const bottom = el('div', 'bha-vkb__row');
    const sh = key('⇧', () => {
      shift = !shift;
      paint();
    }, `bha-vkb__key--wide${shift ? ' is-on' : ''}`);
    sh.setAttribute('aria-pressed', String(shift));
    sh.disabled = lang === 'sym';
    const toLang = (l: Lang) => () => {
      lang = l;
      shift = false;
      st = { ...st, composing: false };
      paint();
    };
    bottom.append(
      sh,
      key(lang === 'ko' ? 'ABC' : '한글', toLang(lang === 'ko' ? 'en' : 'ko'), 'bha-vkb__key--wide'),
      key(lang === 'sym' ? (home === 'ko' ? '가' : 'ABC') : '123', toLang(lang === 'sym' ? home : 'sym'), 'bha-vkb__key--wide'),
      key('띄어쓰기', () => {
        st = typeKey({ text: field.value, composing: st.composing }, ' ');
        set(st.text);
      }, 'bha-vkb__key--space'),
      backKey(),
      okKey(),
    );
    keys.append(bottom);
  };
  paint();
  paintShown();
  getOverlayHost().append(layer);
  const unreg = registerLayer(layer, () => close('cancel'));
  return { field, layer, close: () => close('cancel') };
}
