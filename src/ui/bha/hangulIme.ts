// 두벌식 한글 조합 (GDD 17절 '아이폰 두 가지' ② 게임 안 가로 키보드, v6.301): 자모 하나씩 받아 글 끝 음절을 조합한다.
// 순수 함수 — 화면(vkeyboard.ts)은 지금 글(text)과 '조합 중'(composing) 표시만 들고 있다. 종족 무관.
// 규칙: 초성+중성(+종성) 한 음절, 겹모음(ㅘㅙㅚㅝㅞㅟㅢ)·겹받침(ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ), 받침 넘김(닭+ㅏ → 달가, 앉+ㅏ → 안자),
// 쌍자음(ㄲㄸㅃㅆㅉ)은 시프트 자판으로 들어온다(ㄸㅃㅉ 은 받침이 못 됨 → 새 글자). 지우기는 마지막 자모 하나씩.

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const VOWEL_PAIR: Record<string, string> = { 'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ', 'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ', 'ㅡㅣ': 'ㅢ' };
const FINAL_PAIR: Record<string, string> = { 'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ', 'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ', 'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ', 'ㅂㅅ': 'ㅄ' };
const SPLIT_VOWEL = Object.fromEntries(Object.entries(VOWEL_PAIR).map(([k, v]) => [v, [k[0]!, k[1]!]])) as Record<string, [string, string]>;
const SPLIT_FINAL = Object.fromEntries(Object.entries(FINAL_PAIR).map(([k, v]) => [v, [k[0]!, k[1]!]])) as Record<string, [string, string]>;

export const isConsonant = (c: string): boolean => CHO.includes(c) || c in SPLIT_FINAL;
export const isVowel = (c: string): boolean => c.length === 1 && JUNG.includes(c);
export const isJamo = (c: string): boolean => isConsonant(c) || isVowel(c);

interface Syl { cho: string; jung: string; jong: string }
const compose = (s: Syl): string => String.fromCharCode(0xac00 + (CHO.indexOf(s.cho) * 21 + JUNG.indexOf(s.jung)) * 28 + JONG.indexOf(s.jong));
function decompose(ch: string): Syl | null {
  const n = ch.charCodeAt(0) - 0xac00;
  if (n < 0 || n > 11171) return null;
  return { cho: CHO[Math.floor(n / 588)]!, jung: JUNG[Math.floor((n % 588) / 28)]!, jong: JONG[n % 28]! };
}

export interface ImeState {
  /** 지금 글 전체 (조합 중인 음절 포함) */
  text: string;
  /** 글 끝 한 글자가 아직 조합 중인가 (자모를 더 받으면 그 글자가 바뀐다) */
  composing: boolean;
}

/** 자모 하나 넣기. 자모가 아닌 글자(영문·숫자·기호·띄어쓰기)는 조합을 끝내고 그대로 붙인다 */
export function typeKey(st: ImeState, key: string): ImeState {
  if (!isJamo(key)) return { text: st.text + key, composing: false };
  const head = st.text.slice(0, -1);
  const last = st.text.slice(-1);
  const fresh = (): ImeState => ({ text: st.text + key, composing: true });
  if (!st.composing || !last) return fresh();
  const syl = decompose(last);
  if (isVowel(key)) {
    if (syl) {
      if (!syl.jong) {
        const v = VOWEL_PAIR[syl.jung + key];
        return v ? { text: head + compose({ ...syl, jung: v }), composing: true } : fresh();
      }
      // 받침 넘김: 겹받침이면 뒤 자음만, 홑받침이면 받침째 다음 글자의 초성으로
      const sp = SPLIT_FINAL[syl.jong];
      const [stay, move] = sp ? sp : ['', syl.jong];
      if (!CHO.includes(move)) return fresh();
      return { text: head + compose({ ...syl, jong: stay }) + compose({ cho: move, jung: key, jong: '' }), composing: true };
    }
    if (CHO.includes(last)) return { text: head + compose({ cho: last, jung: key, jong: '' }), composing: true };
    if (isVowel(last)) {
      const v = VOWEL_PAIR[last + key];
      return v ? { text: head + v, composing: true } : fresh();
    }
    return fresh();
  }
  // 자음
  if (syl) {
    if (!syl.jong) return JONG.includes(key) ? { text: head + compose({ ...syl, jong: key }), composing: true } : fresh();
    const f = FINAL_PAIR[syl.jong + key];
    return f ? { text: head + compose({ ...syl, jong: f }), composing: true } : fresh();
  }
  return fresh();
}

/** 지우기: 조합 중이면 마지막 자모 하나(겹받침·겹모음은 뒤 하나), 아니면 마지막 글자 */
export function backspace(st: ImeState): ImeState {
  if (!st.text) return st;
  const head = st.text.slice(0, -1);
  const last = st.text.slice(-1);
  if (!st.composing) return { text: head, composing: false };
  const syl = decompose(last);
  if (syl) {
    if (syl.jong) {
      const sp = SPLIT_FINAL[syl.jong];
      return { text: head + compose({ ...syl, jong: sp ? sp[0] : '' }), composing: true };
    }
    const sv = SPLIT_VOWEL[syl.jung];
    return { text: head + (sv ? compose({ ...syl, jung: sv[0] }) : syl.cho), composing: true };
  }
  const sv = SPLIT_VOWEL[last];
  if (sv) return { text: head + sv[0], composing: true };
  return { text: head, composing: false };
}

/** 문자열의 자모를 차례로 넣은 결과 (시험·붙여넣기 대신) */
export function typeAll(keys: string, start: ImeState = { text: '', composing: false }): ImeState {
  let st = start;
  for (const k of keys) st = typeKey(st, k);
  return st;
}

/** 두벌식 자판 (시프트 = 쌍자음·ㅒㅖ) */
export const DUBEOL: readonly (readonly string[])[] = [
  ['ㅂ', 'ㅈ', 'ㄷ', 'ㄱ', 'ㅅ', 'ㅛ', 'ㅕ', 'ㅑ', 'ㅐ', 'ㅔ'],
  ['ㅁ', 'ㄴ', 'ㅇ', 'ㄹ', 'ㅎ', 'ㅗ', 'ㅓ', 'ㅏ', 'ㅣ'],
  ['ㅋ', 'ㅌ', 'ㅊ', 'ㅍ', 'ㅠ', 'ㅜ', 'ㅡ'],
];
export const DUBEOL_SHIFT: Readonly<Record<string, string>> = { 'ㅂ': 'ㅃ', 'ㅈ': 'ㅉ', 'ㄷ': 'ㄸ', 'ㄱ': 'ㄲ', 'ㅅ': 'ㅆ', 'ㅐ': 'ㅒ', 'ㅔ': 'ㅖ' };
export const QWERTY: readonly (readonly string[])[] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];
export const DIGITS_ROWS: readonly (readonly string[])[] = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['-', '_', '@', '.', ',', '!', '?', '~', '(', ')'],
  ['+', '*', '/', ':', ';', '#', '&'],
];

/** 숫자 칸: 숫자 하나를 덧붙이되 상한(max)을 넘으면 상한으로, 자릿수는 상한 자릿수까지. 앞의 0 은 뗀다 */
export function typeDigit(value: string, d: string, max?: number | null): string {
  if (!/^\d$/.test(d)) return value;
  let v = (value === '0' ? '' : value) + d;
  if (max != null && Number.isFinite(max)) {
    if (v.length > String(Math.max(0, Math.floor(max))).length) return value;
    if (Number(v) > max) v = String(Math.floor(max));
  }
  return v;
}
